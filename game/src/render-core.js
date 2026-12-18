// Low-level drawing helpers shared by every renderer: canvas fit, rounded rects, text with a
// 12px floor, pills, cards, meters and money formatting. One job: put ink on the 1024x640 sheet.
import { VIEW, FONT, MONO, SERIF, PALETTE } from './config.js';

export const MIN_TEXT = 12;

export function fitCanvas(canvas, dpr = 1) {
  const ratio = Math.max(0.25, Math.min(4, dpr || 1));
  const w = Math.round(VIEW.width * ratio);
  const h = Math.round(VIEW.height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return ratio;
}

export function beginSheet(ctx, canvas) {
  const scale = canvas.width / VIEW.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

export function rr(ctx, x, y, w, h, r = 6) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

export function fillRR(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
  rr(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function fontStr(size, weight = 600, mono = false, serif = false) {
  const s = Math.max(MIN_TEXT, Math.round(size));
  return `${weight} ${s}px ${serif ? SERIF : mono ? MONO : FONT}`;
}

export function text(ctx, str, x, y, opts = {}) {
  const size = Math.max(MIN_TEXT, opts.size || 13);
  ctx.font = fontStr(size, opts.weight ?? 600, opts.mono, opts.serif);
  ctx.fillStyle = opts.color || PALETTE.text;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'alphabetic';
  if (opts.alpha !== undefined) {
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * opts.alpha;
    ctx.fillText(String(str), x, y);
    ctx.globalAlpha = prev;
  } else {
    ctx.fillText(String(str), x, y);
  }
  return ctx.measureText(String(str)).width;
}

export function measure(ctx, str, size, weight = 600, mono = false, serif = false) {
  ctx.font = fontStr(size, weight, mono, serif);
  return ctx.measureText(String(str)).width;
}

export function wrapText(ctx, str, maxWidth, size, weight = 600, mono = false, serif = false) {
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (measure(ctx, test, size, weight, mono, serif) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function money(n) {
  const v = Math.round(Number(n) || 0);
  const neg = v < 0;
  const s = Math.abs(v).toLocaleString('en-US');
  return `${neg ? '-' : ''}$${s}`;
}

export function secs(n) {
  return `${(Math.round((Number(n) || 0) * 10) / 10).toFixed(1)}s`;
}

export function pill(ctx, label, x, y, opts = {}) {
  const size = Math.max(MIN_TEXT, opts.size || 12);
  const weight = opts.weight ?? 700;
  const padX = opts.padX ?? 8;
  const h = opts.h ?? 22;
  const w = opts.w ?? Math.ceil(measure(ctx, label, size, weight, opts.mono) + padX * 2);
  fillRR(ctx, x, y, w, h, opts.r ?? h / 2, opts.fill || PALETTE.card, opts.stroke || PALETTE.cardLine, opts.lineWidth ?? 1);
  text(ctx, label, x + w / 2, y + h / 2 + (opts.dy ?? 0.5), {
    size,
    weight,
    mono: opts.mono,
    color: opts.color || PALETTE.text,
    align: 'center',
    baseline: 'middle',
  });
  return w;
}

export function card(ctx, x, y, w, h, opts = {}) {
  fillRR(ctx, x, y, w, h, opts.r ?? 10, opts.fill || PALETTE.card, opts.stroke || PALETTE.cardLine, opts.lineWidth ?? 1);
}

export function meter(ctx, x, y, w, h, frac, opts = {}) {
  const f = Math.max(0, Math.min(1, frac));
  fillRR(ctx, x, y, w, h, h / 2, opts.back || '#0c1022', null);
  if (f > 0.001) {
    const fw = Math.max(h, w * f);
    fillRR(ctx, x, y, Math.min(w, fw), h, h / 2, opts.fill || PALETTE.amber, null);
  }
  if (opts.marker !== undefined) {
    const mx = x + w * Math.max(0, Math.min(1, opts.marker));
    ctx.fillStyle = opts.markerColor || PALETTE.text;
    ctx.fillRect(mx - 1, y - 2, 2, h + 4);
  }
}

export function panel(ctx, rect, fill, stroke) {
  fillRR(ctx, rect.x, rect.y, rect.w, rect.h, 0, fill, stroke || null, 1);
}

export function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function hexA(hex, alpha) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
