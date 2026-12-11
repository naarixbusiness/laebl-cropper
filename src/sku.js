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

// Same product = same SKU text, whatever the platform or the letter case.
const skuKey = (sku) => (sku ? sku.toUpperCase() : null);

// Product groups: most labels first; equal counts by SKU name (A to Z), so the order never
// depends on the order the PDFs were loaded in. Labels with no readable SKU go last, together.
// Inside a group the labels keep the order they came in (stable).
export function sortBySku(labels) {
  const count = new Map();
  for (const l of labels) count.set(skuKey(l.sku), (count.get(skuKey(l.sku)) ?? 0) + 1);
  const rank = (l) => {
    const key = skuKey(l.sku);
    return [key === null ? 1 : 0, -count.get(key), key ?? ''];
  };
  return labels
    .map((label, i) => ({ label, i, r: rank(label) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || (a.r[2] < b.r[2] ? -1 : a.r[2] > b.r[2] ? 1 : 0) || a.i - b.i)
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
