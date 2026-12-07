// assets/js/camera-watermark.js

export const WATERMARK_TEMPLATES = {
  1: { name: 'Timemark PUPR', theme: 'card', accent: '#F59E0B', badgeBg: '#F59E0B', badgeFg: '#0F172A', header: 'INSPEKSI BBWS BRANTAS', showMiniLogo: true },
  2: { name: 'Proyek', theme: 'card', accent: '#DC2626', badgeBg: '#DC2626', badgeFg: '#FFFFFF', header: 'CATATAN PROYEK' },
  3: { name: 'Absensi', theme: 'card', accent: '#1D4ED8', badgeBg: '#FACC15', badgeFg: '#0F172A', header: 'ABSENSI LAPANGAN' },
  4: { name: 'Patroli', theme: 'card', accent: '#1E40AF', badgeBg: '#1E40AF', badgeFg: '#FFFFFF', header: 'PATROLI KEAMANAN' },
  5: { name: 'Tugas', theme: 'card', accent: '#EF4444', badgeBg: '#EF4444', badgeFg: '#FFFFFF', header: 'TUGAS LAPANGAN' },
  6: { name: 'Cuaca & Bencana', theme: 'glass', accent: '#F59E0B', badgeBg: '#0EA5E9', badgeFg: '#FFFFFF', header: 'LAPORAN CUACA' },
  7: { name: 'Minimalis', theme: 'minimal', accent: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.9)', badgeFg: '#0F172A', header: null },
  8: { name: 'Pribadi', theme: 'card', accent: '#10B981', badgeBg: '#10B981', badgeFg: '#FFFFFF', header: 'CATATAN PRIBADI' }
};

export const watermarkState = {
  theme: 1,
  elements: {
    logo: true,
    showTime: true,
    showAddr: true,
    showCoords: true,
    showWeather: false,
    showNote: false,
    noteText: ''
  },
  orientation: 'portrait'
};

export function initLogo() {
  const img = new Image(); img.crossOrigin = 'anonymous';
  img.onload = () => { watermarkState.logo = { ...watermarkState.logo, imageObj: img }; };
  img.src = 'assets/img/logo-bbws.svg';
  watermarkState.logo = { imageObj: null, position: 'top-right' };
}

function rr(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
  const radius = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath(); ctx.moveTo(x + radius[0], y);
  ctx.lineTo(x + w - radius[1], y); ctx.quadraticCurveTo(x + w, y, x + w, y + radius[1]);
  ctx.lineTo(x + w, y + h - radius[2]); ctx.quadraticCurveTo(x + w, y + h, x + w - radius[2], y + h);
  ctx.lineTo(x + radius[3], y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - radius[3]);
  ctx.lineTo(x, y + radius[0]); ctx.quadraticCurveTo(x, y, x + radius[0], y); ctx.closePath();
}

export function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = []; let current = '';
  for (let i = 0; i < words.length; i++) {
    const test = current ? current + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current); current = words[i];
      if (lines.length === maxLines - 1) { current = words.slice(i).join(' '); break; }
    } else { current = test; }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawRotatedVideo(ctx, canvas, video, rawW, rawH, orient) {
  const isLandscape = (orient === 'landscape-ccw' || orient === 'landscape-cw');
  let w = rawW, h = rawH;
  if (isLandscape && rawW < rawH) { w = rawH; h = rawW; }
  canvas.width = w; canvas.height = h;

  ctx.save(); ctx.clearRect(0, 0, w, h);
  if (orient === 'landscape-ccw') {
    ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 2); ctx.drawImage(video, -rawW / 2, -rawH / 2, rawW, rawH);
  } else if (orient === 'landscape-cw') {
    ctx.translate(w / 2, h / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(video, -rawW / 2, -rawH / 2, rawW, rawH);
  } else if (orient === 'upside-down') {
    ctx.translate(w / 2, h / 2); ctx.rotate(Math.PI); ctx.drawImage(video, -rawW / 2, -rawH / 2, rawW, rawH);
  } else { ctx.drawImage(video, 0, 0, rawW, rawH); }
  ctx.restore();
  return { w, h };
}

function drawWatermark(ctx, w, h, pad, base, meta, userData, isLive = false) {
  const tpl = WATERMARK_TEMPLATES[watermarkState.theme] || WATERMARK_TEMPLATES[1];
  const els = watermarkState.elements;
  const isLandscapePhoto = w > h;
  const maxWmWidth = isLandscapePhoto ? Math.round(w * 0.6) : Math.round(w * 0.88);
  const innerPad = (tpl.theme === 'card' || tpl.theme === 'glass') ? Math.round(base * 0.55) : 0;
  const textAreaWidth = maxWmWidth - (innerPad * 2) - Math.round(base * 0.65);

  // Font setup
  const fontBadge = `800 ${Math.round(base * 0.72)}px Inter, sans-serif`;
  const fontDate = `700 ${Math.round(base * 0.66)}px Inter, sans-serif`;
  const fontAddr = `500 ${Math.round(base * 0.58)}px Inter, sans-serif`;
  const fontCoords = `700 ${Math.round(base * 0.58)}px "JetBrains Mono", monospace`;
  const fontNote = `600 ${Math.round(base * 0.54)}px Inter, sans-serif`;

  ctx.font = fontAddr; const addrLines = els.showAddr ? wrapText(ctx, meta.address, textAreaWidth, 3) : [];
  ctx.font = fontNote; const noteLines = els.showNote ? wrapText(ctx, 'Ket: ' + els.noteText, textAreaWidth, 2) : [];

  const headerBannerH = tpl.header ? Math.round(base * 1.15) : 0;
  const badgeRowH = Math.round(base * 1.32);
  const lineH = Math.round(base * 0.76);
  const footerH = Math.round(base * 0.74);

  let contentH = 0;
  if (els.showTime || tpl.badgeBg) contentH += badgeRowH + Math.round(base * 0.3);
  if (els.showTime) contentH += lineH;
  contentH += addrLines.length * lineH;
  if (els.showCoords) contentH += lineH;
  contentH += noteLines.length * lineH;
  contentH += footerH;

  const wmTotalH = headerBannerH + (innerPad * 2) + contentH;
  const wmY = h - wmTotalH - pad;
  const wmX = pad;

  // BG Box
  if (tpl.theme === 'card' || tpl.theme === 'glass') {
    ctx.save(); ctx.fillStyle = tpl.theme === 'glass' ? 'rgba(15,23,42,0.76)' : 'rgba(15,23,42,0.86)';
    rr(ctx, wmX, wmY, maxWmWidth, wmTotalH, Math.round(base * 0.45)); ctx.fill(); ctx.restore();
  }

  // Header Banner
  if (tpl.header) {
    ctx.save(); ctx.fillStyle = tpl.accent;
    rr(ctx, wmX, wmY, maxWmWidth, headerBannerH, [Math.round(base * 0.45), Math.round(base * 0.45), 0, 0]); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = `800 ${Math.round(base * 0.48)}px Inter, sans-serif`; ctx.textBaseline = 'middle';
    ctx.fillText(tpl.header, wmX + innerPad, wmY + headerBannerH / 2); ctx.restore();
  }

  let curX = wmX + innerPad; let curY = wmY + headerBannerH + innerPad;
  ctx.save(); ctx.textBaseline = 'middle';
  const bpx = Math.round(base * 0.42); const gap = Math.round(base * 0.24); const rad = Math.round(base * 0.22);

  // Row 1: ID / Time / Mode
  if (els.showTime || tpl.badgeBg) {
    ctx.font = fontBadge;
    const idStr = userData.id_petugas || 'TAMU';
    const idW = ctx.measureText(idStr).width + (bpx * 2);
    ctx.fillStyle = tpl.badgeBg; rr(ctx, curX, curY, idW, badgeRowH, rad); ctx.fill();
    ctx.fillStyle = tpl.badgeFg; ctx.fillText(idStr, curX + bpx, curY + badgeRowH / 2 + 1);

    if (els.showTime) {
      const timeX = curX + idW + gap;
      const tStr = meta.time_label || '--:--';
      ctx.font = fontBadge; const tW = ctx.measureText(tStr).width + (bpx * 2);
      ctx.fillStyle = '#FFF'; rr(ctx, timeX, curY, tW, badgeRowH, rad); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.fillText(tStr, timeX + bpx, curY + badgeRowH / 2 + 1);
      
      const progX = timeX + tW + gap;
      ctx.font = `800 ${Math.round(base * 0.62)}px Inter, sans-serif`;
      const pStr = (meta.mode || '0') + '%';
      const pW = ctx.measureText(pStr).width + Math.round(bpx * 1.6);
      ctx.fillStyle = tpl.accent; rr(ctx, progX, curY, pW, badgeRowH, rad); ctx.fill();
      ctx.fillStyle = '#FFF'; ctx.fillText(pStr, progX + Math.round(bpx * 0.8), curY + badgeRowH / 2 + 1);
    }
    curY += badgeRowH + Math.round(base * 0.3);
  }
  ctx.restore();

  // Detail Text
  const lineStartY = curY;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = Math.max(3, Math.round(base * 0.2)); ctx.shadowOffsetY = 2;
  ctx.strokeStyle = tpl.accent; ctx.lineWidth = Math.max(3, Math.round(base * 0.12)); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(curX + 2, lineStartY + 2); ctx.lineTo(curX + 2, lineStartY + contentH - footerH - 8); ctx.stroke();

  const textX = curX + Math.round(base * 0.52); ctx.textBaseline = 'top';
  if (els.showTime) {
    ctx.fillStyle = '#FFF'; ctx.font = fontDate; ctx.fillText(meta.date_label || '', textX, curY); curY += lineH;
  }
  if (els.showAddr) {
    ctx.fillStyle = '#F8FAFC'; ctx.font = fontAddr;
    addrLines.forEach(l => { ctx.fillText(l, textX, curY); curY += lineH; });
  }
  if (els.showCoords) {
    ctx.fillStyle = '#FDE047'; ctx.font = fontCoords; ctx.fillText(meta.coords || '', textX, curY + 2); curY += lineH;
  }
  if (els.showNote && noteLines.length > 0) {
    ctx.fillStyle = '#BAE6FD'; ctx.font = fontNote;
    noteLines.forEach(l => { ctx.fillText(l, textX, curY + 2); curY += lineH; });
  }

  curY += Math.round(base * 0.1);
  ctx.fillStyle = '#E2E8F0'; ctx.font = `500 ${Math.round(base * 0.48)}px Inter, sans-serif`;
  ctx.fillText('✔ Timemark keaslian waktu & GPS', curX, curY);
  ctx.restore();

  // Mini Logo Khusus Timemark
  if (tpl.showMiniLogo && watermarkState.logo?.imageObj && !isLive) {
    const sz = Math.round(base * 1.2); const lx = wmX + maxWmWidth - sz - innerPad; const ly = wmY + wmTotalH - sz - innerPad;
    ctx.save(); rr(ctx, lx, ly, sz, sz, Math.round(base * 0.2)); ctx.clip();
    ctx.drawImage(watermarkState.logo.imageObj, lx, ly, sz, sz); ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = '#FFF'; rr(ctx, lx, ly, sz, sz, Math.round(base * 0.2)); ctx.stroke();
  }
}

export function renderWatermark(canvas, videoSource, rawW, rawH, userData, meta) {
  const ctx = canvas.getContext('2d');
  const { w, h } = drawRotatedVideo(ctx, canvas, videoSource, rawW, rawH, watermarkState.orientation);
  const shortSide = Math.min(w, h);
  const base = Math.max(24, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);

  // Logo Utama
  if (watermarkState.elements.logo && watermarkState.logo?.imageObj) {
    const sz = Math.round(shortSide * 0.135); const lx = w - sz - pad; const ly = pad;
    ctx.save(); rr(ctx, lx, ly, sz, sz, Math.round(sz * 0.16)); ctx.clip();
    ctx.drawImage(watermarkState.logo.imageObj, lx, ly, sz, sz); ctx.restore();
    ctx.lineWidth = Math.max(2, Math.round(sz * 0.032)); ctx.strokeStyle = '#FFF'; rr(ctx, lx, ly, sz, sz, Math.round(sz * 0.16)); ctx.stroke();
  }

  drawWatermark(ctx, w, h, pad, base, meta, userData);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function renderTemplateThumbnail(tpl, tw = 200, th = 150) {
  const cvs = document.createElement('canvas'); cvs.width = tw; cvs.height = th;
  const ctx = cvs.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, tw, th); grad.addColorStop(0, '#334155'); grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, tw, th);

  const pad = tw * 0.04; const boxW = tw * 0.65; const boxH = th * 0.55; const boxY = th - boxH - pad;
  if (tpl.theme === 'card' || tpl.theme === 'glass') {
    ctx.fillStyle = tpl.theme === 'glass' ? 'rgba(15,23,42,0.8)' : 'rgba(15,23,42,0.9)';
    rr(ctx, pad, boxY, boxW, boxH, tw * 0.03); ctx.fill();
  }
  if (tpl.header) {
    ctx.fillStyle = tpl.accent; rr(ctx, pad, boxY, boxW, th * 0.12, [tw * 0.03, tw * 0.03, 0, 0]); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = `bold ${tw * 0.035}px Inter`; ctx.fillText(tpl.header, pad + tw * 0.02, boxY + th * 0.08);
  }
  ctx.fillStyle = '#FFF'; ctx.font = `bold ${tw * 0.04}px Inter`;
  ctx.fillText('09:30', pad + tw * 0.03, boxY + th * 0.25);
  ctx.fillStyle = '#94A3B8'; ctx.font = `${tw * 0.03}px Inter`;
  ctx.fillText('Jl. Contoh No.1, Kota', pad + tw * 0.03, boxY + th * 0.35);
  return cvs;
}

export function renderLivePreviewToCanvas(canvas, meta) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1; const rect = canvas.getBoundingClientRect();
  const cw = Math.max(rect.width * dpr, 320); const ch = Math.round(cw * 1.33);
  canvas.width = cw; canvas.height = ch;
  const grad = ctx.createLinearGradient(0, 0, cw, ch); grad.addColorStop(0, '#475569'); grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, cw, ch);

  const shortSide = Math.min(cw, ch); const base = Math.max(12, Math.round(shortSide * 0.042)); const pad = Math.round(shortSide * 0.036);
  if (watermarkState.elements.logo && watermarkState.logo?.imageObj) {
    const sz = Math.round(shortSide * 0.135); ctx.drawImage(watermarkState.logo.imageObj, cw - sz - pad, pad, sz, sz);
  }
  drawWatermark(ctx, cw, ch, pad, base, meta, { id_petugas: meta.petugas_id }, true);
}
