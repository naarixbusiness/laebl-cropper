import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from 'pdf-lib';
import pako from 'pako';
import { describe, expect, it } from 'vitest';
import { buildSheets } from '../src/compose.js';

// A stand-in label page (samples/ is git-ignored, so tests make their own PDF).
async function sourcePdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  page.drawRectangle({ x: 40, y: 450, width: 280, height: 360, borderWidth: 2 });
  page.drawText('SHIP TO: TEST CUSTOMER', { x: 60, y: 760, size: 14, font: await doc.embedFont(StandardFonts.Helvetica) });
  return doc.save();
}
const source = await sourcePdf();
// 1 x 1 black PNG
const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);
const hex = (s) => [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase();

// Decoded content of the first sheet's content streams.
async function sheetContent(bytes) {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(0);
  const contents = page.node.Contents();
  const refs = contents.asArray ? contents.asArray() : [contents];
  let out = '';
  for (const ref of refs) {
    const stream = doc.context.lookup(ref);
    const raw = stream instanceof PDFRawStream ? stream.contents : stream.getContents();
    const filter = stream.dict.get(PDFName.of('Filter'));
    const data = filter ? pako.inflate(raw) : raw;
    out += Buffer.from(data).toString('latin1');
  }
  return out;
}

async function build(options, vector = true, label = {}) {
  const page = (await PDFDocument.load(source)).getPage(0);
  const { width, height } = page.getSize();
  const labels = [0, 1].map((i) => ({
    key: `f:0:${i}`,
    platform: 'flipkart',
    asin: null,
    fileId: 'f',
    pageIndex: 0,
    pdfBox: { left: 0, bottom: height / 2, right: width, top: height },
    rotation: 0,
    vector,
    ...label,
  }));
  return buildSheets(labels, new Map([['f', source]]), 4, async () => PNG, options);
}

describe('buildSheets with the review card', () => {
  it('leaves the sheet exactly as before when the card is off', async () => {
    const before = await sheetContent(await build({ cutLines: true }));
    expect(await sheetContent(await build({ cutLines: true, reviewCard: false }))).toBe(before);
    expect(before).not.toContain(hex('review'));
  });

  it('prints the card text and QR under vector labels', async () => {
    const off = await sheetContent(await build({ reviewCard: false }));
    const on = await sheetContent(await build({ reviewCard: true }));
    expect(on).toContain(hex('review'));
    expect(on).toContain(hex('Tap your order'));
    expect(on.length).toBeGreaterThan(off.length + 2000);
    expect(on).toMatch(/\b1 1 1 rg\b/); // shop parts painted white over the lines behind them
  });

  it('prints the card under rasterised labels too', async () => {
    const on = await sheetContent(await build({ reviewCard: true }, false));
    expect(on).toContain(hex('review'));
  });

  it('prints no QR steps for an Amazon label with a known product', async () => {
    const on = await sheetContent(await build({ reviewCard: true }, true, { platform: 'amazon', asin: 'B0HMJH48N9' }));
    expect(on).toContain(hex('review'));
    expect(on).not.toContain(hex('Tap your order'));
  });
});
