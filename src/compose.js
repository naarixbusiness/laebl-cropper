import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { drawShapesPdf } from './card-render.js';
import { A4, chunk, computeCutLines, computeSlots, fillsLabel, placeInSlot, placeWithCard } from './layout.js';
import { cardShapes } from './review-card.js';

// Can pdf-lib copy pages out of this PDF? Encrypted PDFs (common for marketplace
// labels, owner-password only) can't be decoded by pdf-lib; those get rasterised.
export async function canEmbedVector(bytes) {
  try {
    await PDFDocument.load(bytes);
    return true;
  } catch {
    return false;
  }
}

// labels: [{ key, platform, asin, fileId, pageIndex, pdfBox: { left, bottom, right, top }, rotation, vector }]
// files: Map fileId -> Uint8Array (original PDF bytes)
// renderPng(label): PNG bytes of the cropped label, upright — used when !label.vector.
// reviewCard: print a review card (line, shop drawing, QR) directly under each label.
export async function buildSheets(labels, files, perPage, renderPng, { cutLines: withCutLines = true, reviewCard = false } = {}) {
  const out = await PDFDocument.create();
  const sources = new Map();
  const sourceFor = async (fileId) => {
    if (!sources.has(fileId)) sources.set(fileId, await PDFDocument.load(files.get(fileId)));
    return sources.get(fileId);
  };

  const slots = computeSlots(perPage);
  const cutLines = withCutLines ? computeCutLines(perPage) : [];
  const fonts = reviewCard
    ? { regular: await out.embedFont(StandardFonts.Helvetica), bold: await out.embedFont(StandardFonts.HelveticaBold) }
    : null;
  // Where a label goes in its slot, plus its card when cards are on.
  const place = (slot, w, h, rotation, platform) =>
    reviewCard
      ? placeWithCard(slot, w, h, rotation)
      : { label: placeInSlot(slot, w, h, rotation, { fill: fillsLabel(perPage, platform) }), card: null };

  for (const sheetLabels of chunk(labels, perPage)) {
    const sheet = out.addPage([A4.width, A4.height]);
    for (const line of cutLines) {
      sheet.drawLine({
        start: { x: line.x1, y: line.y1 },
        end: { x: line.x2, y: line.y2 },
        thickness: 0.5,
        color: rgb(0.7, 0.7, 0.7),
        dashArray: [4, 4],
      });
    }
    for (const [i, label] of sheetLabels.entries()) {
      const box = label.pdfBox;
      if (label.vector) {
        const src = await sourceFor(label.fileId);
        const embedded = await out.embedPage(src.getPage(label.pageIndex), box);
        const { label: p, card } = place(slots[i], box.right - box.left, box.top - box.bottom, label.rotation, label.platform);
        sheet.drawPage(embedded, { x: p.x, y: p.y, width: p.width, height: p.height, rotate: degrees(p.rotate) });
        if (card) drawShapesPdf(sheet, cardShapes(label, card), fonts);
      } else {
        const image = await out.embedPng(await renderPng(label));
        const { label: p, card } = place(slots[i], image.width, image.height, 0, label.platform);
        sheet.drawImage(image, { x: p.x, y: p.y, width: p.width, height: p.height, rotate: degrees(p.rotate) });
        if (card) drawShapesPdf(sheet, cardShapes(label, card), fonts);
      }
    }
  }
  return out.save();
}
