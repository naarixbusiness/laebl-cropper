# Review Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Print a funny review-request card with a cartoon and a platform-aware QR code directly under every label on the A4 sheet, in both the exported PDF and the on-screen preview.

**Architecture:** The card is a list of drawing primitives from one pure module, `src/review-card.js`. That module covers rects, SVG paths, text runs, QR modules and stars. Two small renderers draw the same list: pdf-lib for the export and canvas 2D for the preview, so print and preview can't drift apart. Layout gains `placeWithCard()`, which shrinks the label area, places the card right under the placed label, and centres the pair in the slot.

**Tech Stack:** Vite and vanilla JS. pdf-lib (`drawSvgPath`, Helvetica). The Helvetica widths come from `@pdf-lib/standard-fonts`, which pdf-lib already installs. `qrcode-generator` is a new dependency. Tests use vitest.

**Spec:** `docs/superpowers/specs/2026-11-20-review-card-design.md`

## Global Constraints
- **Colours:** pure black on white only, with no greys inside the card.
- **Text:** card text is ASCII only, because Helvetica is WinAnsi. Stars and emoji-like marks are drawn as shapes, never as glyphs.
- **Variants:** 18, each a `{ line, pose }` pair. There are 6 poses (`wink`, `grin`, `namaste`, `cool`, `thumbs`, `heart`). Every line asks for "ek accha review ya 5 star" (or close wording) and is original, not a quoted film dialogue. The same pool is used on every platform.
- **Variant choice:** random to the seller, but stable per label. `variantIndex = fnv1a(label.key) % 18`, so preview and print match and a re-export prints the same card.
- **URLs:**
  - Amazon with an ASIN: `https://www.amazon.in/review/create-review/?asin=<ASIN>`
  - Amazon without an ASIN: `https://www.amazon.in/gp/css/order-history`
  - Flipkart: `https://www.flipkart.com/account/orders`
  - Meesho: `https://www.meesho.com/`, because no public My Orders URL could be confirmed
  - Unknown platform: no QR.
- **Comic steps:** shown whenever the QR doesn't open the review page directly.
  - Flipkart / Amazon without ASIN: `1 Scan` · `2 Tap your order` · `3 Rate`
  - Meesho: `1 Scan` · `2 Profile > My Orders` · `3 Rate`
- **Card height:** `clamp(slot.height * 0.18, 44, 90)` pt, with a 3pt gap between label and card.
- **Setting:** `reviewCard` boolean in `label-cropper-settings`, default `true`. When it's `false`, `buildSheets` output is identical to today's.

## Review Focus
- A rotated label (sideways page or a 90° turn in the slot): the card must still sit under the label's *visual* box. Test this in Task 2.
- A long line with a narrow card (9 per page): the text must wrap to at most 3 lines and shrink the font, never overflow the card. Test this in Task 3.
- Amazon invoice rows with two different ASINs, or none: `asin` must be `null`, with the fallback URL and comic steps. Test this in Task 1.
- The rasterised path (`!label.vector`, encrypted PDFs) must also get a card. Test this in Task 4.
- The settings toggle off must give the same page content as before. Test this in Task 4 by comparing the drawn operator count, or the slot placement, against `placeInSlot`.

---

### Task 1: ASIN on labels

**Files:**
- Modify: `src/order-id.js`
- Modify: `src/detect.js`, the `detectLabels` loop
- Modify: `src/main.js`, the label object in `addFile` (around line 268)
- Test: `tests/order-id.test.js`

**Interfaces:**
- Produces: `findAsin(text: string): string | null`. It matches `/(?<![A-Z0-9])B0[A-Z0-9]{8}(?![A-Z0-9])/g` and returns the value only when exactly one distinct match is found. `detectLabels` entries gain `asin` (null when there's no text or the platform isn't amazon). Labels in `main.js` gain `asin: result.asin`.

- [ ] Step 1: Write the failing tests:
  - `findAsin('B0HMJH48N9 ( MOSQUITO-LAMP-01 )') === 'B0HMJH48N9'`
  - two different ASINs → `null`
  - the same ASIN twice → the ASIN
  - `'XB0HMJH48N9'` → `null`
  - `detectLabels` on the existing two-row Amazon fixture, with `B0AAAAAAA1` / `B0BBBBBBB2` in the row text → `['B0AAAAAAA1','B0BBBBBBB2']`
  - a meesho page → `asin === null`
- [ ] Step 2: `npx vitest run tests/order-id.test.js`. Expected: FAIL (`findAsin` is not exported).
- [ ] Step 3: Implement `findAsin` and wire `asin` through `detectLabels` (amazon platform + text only, using the same `rowText` band) and `main.js`. `NO_ID` gains `asin: null`.
- [ ] Step 4: `npm test`. Expected: all pass.
- [ ] Step 5: Commit `feat: read ASIN from Amazon invoice rows`.

### Task 2: Layout with a card

**Files:**
- Modify: `src/layout.js`
- Test: `tests/layout.test.js`

**Interfaces:**
- Produces: `placeWithCard(slot, contentWidth, contentHeight, pageRotation = 0) -> { label: <placeInSlot result>, card: { x, y, width, height } }`, in PDF points with the origin bottom-left.
  - Card height: `clamp(slot.height * 0.18, 44, 90)`. Gap: `CARD_GAP = 3`.
  - The label is placed with `placeInSlot` into `{ ...slot, height: slot.height - cardH - CARD_GAP }`.
  - Card width: the label's visual width, but at least `min(slot.width, 180)`. It's centred under the label.
  - The label and card together are centred vertically in the slot.
- Also exports `cardHeight(slot)`.

- [ ] Step 1: Write the failing tests for `computeSlots(4)[0]` with a 288×432 label:
  - the card's top edge equals the label's visual bottom minus 3
  - the card is inside the slot
  - the label's visual height is ≤ `slot.height - cardHeight(slot) - 3`
  - for `pageRotation 90`, the card is still directly under the visual box (`card.y + card.height + 3 ≈ label visual bottom`, with the visual box computed from `rotate`)
  - for `computeSlots(9)[0]`, card width ≥ 180 or equal to `slot.width`
- [ ] Step 2: `npx vitest run tests/layout.test.js`. Expected: FAIL.
- [ ] Step 3: Implement. Get the visual box from the `placeInSlot` result: width/height swap when `rotate % 180 !== 0`, and the box origin is per rotation, as in `placeInSlot`. Add a helper `visualBox(p)`, and export it for tests.
- [ ] Step 4: `npm test`. Expected: pass.
- [ ] Step 5: Commit `feat: layout slot with a review card under the label`.

### Task 3: The card itself

**Files:**
- Create: `src/review-card.js` (variants, poses, URL choice, card primitives)
- Create: `src/cartoons.js` (6 poses as SVG path data, in a 100×100 box)
- Test: `tests/review-card.test.js`
- Modify: `package.json` (`qrcode-generator`)

**Interfaces:**
- Produces:
  - `VARIANTS: { line: string, pose: string }[]`, 18 entries.
  - `variantFor(key: string): { line, pose }`
  - `reviewTarget(label: { platform, asin }) -> { url: string | null, steps: string[] | null }`
  - `cardShapes(label, box: { x, y, width, height }) -> Shape[]`, where `Shape` is one of:
    - `{ type: 'rect', x, y, width, height, stroke?: number, fill?: boolean }`
    - `{ type: 'path', d, x, y, scale, fill: boolean, stroke?: number }`, with SVG path data and y-down inside the path, drawn so that `(x, y)` is the top-left in PDF space, like pdf-lib `drawSvgPath`
    - `{ type: 'text', text, x, y, size, bold?: boolean }`, where `y` is the baseline in PDF space
    - `{ type: 'star', cx, cy, r }`
  - QR modules come out as `rect` with `fill: true`. Text widths use `Font.load(FontNames.Helvetica / HelveticaBold).widthOfTextAtSize`-equivalent widths from `@pdf-lib/standard-fonts`.
- **Card content, left to right:**
  - the cartoon (a square of the card's height minus padding)
  - the line, wrapped to ≤ 3 lines, with the font size stepping down from 11 to a minimum of 6, and 5 small stars under it
  - when a URL exists, a QR (a square of the card's height minus padding, error correction `M`), with the steps in 5pt text under or beside it

- [ ] Step 1: Write the failing tests:
  - `VARIANTS.length === 18`
  - every line is `/^[\x20-\x7E]+$/` and matches `/review/i`
  - every pose exists in `cartoons.js`
  - `variantFor('a') === variantFor('a')`
  - across 200 keys, at least 15 distinct variants are hit
  - `reviewTarget` returns the exact URLs from Global Constraints for amazon with and without an ASIN, flipkart, meesho and unknown (`url: null`)
  - `cardShapes` for a 9-per-page-sized box (180×48) with the longest line: every text shape's right edge ≤ box right, and every shape is inside the box
  - when a URL exists, there's at least 1 QR rect; for unknown, no QR rects (mark QR rects with `qr: true` for the test)
- [ ] Step 2: `npx vitest run tests/review-card.test.js`. Expected: FAIL.
- [ ] Step 3: `npm i qrcode-generator`. Write the 6 cartoon poses: a simple round-face character, with the expression and a hand gesture per pose, as one or two path strings each, in black fill and stroke. Write the 18 original Hinglish lines. Implement the functions.
- [ ] Step 4: `npm test`. Expected: pass.
- [ ] Step 5: Commit `feat: review card content, cartoons and QR`.

### Task 4: Draw it in the PDF, the preview and Settings

**Files:**
- Create: `src/card-render.js`, with `drawShapesPdf(page, shapes, fonts)` and `drawShapesCanvas(ctx, shapes, k, pageHeight)`
- Modify: `src/compose.js` (`buildSheets` option `reviewCard`)
- Modify: `src/preview.js` (`drawSheetPreview` option `reviewCard`, with labels carrying `platform`, `asin` and `key`)
- Modify: `src/main.js` (settings load, save and change, passing the option to both calls and the label fields to the preview)
- Modify: `index.html` (switch row `#review-card`: "Review card under labels", with `<small>` "Funny line + QR for reviews")
- Modify: `README.md` (a short section)
- Test: `tests/compose.test.js` (create if missing)

**Interfaces:**
- Consumes: `placeWithCard` and `visualBox` (Task 2), and `cardShapes` (Task 3).
- `buildSheets(labels, files, perPage, renderPng, { cutLines, reviewCard = false })`. Labels must carry `key`, `platform` and `asin`.

- [ ] Step 1: Write the failing tests:
  - build a sheet from `samples/meesho.pdf` (vector) with `reviewCard: true`: the output loads, and the page content stream contains the text `review` (decode with `PDFDocument.load` and check that the page operator list is longer than with `reviewCard: false`)
  - `reviewCard: false` → bytes equal to a build without the option, with `PDFDocument.create` creation dates mocked or set via `out.setCreationDate`/`setModificationDate` to a fixed date in the test
  - the raster path (`vector: false` with a tiny PNG `renderPng`) with `reviewCard: true` doesn't throw and is longer than without
- [ ] Step 2: `npx vitest run tests/compose.test.js`. Expected: FAIL.
- [ ] Step 3: Implement the renderers and wire `compose.js` and `preview.js` to use `placeWithCard` when `reviewCard` is set, else the current `placeInSlot`. Add the settings switch in `main.js` and `index.html`, re-rendering the preview on change.
- [ ] Step 4: `npm test && npm run build`. Expected: pass, and the build succeeds.
- [ ] Step 5: Use Playwright (scratchpad `pw/`) to load `samples/amazon.pdf`, `samples/flipkart.pdf` and `samples/meesho.pdf`, screenshot the preview, download the PDF and render page 1 to PNG with `pdftoppm`. Check by eye that the card sits under each label, the QR is crisp, and the text fits. Decode one Amazon QR (zxing in node, or `zbarimg` if present) and check the URL contains `asin=B0HMJH48N9`.
- [ ] Step 6: Commit `feat: print review card under labels (PDF + preview + setting)`.
