// assets/js/camera-watermark.js

export const WATERMARK_TEMPLATES = {
  1: { name: 'Timemark PUPR', theme: 'pupr', accent: '#F59E0B', badgeBg: '#F59E0B', badgeFg: '#0F172A', header: 'INSPEKSI BBWS BRANTAS', locked: ['showTime', 'showCoords'] },
  2: { name: 'Proyek', theme: 'card', accent: '#DC2626', badgeBg: '#DC2626', badgeFg: '#FFFFFF', header: 'CATATAN PROYEK' },
  3: { name: 'Absensi', theme: 'absensi', accent: '#1D4ED8', badgeBg: '#FACC15', badgeFg: '#0F172A', header: 'ABSENSI LAPANGAN' },
  4: { name: 'Patroli', theme: 'patroli', accent: '#1E40AF', badgeBg: '#1E40AF', badgeFg: '#FFFFFF', header: 'PATROLI KEAMANAN' },
  5: { name: 'Tugas', theme: 'tugas', accent: '#EF4444', badgeBg: '#EF4444', badgeFg: '#FFFFFF', header: 'TUGAS LAPANGAN' },
  6: { name: 'Cuaca & Bencana', theme: 'glass', accent: '#06B6D4', badgeBg: '#0EA5E9', badgeFg: '#FFFFFF', header: 'LAPORAN CUACA' },
  7: { name: 'Minimalis', theme: 'minimal', accent: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.9)', badgeFg: '#0F172A', header: null },
  8: { name: 'Pribadi', theme: 'pribadi', accent: '#10B981', badgeBg: '#10B981', badgeFg: '#FFFFFF', header: 'CATATAN PRIBADI' }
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
    showMap: false,
    showCompass: false,
    showSmallLogo: false,
    noteText: ''
  },
  logo: { imageObj: null, position: 'top-right', size: 64, opacity: 100 },
  orientation: 'portrait'
};

export function initLogo() {
  const img = new Image(); img.crossOrigin = 'anonymous';
  img.onload = () => { watermarkState.logo.imageObj = img; };
  img.src = 'assets/img/logo-bbws.svg';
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
  const maxWmWidth = isLandscapePhoto ? Math.round(w * 0.65) : Math.round(w * 0.88);
  
  // Box style per template
  let bgColor = null, borderLeft = null, borderColor = null, radius = Math.round(base * 0.45);
  if (tpl.theme === 'pupr') { bgColor = 'rgba(30, 58, 138, 0.9)'; borderLeft = true; borderColor = '#F59E0B'; }
  else if (tpl.theme === 'card') { bgColor = 'rgba(15, 23, 42, 0.88)'; }
  else if (tpl.theme === 'absensi') { bgColor = 'rgba(250, 204, 21, 0.95)'; }
  else if (tpl.theme === 'patroli') { bgColor = 'rgba(30, 64, 175, 0.9)'; }
  else if (tpl.theme === 'tugas') { bgColor = 'rgba(51, 65, 85, 0.95)'; }
  else if (tpl.theme === 'glass') { bgColor = 'rgba(15, 23, 42, 0.65)'; }
  else if (tpl.theme === 'pribadi') { bgColor = 'rgba(16, 185, 129, 0.85)'; }
  else if (tpl.theme === 'minimal') { bgColor = null; }

  const innerPad = bgColor ? Math.round(base * 0.55) : 0;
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
  if (els.showMap) contentH += Math.round(base * 2.5); // Space untuk peta
  if (els.showCompass) contentH += lineH;
  contentH += noteLines.length * lineH;
  contentH += footerH;

  const wmTotalH = headerBannerH + (innerPad * 2) + contentH;
  const wmY = h - wmTotalH - pad;
  const wmX = pad;

  // BG Box
  if (bgColor) {
    ctx.save(); ctx.fillStyle = bgColor;
    rr(ctx, wmX, wmY, maxWmWidth, wmTotalH, radius); ctx.fill();
    
    // Style Khusus Timemark PUPR (Garis Kuning Kiri)
    if (borderLeft) {
      ctx.fillStyle = borderColor;
      rr(ctx, wmX, wmY, Math.round(base * 0.25), wmTotalH, [radius, 0, 0, radius]); ctx.fill();
    }
    ctx.restore();
  }

  // Header Banner
  if (tpl.header) {
    ctx.save(); ctx.fillStyle = tpl.accent;
    rr(ctx, wmX, wmY, maxWmWidth, headerBannerH, [radius, radius, 0, 0]); ctx.fill();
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

  // Detail Text & Elemen Tambahan
  const lineStartY = curY;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = Math.max(3, Math.round(base * 0.2)); ctx.shadowOffsetY = 2;
  
  if (!bgColor) { // Jika minimalis, kasih garis aksen kiri
    ctx.strokeStyle = tpl.accent; ctx.lineWidth = Math.max(3, Math.round(base * 0.12)); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(curX + 2, lineStartY + 2); ctx.lineTo(curX + 2, lineStartY + contentH - footerH - 8); ctx.stroke();
  }

  const textX = curX + Math.round(base * 0.52); ctx.textBaseline = 'top';
  
  // Waktu & Tanggal
  if (els.showTime) {
    ctx.fillStyle = (tpl.theme === 'absensi') ? '#000' : '#FFF'; 
    ctx.font = fontDate; ctx.fillText(meta.date_label || '', textX, curY); curY += lineH;
  }

  // Alamat
  if (els.showAddr) {
    ctx.fillStyle = (tpl.theme === 'absensi') ? '#000' : '#F8FAFC'; 
    ctx.font = fontAddr;
    addrLines.forEach(l => { ctx.fillText(l, textX, curY); curY += lineH; });
  }

  // Koordinat
  if (els.showCoords) {
    ctx.fillStyle = (tpl.theme === 'absensi') ? '#1E3A8A' : '#FDE047'; 
    ctx.font = fontCoords; 
    let coordStr = meta.coords || '';
    if (els.showCompass) coordStr += ` | ${meta.heading || 0}°`;
    ctx.fillText(coordStr, textX, curY + 2); curY += lineH;
  }

  // Mini Peta (Placeholder)
  if (els.showMap) {
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; rr(ctx, textX, curY, Math.round(base * 4), Math.round(base * 2), 4); ctx.fill();
    ctx.fillStyle = '#94A3B8'; ctx.font = `500 ${Math.round(base * 0.4)}px Inter`; 
    ctx.fillText('[ MAP PREVIEW ]', textX + 10, curY + 15);
    curY += Math.round(base * 2.5);
  }

  // Catatan
  if (els.showNote && noteLines.length > 0) {
    ctx.fillStyle = (tpl.theme === 'absensi') ? '#333' : '#BAE6FD'; 
    ctx.font = fontNote;
    noteLines.forEach(l => { ctx.fillText(l, textX, curY + 2); curY += lineH; });
  }

  // Footer (Mini Logo & Text)
  curY += Math.round(base * 0.1);
  ctx.fillStyle = (tpl.theme === 'absensi') ? '#000' : '#E2E8F0'; 
  ctx.font = `500 ${Math.round(base * 0.48)}px Inter, sans-serif`;
  
  if (els.showSmallLogo && watermarkState.logo?.imageObj && !isLive) {
    const sz = Math.round(base * 0.7);
    ctx.drawImage(watermarkState.logo.imageObj, curX, curY, sz, sz);
    ctx.fillText('Timemark keaslian waktu & GPS', curX + sz + 6, curY + 2);
  } else {
    ctx.fillText('✔ Timemark keaslian waktu & GPS', curX, curY);
  }
  ctx.restore();
}

export function renderWatermark(canvas, videoSource, rawW, rawH, userData, meta) {
  const ctx = canvas.getContext('2d');
  const { w, h } = drawRotatedVideo(ctx, canvas, videoSource, rawW, rawH, watermarkState.orientation);
  const shortSide = Math.min(w, h);
  const base = Math.max(24, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);

  // Logo Utama
  if (watermarkState.elements.logo && watermarkState.logo?.imageObj) {
    const sz = Math.round(shortSide * 0.135 * (watermarkState.logo.size / 64)); 
    let lx = w - sz - pad; let ly = pad;
    if (watermarkState.logo.position === 'top-left') { lx = pad; ly = pad; }
    else if (watermarkState.logo.position === 'bottom-left') { lx = pad; ly = h - sz - pad; }
    else if (watermarkState.logo.position === 'bottom-right') { lx = w - sz - pad; ly = h - sz - pad; }
    
    ctx.save(); ctx.globalAlpha = watermarkState.logo.opacity / 100;
    rr(ctx, lx, ly, sz, sz, Math.round(sz * 0.16)); ctx.clip();
    ctx.drawImage(watermarkState.logo.imageObj, lx, ly, sz, sz); ctx.restore();
    ctx.lineWidth = Math.max(2, Math.round(sz * 0.032)); ctx.strokeStyle = '#FFF'; rr(ctx, lx, ly, sz, sz, Math.round(sz * 0.16)); ctx.stroke();
  }

  drawWatermark(ctx, w, h, pad, base, meta, userData);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function renderTemplateThumbnail(tpl, tw = 200, th = 150) {
  const cvs = document.createElement('canvas'); cvs.width = tw; cvs.height = th;
  const ctx = cvs.getContext('2d');
  // Sesuaikan warna background thumbnail dengan tema
  let bgCol = '#334155'; 
  if (tpl.theme === 'absensi') bgCol = '#FACC15';
  else if (tpl.theme === 'pribadi') bgCol = '#10B981';
  else if (tpl.theme === 'glass') bgCol = '#0EA5E9';
  else if (tpl.theme === 'patroli') bgCol = '#1E40AF';
  
  ctx.fillStyle = bgCol; ctx.fillRect(0, 0, tw, th);

  const pad = tw * 0.04; const boxW = tw * 0.65; const boxH = th * 0.55; const boxY = th - boxH - pad;
  ctx.fillStyle = (tpl.theme === 'absensi') ? '#000' : '#FFF'; 
  ctx.font = `bold ${tw * 0.08}px Inter`;
  ctx.fillText(tpl.name, pad, th * 0.3);
  
  if (tpl.header) {
    ctx.fillStyle = tpl.accent; rr(ctx, pad, boxY, boxW, th * 0.15, [tw * 0.03, tw * 0.03, 0, 0]); ctx.fill();
    ctx.fillStyle = '#FFF'; ctx.font = `bold ${tw * 0.04}px Inter`; ctx.fillText(tpl.header, pad + tw * 0.02, boxY + th * 0.1);
  }
  ctx.fillStyle = (tpl.theme === 'absensi') ? '#000' : '#FFF'; 
  ctx.font = `bold ${tw * 0.05}px Inter`;
  ctx.fillText('09:30', pad + tw * 0.03, boxY + th * 0.28);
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
    const sz = Math.round(shortSide * 0.135 * (watermarkState.logo.size / 64)); 
    let lx = cw - sz - pad; let ly = pad;
    if (watermarkState.logo.position === 'top-left') { lx = pad; }
    else if (watermarkState.logo.position === 'bottom-left') { lx = pad; ly = ch - sz - pad; }
    else if (watermarkState.logo.position === 'bottom-right') { lx = cw - sz - pad; ly = ch - sz - pad; }
    
    ctx.save(); ctx.globalAlpha = watermarkState.logo.opacity / 100;
    ctx.drawImage(watermarkState.logo.imageObj, lx, ly, sz, sz); ctx.restore();
  }
  drawWatermark(ctx, cw, ch, pad, base, meta, { id_petugas: meta.petugas_id }, true);
}
