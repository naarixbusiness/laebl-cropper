// SKU = the product code the seller gave a listing (e.g. NX-MRP-393). It is printed on every
// label (Meesho, Flipkart) or on the invoice beside it (Amazon). Reading it lets the sheet put
// all labels of one product together, the product with the most orders first, so a few labels of
// another product are never lost between 100-200 of the main one.

// `text` is the label's row text (see rowText in detect.js: items joined by single spaces).
//   Meesho:   "... Product Details SKU Size Qty Color Order No. NX-MRP-393 Free Size 1 Green 3610..._1"
//   Flipkart: "... SKU ID | Description QTY 1 NX-FK-SLSOCK-02 | VAXILLO Women ..."
//   Amazon:   "... 2 Pairs | B0HSP697QK ( NX-SILSOCK-01 ) HSN:6302 ..."
// The first product row counts when an order has several products. null = not readable.
const SKU_PATTERNS = {
  meesho: /Order No\.?\s+([^\s|]+)/,
  flipkart: /SKU ID\s*\|\s*Description\s+QTY\s+\d+\s+([^\s|]+)\s*\|/,
  amazon: /\|\s*B0[A-Z0-9]{8}\s*\(\s*([^()]+?)\s*\)/,
};

export function findSku(platform, text) {
  const pattern = SKU_PATTERNS[platform];
  if (!pattern || !text) return null;
  const sku = text.match(pattern)?.[1]?.trim();
  // A sub-order number ("361083097682494784_1") means the SKU cell was empty, not a SKU.
  if (!sku || /^\d{10,22}_\d{1,3}$/.test(sku)) return null;
  return sku;
}

// Same SKU = same SKU text, whatever the platform or the letter case.
const skuKey = (sku) => (sku ? sku.toUpperCase() : null);

// PRODUCT = the SKU without its last "-number": NX-MRP-879 and NX-MRP-945 are two catalogs of
// ONE product (NX-MRP), NX-PEEL2-05 is another product. A Flipkart "-FK-" marker is dropped so
// NX-FK-SILSOCK-01 (Flipkart) and NX-SILSOCK-01 (Amazon) are the same product.
// Codes that are the same product but do not follow the pattern go in PRODUCT_ALIAS
// (product -> product it belongs to), e.g. { 'NX-SPAGELSOCK': 'NX-SLS' }.
export const PRODUCT_ALIAS = {};
export function productOf(sku) {
  if (!sku) return null;
  const product = sku.toUpperCase().replace(/^([A-Z0-9]+)-FK-/, '$1-').replace(/-\d+$/, '');
  return PRODUCT_ALIAS[product] ?? product;
}

// Group key of a label: the product (default) or, with byProduct false, the exact SKU.
const groupKey = (sku, byProduct) => (byProduct ? productOf(sku) : skuKey(sku));

// Order: the product with the most labels first (all its SKUs together), equal counts by name
// (A to Z). Inside a product the SKU with the most labels first, equal counts by SKU name.
// Labels with no readable SKU go last, together. Inside one SKU the labels keep the order they
// came in (stable). Nothing depends on the order the PDFs were loaded in.
// byProduct false = strict SKU-wise (every SKU is its own group).
export function sortBySku(labels, { byProduct = true } = {}) {
  const skuCount = new Map();
  const groupCount = new Map();
  for (const l of labels) {
    const s = skuKey(l.sku);
    const g = groupKey(l.sku, byProduct);
    skuCount.set(s, (skuCount.get(s) ?? 0) + 1);
    groupCount.set(g, (groupCount.get(g) ?? 0) + 1);
  }
  const rank = (l) => {
    const s = skuKey(l.sku);
    const g = groupKey(l.sku, byProduct);
    return [g === null ? 1 : 0, -groupCount.get(g), g ?? '', -skuCount.get(s), s ?? ''];
  };
  const cmp = (a, b) => {
    for (let k = 0; k < a.length; k++) {
      if (a[k] < b[k]) return -1;
      if (a[k] > b[k]) return 1;
    }
    return 0;
  };
  return labels
    .map((label, i) => ({ label, i, r: rank(label) }))
    .sort((a, b) => cmp(a.r, b.r) || a.i - b.i)
    .map((x) => x.label);
}

// For the sorted list: [{ sku, count, firstSheet, lastSheet }] in sheet order (sheets from 1).
// sku is null for the labels whose SKU could not be read.
export function skuGroups(sorted, perPage) {
  const groups = [];
  sorted.forEach((l, i) => {
    const key = skuKey(l.sku);
    const sheet = Math.floor(i / perPage) + 1;
    const last = groups[groups.length - 1];
    if (last && skuKey(last.sku) === key) {
      last.count += 1;
      last.lastSheet = sheet;
    } else {
      groups.push({ sku: l.sku ?? null, count: 1, firstSheet: sheet, lastSheet: sheet });
    }
  });
  return groups;
}

// For the sorted list: [{ product, count, firstSheet, lastSheet, skus: [{ sku, count }] }] in sheet
// order. product is null for the labels whose SKU could not be read.
export function productGroups(sorted, perPage) {
  const groups = [];
  skuGroups(sorted, perPage).forEach((g) => {
    const product = productOf(g.sku);
    const last = groups[groups.length - 1];
    if (last && last.product === product) {
      last.count += g.count;
      last.lastSheet = g.lastSheet;
      last.skus.push({ sku: g.sku, count: g.count });
    } else {
      groups.push({ product, count: g.count, firstSheet: g.firstSheet, lastSheet: g.lastSheet, skus: [{ sku: g.sku, count: g.count }] });
    }
  });
  return groups;
}

// The check that makes a wrong placement visible instead of silent: every label must have a SKU.
// Returns { total, withSku, without: [labels with no readable SKU] }.
export function skuCheck(labels) {
  const without = labels.filter((l) => !l.sku);
  return { total: labels.length, withSku: labels.length - without.length, without };
}
