import { describe, expect, it } from 'vitest';
import { VARIANTS, cardShapes, reviewTarget, textWidth, variantFor } from '../src/review-card.js';

describe('variants', () => {
  it('has 18 ASCII lines asking for a review', () => {
    expect(VARIANTS).toHaveLength(18);
    for (const v of VARIANTS) {
      expect(v.line).toMatch(/^[\x20-\x7E]+$/);
      expect(v.line).toMatch(/review/i);
    }
    expect(new Set(VARIANTS.map((v) => v.line)).size).toBe(18);
  });

  it('picks a stable but spread-out variant per label', () => {
    expect(variantFor('file1:0:0')).toBe(variantFor('file1:0:0'));
    const hit = new Set(Array.from({ length: 200 }, (_, i) => variantFor(`f${i}:${i % 7}:0`)));
    expect(hit.size).toBeGreaterThanOrEqual(15);
    for (let i = 0; i < 2000; i++) expect(VARIANTS).toContain(variantFor(`key-${i}`));
  });
});

describe('reviewTarget', () => {
  it('opens the review page when the Amazon product is known, else the orders page with steps', () => {
    expect(reviewTarget({ platform: 'amazon', asin: 'B0HMJH48N9' })).toEqual({
      url: 'https://www.amazon.in/review/create-review/?asin=B0HMJH48N9',
      steps: null,
    });
    expect(reviewTarget({ platform: 'amazon', asin: null })).toEqual({
      url: 'https://www.amazon.in/gp/css/order-history',
      steps: ['1 Scan', '2 Tap your order', '3 Rate'],
    });
    expect(reviewTarget({ platform: 'flipkart' })).toEqual({
      url: 'https://www.flipkart.com/account/orders',
      steps: ['1 Scan', '2 Tap your order', '3 Rate'],
    });
    expect(reviewTarget({ platform: 'meesho' })).toEqual({
      url: 'https://www.meesho.com/',
      steps: ['1 Scan', '2 Profile > Orders', '3 Rate'],
    });
    expect(reviewTarget({ platform: 'unknown' })).toEqual({ url: null, steps: null });
  });
});

describe('cardShapes', () => {
  const longest = [...VARIANTS].sort((a, b) => b.line.length - a.line.length)[0];
  const keyFor = (variant) => {
    for (let i = 0; i < 5000; i++) if (variantFor(`k${i}`) === variant) return `k${i}`;
    throw new Error('no key');
  };
  const box = { x: 20, y: 30, width: 180, height: 48 };

  const bounds = (s) => {
    if (s.type === 'text') return { x: s.x, y: s.y - s.size * 0.25, w: textWidth(s.text, s.size, s.bold), h: s.size };
    if (s.type === 'rect') return { x: s.x, y: s.y, w: s.width, h: s.height };
    return { x: s.x, y: s.y - s.size, w: s.size, h: s.size }; // path: (x, y) is its top-left, size = drawn side
  };

  it.each(['amazon', 'flipkart', 'meesho', 'unknown'])('keeps everything inside a small card (%s)', (platform) => {
    const shapes = cardShapes({ key: keyFor(longest), platform, asin: null }, box);
    const texts = shapes.filter((s) => s.type === 'text');
    expect(texts.length).toBeGreaterThan(0);
    for (const s of shapes) {
      const b = bounds(s);
      expect(b.x).toBeGreaterThanOrEqual(box.x - 0.01);
      expect(b.x + b.w).toBeLessThanOrEqual(box.x + box.width + 0.01);
      expect(b.y).toBeGreaterThanOrEqual(box.y - 0.01);
      expect(b.y + b.h).toBeLessThanOrEqual(box.y + box.height + 0.01);
    }
    for (const t of texts) expect(t.size).toBeGreaterThanOrEqual(5);
  });

  it('draws a QR only when there is somewhere to send the customer', () => {
    const qr = (platform) => cardShapes({ key: 'a', platform, asin: 'B0HMJH48N9' }, box).filter((s) => s.qr).length;
    expect(qr('amazon')).toBeGreaterThan(20);
    expect(qr('meesho')).toBeGreaterThan(20);
    expect(qr('unknown')).toBe(0);
  });

  it('shows the line text and, without a direct review page, the steps', () => {
    const text = (l) => cardShapes(l, { ...box, width: 260, height: 72 }).filter((s) => s.type === 'text').map((s) => s.text).join(' ');
    expect(text({ key: 'a', platform: 'flipkart' })).toContain('Tap your order');
    expect(text({ key: 'a', platform: 'amazon', asin: 'B0HMJH48N9' })).not.toContain('Tap your order');
    expect(text({ key: 'a', platform: 'amazon', asin: 'B0HMJH48N9' }).replace(/\s+/g, ' ')).toContain(variantFor('a').line.split(' ')[0]);
  });
});

describe('readable cards on a 4-per-page sheet', () => {
  it('keeps the shop drawing and text of at least 8pt on every platform', () => {
    const box = { x: 0, y: 0, width: 284, height: 73 };
    for (let i = 0; i < 60; i++) {
      for (const platform of ['flipkart', 'meesho', 'amazon']) {
        const shapes = cardShapes({ key: `k${i}`, platform, asin: null }, box);
        expect(shapes.filter((s) => s.type === 'path').length).toBeGreaterThan(5); // shop drawing + stars
        const line = shapes.find((s) => s.type === 'text' && !s.bold);
        expect(line.size).toBeGreaterThanOrEqual(8);
      }
    }
  });
});

describe('order steps', () => {
  const stepLines = (platform, box, key) =>
    cardShapes({ key, platform, asin: null }, box).filter((s) => s.type === 'text' && s.bold).map((s) => s.text);

  it('fit on one line on a 4-per-page card', () => {
    const box = { x: 0, y: 0, width: 284, height: 73 };
    for (let i = 0; i < 40; i++) {
      for (const platform of ['amazon', 'flipkart', 'meesho']) expect(stepLines(platform, box, `k${i}`)).toHaveLength(1);
    }
  });

  it('never split a step across lines, even on the smallest card', () => {
    const box = { x: 0, y: 0, width: 180, height: 44 };
    for (let i = 0; i < 40; i++) {
      for (const platform of ['flipkart', 'meesho']) {
        const { steps } = reviewTarget({ platform });
        const lines = stepLines(platform, box, `k${i}`);
        expect(lines.join(' > ')).toBe(steps.join(' > '));
        for (const l of lines) expect(l).toMatch(/^\d /); // every line starts at a step
      }
    }
  });
});

describe('review steps never break across lines', () => {
  it.each(['amazon', 'flipkart', 'meesho'])('keeps the taps on one line for every labels-per-page (%s)', async (platform) => {
    const { computeSlots, cardHeight } = await import('../src/layout.js');
    for (const per of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const slot = computeSlots(per)[0];
      const box = { x: slot.x, y: slot.y, width: slot.width, height: cardHeight(slot) };
      for (let k = 0; k < 120; k++) {
        const steps = cardShapes({ key: `k${k}`, platform, asin: null }, box).filter((s) => s.type === 'text' && s.bold);
        expect(steps, `${platform} ${per}-up`).toHaveLength(1);
      }
    }
  });
});
