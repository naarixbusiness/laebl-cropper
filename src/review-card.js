// Review card printed under each label: a filmy line asking for a review, a little shop
// drawing, five stars and a QR code. cardShapes() returns plain drawing primitives so the PDF
// export and the on-screen preview draw exactly the same card (see card-render.js).
//
// Shapes, in PDF points (origin bottom-left):
//   { type: 'rect', x, y, width, height, fill?: true, stroke?: number, qr?: true }
//   { type: 'path', d, x, y, size, fill?: true, stroke?: number }   (x, y) = top-left;
//       d is SVG path data in a 100 x 100 box (y down), drawn size x size points
//   { type: 'text', text, x, y, size, bold?: true }                 y = baseline
// Text is plain ASCII: the PDF uses the built-in Helvetica (WinAnsi).

import { Encodings, Font, FontNames } from '@pdf-lib/standard-fonts';
import qrcode from 'qrcode-generator';
import { SHOP } from './shop-art.js';

export const VARIANTS = [
  { line: 'Parcel khula, dil khila? Toh ek accha review ya 5 star toh banta hai, boss!' },
  { line: 'Hum dil se pack karte hain... aap dil se ek accha review ya 5 star de do!' },
  { line: 'Kahani yahin khatam nahi hoti, dost... ek accha review ya 5 star se poori hogi!' },
  { line: 'Product pasand aaya? Review karde mere bhai - ek accha sa ya 5 star wala!' },
  { line: 'Seller ki dua lagegi! Bas ek accha review ya 5 star de dijiye.' },
  { line: 'Aaj mood hero wala hai? Toh ek accha review ya 5 star ho jaye!' },
  { line: 'Na paisa chahiye, na gift... bas ek accha review ya 5 star, dost!' },
  { line: 'Chhote seller ka bada sapna: aapka ek accha review ya 5 star!' },
  { line: 'Dosti ki hai toh nibhani padegi... ek accha review ya 5 star de do!' },
  { line: 'Box khol ke smile aayi? Wahi smile review mein daal do - ek accha review ya 5 star!' },
  { line: 'Mummy kehti hain acche log review dete hain. Ek accha review ya 5 star please!' },
  { line: 'Delivery ho gayi, ab aapki baari: ek accha review ya 5 star, boss!' },
  { line: 'Thoda pyaar, thoda dulaar... aur ek accha review ya 5 star!' },
  { line: 'Hero woh jo review de! Ek accha review ya 5 star dekar hero ban jao.' },
  { line: 'Hum toh bas aapke liye bane hain. Ek accha review ya 5 star de do na!' },
  { line: 'Mast product, mast customer, ab mast review: ek accha review ya 5 star!' },
  { line: 'Rating de doge toh dil jeet loge. Ek accha review ya 5 star, bhai!' },
  { line: 'Sab theek mila? Toh 2 second nikalo: ek accha review ya 5 star!' },
];

// Random to the eye, but the same label always gets the same card, so the preview
// shows exactly what prints and a re-print matches.
export function variantFor(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return VARIANTS[((h ^ (h >>> 13)) >>> 0) % VARIANTS.length];
}

const ORDER_STEPS = ['1 Scan', '2 Tap your order', '3 Rate'];

// Where the QR sends the customer. Only Amazon has a public "write a review" link
// per product; elsewhere the QR opens the app's orders and the card shows the taps.
export function reviewTarget({ platform, asin }) {
  if (platform === 'amazon' && asin) {
    return { url: `https://www.amazon.in/review/create-review/?asin=${asin}`, steps: null };
  }
  if (platform === 'amazon') return { url: 'https://www.amazon.in/gp/css/order-history', steps: ORDER_STEPS };
  if (platform === 'flipkart') return { url: 'https://www.flipkart.com/account/orders', steps: ORDER_STEPS };
  // No public "My Orders" link could be confirmed for Meesho: open Meesho, then guide.
  if (platform === 'meesho') return { url: 'https://www.meesho.com/', steps: ['1 Scan', '2 Profile > Orders', '3 Rate'] };   // 'Orders' not 'My Orders': keeps the taps on ONE line even on 9-per-page cards
  return { url: null, steps: null };
}

const FONTS = { false: Font.load(FontNames.Helvetica), true: Font.load(FontNames.HelveticaBold) };

export function textWidth(text, size, bold = false) {
  const font = FONTS[!!bold];
  let width = 0;
  for (const ch of text) width += font.getWidthOfGlyph(Encodings.WinAnsi.encodeUnicodeCodePoint(ch.codePointAt(0)).name);
  return (width * size) / 1000;
}

function wrap(text, size, maxWidth, bold) {
  const lines = [];
  for (const word of text.split(' ')) {
    const last = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && textWidth(last, size, bold) <= maxWidth) lines[lines.length - 1] = last;
    else lines.push(word);
  }
  return lines;
}

const STAR = 'M50,2 L62,36 L98,36 L69,58 L80,94 L50,72 L20,94 L31,58 L2,36 L38,36 Z';
const MAX_SIZE = 11;
const MIN_SIZE = 5;

export function cardShapes(label, box) {
  const pad = Math.max(3, box.height * 0.06);
  const side = box.height - 2 * pad;
  const top = box.y + box.height - pad;
  const shapes = [{ type: 'rect', x: box.x, y: box.y, width: box.width, height: box.height, stroke: 0.8 }];
  const { line } = variantFor(label.key ?? '');
  const { url, steps } = reviewTarget(label);

  let left = box.x + pad;
  let right = box.x + box.width - pad;
  // Drop the shop drawing on cards too narrow to also fit readable text.
  if (box.width - (url ? side : 0) - side > 70) {
    for (const part of SHOP) shapes.push({ type: 'path', ...part, x: left, y: top, size: side });
    left += side + pad;
  }
  if (url) {
    shapes.push(...qrShapes(url, right - side, box.y + pad, side));
    right -= side + pad;
  }

  // Line text, as big as fits in at most 3 lines, with the stars (and steps) under it.
  const width = right - left;
  for (let size = MAX_SIZE; size >= MIN_SIZE; size -= 0.5) {
    const { lines: stepLines, size: stepSize } = layoutSteps(steps, Math.max(MIN_SIZE, size * 0.8), width);
    const lines = wrap(line, size, width, false);
    const star = size * 0.9;
    const height = lines.length * size * 1.15 + star + 2 + stepLines.length * stepSize * 1.15;
    const fits = lines.length <= 3 && height <= side && lines.every((l) => textWidth(l, size) <= width);
    if (!fits && size > MIN_SIZE) continue;

    let y = top - size;
    for (const l of lines) {
      shapes.push({ type: 'text', text: l, x: left, y, size });
      y -= size * 1.15;
    }
    y += size * 1.15 - size * 0.3 - 1;
    for (let i = 0; i < 5; i++) shapes.push({ type: 'path', d: STAR, fill: true, x: left + i * (star + 1.5), y, size: star });
    y -= star + 1 + stepSize;
    for (const l of stepLines) {
      shapes.push({ type: 'text', text: l, x: left, y, size: stepSize, bold: true });
      y -= stepSize * 1.15;
    }
    break;
  }
  return shapes;
}

// The "1 Scan > 2 Tap your order > 3 Rate" taps: on one line, shrinking the text down to
// MIN_SIZE if needed. Only if even that is too wide do they wrap, and then between steps,
// never inside one (so "3" and "Rate" stay together), with the ">" kept at the end of the broken line.
function layoutSteps(steps, maxSize, width) {
  if (!steps) return { lines: [], size: maxSize };
  const sep = ' > ';
  for (let size = maxSize; size >= MIN_SIZE; size -= 0.25) {
    const one = steps.join(sep);
    if (textWidth(one, size, true) <= width) return { lines: [one], size };
  }
  // Last resort (custom steps wider than any card): break between steps and keep the arrow at the end
  // of the broken line, so a line never starts with a step that has lost its ">".
  const lines = [];
  for (const step of steps) {
    const joined = lines.length ? `${lines[lines.length - 1]}${sep}${step}` : step;
    if (lines.length && textWidth(joined, MIN_SIZE, true) <= width) lines[lines.length - 1] = joined;
    else {
      if (lines.length) lines[lines.length - 1] += sep.trimEnd();
      lines.push(step);
    }
  }
  return { lines, size: MIN_SIZE };
}

// QR code as filled rects (one per run of dark modules in a row), with a quiet zone.
function qrShapes(url, x, y, side) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const m = side / (n + 4);
  const shapes = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c)) continue;
      let end = c;
      while (end + 1 < n && qr.isDark(r, end + 1)) end++;
      shapes.push({ type: 'rect', x: x + (c + 2) * m, y: y + side - (r + 3) * m, width: (end - c + 1) * m, height: m, fill: true, qr: true });
      c = end;
    }
  }
  return shapes;
}
