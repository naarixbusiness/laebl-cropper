import { describe, expect, it } from 'vitest';
import { findSku, productGroups, productOf, skuCheck, skuGroups, sortBySku } from '../src/sku.js';

describe('findSku', () => {
  it('Meesho: the cell under "SKU", in the row with the sub-order number', () => {
    const text = 'Product Details SKU Size Qty Color Order No. NX-MRP-393 Free Size 1 Green 361083097682494784_1';
    expect(findSku('meesho', text)).toBe('NX-MRP-393');
  });

  it('Meesho: no SKU when the cell is empty', () => {
    expect(findSku('meesho', 'SKU Size Qty Color Order No. 361083097682494784_1')).toBeNull();
  });

  it('Flipkart: the SKU ID of the first product row', () => {
    const text = 'GSTIN: 24XXXXXXXXXX1Z3 SKU ID | Description QTY 1 NX-FK-SLSOCK-02 | VAXILLO Women Solid Ankle Length 12 10 1 FMPC6832738790';
    expect(findSku('flipkart', text)).toBe('NX-FK-SLSOCK-02');
  });

  it('Amazon: the code in brackets after the ASIN on the invoice row', () => {
    const text = 'Silicone Socks for Women, 2 Pairs | B0HSP697QK ( NX-SILSOCK-01 ) HSN:6302 ₹236.44 1 ₹236.44 18% IGST';
    expect(findSku('amazon', text)).toBe('NX-SILSOCK-01');
  });

  it('Amazon: with two products the first row counts', () => {
    const text = 'Item A | B0HSP697QK ( NX-A-01 ) HSN:1 Item B | B0HMJH48N9 ( NX-B-02 ) HSN:2';
    expect(findSku('amazon', text)).toBe('NX-A-01');
  });

  it('gives null for unknown platforms, empty text or text without a SKU', () => {
    expect(findSku('unknown', 'Order No. NX-MRP-393 Free Size')).toBeNull();
    expect(findSku('meesho', '')).toBeNull();
    expect(findSku('amazon', 'Order Number: 405-0096731-2268357')).toBeNull();
    expect(findSku('flipkart', 'AWB No. FMPC6832738790')).toBeNull();
  });
});

const L = (key, sku) => ({ key, sku });
const keys = (list) => list.map((l) => l.key).join(' ');

describe('sortBySku', () => {
  it('the SKU with the most labels comes first, then fewer, then fewer', () => {
    const list = [
      L(1, 'B'), L(2, 'A'), L(3, 'C'), L(4, 'A'), L(5, 'A'), L(6, 'B'),
    ];
    expect(keys(sortBySku(list, { byProduct: false }))).toBe('2 4 5 1 6 3'); // A x3, B x2, C x1
  });

  it('labels of one SKU keep the order they came in', () => {
    const list = [L(1, 'X'), L(2, 'Y'), L(3, 'X'), L(4, 'Y'), L(5, 'X')];
    expect(keys(sortBySku(list))).toBe('1 3 5 2 4');
  });

  it('equal counts: by SKU name, whatever the load order', () => {
    expect(keys(sortBySku([L(1, 'NX-B'), L(2, 'NX-A')]))).toBe('2 1');
    expect(keys(sortBySku([L(1, 'NX-A'), L(2, 'NX-B')]))).toBe('1 2');
  });

  it('counts across platforms: the same SKU text is one product, case ignored', () => {
    const list = [
      { key: 1, platform: 'meesho', sku: 'NX-SLS-025' },
      { key: 2, platform: 'amazon', sku: 'NX-NAIL-01' },
      { key: 3, platform: 'flipkart', sku: 'nx-sls-025' },
      { key: 4, platform: 'amazon', sku: 'NX-SLS-025' },
    ];
    expect(keys(sortBySku(list))).toBe('1 3 4 2');
  });

  it('labels with no readable SKU go last, in their own order', () => {
    const list = [L(1, null), L(2, 'A'), L(3, undefined), L(4, 'B'), L(5, 'B')];
    expect(keys(sortBySku(list))).toBe('4 5 2 1 3');
  });

  it('does not change the list it is given', () => {
    const list = [L(1, 'A'), L(2, 'B'), L(3, 'B')];
    sortBySku(list);
    expect(keys(list)).toBe('1 2 3');
  });
});

describe('skuGroups', () => {
  it('says how many labels each SKU has and on which sheets they sit', () => {
    const sorted = sortBySku([
      ...Array.from({ length: 14 }, (_, i) => L(`a${i}`, 'NX-MRP-421')),
      ...Array.from({ length: 3 }, (_, i) => L(`b${i}`, 'NX-SILSOCK-01')),
      L('c', null),
    ]);
    expect(skuGroups(sorted, 12)).toEqual([
      { sku: 'NX-MRP-421', count: 14, firstSheet: 1, lastSheet: 2 },
      { sku: 'NX-SILSOCK-01', count: 3, firstSheet: 2, lastSheet: 2 },
      { sku: null, count: 1, firstSheet: 2, lastSheet: 2 },
    ]);
  });
});

describe('productOf', () => {
  it('drops the last -number: catalogs of one product share a product code', () => {
    expect(productOf('NX-MRP-879')).toBe('NX-MRP');
    expect(productOf('NX-MRP-1004')).toBe('NX-MRP');
    expect(productOf('NX-PEEL2-05')).toBe('NX-PEEL2');
    expect(productOf('nx-nailclip-01')).toBe('NX-NAILCLIP');
  });

  it('a Flipkart -FK- marker is the same product as the Amazon / Meesho code', () => {
    expect(productOf('NX-FK-SILSOCK-01')).toBe(productOf('NX-SILSOCK-01'));
  });

  it('a code with no -number is its own product; no SKU = null', () => {
    expect(productOf('NX-CARDUSTER-P')).toBe('NX-CARDUSTER-P');
    expect(productOf(null)).toBeNull();
    expect(productOf('')).toBeNull();
  });
});

describe('sortBySku by product (11 Dec 2026 PDF)', () => {
  // The SKU counts of the user's real labels-2026-12-11.pdf (16 sheets).
  const counts = {
    'NX-MRP-879': 151, 'NX-MRP-945': 9, 'NX-PEEL2-05': 6, 'NX-MRP-1004': 4, 'NX-MRP-964': 3,
    'NX-MRP-944': 2, 'NX-MRP-949': 2, 'NX-MOS-102': 1, 'NX-MRP-393': 1, 'NX-MRP-946': 1,
    'NX-MRP-950': 1, 'NX-MRP-961': 1, 'NX-MRP-984': 1, 'NX-PEEL2-10': 1, 'NX-PEEL2-12': 1, 'NX-SLS-002': 1,
  };
  const labels = Object.entries(counts).flatMap(([sku, n]) => Array.from({ length: n }, () => ({ sku })));
  // shuffle deterministically so the input order is not the answer
  const shuffled = labels.map((l, i) => ({ l, k: (i * 7919) % 193 })).sort((a, b) => a.k - b.k).map((x) => x.l);

  it('one block per product: all NX-MRP first, then PEEL2, then the single-label products', () => {
    const order = productGroups(sortBySku(shuffled), 12).map((g) => `${g.product}x${g.count}`);
    expect(order).toEqual(['NX-MRPx176', 'NX-PEEL2x8', 'NX-MOSx1', 'NX-SLSx1']);
  });

  it('inside the product: the SKU with the most labels first, ties by name', () => {
    const [mrp] = productGroups(sortBySku(shuffled), 12);
    expect(mrp.skus.map((s) => `${s.sku.slice(7)}x${s.count}`)).toEqual([
      '879x151', '945x9', '1004x4', '964x3', '944x2', '949x2', '393x1', '946x1', '950x1', '961x1', '984x1',
    ]);
  });

  it('strict SKU-wise (switch off) still works as before', () => {
    const order = skuGroups(sortBySku(shuffled, { byProduct: false }), 12).map((g) => g.sku);
    expect(order.slice(0, 7)).toEqual(['NX-MRP-879', 'NX-MRP-945', 'NX-PEEL2-05', 'NX-MRP-1004', 'NX-MRP-964', 'NX-MRP-944', 'NX-MRP-949']);
  });

  it('the same input always gives the same order, and no label is lost or doubled', () => {
    const a = sortBySku(shuffled);
    const b = sortBySku([...shuffled].reverse());
    expect(a.length).toBe(labels.length);
    expect(new Set(a).size).toBe(labels.length);
    expect(skuGroups(a, 12).map((g) => `${g.sku}x${g.count}`)).toEqual(skuGroups(b, 12).map((g) => `${g.sku}x${g.count}`));
  });

  it('labels with no SKU stay last even when they are the most', () => {
    const list = [{ sku: null }, { sku: null }, { sku: null }, { sku: 'NX-MRP-1' }];
    expect(sortBySku(list).map((l) => l.sku)).toEqual(['NX-MRP-1', null, null, null]);
  });
});

describe('skuCheck', () => {
  it('says all is fine when every label has a SKU', () => {
    expect(skuCheck([L(1, 'A'), L(2, 'B')])).toEqual({ total: 2, withSku: 2, without: [] });
  });

  it('lists the labels with no SKU', () => {
    const missing = L(2, null);
    expect(skuCheck([L(1, 'A'), missing, L(3, undefined)])).toMatchObject({ total: 3, withSku: 1 });
    expect(skuCheck([L(1, 'A'), missing]).without).toEqual([missing]);
  });
});
