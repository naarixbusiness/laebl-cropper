# Review card under every shipping label

## Intent
The seller wants more good reviews on Amazon, Flipkart and Meesho. Under every printed
shipping label, the app adds a small card. The card has a funny, filmy-style line asking
for "ek accha review ya 5 star", a cartoon, and a QR code that takes the customer as
close to the review screen as the platform allows. The card is part of the label, so
it goes on the box with it. It must need **no work per order** and no per-product setup.

## Goals
- A card printed directly below each label, in the same sheet slot.
- **Amazon:** the QR opens the product's "write a review" page. The ASIN is read
  automatically from the invoice text on the label's row (e.g. `B0HMJH48N9`).
- **Flipkart / Meesho:** there's no public per-product review link, so the QR opens the
  app's **My Orders** page. Next to it, a 3-step mini comic: ① Scan → ② tap your order →
  ③ Rate ⭐.
- **Unknown platform or no ASIN found:** no QR. The card shows only the line and the cartoon.
- 15–20 different card variants, picked **at random** for each label, from one pool shared by
  all platforms. Each variant pairs a Hinglish filmy-style dialogue with a matching cartoon
  pose or expression (about 6 poses drawn once and reused). The lines include asking for
  "ek accha review ya 5 star" (the seller's decision; they've been told about the platform
  policy risk). Only the QR and comic steps change by platform.
- An on/off switch in Settings ("Review card under labels"), remembered like the other
  settings.

## Non-goals
- No per-SKU or product-link settings, and no server or redirect page.
- No editing of lines in the UI (they live in the code for now).
- No WhatsApp or support QR.

## Anti-goals
- The label's barcode must not become unscannable. The label shrinks only as much as the
  card needs.
- No real movie stills, actor faces or verbatim copyrighted dialogue. The cartoon is our
  own drawing, and the lines are original, written in a filmy style.
- Nothing changes when the switch is off: output is byte-for-byte the current layout.

## Constraints
- Output is built with pdf-lib (`src/compose.js`). Labels are vector-embedded pages placed
  in slots from `src/layout.js`. The card is drawn in vector too (text, shapes, QR modules)
  so it prints sharp.
- The labels are black-and-white thermal or laser prints, so the card is pure black on
  white with no greys.
- The QR needs a small generator library (e.g. `qrcode-generator`) that runs fully offline.
- Detection already has the row text (`rowText` in `src/detect.js`). The ASIN is taken
  from there and stored on the label like `orderId`.

## Approaches
1. **Chosen: platform-aware card.** Amazon gets a direct review QR. Flipkart and Meesho
   get a My Orders QR plus a 3-step comic. There's no setup and no per-order effort.
2. Flipkart / Meesho with the comic only and no QR. Rejected: the customer has to find
   the app on their own, so fewer people would review.
3. Our own redirect web page. Rejected: it needs a server and costs money, and gives no
   gain over approach 1.

## Layout
- Each slot is split into the label area on top and a card strip at the bottom, about
  18% of the slot height. The label is fitted into the label area exactly as today
  (`placeInSlot`).
- The card strip, left to right:
  - the cartoon
  - the dialogue line (auto-sized to fit, up to 3 lines)
  - the QR, with the comic steps under it for Flipkart / Meesho
- A thin border around the card. The card sits inside the same cut lines as its label.

## Left to the builder
- The exact URLs. Amazon: `https://www.amazon.in/review/create-review?asin=<ASIN>`.
  Flipkart: `https://www.flipkart.com/account/orders`. Meesho: the My Orders URL, to be
  confirmed. Each must be checked to open the app on a phone before shipping.
- The cartoon design (simple vector character) and the final list of lines.
- How the on-screen preview shows the card. The preview should show it so the seller
  sees what prints.

## Update (after review): shop drawing instead of a cartoon
The seller dropped the cartoon. Each card now shows one small **shop front** drawing
(`src/shop-art.js`): an awning, a sign with three stars, a window with parcels, and a door.
It's black line art with no filled areas, and the same drawing is on every card. The 18
lines still rotate per label.
