// assets/js/camera-watermark.js
// Modul watermark & template dengan rotasi yang benar

export const WATERMARK_TEMPLATES = {
  1: { name: 'Timemark PUPR',  theme: 'timemark', accent: '#F59E0B', badgeBg: '#F59E0B', badgeFg: '#0F172A', header: null },
  2: { name: 'Kartu Inspeksi', theme: 'card',     accent: '#1D4ED8', badgeBg: '#F59E0B', badgeFg: '#0F172A', header: 'INSPEKSI LAPANGAN • BBWS BRANTAS' },
  3: { name: 'Dark Glass',     theme: 'glass',    accent: '#F59E0B', badgeBg: '#F59E0B', badgeFg: '#0F172A', header: null },
  4: { name: 'Minimalis',      theme: 'minimal',  accent: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.9)', badgeFg: '#0F172A', header: null },
  5: { name: 'SPX Express',    theme: 'card',     accent: '#EF4444', badgeBg: '#EF4444', badgeFg: '#FFFFFF', header: 'SPX EXPRESS • INSPEKSI' },
  6: { name: 'PLN',            theme: 'card',     accent: '#1D4ED8', badgeBg: '#FACC15', badgeFg: '#0F172A', header: 'PLN • INSPEKSI LAPANGAN' },
  7: { name: 'J&T Express',    theme: 'card',     accent: '#DC2626', badgeBg: '#DC2626', badgeFg: '#FFFFFF', header: 'J&T EXPRESS' },
  8: { name: 'KAI',            theme: 'card',     accent: '#1E40AF', badgeBg: '#1E40AF', badgeFg: '#FFFFFF', header: 'KAI • INSPEKSI' }
};

export const watermarkState = {
  theme: 1,
  logo: {
    visible: true,
    src: 'assets/img/logo-bbws.svg',
    position: 'top-right',
    size: 64,
    opacity: 100,
    stroke: true,
    rounded: true,
    cropToSquare: false,
    imageObj: null
  },
  orientation: 'portrait'
};

// ============================================================
// INIT LOGO
// ============================================================
export function initLogo() {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => { watermarkState.logo.imageObj = img; };
  img.onerror = () => {
    console.warn('Logo gagal load:', watermarkState.logo.src);
    watermarkState.logo.imageObj = null;
  };
  img.src = watermarkState.logo.src;
}

// ============================================================
// POLYFILL roundRect
// ============================================================
function rr(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Array.isArray(r) ? r : [r, r, r, r];
  const [r1, r2, r3, r4] = radius;
  ctx.beginPath();
  ctx.moveTo(x + r1, y);
  ctx.lineTo(x + w - r2, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r2);
  ctx.lineTo(x + w, y + h - r3);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r3, y + h);
  ctx.lineTo(x + r4, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r4);
  ctx.lineTo(x, y + r1);
  ctx.quadraticCurveTo(x, y, x + r1, y);
  ctx.closePath();
}

// ============================================================
// WRAP TEXT
// ============================================================
export function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const test = current ? current + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Sisipkan sisa ke baris terakhir
        current = words.slice(i).join(' ');
        break;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

// ============================================================
// GAMBAR VIDEO KE CANVAS DENGAN ROTASI
// ============================================================
function drawRotatedVideo(ctx, canvas, video, rawW, rawH, orient) {
  const isLandscape = (orient === 'landscape-ccw' || orient === 'landscape-cw');
  const isUpside    = (orient === 'upside-down');

  let w = rawW, h = rawH;
  if (isLandscape && rawW < rawH) { w = rawH; h = rawW; }
  if (isLandscape && rawW > rawH) { w = rawW; h = rawH; }

  canvas.width = w;
  canvas.height = h;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  if (orient === 'landscape-ccw') {
    // Video raw portrait, dirotasi 90° CCW → landscape
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(video, -rawW / 2, -rawH / 2, rawW, rawH);
  } else if (orient === 'landscape-cw') {
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(video, -rawW / 2, -rawH / 2, rawW, rawH);
  } else if (isUpside) {
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI);
    ctx.drawImage(video, -rawW / 2, -rawH / 2, rawW, rawH);
  } else {
    ctx.drawImage(video, 0, 0, rawW, rawH);
  }
  ctx.restore();

  return { w, h };
}

// ============================================================
// GAMBAR LOGO
// ============================================================
function drawLogo(ctx, w, h, pad, shortSide) {
  const l = watermarkState.logo;
  if (!l.visible || !l.imageObj || !l.imageObj.complete || l.imageObj.naturalWidth === 0) return;

  try {
    const logoScale = l.size / 64;
    const sz = Math.round(shortSide * 0.135 * logoScale);
    let lx, ly;

    switch (l.position) {
      case 'top-left':      lx = pad;             ly = pad; break;
      case 'bottom-left':   lx = pad;             ly = h - sz - pad; break;
      case 'bottom-right':  lx = w - sz - pad;    ly = h - sz - pad; break;
      case 'top-right':
      default:              lx = w - sz - pad;    ly = pad; break;
    }

    ctx.save();
    ctx.globalAlpha = l.opacity / 100;

    if (l.cropToSquare) {
      // Pangkas jadi square (center crop)
      const iw = l.imageObj.naturalWidth;
      const ih = l.imageObj.naturalHeight;
      const sq = Math.min(iw, ih);
      const sx = (iw - sq) / 2;
      const sy = (ih - sq) / 2;
      rr(ctx, lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
      ctx.save();
      ctx.clip();
      ctx.drawImage(l.imageObj, sx, sy, sq, sq, lx, ly, sz, sz);
      ctx.restore();
    } else {
      rr(ctx, lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
      ctx.save();
      ctx.clip();
      ctx.drawImage(l.imageObj, lx, ly, sz, sz);
      ctx.restore();
    }

    if (l.stroke) {
      ctx.lineWidth = Math.max(2, Math.round(sz * 0.032));
      ctx.strokeStyle = '#FFFFFF';
      rr(ctx, lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
      ctx.stroke();
    }
    ctx.restore();
  } catch (e) {
    console.warn('Gagal menggambar logo:', e);
  }
}

// ============================================================
// GAMBAR WATERMARK TEXT (theme-aware)
// ============================================================
function drawWatermark(ctx, w, h, pad, base, meta, userData) {
  const tpl = WATERMARK_TEMPLATES[watermarkState.theme] || WATERMARK_TEMPLATES[1];
  const isLandscapePhoto = w > h;

  // Compute max width watermark box
  const maxWmWidth = isLandscapePhoto
    ? Math.round(w * 0.54)
    : Math.round(w * 0.86);

  const innerPad = (tpl.theme === 'card' || tpl.theme === 'glass')
    ? Math.round(base * 0.55) : 0;

  const textAreaWidth = maxWmWidth - (innerPad * 2) - Math.round(base * 0.65);

  const idStr     = userData.id_pegawai || userData.id_petugas || 'OPI-SP-1';
  const timeStr   = meta.time_label || '--:--';
  const progStr   = (meta.mode || '0') + '%';
  const dateStr   = meta.date_label || '';
  const addrStr   = meta.address || '';
  const coordsStr = meta.coords || '';

  // Font sizes
  const fontBadge  = `800 ${Math.round(base * 0.72)}px Inter, sans-serif`;
  const fontProg   = `800 ${Math.round(base * 0.62)}px Inter, sans-serif`;
  const fontDate   = `700 ${Math.round(base * 0.66)}px Inter, sans-serif`;
  const fontAddr   = `500 ${Math.round(base * 0.58)}px Inter, sans-serif`;
  const fontCoords = `700 ${Math.round(base * 0.58)}px "JetBrains Mono", monospace`;

  // Measure wrapped address
  ctx.font = fontAddr;
  const addrLines = wrapText(ctx, addrStr, textAreaWidth, 3);

  // Heights
  const headerBannerH = tpl.header ? Math.round(base * 1.15) : 0;
  const badgeRowH  = Math.round(base * 1.32);
  const dateLineH  = Math.round(base * 0.92);
  const addrLineH  = Math.round(base * 0.76);
  const coordsLineH= Math.round(base * 0.84);
  const footerLineH= Math.round(base * 0.74);

  const detailBlockH =
    dateLineH + (addrLines.length * addrLineH) + coordsLineH + Math.round(base * 0.15);

  const totalContentH =
    badgeRowH + Math.round(base * 0.35) + detailBlockH + Math.round(base * 0.25) + footerLineH;

  const wmTotalH = headerBannerH + (innerPad * 2) + totalContentH;

  const wmY = h - wmTotalH - pad;
  const wmX = pad;

  // ---- Background box (card / glass) ----
  if (tpl.theme === 'card' || tpl.theme === 'glass') {
    ctx.save();
    ctx.fillStyle = tpl.theme === 'glass'
      ? 'rgba(15, 23, 42, 0.76)'
      : 'rgba(15, 23, 42, 0.86)';
    rr(ctx, wmX, wmY, maxWmWidth, wmTotalH, Math.round(base * 0.45));
    ctx.fill();
    ctx.restore();
  }

  // ---- Header banner ----
  if (tpl.header) {
    ctx.save();
    ctx.fillStyle = tpl.accent;
    // top-rounded corners only
    rr(ctx, wmX, wmY, maxWmWidth, headerBannerH,
       [Math.round(base * 0.45), Math.round(base * 0.45), 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(base * 0.48)}px Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(tpl.header, wmX + innerPad, wmY + headerBannerH / 2);
    ctx.restore();
  }

  // ---- Badge Row (ID, Time, Progress) ----
  let curX = wmX + innerPad;
  let curY = wmY + headerBannerH + innerPad;

  ctx.save();
  ctx.textBaseline = 'middle';

  const badgePadX = Math.round(base * 0.42);
  const badgeGap = Math.round(base * 0.24);
  const badgeRadius = Math.round(base * 0.22);

  // ID badge
  ctx.font = fontBadge;
  const idTextW = ctx.measureText(idStr).width;
  const idBoxW = idTextW + (badgePadX * 2);
  ctx.fillStyle = tpl.badgeBg;
  rr(ctx, curX, curY, idBoxW, badgeRowH, badgeRadius);
  ctx.fill();
  ctx.fillStyle = tpl.badgeFg;
  ctx.fillText(idStr, curX + badgePadX, curY + badgeRowH / 2 + 1);

  // Time badge
  const timeX = curX + idBoxW + badgeGap;
  const timeTextW = ctx.measureText(timeStr).width;
  const timeBoxW = timeTextW + (badgePadX * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  rr(ctx, timeX, curY, timeBoxW, badgeRowH, badgeRadius);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillText(timeStr, timeX + badgePadX, curY + badgeRowH / 2 + 1);

  // Progress badge
  const progX = timeX + timeBoxW + badgeGap;
  ctx.font = fontProg;
  const progTextW = ctx.measureText(progStr).width;
  const progBoxW = progTextW + Math.round(badgePadX * 1.6);
  ctx.fillStyle = tpl.accent;
  rr(ctx, progX, curY, progBoxW, badgeRowH, badgeRadius);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(progStr, progX + Math.round(badgePadX * 0.8), curY + badgeRowH / 2 + 1);

  ctx.restore();

  // ---- Detail text ----
  curY += badgeRowH + Math.round(base * 0.38);
  const lineStartY = curY;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = Math.max(4, Math.round(base * 0.22));
  ctx.shadowOffsetY = 2;

  // Accent bar
  ctx.strokeStyle = tpl.accent;
  ctx.lineWidth = Math.max(4, Math.round(base * 0.14));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(curX + 2, lineStartY + 2);
  ctx.lineTo(curX + 2, lineStartY + detailBlockH - 4);
  ctx.stroke();

  const textX = curX + Math.round(base * 0.52);
  ctx.textBaseline = 'top';

  // Date
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontDate;
  ctx.fillText(dateStr, textX, curY);
  curY += dateLineH;

  // Address lines
  ctx.fillStyle = '#F8FAFC';
  ctx.font = fontAddr;
  addrLines.forEach(line => {
    ctx.fillText(line, textX, curY);
    curY += addrLineH;
  });

  // Coordinates
  ctx.fillStyle = '#FDE047';
  ctx.font = fontCoords;
  ctx.fillText(coordsStr, textX, curY + 2);
  curY += coordsLineH;

  // Footer
  curY += Math.round(base * 0.18);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = `500 ${Math.round(base * 0.48)}px Inter, sans-serif`;
  ctx.fillText('✔ Timemark menjamin keaslian waktu & GPS', curX, curY);

  ctx.restore();
}

// ============================================================
// FUNGSI UTAMA: RENDER WATERMARK KE FOTO
// ============================================================
export function renderWatermark(canvas, videoSource, rawW, rawH, userData, meta) {
  const ctx = canvas.getContext('2d');
  const orient = watermarkState.orientation;

  // Gambar video (dengan rotasi sesuai orientasi device)
  const { w, h } = drawRotatedVideo(ctx, canvas, videoSource, rawW, rawH, orient);

  // Scaling factor berdasarkan sisi pendek
  const shortSide = Math.min(w, h);
  const base = Math.max(24, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);

  // Gambar logo
  drawLogo(ctx, w, h, pad, shortSide);

  // Gambar watermark text
  drawWatermark(ctx, w, h, pad, base, meta, userData);

  return canvas.toDataURL('image/jpeg', 0.85);
}

// ============================================================
// MINI THUMBNAIL UNTUK MODAL SETTING
// ============================================================
export function renderTemplateThumbnail(tpl, tw = 200, th = 150) {
  const cvs = document.createElement('canvas');
  cvs.width = tw;
  cvs.height = th;
  const ctx = cvs.getContext('2d');

  // Background gradient subtle
  const grad = ctx.createLinearGradient(0, 0, tw, th);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, tw, th);

  const base = tw * 0.032;
  const pad = tw * 0.04;
  const boxW = tw * 0.62;
  const boxH = th * 0.55;
  const boxX = pad;
  const boxY = th - boxH - pad;

  // Card background
  if (tpl.theme === 'card' || tpl.theme === 'glass') {
    ctx.save();
    ctx.fillStyle = tpl.theme === 'glass'
      ? 'rgba(15, 23, 42, 0.78)'
      : 'rgba(15, 23, 42, 0.88)';
    rr(ctx, boxX, boxY, boxW, boxH, tw * 0.03);
    ctx.fill();
    ctx.restore();
  }

  // Header banner
  let contentY = boxY;
  if (tpl.header) {
    ctx.save();
    ctx.fillStyle = tpl.accent;
    rr(ctx, boxX, boxY, boxW, th * 0.11,
       [tw * 0.03, tw * 0.03, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${tw * 0.032}px Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(tpl.header, boxX + tw * 0.02, boxY + th * 0.055);
    ctx.restore();
    contentY += th * 0.11;
  }

  const innerX = boxX + (tpl.theme === 'card' || tpl.theme === 'glass' ? tw * 0.03 : 0);
  contentY += th * 0.04;

  // Badge row
  ctx.save();
  ctx.textBaseline = 'middle';
  const badgeH = th * 0.11;
  const bpx = tw * 0.02;

  // ID badge
  ctx.font = `bold ${tw * 0.035}px Inter, sans-serif`;
  const idT = 'OPIII SP';
  const idW = ctx.measureText(idT).width + bpx * 2;
  ctx.fillStyle = tpl.badgeBg;
  rr(ctx, innerX, contentY, idW, badgeH, tw * 0.015);
  ctx.fill();
  ctx.fillStyle = tpl.badgeFg;
  ctx.fillText(idT, innerX + bpx, contentY + badgeH / 2);

  // Time badge
  const timeX = innerX + idW + tw * 0.015;
  ctx.font = `bold ${tw * 0.04}px Inter, sans-serif`;
  const timeT = '10:30';
  const timeW = ctx.measureText(timeT).width + bpx * 2;
  ctx.fillStyle = '#fff';
  rr(ctx, timeX, contentY, timeW, badgeH, tw * 0.015);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillText(timeT, timeX + bpx, contentY + badgeH / 2);
  ctx.restore();

  contentY += badgeH + th * 0.035;

  // Accent bar
  ctx.save();
  ctx.strokeStyle = tpl.accent;
  ctx.lineWidth = tw * 0.01;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(innerX + 2, contentY + 2);
  ctx.lineTo(innerX + 2, contentY + th * 0.28);
  ctx.stroke();

  // Text lines
  const textX = innerX + tw * 0.03;
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${tw * 0.032}px Inter, sans-serif`;
  ctx.fillText('Sabtu, 21/11/2026', textX, contentY + th * 0.02);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = `500 ${tw * 0.028}px Inter, sans-serif`;
  ctx.fillText('Jl. Contoh No.1, Kota', textX, contentY + th * 0.08);
  ctx.fillText('Kab. Banyuwangi, Jatim', textX, contentY + th * 0.13);

  ctx.fillStyle = '#FDE047';
  ctx.font = `bold ${tw * 0.026}px monospace`;
  ctx.fillText('8.44°S, 114.19°E', textX, contentY + th * 0.20);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 ${tw * 0.024}px Inter, sans-serif`;
  ctx.fillText('✔ Timemark keaslian', textX, contentY + th * 0.26);

  ctx.restore();

  return cvs;
}

// ============================================================
// LIVE PREVIEW CANVAS (dalam modal setting)
// ============================================================
export function renderLivePreviewToCanvas(canvas, meta) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cw = Math.max(rect.width * dpr, 320);
  const ch = Math.round(cw * 0.75);

  canvas.width = cw;
  canvas.height = ch;

  // Background subtle
  const grad = ctx.createLinearGradient(0, 0, cw, ch);
  grad.addColorStop(0, '#475569');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  // Scaling
  const shortSide = Math.min(cw, ch);
  const base = Math.max(12, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);

  // Logo placeholder (rectangle di posisi sesuai setting)
  const l = watermarkState.logo;
  if (l.visible) {
    const sz = Math.round(shortSide * 0.135 * (l.size / 64));
    let lx, ly;
    switch (l.position) {
      case 'top-left':      lx = pad;            ly = pad; break;
      case 'bottom-left':   lx = pad;            ly = ch - sz - pad; break;
      case 'bottom-right':  lx = cw - sz - pad;  ly = ch - sz - pad; break;
      default:              lx = cw - sz - pad;  ly = pad; break;
    }
    ctx.save();
    ctx.globalAlpha = l.opacity / 100;
    if (l.imageObj && l.imageObj.complete && l.imageObj.naturalWidth > 0) {
      rr(ctx, lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
      ctx.save(); ctx.clip();
      ctx.drawImage(l.imageObj, lx, ly, sz, sz);
      ctx.restore();
      if (l.stroke) {
        ctx.lineWidth = Math.max(1, Math.round(sz * 0.032));
        ctx.strokeStyle = '#FFFFFF';
        rr(ctx, lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
        ctx.stroke();
      }
    } else {
      // Placeholder
      ctx.fillStyle = '#F59E0B';
      rr(ctx, lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
      ctx.fill();
      ctx.fillStyle = '#1E3A8A';
      ctx.font = `bold ${Math.round(sz * 0.3)}px Inter`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOGO', lx + sz / 2, ly + sz / 2);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  // Watermark text menggunakan drawWatermark
  drawWatermark(ctx, cw, ch, pad, base, meta, {
    id_pegawai: meta.petugas_id, id_petugas: meta.petugas_id
  });
}
