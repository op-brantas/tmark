// assets/js/camera-watermark.js

export const watermarkState = {
  theme: 1, // 1: Timemark, 2: Kartu Inspeksi, 3: Dark Glass, 4: Minimalis
  logo: {
    visible: true,
    src: 'assets/img/logo-bbws.svg',
    position: 'top-right', // top-left, top-right, bottom-left, bottom-right
    size: 64,
    opacity: 100,
    stroke: true,
    rounded: true,
    imageObj: null
  },
  orientation: 'portrait' // portrait, landscape-ccw, landscape-cw, upside-down
};

// Inisialisasi gambar logo
export function initLogo() {
  watermarkState.logo.imageObj = new Image();
  watermarkState.logo.imageObj.crossOrigin = 'anonymous';
  watermarkState.logo.imageObj.src = watermarkState.logo.src;
}

// Fungsi untuk membungkus teks panjang (Alamat)
function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const testLine = currentLine ? currentLine + ' ' + words[i] : words[i];
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines.slice(0, 3); // Maksimal 3 baris
}

// ==========================================
// FUNGSI UTAMA: MENGGAMBAR WATERMARK
// ==========================================
export function renderWatermark(canvas, videoSource, rawW, rawH, userData, meta) {
  const ctx = canvas.getContext('2d');
  const orient = watermarkState.orientation;
  const isPhysLandscape = (orient === 'landscape-ccw' || orient === 'landscape-cw');
  
  // 1. Atur Dimensi Canvas & Rotasi
  const swapDimensions = isPhysLandscape && (rawW < rawH);
  const needRotateFrame = swapDimensions || (orient === 'upside-down');

  const w = swapDimensions ? rawH : rawW;
  const h = swapDimensions ? rawW : rawH;
  canvas.width = w;
  canvas.height = h;

  ctx.save();
  if (needRotateFrame) {
    if (orient === 'landscape-ccw') {
      ctx.translate(0, h); ctx.rotate(-Math.PI / 2);
    } else if (orient === 'landscape-cw') {
      ctx.translate(w, 0); ctx.rotate(Math.PI / 2);
    } else if (orient === 'upside-down') {
      ctx.translate(w, h); ctx.rotate(Math.PI);
    }
  }
  
  // Gambar video ke canvas
  ctx.drawImage(videoSource, 0, 0, rawW, rawH);
  ctx.restore();

  // 2. Gambar Logo
  const shortSide = Math.min(w, h);
  const base = Math.max(24, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);
  
  const l = watermarkState.logo;
  if (l.visible && l.imageObj && l.imageObj.complete && l.imageObj.naturalWidth > 0) {
    try {
      const logoScale = l.size / 64;
      const sz = Math.round(shortSide * 0.135 * logoScale);
      let lx = w - sz - pad;
      let ly = pad;
      if (l.position === 'top-left') { lx = pad; ly = pad; }
      else if (l.position === 'bottom-left') { lx = pad; ly = h - sz - pad; }
      else if (l.position === 'bottom-right') { lx = w - sz - pad; ly = h - sz - pad; }

      ctx.save();
      ctx.globalAlpha = l.opacity / 100;
      ctx.beginPath();
      ctx.roundRect(lx, ly, sz, sz, l.rounded ? Math.round(sz * 0.16) : 0);
      ctx.save();
      ctx.clip();
      ctx.drawImage(l.imageObj, lx, ly, sz, sz);
      ctx.restore();
      if (l.stroke) {
        ctx.lineWidth = Math.max(2, Math.round(sz * 0.032));
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
      ctx.restore();
    } catch (e) {
      console.warn('Gagal menggambar logo:', e);
    }
  }

  // 3. Gambar Watermark Teks
  const isLandscapePhoto = w > h;
  const maxWmWidth = isLandscapePhoto ? Math.round(w * 0.54) : Math.round(w * 0.84);
  const innerPad = (watermarkState.theme === 2 || watermarkState.theme === 3) ? Math.round(base * 0.55) : 0;
  const textAreaWidth = maxWmWidth - (innerPad * 2) - Math.round(base * 0.65);

  const idStr = userData.id_pegawai || 'OPI-SP-1';
  const timeStr = meta.time_label;
  const progStr = meta.mode + '%';
  const dateStr = meta.date_label;
  const addrStr = meta.address;
  const coordsStr = meta.coords;
  const noteStr = meta.note || '';

  const fontBadge = `800 ${Math.round(base * 0.72)}px Inter, sans-serif`;
  const fontProg = `800 ${Math.round(base * 0.62)}px Inter, sans-serif`;
  const fontDate = `700 ${Math.round(base * 0.66)}px Inter, sans-serif`;
  const fontAddr = `500 ${Math.round(base * 0.58)}px Inter, sans-serif`;
  const fontCoords = `700 ${Math.round(base * 0.58)}px "JetBrains Mono", monospace`;
  const fontNote = `600 ${Math.round(base * 0.54)}px Inter, sans-serif`;
  const fontFooter = `500 ${Math.round(base * 0.48)}px Inter, sans-serif`;

  ctx.font = fontAddr;
  const addrLines = wrapText(ctx, addrStr, textAreaWidth);
  ctx.font = fontNote;
  const noteLines = noteStr ? wrapText(ctx, 'Ket: ' + noteStr, textAreaWidth) : [];

  const headerBannerH = (watermarkState.theme === 2) ? Math.round(base * 1.15) : 0;
  const badgeRowH = Math.round(base * 1.32);
  const dateLineH = Math.round(base * 0.92);
  const addrLineH = Math.round(base * 0.76);
  const coordsLineH = Math.round(base * 0.84);
  const noteLineH = Math.round(base * 0.72);
  const footerLineH = Math.round(base * 0.74);

  const detailBlockH = dateLineH + (addrLines.length * addrLineH) + coordsLineH + (noteLines.length * noteLineH) + Math.round(base * 0.15);
  const totalContentH = badgeRowH + Math.round(base * 0.35) + detailBlockH + Math.round(base * 0.25) + footerLineH;
  const wmTotalH = headerBannerH + (innerPad * 2) + totalContentH;
  
  const wmY = h - wmTotalH - pad;
  const wmX = pad;

  // Background kotak (untuk Theme 2 & 3)
  if (watermarkState.theme === 2 || watermarkState.theme === 3) {
    ctx.save();
    ctx.fillStyle = watermarkState.theme === 3 ? 'rgba(15, 23, 42, 0.76)' : 'rgba(15, 23, 42, 0.84)';
    ctx.beginPath();
    ctx.roundRect(wmX, wmY, maxWmWidth, wmTotalH, Math.round(base * 0.45));
    ctx.fill();
    ctx.restore();
  }

  // Header Banner (Theme 2)
  if (watermarkState.theme === 2) {
    ctx.save();
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.roundRect(wmX, wmY, maxWmWidth, headerBannerH, [Math.round(base * 0.45), Math.round(base * 0.45), 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(base * 0.48)}px Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('INSPEKSI LAPANGAN • BBWS BRANTAS', wmX + innerPad, wmY + headerBannerH / 2);
    ctx.restore();
  }

  // Badge Row (ID, Jam, Mode)
  let curX = wmX + innerPad;
  let curY = wmY + headerBannerH + innerPad;

  ctx.save();
  ctx.textBaseline = 'middle';
  const badgePadX = Math.round(base * 0.42);
  const badgeGap = Math.round(base * 0.24);
  const badgeRadius = Math.round(base * 0.22);

  ctx.font = fontBadge;
  const idTextW = ctx.measureText(idStr).width;
  const idBoxW = idTextW + (badgePadX * 2);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(curX, curY, idBoxW, badgeRowH, badgeRadius);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillText(idStr, curX + badgePadX, curY + badgeRowH / 2 + 1);

  const timeX = curX + idBoxW + badgeGap;
  const timeTextW = ctx.measureText(timeStr).width;
  const timeBoxW = timeTextW + (badgePadX * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.roundRect(timeX, curY, timeBoxW, badgeRowH, badgeRadius);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillText(timeStr, timeX + badgePadX, curY + badgeRowH / 2 + 1);

  const progX = timeX + timeBoxW + badgeGap;
  ctx.font = fontProg;
  const progTextW = ctx.measureText(progStr).width;
  const progBoxW = progTextW + Math.round(badgePadX * 1.6);
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.roundRect(progX, curY, progBoxW, badgeRowH, badgeRadius);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(progStr, progX + Math.round(badgePadX * 0.8), curY + badgeRowH / 2 + 1);
  ctx.restore();

  // Detail Teks (Tanggal, Alamat, Koordinat)
  curY += badgeRowH + Math.round(base * 0.38);
  const lineStartY = curY;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = Math.max(4, Math.round(base * 0.22));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;

  // Garis aksen kuning di kiri
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = Math.max(4, Math.round(base * 0.14));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(curX + 2, lineStartY + 2);
  ctx.lineTo(curX + 2, lineStartY + detailBlockH - 4);
  ctx.stroke();

  const textX = curX + Math.round(base * 0.52);
  ctx.textBaseline = 'top';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontDate;
  ctx.fillText(dateStr, textX, curY);
  curY += dateLineH;

  ctx.fillStyle = '#F8FAFC';
  ctx.font = fontAddr;
  addrLines.forEach(line => {
    ctx.fillText(line, textX, curY);
    curY += addrLineH;
  });

  ctx.fillStyle = '#FDE047';
  ctx.font = fontCoords;
  ctx.fillText(coordsStr, textX, curY + 2);
  curY += coordsLineH;

  if (noteLines.length > 0) {
    ctx.fillStyle = '#BAE6FD';
    ctx.font = fontNote;
    noteLines.forEach(line => {
      ctx.fillText(line, textX, curY + 2);
      curY += noteLineH;
    });
  }

  curY += Math.round(base * 0.18);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = fontFooter;
  ctx.fillText('✔ Timemark BBWS menjamin keaslian waktu & GPS', curX, curY);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.85);
}