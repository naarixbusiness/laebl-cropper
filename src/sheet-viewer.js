// Full-screen view of the real print PDF, sheet by sheet, so it can be checked on a
// phone without downloading it. Zoom with − / + (or double-tap); nothing is marked printed.
import { closePdf, openPdf, releaseCanvas, renderPage } from './pdf-read.js';

const RENDER_SCALE = 3; // A4 at ~216 dpi: sharp at 3x zoom on a phone
const ZOOMS = [1, 1.5, 2, 3];
const A4_RATIO = 595.28 / 841.89;

// bytes: the PDF exactly as Download would save it. start: sheet to open on (0-based).
export async function showSheetViewer(bytes, start = 0) {
  const doc = await openPdf(bytes);
  let index = Math.min(start, doc.numPages - 1);
  let zoom = 0;
  let rendering = Promise.resolve();

  const viewer = document.createElement('div');
  viewer.className = 'sheet-viewer';
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-label', 'Print preview');
  viewer.innerHTML = `
    <div class="viewer-bar">
      <button class="icon-btn js-close" aria-label="Close">✕</button>
      <div class="pager">
        <button class="icon-btn js-prev" aria-label="Previous sheet">‹</button>
        <span class="js-index"></span>
        <button class="icon-btn js-next" aria-label="Next sheet">›</button>
      </div>
      <div class="pager">
        <button class="icon-btn js-out" aria-label="Zoom out">−</button>
        <button class="icon-btn js-in" aria-label="Zoom in">+</button>
      </div>
    </div>
    <div class="viewer-scroll"><div class="viewer-page"></div></div>`;
  const $ = (s) => viewer.querySelector(s);
  const scroll = $('.viewer-scroll');
  const holder = $('.viewer-page');

  const update = () => {
    $('.js-index').textContent = `${index + 1} / ${doc.numPages}`;
    $('.js-prev').disabled = index === 0;
    $('.js-next').disabled = index >= doc.numPages - 1;
    $('.js-out').disabled = zoom === 0;
    $('.js-in').disabled = zoom === ZOOMS.length - 1;
    // Zoom 1 shows the whole sheet: as wide as the screen, or as tall on wide screens.
    const fit = Math.min(scroll.clientWidth - 20, (scroll.clientHeight - 20) * A4_RATIO);
    holder.style.width = `${Math.max(100, fit) * ZOOMS[zoom]}px`;
  };

  const show = (i) => {
    index = i;
    update();
    rendering = rendering.then(async () => {
      if (index !== i) return; // a newer page was asked for meanwhile
      const canvas = await renderPage(await doc.getPage(i + 1), RENDER_SCALE);
      if (index !== i) return;
      canvas.className = 'viewer-sheet';
      const old = holder.querySelector('canvas');
      holder.replaceChildren(canvas);
      if (old) releaseCanvas(old); // each sheet is a ~18 MB canvas
      scroll.scrollTo(0, 0);
    });
  };

  const setZoom = (z, focus) => {
    const old = ZOOMS[zoom];
    zoom = Math.max(0, Math.min(ZOOMS.length - 1, z));
    // Keep the tapped point (or the centre) where it was.
    const fx = focus?.x ?? scroll.clientWidth / 2;
    const fy = focus?.y ?? scroll.clientHeight / 2;
    const px = (scroll.scrollLeft + fx) / old;
    const py = (scroll.scrollTop + fy) / old;
    update();
    scroll.scrollTo(px * ZOOMS[zoom] - fx, py * ZOOMS[zoom] - fy);
  };

  const close = () => {
    viewer.remove();
    window.removeEventListener('resize', update);
    document.removeEventListener('keydown', onKey);
    rendering.finally(() => {
      for (const c of holder.querySelectorAll('canvas')) releaseCanvas(c);
      closePdf(doc);
    });
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft' && index > 0) show(index - 1);
    if (e.key === 'ArrowRight' && index < doc.numPages - 1) show(index + 1);
  };

  $('.js-close').addEventListener('click', close);
  $('.js-prev').addEventListener('click', () => show(index - 1));
  $('.js-next').addEventListener('click', () => show(index + 1));
  $('.js-in').addEventListener('click', () => setZoom(zoom + 1));
  $('.js-out').addEventListener('click', () => setZoom(zoom - 1));
  holder.addEventListener('dblclick', (e) => {
    const r = scroll.getBoundingClientRect();
    setZoom(zoom === 0 ? 2 : 0, { x: e.clientX - r.left, y: e.clientY - r.top });
  });
  document.addEventListener('keydown', onKey);

  document.body.append(viewer);
  window.addEventListener('resize', update);
  show(index);
}
