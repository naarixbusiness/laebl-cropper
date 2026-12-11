# Label Cropper

Turns Meesho / Flipkart / Amazon shipping-label PDFs into print-ready A4 sheets: crops just the label (invoices are dropped) and lays out 1–16 labels per page. Everything runs in the browser — no file is ever uploaded.

```bash
npm install
npm run dev       # local development
npm test          # unit tests
npm run build     # builds dist/ — this is what gets hosted
```

## The two daily print formats (exact, 7 Dec 2026)

These two settings are laid out exactly like the shop's `labels/tools/mixed_sheet.py` sheets (same cell size, gaps and edges, checked against real PDFs):

| Labels per page | For | Grid | Cell | Edge | Gap | Label |
|---|---|---|---|---|---|---|
| **12** | Meesho | 4 across × 3 down | 51.1 × 96.4 mm | 1.8 mm | 0.7 mm across, 2.1 mm down | turned 90° and stretched to fill the cell (no blank top / bottom); dotted cut lines only in the 2.1 mm gaps |
| **9** | Amazon (big labels) | 3 × 3 | 67.6 × 96.7 mm | 1.8 mm | 1.8 mm both ways | fitted in the cell without stretching (65 × 97 mm for a 4×6 label); dotted cut lines in both gaps |

On a 12-per-page sheet only Meesho labels are stretched; Amazon / Flipkart labels on the same sheet keep their shape. The review card is not available at 9 and 12 (the label fills the whole cell); it works up to 8 per page. Test-scan one printed AWB barcode of a stretched Meesho sheet before real use.

## Sort by SKU (11 Dec 2026)

Print settings → **Sort by SKU** (on by default). The labels of the product with the most orders come first, then the product with fewer, and so on, **all three platforms counted together** (same SKU text = same product). So the few labels of another product sit together at the end instead of being lost between 100-200 labels of the main one.

- SKU is read from the label text: Meesho (*Product Details → SKU*), Flipkart (*SKU ID | Description*), Amazon (the code in brackets after the ASIN on the invoice row, e.g. `B0HSP697QK ( NX-SILSOCK-01 )`). With several products in one order the first row counts. Labels that are only an image (no text) have no SKU and go last.
- Equal counts: by SKU name A to Z. Inside one SKU the labels keep the order they were loaded in. Only the labels that go into the PDF are counted (skipped, duplicate and already-printed ones are not).
- **Group the same product together** (second switch, on by default): all SKUs of one product sit together; product = SKU without its last `-number` (`NX-MRP-879` + `NX-MRP-945` = `NX-MRP`, `NX-PEEL2-05` = another product, `-FK-` is dropped so Flipkart `NX-FK-SILSOCK-01` and Amazon `NX-SILSOCK-01` are one product). Products with the most labels first, inside a product the SKU with the most labels first. Off = strict per-SKU order. A line under the switches says `✓ Check: all N labels have a SKU`, or in red lists the labels whose SKU could not be read (they go last and their card says **SKU not found**). Codes of one product that do not follow the pattern: `PRODUCT_ALIAS` in `src/sku.js`.
- Under the switch the app lists `NX-MRP-421 ×153 (sheets 1-13) · NX-SILSOCK-01 ×8 (sheet 13)`; every label card shows its SKU. The preview and the downloaded PDF use the same order. Switch it off to get the load order back.

## Using it on a phone (with WhatsApp sharing)

Sharing from WhatsApp needs the app on an **HTTPS** site (this repo deploys to Netlify via `netlify.toml`). Then:

1. Open the site in Chrome on the phone → **Install app** (or menu → *Add to Home screen*).
2. In WhatsApp, long-press a label PDF → **Share** → **Label Cropper**.
3. The app opens and adds the PDF to the labels you already have. Sharing the same file twice does not duplicate it.

The share target works on Android Chrome only. iPhone (Safari, Chrome and home-screen apps all run on WebKit) never lets a web page receive a copied PDF file — only images — so on iPhone:

- **With a Shortcut (one-time setup):** in the Shortcuts app create *Label Cropper* → *Show in Share Sheet* (receive **PDFs**) → **Base64 Encode** (Line Breaks: None) → **Combine Text** (New Lines) → **Copy to Clipboard**. Then WhatsApp → PDF → **Share** → **Label Cropper**, open the app → **Paste PDF**. The app decodes the text back into the original PDF. The full steps are in the app under *How to send PDFs here?*.
- **Without setup:** WhatsApp → **Share** → **Save to Files**, then **Select label PDFs** → *Recents*.

On a computer, Ctrl+V / ⌘V of a copied PDF file (or of base64 PDF text) anywhere on the page works too.

Labels are saved in the browser's storage on the device, so they survive closing the app. **Clear everything** removes them.

The platform filter (All / Amazon / Meesho / Flipkart) also decides what is previewed and downloaded.

## Order IDs: duplicates and print history

Each label's order ID is read from the PDF (Meesho sub-order `…_1`, Flipkart `OD…` + AWB, Amazon order number from the invoice beside the label) and shown on its card.

- **Duplicates** — the same order loaded twice (in one PDF or across PDFs) is printed once; later copies are tagged *Duplicate*.
- **Print history** — every Download/Share saves the included orders as printed. When they turn up again they're tagged *Printed · date*. *Include already printed labels* (Print settings) decides whether they go into the PDF; to reprint one torn label, just switch that card on. **Clear history** forgets them all.
- Label **images** (PNG / JPG, with or without a file extension — e.g. Amazon Seller app labels) and PDFs that only wrap such an image have no text to read. For those the **AWB barcode** is read instead (shown as *AWB …*), so duplicates and print history work the same way. The platform comes from the file itself (PDF creator *AmazonSeller*, PNG made by Labelary); when it can't be told — e.g. an image re-encoded by copy-paste — the card's *Platform?* badge lets you pick it.
- A label whose order ID can't be read with certainty shows *No order ID found* and is never merged or marked printed.

History is stored on the device only (each browser / installed app has its own).

## Review card under each label

With *Review card under labels* on (Print settings, on by default), every label gets a small card directly under it, on the same sheet:

- **The line:** one of 18 filmy-style Hinglish lines asking for a review, next to a small shop drawing. The pick looks random but is fixed per label, so the preview shows exactly what prints.
- **The QR:** what it opens depends on the platform:
  - **Amazon:** the product's *write a review* page, when the ASIN is on the invoice.
  - **Amazon without an ASIN, Flipkart, Meesho:** the app's orders (Meesho: the app), with the taps printed next to it.
  - **Unknown platforms:** no QR.
- **Space:** the card takes about 18% of each slot, so labels print a little smaller. Switch it off to get the old layout back exactly.

Keep real label PDFs in `samples/` — that folder is git-ignored.
