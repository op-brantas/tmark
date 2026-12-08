const STORAGE_KEY = 'bbws_watermark_state_v5'; // v5: default tema Progres Kerja
export const DEFAULT_LOGO_SRC = 'assets/img/logo-bbws.svg';
export const FOOTER_TEXT = 'Waktu & GPS dicatat otomatis oleh perangkat';
const PROG = { '0': ['#FF453A', '#FFFFFF'], '50': ['#FF9F0A', '#0F172A'], '100': ['#30D158', '#0F172A'] };

// wf = lebar maksimum blok relatif terhadap lebar foto [portrait, landscape]
export const WATERMARK_TEMPLATES = {
  1: { id: 1, key: 'timemark', name: 'Jam Besar', accent: '#FACC15', locked: ['showTime'], wf: [0.88, 0.58] },
  2: { id: 2, key: 'tugas', name: 'Tugas Lapangan', accent: '#0A84FF', locked: [], wf: [0.88, 0.58] },
  3: { id: 3, key: 'inspeksi', name: 'Inspeksi', accent: '#FF9F0A', locked: ['showCoords'], wf: [0.88, 0.58] },
  4: { id: 4, key: 'proyek', name: 'Catatan Proyek', accent: '#1D4ED8', locked: [], wf: [0.88, 0.58] },
  5: { id: 5, key: 'patroli', name: 'Patroli', accent: '#3B5BDB', locked: ['showTime'], wf: [0.88, 0.58] },
  6: { id: 6, key: 'glass', name: 'Dark Glass', accent: '#38BDF8', locked: [], wf: [0.66, 0.40] },
  7: { id: 7, key: 'minimal', name: 'Minimalis', accent: '#30D158', locked: [], wf: [0.70, 0.44] },
  8: { id: 8, key: 'aktivitas', name: 'Aktivitas', accent: '#FACC15', locked: ['showTime'], wf: [0.80, 0.50] },
  9: { id: 9, key: 'ekspres', name: 'Ekspres', accent: '#EF4444', locked: ['showTime'], wf: [0.80, 0.50] },
  10: { id: 10, key: 'kerja', name: 'Catatan Kerja', accent: '#34D399', locked: [], wf: [0.88, 0.58] },
  11: { id: 11, key: 'visit', name: 'Kunjungan', accent: '#FACC15', locked: ['showTime'], wf: [0.80, 0.50] },
  // Template utama pegawai: foto progres 0/50/100. Waktu & koordinat wajib tampil.
  12: { id: 12, key: 'progres', name: 'Progres Kerja ★', accent: '#30D158', locked: ['showTime', 'showCoords'], wf: [0.72, 0.45], progress: true }
};

// Urutan tampil di pemilih template (Progres Kerja selalu pertama)
export const TEMPLATE_ORDER = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const watermarkState = {
  theme: 12,
  elements: { showTime: true, showAddr: true, showCoords: true, showCompass: false, showNote: false, showSmallLogo: false, noteText: '' },
  logo: { visible: true, src: DEFAULT_LOGO_SRC, customDataUrl: null, position: 'top-right', size: 64, opacity: 100, stroke: true, rounded: true, imageObj: null },
  smallLogo: { src: DEFAULT_LOGO_SRC, customDataUrl: null, imageObj: null },
  orientation: 'portrait'
};

export const isProgressTemplate = () => !!WATERMARK_TEMPLATES[watermarkState.theme]?.progress;

/* ================= UTIL DASAR ================= */
function drawRoundedRect(ctx, x, y, w, h, r) {
  const [tl, tr, br, bl] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.max(0, Number(v) || 0));
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr); else ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h); else ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl); else ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y); else ctx.lineTo(x, y);
  ctx.closePath();
}

function loadImageElement(src, onDone) {
  const done = (img) => { if (typeof onDone === 'function') onDone(img); };
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => done(img);
  img.onerror = () => {
    if (src !== DEFAULT_LOGO_SRC) {
      const fb = new Image();
      fb.crossOrigin = 'anonymous';
      fb.onload = () => done(fb);
      fb.onerror = () => done(null);
      fb.src = DEFAULT_LOGO_SRC;
    } else done(null);
  };
  img.src = src;
  return img;
}

export function initLogos(onLoaded) {
  const mainSrc = watermarkState.logo.customDataUrl || DEFAULT_LOGO_SRC;
  const smallSrc = watermarkState.smallLogo.customDataUrl || DEFAULT_LOGO_SRC;
  watermarkState.logo.src = mainSrc;
  watermarkState.smallLogo.src = smallSrc;
  let n = 0;
  const check = () => { n += 1; if (typeof onLoaded === 'function') onLoaded({ mainImg: watermarkState.logo.imageObj, smallImg: watermarkState.smallLogo.imageObj, count: n }); };
  watermarkState.logo.imageObj = loadImageElement(mainSrc, (img) => { watermarkState.logo.imageObj = img; check(); });
  watermarkState.smallLogo.imageObj = loadImageElement(smallSrc, (img) => { watermarkState.smallLogo.imageObj = img; check(); });
}

export function setCustomMainLogo(dataUrl, onLoaded) {
  watermarkState.logo.customDataUrl = dataUrl || null;
  watermarkState.logo.src = dataUrl || DEFAULT_LOGO_SRC;
  saveWatermarkState();
  initLogos(onLoaded);
}

export function setCustomSmallLogo(dataUrl, onLoaded) {
  watermarkState.smallLogo.customDataUrl = dataUrl || null;
  watermarkState.smallLogo.src = dataUrl || DEFAULT_LOGO_SRC;
  watermarkState.elements.showSmallLogo = true;
  saveWatermarkState();
  initLogos(onLoaded);
}

export function resetLogosToDefault(onLoaded) {
  watermarkState.logo.customDataUrl = null;
  watermarkState.logo.src = DEFAULT_LOGO_SRC;
  watermarkState.smallLogo.customDataUrl = null;
  watermarkState.smallLogo.src = DEFAULT_LOGO_SRC;
  saveWatermarkState();
  initLogos(onLoaded);
}

export function enforceTemplateLocks() {
  const tpl = WATERMARK_TEMPLATES[watermarkState.theme] || WATERMARK_TEMPLATES[12];
  const locked = tpl.locked || [];
  if (locked.includes('showTime')) watermarkState.elements.showTime = true;
  if (locked.includes('showCoords')) watermarkState.elements.showCoords = true;
}

export function saveWatermarkState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      theme: watermarkState.theme,
      elements: { ...watermarkState.elements },
      logo: {
        visible: watermarkState.logo.visible, customDataUrl: watermarkState.logo.customDataUrl || null,
        position: watermarkState.logo.position, size: watermarkState.logo.size, opacity: watermarkState.logo.opacity,
        stroke: watermarkState.logo.stroke, rounded: watermarkState.logo.rounded
      },
      smallLogo: { customDataUrl: watermarkState.smallLogo.customDataUrl || null }
    }));
  } catch (_) {}
}

export function loadWatermarkState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (p.theme && WATERMARK_TEMPLATES[p.theme]) watermarkState.theme = Number(p.theme);
    if (p.elements && typeof p.elements === 'object') watermarkState.elements = { ...watermarkState.elements, ...p.elements };
    if (p.logo && typeof p.logo === 'object') watermarkState.logo = { ...watermarkState.logo, ...p.logo, imageObj: watermarkState.logo.imageObj };
    if (p.smallLogo && typeof p.smallLogo === 'object') watermarkState.smallLogo = { ...watermarkState.smallLogo, ...p.smallLogo, imageObj: watermarkState.smallLogo.imageObj };
    enforceTemplateLocks();
  } catch (_) {}
}

export function getCompassDirection(deg) {
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  return dirs[Math.round((((Number(deg) % 360) + 360) % 360) / 45) % 8];
}

export function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const cand = cur ? `${cur} ${words[i]}` : words[i];
    if (ctx.measureText(cand).width > maxWidth && cur) {
      lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines - 1) { cur = words.slice(i).join(' '); break; }
    } else cur = cand;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function drawVideoFrame(ctx, canvas, src, rawW, rawH, orient, isFront = false, zoom = 1.0) {
  const land = orient === 'landscape-ccw' || orient === 'landscape-cw';
  const swap = land && rawW < rawH;
  const w = swap ? rawH : rawW, h = swap ? rawW : rawH;
  canvas.width = w; canvas.height = h;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  if (orient === 'landscape-ccw') ctx.rotate(-Math.PI / 2);
  else if (orient === 'landscape-cw') ctx.rotate(Math.PI / 2);
  else if (orient === 'upside-down') ctx.rotate(Math.PI);
  if (isFront) ctx.scale(-1, 1);
  if (zoom > 1.0) {
    const zw = rawW / zoom, zh = rawH / zoom;
    ctx.drawImage(src, (rawW - zw) / 2, (rawH - zh) / 2, zw, zh, -rawW / 2, -rawH / 2, rawW, rawH);
  } else ctx.drawImage(src, -rawW / 2, -rawH / 2, rawW, rawH);
  ctx.restore();
  return { w, h };
}

function drawLogoLayer(ctx, w, h, pad, shortSide) {
  const l = watermarkState.logo;
  if (!l.visible || !l.imageObj || !l.imageObj.complete || l.imageObj.naturalWidth <= 0) return;
  try {
    const sz = Math.max(24, Math.round(shortSide * 0.135 * ((Number(l.size) || 64) / 64)));
    let lx = w - sz - pad, ly = pad;
    if (l.position === 'top-left') { lx = pad; ly = pad; }
    else if (l.position === 'bottom-left') { lx = pad; ly = h - sz - pad; }
    else if (l.position === 'bottom-right') { lx = w - sz - pad; ly = h - sz - pad; }
    const radius = l.rounded ? Math.round(sz * 0.16) : 0;
    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0.05, (Number(l.opacity) || 100) / 100));
    drawRoundedRect(ctx, lx, ly, sz, sz, radius);
    ctx.save(); ctx.clip(); ctx.drawImage(l.imageObj, lx, ly, sz, sz); ctx.restore();
    if (l.stroke) {
      ctx.lineWidth = Math.max(2, Math.round(sz * 0.032));
      ctx.strokeStyle = '#FFFFFF';
      drawRoundedRect(ctx, lx, ly, sz, sz, radius);
      ctx.stroke();
    }
    ctx.restore();
  } catch (err) { console.warn('Gagal menggambar logo:', err); }
}

/* ================= MESIN TEMPLATE =================
   Setiap template digambar 2 kali: pass 1 (dry) hanya mengukur, pass 2 menggambar
   dengan ukuran akhir. Hasilnya satu canvas blok watermark yang dipakai untuk
   FOTO, tampilan LIVE, thumbnail, dan pratinjau, jadi selalu identik. */
const FONT = (s, w = 700, mono = false) =>
  `${w} ${Math.round(s)}px ${mono ? '"JetBrains Mono", "SF Mono", monospace' : 'Inter, "Helvetica Neue", Arial, sans-serif'}`;

function makeCtx(b, maxW, scale, W, H, dry, D, els) {
  const cvs = document.createElement('canvas');
  cvs.width = Math.max(1, Math.round(W * scale));
  cvs.height = Math.max(1, Math.round(H * scale));
  const g = cvs.getContext('2d');
  g.scale(scale, scale);
  const c = { b, maxW, g, cvs, dry, W, H, D, els, ex: 0, ey: 0, p: Math.round(b * 0.55), sh: false, lw: 0 };
  c.pw = c.p; c.ph = c.p;
  c.track = (x, y) => { c.ex = Math.max(c.ex, x); c.ey = Math.max(c.ey, y); };
  c.mw = (t, s, w = 700, mono = false) => { g.font = FONT(s, w, mono); return g.measureText(t).width; };
  c.text = (t, x, y, o = {}) => {
    const s = o.s || b * 0.6;
    g.font = FONT(s, o.w || 700, o.mono);
    g.textBaseline = 'top';
    const w = g.measureText(t).width;
    c.track(x + w, y + s * 1.2);
    c.lw = w;
    if (!dry) {
      g.save();
      if (c.sh) { g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = Math.max(3, b * 0.2); g.shadowOffsetY = 1.5; }
      g.fillStyle = o.c || '#fff';
      g.textAlign = 'left';
      g.fillText(t, x, y);
      g.restore();
    }
    return y + s * (o.lh || 1.28);
  };
  c.wrap = (t, mw, o = {}, max = 3) => { g.font = FONT(o.s || b * 0.6, o.w || 500); return wrapText(g, t, mw, max); };
  c.rect = (x, y, w, h, r, fill, stroke, lw) => {
    c.track(x + w, y + h);
    if (dry) return;
    g.save();
    drawRoundedRect(g, x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
    g.restore();
  };
  c.panel = (fill, r, stroke) => { if (!dry) c.rect(0, 0, W, H, r, fill, stroke, Math.max(1, b * 0.05)); };
  c.chips = (x, y, items, sz = b * 0.62) => {
    const h = sz * 1.55, px = sz * 0.55;
    let cx = x;
    items.forEach(([t, bg, fg, mono]) => {
      const w = c.mw(t, sz, 800, mono) + px * 2;
      c.rect(cx, y, w, h, sz * 0.32, bg);
      c.text(t, cx + px, y + (h - sz) / 2 - sz * 0.05, { s: sz, w: 800, c: fg, mono });
      cx += w + sz * 0.3;
    });
    return y + h + sz * 0.45;
  };
  c.icon = (k, x, y, s, col, bg) => {
    c.track(x + s, y + s);
    if (dry) return;
    g.save();
    g.translate(x, y);
    g.lineWidth = Math.max(1.5, s * 0.12);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = col; g.strokeStyle = bg || '#000';
    if (k === 'pin') {
      g.beginPath(); g.arc(s / 2, s * 0.38, s * 0.34, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(s / 2, s * 0.98); g.closePath(); g.fill();
      g.fillStyle = bg || '#000'; g.beginPath(); g.arc(s / 2, s * 0.38, s * 0.13, 0, 7); g.fill();
    } else if (k === 'cal') {
      drawRoundedRect(g, 0, s * 0.1, s, s * 0.85, s * 0.16); g.fill();
      g.beginPath(); g.moveTo(s * 0.26, s * 0.56); g.lineTo(s * 0.44, s * 0.72); g.lineTo(s * 0.76, s * 0.36); g.stroke();
    } else if (k === 'shield') {
      g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s * 0.92, s * 0.16); g.lineTo(s * 0.92, s * 0.5);
      g.quadraticCurveTo(s * 0.92, s * 0.85, s / 2, s); g.quadraticCurveTo(s * 0.08, s * 0.85, s * 0.08, s * 0.5);
      g.lineTo(s * 0.08, s * 0.16); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(s * 0.3, s * 0.5); g.lineTo(s * 0.45, s * 0.65); g.lineTo(s * 0.72, s * 0.33); g.stroke();
    }
    g.restore();
  };
  return c;
}

function footer(c, x, y, col = '#CBD5E1') {
  const { b, els } = c;
  const si = watermarkState.smallLogo.imageObj;
  const has = els.showSmallLogo && si && si.complete && si.naturalWidth > 0;
  let tx = x;
  if (has) {
    const z = b * 0.6;
    c.track(x + z, y + z);
    if (!c.dry) { c.g.save(); drawRoundedRect(c.g, x, y, z, z, z * 0.2); c.g.clip(); c.g.drawImage(si, x, y, z, z); c.g.restore(); }
    tx = x + z + b * 0.15;
  }
  return c.text((has ? '' : '✔ ') + FOOTER_TEXT, tx, y + (has ? b * 0.06 : 0), { s: b * 0.46, w: 500, c: col });
}

// tumpukan teks standar: tanggal, alamat, koordinat, catatan, footer
function stack(c, x, y, w, o = {}) {
  const { b, D, els } = c;
  if (o.date !== false && els.showTime) y = c.text(D.full, x, y, { s: b * 0.62, w: 700, c: '#F8FAFC' });
  if (els.showAddr && D.addr) c.wrap(D.addr, w, { s: b * 0.56, w: 500 }, 3).forEach((l) => { y = c.text(l, x, y, { s: b * 0.56, w: 500, c: '#E2E8F0' }); });
  if (D.geo) y = c.text(D.geo, x, y, { s: b * 0.54, w: 700, mono: true, c: '#FDE047' });
  if (D.note) c.wrap('Ket: ' + D.note, w, { s: b * 0.54, w: 600 }, 2).forEach((l) => { y = c.text(l, x, y, { s: b * 0.54, w: 600, c: '#BAE6FD' }); });
  return footer(c, x, y + b * 0.08);
}

function table(c, o) {
  const { b, D, els } = c;
  const tw = c.maxW, r = b * 0.35, px = b * 0.5, lw = tw * 0.27, fs = b * 0.54;
  c.pw = 0; c.ph = b * 0.1;
  const rows = [];
  if (D.title) rows.push([o.k1, D.title]);
  if (D.saluran && D.saluran !== D.title) rows.push(['Saluran', D.saluran]);
  if (els.showTime) rows.push(['Waktu', `${D.full}, ${D.time}`]);
  if (els.showAddr && D.addr) rows.push(['Lokasi', D.addr]);
  if (D.geo) rows.push(['Koordinat', D.geo]);
  rows.push(['Progres', D.prog]);
  if (D.name) rows.push(['Petugas', D.name]);
  if (D.note) rows.push(['Ket', D.note]);
  const hh = b * 1.55;
  let y = hh;
  c.rect(0, 0, tw, hh, [r, r, 0, 0], o.head);
  c.text(o.title, px, (hh - b * 0.8) / 2 - 1, { s: b * 0.8, w: 800, c: o.hc });
  rows.forEach(([k, v], i) => {
    const lines = c.wrap(v, tw - lw - px * 1.2, { s: fs, w: 600 }, 3);
    const rh = lines.length * fs * 1.3 + b * 0.5;
    c.rect(0, y, tw, rh, i === rows.length - 1 ? [0, 0, r, r] : 0, i % 2 ? o.b : o.a);
    c.text(k, px, y + b * 0.25, { s: fs, w: 700, c: o.lab });
    c.text(':', lw - b * 0.25, y + b * 0.25, { s: fs, w: 700, c: o.lab });
    lines.forEach((l, j) => c.text(l, lw + b * 0.1, y + b * 0.25 + j * fs * 1.3, { s: fs, w: 600, c: o.tx }));
    y += rh;
  });
  if (o.border) c.rect(0, 0, tw, y, r, null, o.border, Math.max(1.5, b * 0.07));
  c.sh = true;
  footer(c, 2, y + b * 0.15, '#F1F5F9');
}

function pillTpl(c, o) {
  const { b, D } = c;
  const x = b * 0.55, s = b * 1.5, is = b * 1.3;
  c.sh = true; c.pw = b * 0.2; c.ph = b * 0.15;
  const tw = c.mw(D.time, s, 800, true), ph = s * 1.55;
  c.rect(0, 0, tw + b * 1.5 + is, ph, b * 0.38, o.bg);
  c.text(D.time, b * 0.6, (ph - s) / 2 - s * 0.04, { s, w: 800, mono: true });
  c.icon(o.icon, b * 0.6 + tw + b * 0.35, (ph - is) / 2, is, o.ic, o.ib);
  let y = ph + b * 0.5;
  c.rect(0, y, Math.max(3, b * 0.1), Math.max(0, c.H - y - c.ph), 0, o.bar);
  if (o.label) y = c.text(o.label, x, y, { s: b * 0.7, w: 800 });
  stack(c, x, y, c.maxW - x * 2);
}

const TPL = {
  timemark(c) {
    const { b, D, els } = c, p = b * 0.2;
    c.sh = true; c.pw = p; c.ph = p;
    let y = p;
    if (els.showTime) {
      const s = b * 2.6;
      c.text(D.time, p, y, { s, w: 600 });
      const bx = p + c.lw + b * 0.35, dx = bx + b * 0.4;
      c.rect(bx, y + s * 0.1, Math.max(3, b * 0.1), s, 0, '#FACC15');
      c.text(D.dt, dx, y + s * 0.1, { s: b * 0.72, w: 600 });
      if (D.wd) c.text(D.wd, dx, y + s * 0.1 + b * 0.95, { s: b * 0.72, w: 600 });
      y += s * 1.3;
    }
    stack(c, p, y, c.maxW - p * 2, { date: false });
  },
  tugas(c) {
    const { b, D, els } = c, p = c.p, x = p + b * 0.2, r = b * 0.45;
    let y = p;
    c.panel('rgba(15,23,42,.88)', r);
    c.rect(0, 0, Math.max(4, b * 0.2), c.H, [r, 0, 0, r], '#0A84FF');
    y = c.text('TUGAS LAPANGAN', x, y, { s: b * 0.46, w: 800, c: '#0A84FF' });
    if (D.title) c.wrap(D.title, c.maxW - p * 2 - b * 0.4, { s: b, w: 900 }, 2).forEach((l) => { y = c.text(l, x, y, { s: b, w: 900, lh: 1.15 }); });
    if (D.name) y = c.text(D.name, x, y, { s: b * 0.7, w: 700, c: '#E2E8F0' });
    const items = [[D.id, '#0A84FF', '#fff']];
    if (els.showTime) items.push([D.time, '#F8FAFC', '#0F172A']);
    items.push([D.prog, D.pcol[0], D.pcol[1]]);
    y = c.chips(x, y + b * 0.1, items);
    stack(c, x, y, c.maxW - p * 2 - b * 0.4);
  },
  inspeksi(c) {
    const { b, D, els } = c, p = c.p, x = p + b * 0.2, r = b * 0.45;
    let y = p;
    c.panel('rgba(28,28,30,.88)', r);
    c.rect(0, 0, Math.max(4, b * 0.2), c.H, [r, 0, 0, r], '#FF9F0A');
    const i1 = [[`${D.deg}° ${D.dir}`, '#FF6A00', '#fff']];
    if (D.alt) i1.push([D.alt, 'rgba(255,255,255,.2)', '#fff']);
    i1.push([D.prog, D.pcol[0], D.pcol[1]]);
    y = c.chips(x, y, i1);
    if (D.coords) y = c.chips(x, y, [[D.coords, 'rgba(255,255,255,.14)', '#FDE047', true]]);
    if (els.showTime) y = c.text(`${D.full} • ${D.time}`, x, y, { s: b * 0.62, w: 700 });
    stack(c, x, y, c.maxW - p * 2 - b * 0.4, { date: false });
  },
  proyek(c) {
    table(c, { title: 'CATATAN PROYEK', k1: 'Pekerjaan', head: '#1D4ED8', hc: '#fff', a: '#E5E7EB', b: '#F3F4F6', tx: '#0F172A', lab: '#334155' });
  },
  patroli(c) {
    const { b, D } = c, tw = c.maxW, r = b * 0.4, hh = b * 1.9, x = b * 0.7;
    c.pw = 0; c.ph = b * 0.55;
    c.rect(0, 0, tw, hh, [r, r, 0, 0], '#2F3FA8');
    c.icon('shield', b * 0.7, (hh - b * 1.2) / 2, b * 1.2, '#FACC15', '#2F3FA8');
    c.text('PATROLI', b * 2.25, (hh - b) / 2 - 1, { s: b, w: 900, c: '#FACC15' });
    c.rect(0, hh, tw, Math.max(0, c.H - hh), [0, 0, r, r], 'rgba(30,41,120,.92)');
    if (!c.dry) {
      c.g.save(); c.g.setLineDash([b * 0.14, b * 0.1]); c.g.strokeStyle = '#FACC15'; c.g.lineWidth = Math.max(1.5, b * 0.07);
      c.g.beginPath(); c.g.moveTo(0, hh); c.g.lineTo(tw, hh); c.g.stroke(); c.g.restore();
    }
    let y = hh + b * 0.5;
    c.text(D.time, x, y, { s: b * 1.7, w: 700, mono: true });
    c.text(D.dt, x + c.lw + b * 0.4, y + b * 0.3, { s: b * 0.66, w: 700 });
    stack(c, x, y + b * 2.1, tw - x * 2, { date: false });
  },
  glass(c) {
    const { b, D, els } = c, p = c.p, r = b * 0.5, x = p + b * 0.15;
    let y = p * 0.85;
    c.sh = true;
    c.panel('rgba(15,23,42,.38)', r, 'rgba(255,255,255,.22)');
    c.rect(0, 0, Math.max(4, b * 0.18), c.H, [r, 0, 0, r], '#38BDF8');
    if (els.showTime) y = c.text(D.time, x, y, { s: b * 1.35, w: 700 });
    stack(c, x, y, c.maxW - p * 2 - b * 0.2);
  },
  minimal(c) {
    const { b, D, els } = c, x = b * 0.5;
    let y = b * 0.1;
    c.sh = true; c.pw = b * 0.2; c.ph = b * 0.15;
    c.rect(0, 0, Math.max(3, b * 0.12), c.H, 0, '#30D158');
    if (els.showTime) {
      c.text(D.time, x, y, { s: b * 1.15, w: 800, mono: true });
      c.text(D.full, x + c.lw + b * 0.4, y + b * 0.38, { s: b * 0.6, w: 700 });
      y += b * 1.5;
    }
    stack(c, x, y, c.maxW - x * 2, { date: false });
  },
  aktivitas(c) { pillTpl(c, { bg: 'rgba(0,0,0,.88)', icon: 'pin', ic: '#22C55E', ib: '#000', bar: '#FACC15' }); },
  ekspres(c) { pillTpl(c, { bg: '#E11D2E', icon: 'cal', ic: '#fff', ib: '#E11D2E', bar: '#E11D2E', label: `EKSPRES • ${c.D.prog}` }); },
  kerja(c) {
    table(c, { title: 'Catatan Kerja', k1: 'Pekerjaan', head: 'rgba(6,78,59,.88)', hc: '#34D399', a: 'rgba(15,23,42,.84)', b: 'rgba(30,41,59,.84)', tx: '#F1F5F9', lab: '#34D399', border: '#34D399' });
  },
  visit(c) {
    const { b, D } = c, p = c.p, x = p + b * 0.2, r = b * 0.45;
    c.panel('rgba(15,23,42,.62)', r);
    c.rect(0, 0, Math.max(4, b * 0.2), c.H, [r, 0, 0, r], '#FF9F0A');
    const y = c.chips(x, p, [['Visit', '#FACC15', '#111827'], [D.time, '#F8FAFC', '#0F172A', true]], b * 0.95);
    stack(c, x, y, c.maxW - p * 2 - b * 0.4);
  },
  // Template utama pegawai (gaya Kementerian PU): panel biru tua tipis, angka persen besar,
  // jam server di kanan, "rel" 3 tahap sebagai ciri khas, dan teks lokasi seminimal mungkin
  // supaya kondisi lapangan di foto tetap terlihat.
  progres(c) {
    const { b, D, els } = c, tw = c.maxW, r = b * 0.45, x = b * 0.8, w = tw - x * 2;
    const AMBER = '#F9A21B', SOFT = 'rgba(241,245,249,.78)';
    const st = ['0', '50', '100'].indexOf(D.mode);
    c.sh = true; c.pw = 0; c.ph = b * 0.7;
    c.track(tw, 0);
    c.panel('rgba(8,24,56,.56)', r);

    // Baris 1: persen besar (kiri) + jam server (kanan)
    let y = b * 0.7;
    const ns = b * 2.5;
    c.text(D.mode, x, y, { s: ns, w: 800 });
    c.text('%', x + c.lw + b * 0.1, y + ns * 0.12, { s: b * 1.0, w: 700, c: AMBER });
    const ts = b * 1.15, tws = c.mw(D.time, ts, 700, true), ws = b * 0.45, wws = c.mw('WIB', ws, 700);
    c.text(D.time, x + w - tws, y + ns * 0.08, { s: ts, w: 700, mono: true });
    c.text('WIB', x + w - wws, y + ns * 0.08 + ts * 1.2, { s: ws, w: 700, c: AMBER });
    y += ns * 1.2 + b * 0.3;

    // Baris 2: rel tahap Awal - Proses - Selesai
    const nr = b * 0.2, ry = y + nr;
    const xs = [x + nr, x + w / 2, x + w - nr];
    c.rect(xs[0], ry - b * 0.04, xs[2] - xs[0], b * 0.08, 0, 'rgba(255,255,255,.28)');
    if (st > 0) c.rect(xs[0], ry - b * 0.04, xs[st] - xs[0], b * 0.08, 0, AMBER);
    xs.forEach((cx, i) => {
      if (i === st) c.rect(cx - nr * 1.7, ry - nr * 1.7, nr * 3.4, nr * 3.4, nr * 1.7, 'rgba(249,162,27,.35)');
      c.rect(cx - nr, ry - nr, nr * 2, nr * 2, nr, i <= st ? AMBER : 'rgba(255,255,255,.45)');
    });
    const ly = ry + nr * 1.9, ls = b * 0.42;
    ['Awal', 'Proses', 'Selesai'].forEach((t, i) => {
      const tw2 = c.mw(t, ls, i === st ? 800 : 600);
      const lx = i === 0 ? x : (i === 1 ? x + w / 2 - tw2 / 2 : x + w - tw2);
      c.text(t, lx, ly, { s: ls, w: i === st ? 800 : 600, c: i === st ? '#FFFFFF' : 'rgba(255,255,255,.55)' });
    });
    y = ly + ls * 1.3 + b * 0.35;
    c.rect(x, y, w, Math.max(1, b * 0.03), 0, 'rgba(255,255,255,.2)');
    y += b * 0.4;

    // Baris 3: tanggal, petugas, lokasi (maks 2 baris), koordinat
    y = c.text(D.full, x, y, { s: b * 0.58, w: 600, c: '#F1F5F9' });
    if (D.name) y = c.text(D.name, x, y, { s: b * 0.5, w: 500, c: SOFT });
    if (els.showAddr && D.addr) c.wrap(D.addr, w, { s: b * 0.5, w: 500 }, 2).forEach((l) => { y = c.text(l, x, y, { s: b * 0.5, w: 500, c: SOFT }); });
    if (D.geo) y = c.text(D.geo, x, y, { s: b * 0.46, w: 600, mono: true, c: D.gps === 'none' ? '#FCA5A5' : '#FCD581' });
    if (D.note) c.wrap('Ket: ' + D.note, w, { s: b * 0.5, w: 600 }, 2).forEach((l) => { y = c.text(l, x, y, { s: b * 0.5, w: 600, c: '#BAE6FD' }); });

    // Baris 4: status penguncian (titik hijau/oranye/merah) + urutan foto hari ini
    y += b * 0.15;
    const ss = b * 0.42, d = b * 0.26, gp = { ok: ['GPS', '#4ADE80'], last: ['GPS terakhir', '#FB923C'], none: ['Tanpa GPS', '#F87171'] }[D.gps] || ['Tanpa GPS', '#F87171'];
    const items = [[D.server ? 'Waktu server' : 'Waktu perangkat', D.server ? '#4ADE80' : '#FB923C'], gp];
    let cx = x;
    items.forEach(([t, col]) => {
      c.rect(cx, y + ss * 0.38, d, d, d / 2, col);
      c.text(t, cx + d + b * 0.2, y, { s: ss, w: 600, c: SOFT });
      cx += d + b * 0.2 + c.lw + b * 0.7;
    });
    if (D.slot) { const t = `Foto ${D.slot}`, tw3 = c.mw(t, ss, 700); c.text(t, x + w - tw3, y, { s: ss, w: 700, c: '#FFFFFF' }); }
    c.track(tw, y + ss * 1.3);
  }
};

function buildData(userData, meta, els) {
  const full = String(meta.date_label || '').trim();
  const i = full.indexOf(',');
  const wd = i > 0 ? full.slice(0, i).trim() : '';
  const dt = i > 0 ? full.slice(i + 1).trim() : full;
  const deg = Number(meta.heading || 0);
  const geo = [];
  if (els.showCoords) geo.push(meta.coords || 'GPS tidak tersedia');
  if (els.showCompass) geo.push(`${deg}° ${getCompassDirection(deg)}`);
  const mode = String(meta.mode ?? '0');
  return {
    time: String(meta.time_label || '--:--'), full, wd, dt,
    addr: String(meta.address || '').trim(),
    geo: geo.join(' • '),
    coords: els.showCoords ? String(meta.coords || '') : '',
    deg, dir: getCompassDirection(deg),
    alt: Number.isFinite(meta.alt) ? `${Math.round(meta.alt)} m` : '',
    note: els.showNote ? String(meta.note ?? els.noteText ?? '').trim() : '',
    name: String(userData.nama || meta.petugas_nama || '').trim(),
    id: String(userData.id_pegawai || userData.id_petugas || meta.petugas_id || 'OPI-SP-1').trim(),
    prog: `${mode}%`, pcol: PROG[mode] || PROG['0'],
    title: String(meta.judul_tugas || meta.nama_saluran || meta.daerah_irigasi || '').trim(),
    saluran: String(meta.nama_saluran || '').trim(),
    mode, stage: { '0': 'AWAL', '50': 'PROSES', '100': 'SELESAI' }[mode] || '',
    gps: meta.gps_status || (meta.coords ? 'ok' : 'none'),
    server: meta.time_source === 'server',
    slot: String(meta.slot_label || '')
  };
}

/* Membangun blok watermark. pw/ph = ukuran foto (atau layar) acuan, scale = skala piksel.
   Mengembalikan { canvas, w, h } dengan w/h dalam satuan pw. */
export function buildWatermarkBlock(pw, ph, userData = {}, meta = {}, scale = 1, tplId = null) {
  if (!tplId) enforceTemplateLocks();
  const tpl = WATERMARK_TEMPLATES[tplId || watermarkState.theme] || WATERMARK_TEMPLATES[12];
  const els = watermarkState.elements;
  const b = Math.max(11, Math.round(Math.min(pw, ph) * 0.042));
  const maxW = Math.round(pw * tpl.wf[pw > ph ? 1 : 0]);
  const D = buildData(userData, meta, els);
  const fn = TPL[tpl.key] || TPL.progres;

  const dry = makeCtx(b, maxW, 1, 1, 1, true, D, els);
  fn(dry);
  const W = Math.max(1, Math.ceil(dry.ex + dry.pw));
  const H = Math.max(1, Math.ceil(dry.ey + dry.ph));

  const real = makeCtx(b, maxW, scale, W, H, false, D, els);
  fn(real);
  return { canvas: real.cvs, w: W, h: H };
}

/* ================= RENDER FOTO / PRATINJAU ================= */
export function renderWatermark(canvas, videoSource, rawW, rawH, userData = {}, meta = {}, isFrontCamera = false, zoomLevel = 1.0) {
  const ctx = canvas.getContext('2d');
  const { w, h } = drawVideoFrame(ctx, canvas, videoSource, rawW, rawH, watermarkState.orientation, isFrontCamera, zoomLevel);
  const shortSide = Math.min(w, h);
  const pad = Math.round(shortSide * 0.036);
  drawLogoLayer(ctx, w, h, pad, shortSide);
  const blk = buildWatermarkBlock(w, h, userData, meta, 1);
  ctx.drawImage(blk.canvas, pad, h - blk.h - pad);
  return canvas.toDataURL('image/jpeg', 0.88);
}

const SAMPLE = {
  mode: '50', time_label: '07.15', date_label: 'Selasa, 8 Desember 2026',
  address: 'Jl. Raya Contoh, Sembulung, Banyuwangi, Jawa Timur',
  coords: '-8.443026, 114.194000 ± 5 m', heading: 45, alt: 23,
  judul_tugas: 'Inspeksi Saluran', nama_saluran: 'Saluran Induk', petugas_nama: 'Nama Petugas', petugas_id: 'OPI-SP-1',
  time_source: 'server', gps_status: 'ok', slot_label: '2/3'
};

export function renderTemplateThumbnail(tpl, tw = 240, th = 108) {
  const cvs = document.createElement('canvas');
  cvs.width = tw * 2; cvs.height = th * 2;
  const g = cvs.getContext('2d');
  g.scale(2, 2);
  const grad = g.createLinearGradient(0, 0, tw, th);
  grad.addColorStop(0, '#475569'); grad.addColorStop(1, '#0F172A');
  g.fillStyle = grad; g.fillRect(0, 0, tw, th);
  try {
    const blk = buildWatermarkBlock(260, 360, { nama: 'Nama Petugas' }, SAMPLE, 2, tpl.id);
    const k = Math.min(1, (tw - 14) / blk.w, (th - 12) / blk.h);
    g.drawImage(blk.canvas, 7, th - blk.h * k - 6, blk.w * k, blk.h * k);
  } catch (_) {}
  return cvs;
}

export function renderLivePreviewToCanvas(canvas, meta = {}, userData = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cw = Math.max(Math.round((rect.width || 300) * dpr), 300);
  const ch = Math.round(cw * 1.25);
  canvas.width = cw; canvas.height = ch;
  const grad = ctx.createLinearGradient(0, 0, cw, ch);
  grad.addColorStop(0, '#475569'); grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, cw, ch);
  const shortSide = Math.min(cw, ch), pad = Math.round(shortSide * 0.036);
  drawLogoLayer(ctx, cw, ch, pad, shortSide);
  const blk = buildWatermarkBlock(cw, ch, userData, meta, 1);
  ctx.drawImage(blk.canvas, pad, ch - blk.h - pad);
}
