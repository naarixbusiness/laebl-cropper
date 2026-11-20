// Draws review-card shapes (see review-card.js) onto a pdf-lib page or a canvas.
import { LineCapStyle, rgb } from 'pdf-lib';

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);
// Shape fill: true = black, 'white' = white (paints over the lines behind it).
const fillOf = (s) => (s.fill === 'white' ? WHITE : BLACK);

// fonts: { regular, bold } embedded pdf-lib fonts (Helvetica).
export function drawShapesPdf(page, shapes, fonts) {
  for (const s of shapes) {
    if (s.type === 'rect') {
      page.drawRectangle({
        x: s.x,
        y: s.y,
        width: s.width,
        height: s.height,
        ...(s.fill ? { color: BLACK } : {}),
        ...(s.stroke ? { borderColor: BLACK, borderWidth: s.stroke } : {}),
      });
    } else if (s.type === 'path') {
      page.drawSvgPath(s.d, {
        x: s.x,
        y: s.y,
        scale: s.size / 100,
        ...(s.fill ? { color: fillOf(s) } : {}),
        ...(s.stroke ? { borderColor: BLACK, borderWidth: s.stroke, borderLineCap: LineCapStyle.Round } : {}),
      });
    } else if (s.type === 'text') {
      page.drawText(s.text, { x: s.x, y: s.y, size: s.size, font: s.bold ? fonts.bold : fonts.regular, color: BLACK });
    }
  }
}

// k: canvas pixels per PDF point; pageHeight: sheet height in points (PDF y is up, canvas y is down).
export function drawShapesCanvas(ctx, shapes, k, pageHeight) {
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  for (const s of shapes) {
    if (s.type === 'rect') {
      const args = [s.x * k, (pageHeight - s.y - s.height) * k, s.width * k, s.height * k];
      if (s.fill) ctx.fillRect(...args);
      if (s.stroke) {
        ctx.lineWidth = s.stroke * k;
        ctx.strokeRect(...args);
      }
    } else if (s.type === 'path') {
      ctx.save();
      ctx.translate(s.x * k, (pageHeight - s.y) * k);
      ctx.scale((s.size / 100) * k, (s.size / 100) * k);
      const path = new Path2D(s.d);
      if (s.fill) {
        ctx.fillStyle = s.fill === 'white' ? '#fff' : '#000';
        ctx.fill(path);
      }
      if (s.stroke) {
        ctx.lineWidth = s.stroke;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(path);
      }
      ctx.restore();
    } else if (s.type === 'text') {
      ctx.font = `${s.bold ? 'bold ' : ''}${s.size * k}px Helvetica, Arial, sans-serif`;
      ctx.fillText(s.text, s.x * k, (pageHeight - s.y) * k);
    }
  }
  ctx.restore();
}
