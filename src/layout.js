// A4 sheet layout math. All values are PDF points, origin bottom-left.

export const A4 = { width: 595.28, height: 841.89 };
export const PAGE_MARGIN = 10;
export const SLOT_GAP = 6;

// The two print formats the shop uses every day, laid out EXACTLY like labels/tools/mixed_sheet.py of the
// naarix-enterprise repo (user, 7 Dec 2026: "same to same layout, size, gap, badhu ditto"):
//   12 per sheet = Meesho: 4 across x 3 down, each label turned 90 degrees and stretched to fill its cell
//                  (cell 144.82 x 273.30 pt = 51.1 x 96.4 mm, edge 5 pt = 1.8 mm, gap 2 pt across / 6 pt down);
//   9 per sheet  = Amazon: 3 x 3, big labels, cell 191.76 x 273.96 pt, edge 5 pt, gap 5 pt both ways, label fitted
//                  into its cell without stretching.
// Everything else keeps the general margin / gap above.
const FORMATS = {
  12: { edge: 5, gapX: 2, gapY: 6 },
  9: { edge: 5, gapX: 5, gapY: 5 },
};
const DEFAULT_FORMAT = { edge: PAGE_MARGIN, gapX: SLOT_GAP, gapY: SLOT_GAP };
export const formatFor = (perPage) => FORMATS[perPage] ?? DEFAULT_FORMAT;

// A cut line is only drawn in a gap you can actually see; thinner gaps are cut on the label border.
export const MIN_VISIBLE_GAP = 5;

// Labels per sheet -> grid. 5, 7, 10, 11 and 13-15 use the next full grid with the last cells left empty,
// so labels stay as big as possible instead of being squeezed into thin strips.
const GRIDS = {
  1: { cols: 1, rows: 1 },
  2: { cols: 1, rows: 2 },
  3: { cols: 1, rows: 3 },
  4: { cols: 2, rows: 2 },
  5: { cols: 2, rows: 3 },
  6: { cols: 2, rows: 3 },
  7: { cols: 2, rows: 4 },
  8: { cols: 2, rows: 4 },
  9: { cols: 3, rows: 3 },
  10: { cols: 3, rows: 4 },
  11: { cols: 3, rows: 4 },
  12: { cols: 4, rows: 3 },
  13: { cols: 4, rows: 4 },
  14: { cols: 4, rows: 4 },
  15: { cols: 4, rows: 4 },
  16: { cols: 4, rows: 4 },
};

// Past this many labels the slots are too small for a readable review card under each label.
// 9 and 12 per sheet are the exact print formats above (no card: the label fills the whole cell).
export const MAX_PER_PAGE_WITH_CARD = 8;

// From this many labels per sheet (the 4x4 grid) each label is stretched to cover its whole
// box, cut to cut, instead of keeping its exact shape with blank space beside it.
export const FILL_FROM_PER_PAGE = 13;
export const fillsBox = (perPage) => perPage >= FILL_FROM_PER_PAGE;

// Does this label get stretched to its whole cell? 13+ per sheet: every label. 12 per sheet (Meesho format): only
// Meesho labels; Amazon / Flipkart labels on the same sheet stay unstretched (their barcode must keep its shape).
export const fillsLabel = (perPage, platform) => fillsBox(perPage) || (perPage === 12 && platform === 'meesho');

export const SUPPORTED_PER_PAGE = Object.keys(GRIDS).map(Number);

export function gridFor(perPage) {
  const grid = GRIDS[perPage];
  if (!grid) throw new Error(`Unsupported labels per page: ${perPage}`);
  return grid;
}

// Slots ordered left-to-right, top-to-bottom.
export function computeSlots(perPage, page = A4) {
  const { cols, rows } = gridFor(perPage);
  const { edge, gapX, gapY } = formatFor(perPage);
  const width = (page.width - 2 * edge - (cols - 1) * gapX) / cols;
  const height = (page.height - 2 * edge - (rows - 1) * gapY) / rows;
  const slots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: edge + c * (width + gapX),
        y: page.height - edge - (r + 1) * height - r * gapY,
        width,
        height,
      });
    }
  }
  return slots.slice(0, perPage);
}

// Dashed cut lines through the middle of each gap between slots (only gaps wide enough to see).
export function computeCutLines(perPage, page = A4) {
  const { cols, rows } = gridFor(perPage);
  const { edge, gapX, gapY } = formatFor(perPage);
  const slots = computeSlots(cols * rows, page);
  const lines = [];
  if (gapX >= MIN_VISIBLE_GAP) {
    for (let c = 1; c < cols; c++) {
      const x = slots[c].x - gapX / 2;
      lines.push({ x1: x, y1: edge, x2: x, y2: page.height - edge });
    }
  }
  if (gapY >= MIN_VISIBLE_GAP) {
    for (let r = 1; r < rows; r++) {
      const y = slots[r * cols].y + slots[r * cols].height + gapY / 2;
      lines.push({ x1: edge, y1: y, x2: page.width - edge, y2: y });
    }
  }
  return lines;
}

// Where to draw a cropped page region inside a slot.
// contentWidth/Height: size of the crop box in the source page's own (unrotated) space.
// pageRotation: the source page's /Rotate (clockwise degrees), so the label appears
// the way a PDF viewer shows it. An extra 90° turn is added when it makes the label
// noticeably bigger in the slot.
// Returns args for pdf-lib drawPage: { x, y, width, height, rotate } where rotate is
// counter-clockwise degrees around (x, y).
// fill: stretch the label to cover the whole slot (it is still turned 90° when that fits it better).
export function placeInSlot(slot, contentWidth, contentHeight, pageRotation = 0, { fill = false } = {}) {
  const sideways = ((pageRotation % 180) + 180) % 180 === 90;
  const shownW = sideways ? contentHeight : contentWidth;
  const shownH = sideways ? contentWidth : contentHeight;

  const scaleUpright = Math.min(slot.width / shownW, slot.height / shownH);
  const scaleTurned = Math.min(slot.width / shownH, slot.height / shownW);
  const turn = scaleTurned > scaleUpright * 1.05 ? 90 : 0;
  const scale = turn ? scaleTurned : scaleUpright;

  const rotate = (((turn - pageRotation) % 360) + 360) % 360;
  const along = rotate % 180 === 0;
  const width = fill ? (along ? slot.width : slot.height) : contentWidth * scale;
  const height = fill ? (along ? slot.height : slot.width) : contentHeight * scale;
  const boxW = rotate % 180 === 0 ? width : height;
  const boxH = rotate % 180 === 0 ? height : width;
  const bx = slot.x + (slot.width - boxW) / 2;
  const by = slot.y + (slot.height - boxH) / 2;

  // pdf-lib rotates around the draw origin; shift the origin so the rotated
  // content lands exactly on the centered box.
  const origin = {
    0: [bx, by],
    90: [bx + height, by],
    180: [bx + width, by + height],
    270: [bx, by + width],
  }[rotate];

  return { x: origin[0], y: origin[1], width, height, rotate };
}

export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// ---------- review card under the label ----------

export const CARD_GAP = 3;

// Card strip height for a slot: 18% of it, kept readable on small slots and modest on big ones.
export function cardHeight(slot) {
  return Math.min(90, Math.max(44, slot.height * 0.18));
}

// The box a placeInSlot() result covers on the sheet, after its rotation.
export function visualBox(p) {
  const turned = p.rotate % 180 !== 0;
  const width = turned ? p.height : p.width;
  const height = turned ? p.width : p.height;
  const [x, y] = {
    0: [p.x, p.y],
    90: [p.x - p.height, p.y],
    180: [p.x - p.width, p.y - p.height],
    270: [p.x, p.y - p.width],
  }[p.rotate];
  return { x, y, width, height };
}

// Label plus a review card directly under it, the pair centred in the slot.
// Returns { label: <placeInSlot result>, card: { x, y, width, height } } (PDF points).
export function placeWithCard(slot, contentWidth, contentHeight, pageRotation = 0) {
  const cardH = cardHeight(slot);
  const area = { ...slot, height: slot.height - cardH - CARD_GAP };
  const label = placeInSlot(area, contentWidth, contentHeight, pageRotation);
  const v = visualBox(label);
  const bottom = slot.y + (slot.height - (v.height + CARD_GAP + cardH)) / 2;
  label.y += bottom + cardH + CARD_GAP - v.y;

  // Full slot width: a card only as wide as a tall label leaves too little room for text.
  return { label, card: { x: slot.x, y: bottom, width: slot.width, height: cardH } };
}
