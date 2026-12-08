const STORAGE_KEY = 'bbws_watermark_state_v4';
export const DEFAULT_LOGO_SRC = 'assets/img/logo-bbws.svg';

export const WATERMARK_TEMPLATES = {
  1: {
    id: 1,
    key: 'timemark',
    name: 'Timemark PUPR',
    accent: '#F59E0B',
    badgeBg: '#F59E0B',
    badgeFg: '#0F172A',
    boxBg: 'rgba(15, 23, 42, 0.80)',
    locked: ['showTime', 'showCoords']
  },
  2: {
    id: 2,
    key: 'tugas',
    name: 'Tugas Lapangan',
    accent: '#0A84FF',
    badgeBg: '#0A84FF',
    badgeFg: '#FFFFFF',
    boxBg: 'rgba(15, 23, 42, 0.86)',
    locked: []
  },
  3: {
    id: 3,
    key: 'inspeksi',
    name: 'Inspeksi Saluran',
    accent: '#FF9F0A',
    badgeBg: '#FF9F0A',
    badgeFg: '#0F172A',
    boxBg: 'rgba(28, 28, 30, 0.88)',
    locked: ['showCoords']
  },
  4: {
    id: 4,
    key: 'proyek',
    name: 'Proyek',
    accent: '#FACC15',
    badgeBg: '#FACC15',
    badgeFg: '#0F172A',
    boxBg: 'rgba(15, 23, 42, 0.88)',
    locked: []
  },
  5: {
    id: 5,
    key: 'patroli',
    name: 'Patroli',
    accent: '#FF3B30',
    badgeBg: '#FF3B30',
    badgeFg: '#FFFFFF',
    boxBg: 'rgba(28, 28, 30, 0.90)',
    locked: ['showTime', 'showCoords']
  },
  6: {
    id: 6,
    key: 'glass',
    name: 'Dark Glass',
    accent: '#38BDF8',
    badgeBg: 'rgba(56, 189, 248, 0.24)',
    badgeFg: '#E0F2FE',
    boxBg: 'rgba(15, 23, 42, 0.62)',
    locked: []
  },
  7: {
    id: 7,
    key: 'minimal',
    name: 'Minimalis',
    accent: '#30D158',
    badgeBg: 'rgba(255, 255, 255, 0.92)',
    badgeFg: '#0F172A',
    boxBg: null,
    locked: []
  }
};

export const watermarkState = {
  theme: 1,
  elements: {
    showTime: true,
    showAddr: true,
    showCoords: true,
    showCompass: false,
    showNote: false,
    showSmallLogo: false,
    noteText: ''
  },
  logo: {
    visible: true,
    src: DEFAULT_LOGO_SRC,
    customDataUrl: null,
    position: 'top-right', // 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
    size: 64,
    opacity: 100,
    stroke: true,
    rounded: true,
    imageObj: null
  },
  smallLogo: {
    src: DEFAULT_LOGO_SRC,
    customDataUrl: null,
    imageObj: null
  },
  orientation: 'portrait' // 'portrait' | 'landscape-ccw' | 'landscape-cw' | 'upside-down'
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Array.isArray(r) ? r : [r, r, r, r];
  const [tl, tr, br, bl] = radius.map((v) => Math.max(0, Number(v) || 0));

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  else ctx.lineTo(x + w, y);

  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  else ctx.lineTo(x + w, y + h);

  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  else ctx.lineTo(x, y + h);

  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  else ctx.lineTo(x, y);

  ctx.closePath();
}

function loadImageElement(src, onDone) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (typeof onDone === 'function') onDone(img);
  };
  img.onerror = () => {
    if (src !== DEFAULT_LOGO_SRC) {
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => { if (typeof onDone === 'function') onDone(fallback); };
      fallback.onerror = () => { if (typeof onDone === 'function') onDone(null); };
      fallback.src = DEFAULT_LOGO_SRC;
    } else if (typeof onDone === 'function') {
      onDone(null);
    }
  };
  img.src = src;
  return img;
}

export function initLogos(onLoaded) {
  const mainSrc = watermarkState.logo.customDataUrl || DEFAULT_LOGO_SRC;
  const smallSrc = watermarkState.smallLogo.customDataUrl || DEFAULT_LOGO_SRC;

  watermarkState.logo.src = mainSrc;
  watermarkState.smallLogo.src = smallSrc;

  let loadedCount = 0;
  const checkDone = () => {
    loadedCount += 1;
    if (typeof onLoaded === 'function') {
      onLoaded({
        mainImg: watermarkState.logo.imageObj,
        smallImg: watermarkState.smallLogo.imageObj,
        count: loadedCount
      });
    }
  };

  watermarkState.logo.imageObj = loadImageElement(mainSrc, (img) => {
    watermarkState.logo.imageObj = img;
    checkDone();
  });

  watermarkState.smallLogo.imageObj = loadImageElement(smallSrc, (img) => {
    watermarkState.smallLogo.imageObj = img;
    checkDone();
  });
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
  const tpl = WATERMARK_TEMPLATES[watermarkState.theme] || WATERMARK_TEMPLATES[1];
  const locked = tpl.locked || [];
  if (locked.includes('showTime')) watermarkState.elements.showTime = true;
  if (locked.includes('showCoords')) watermarkState.elements.showCoords = true;
}

export function saveWatermarkState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        theme: watermarkState.theme,
        elements: { ...watermarkState.elements },
        logo: {
          visible: watermarkState.logo.visible,
          customDataUrl: watermarkState.logo.customDataUrl || null,
          position: watermarkState.logo.position,
          size: watermarkState.logo.size,
          opacity: watermarkState.logo.opacity,
          stroke: watermarkState.logo.stroke,
          rounded: watermarkState.logo.rounded
        },
        smallLogo: {
          customDataUrl: watermarkState.smallLogo.customDataUrl || null
        }
      })
    );
  } catch (_) {}
}

export function loadWatermarkState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);

    if (parsed.theme && WATERMARK_TEMPLATES[parsed.theme]) {
      watermarkState.theme = Number(parsed.theme);
    }
    if (parsed.elements && typeof parsed.elements === 'object') {
      watermarkState.elements = { ...watermarkState.elements, ...parsed.elements };
    }
    if (parsed.logo && typeof parsed.logo === 'object') {
      watermarkState.logo = {
        ...watermarkState.logo,
        ...parsed.logo,
        imageObj: watermarkState.logo.imageObj
      };
    }
    if (parsed.smallLogo && typeof parsed.smallLogo === 'object') {
      watermarkState.smallLogo = {
        ...watermarkState.smallLogo,
        ...parsed.smallLogo,
        imageObj: watermarkState.smallLogo.imageObj
      };
    }
    enforceTemplateLocks();
  } catch (_) {}
}

export function getCompassDirection(deg) {
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const normalized = ((Number(deg) % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

export function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = currentLine ? `${currentLine} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = words[i];
      if (lines.length === maxLines - 1) {
        currentLine = words.slice(i).join(' ');
        break;
      }
    } else {
      currentLine = candidate;
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines.slice(0, maxLines);
}

function drawVideoFrame(ctx, canvas, videoSource, rawW, rawH, orient, isFrontCamera = false, zoomLevel = 1.0) {
  const isPhysLandscape = orient === 'landscape-ccw' || orient === 'landscape-cw';
  const swapDimensions = isPhysLandscape && rawW < rawH;

  const w = swapDimensions ? rawH : rawW;
  const h = swapDimensions ? rawW : rawH;

  canvas.width = w;
  canvas.height = h;

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);

  if (orient === 'landscape-ccw') ctx.rotate(-Math.PI / 2);
  else if (orient === 'landscape-cw') ctx.rotate(Math.PI / 2);
  else if (orient === 'upside-down') ctx.rotate(Math.PI);

  if (isFrontCamera) ctx.scale(-1, 1);

  if (zoomLevel > 1.0) {
    const zw = rawW / zoomLevel;
    const zh = rawH / zoomLevel;
    ctx.drawImage(videoSource, (rawW - zw) / 2, (rawH - zh) / 2, zw, zh, -rawW / 2, -rawH / 2, rawW, rawH);
  } else {
    ctx.drawImage(videoSource, -rawW / 2, -rawH / 2, rawW, rawH);
  }
  ctx.restore();

  return { w, h };
}

function drawLogoLayer(ctx, w, h, pad, shortSide) {
  const l = watermarkState.logo;
  if (!l.visible || !l.imageObj || !l.imageObj.complete || l.imageObj.naturalWidth <= 0) {
    return;
  }

  try {
    const logoScale = (Number(l.size) || 64) / 64;
    const sz = Math.max(24, Math.round(shortSide * 0.135 * logoScale));

    let lx = w - sz - pad;
    let ly = pad;

    if (l.position === 'top-left') {
      lx = pad;
      ly = pad;
    } else if (l.position === 'bottom-left') {
      lx = pad;
      ly = h - sz - pad;
    } else if (l.position === 'bottom-right') {
      lx = w - sz - pad;
      ly = h - sz - pad;
    }

    const radius = l.rounded ? Math.round(sz * 0.16) : 0;

    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0.05, (Number(l.opacity) || 100) / 100));

    drawRoundedRect(ctx, lx, ly, sz, sz, radius);
    ctx.save();
    ctx.clip();
    ctx.drawImage(l.imageObj, lx, ly, sz, sz);
    ctx.restore();

    if (l.stroke) {
      ctx.lineWidth = Math.max(2, Math.round(sz * 0.032));
      ctx.strokeStyle = '#FFFFFF';
      drawRoundedRect(ctx, lx, ly, sz, sz, radius);
      ctx.stroke();
    }

    ctx.restore();
  } catch (err) {
    console.warn('Gagal menggambar logo:', err);
  }
}

function drawWatermarkBlock(ctx, w, h, pad, base, userData = {}, meta = {}) {
  enforceTemplateLocks();

  const tpl = WATERMARK_TEMPLATES[watermarkState.theme] || WATERMARK_TEMPLATES[1];
  const els = watermarkState.elements;

  const isLandscapePhoto = w > h;
  const maxWmWidth = isLandscapePhoto ? Math.round(w * 0.58) : Math.round(w * 0.88);
  const hasBox = Boolean(tpl.boxBg);
  const innerPad = hasBox ? Math.round(base * 0.55) : 4;
  const textAreaWidth = Math.max(140, maxWmWidth - innerPad * 2 - Math.round(base * 0.6));

  const namaStr = String(userData.nama || meta.petugas_nama || '').trim();
  const idStr = String(userData.id_pegawai || userData.id_petugas || meta.petugas_id || 'OPI-SP-1').trim();
  const judulKonteks = String(meta.judul_tugas || meta.nama_saluran || meta.daerah_irigasi || '').trim();
  const timeStr = String(meta.time_label || '--:--').trim();
  const progStr = `${meta.mode ?? '0'}%`;
  const dateStr = String(meta.date_label || '').trim();
  const addrStr = String(meta.address || '').trim();
  const coordsStr = String(meta.coords || '').trim();
  const noteStr = els.showNote ? String(meta.note ?? els.noteText ?? '').trim() : '';

  const isHeroClockTpl = tpl.key === 'timemark' || tpl.key === 'glass' || tpl.key === 'minimal';
  const isHeroTitleTpl = tpl.key === 'tugas' || tpl.key === 'proyek' || tpl.key === 'patroli' || tpl.key === 'inspeksi';

  const heroTitleText =
    tpl.key === 'tugas' ? (judulKonteks || 'TUGAS LAPANGAN') :
    tpl.key === 'proyek' ? (judulKonteks || 'PROYEK IRIGASI') :
    tpl.key === 'patroli' ? (judulKonteks || 'PATROLI SALURAN') :
    tpl.key === 'inspeksi' ? (judulKonteks || 'INSPEKSI LAPANGAN') :
    '';

  const heroClockFont =
    tpl.key === 'timemark'
      ? `800 ${Math.round(base * 1.45)}px "JetBrains Mono", "SF Mono", monospace`
      : tpl.key === 'glass'
      ? `700 ${Math.round(base * 1.32)}px Inter, sans-serif`
      : `800 ${Math.round(base * 1.25)}px "JetBrains Mono", Inter, sans-serif`;

  const heroTitleFont = `900 ${Math.round(base * 1.02)}px Inter, sans-serif`;
  const subNameFont = `700 ${Math.round(base * 0.70)}px Inter, sans-serif`;
  const badgeFont = `800 ${Math.round(base * 0.64)}px Inter, sans-serif`;
  const dateFont = `700 ${Math.round(base * 0.62)}px Inter, sans-serif`;
  const addrFont = `500 ${Math.round(base * 0.56)}px Inter, sans-serif`;
  const coordsFont = `700 ${Math.round(base * 0.56)}px "JetBrains Mono", monospace`;
  const noteFont = `600 ${Math.round(base * 0.54)}px Inter, sans-serif`;
  const footerFont = `500 ${Math.round(base * 0.48)}px Inter, sans-serif`;

  ctx.font = heroTitleFont;
  const heroTitleLines = isHeroTitleTpl ? wrapText(ctx, heroTitleText, textAreaWidth, 2) : [];

  ctx.font = addrFont;
  const addrLines = els.showAddr && addrStr ? wrapText(ctx, addrStr, textAreaWidth, 3) : [];

  ctx.font = noteFont;
  const noteLines = noteStr ? wrapText(ctx, `Ket: ${noteStr}`, textAreaWidth, 2) : [];

  const kickerH = Math.round(base * 0.65);
  const heroClockH = els.showTime && isHeroClockTpl ? Math.round(base * 1.52) : 0;
  const heroTitleH = heroTitleLines.length * Math.round(base * 1.12);
  const nameLineH = namaStr ? Math.round(base * 0.82) : 0;
  const metaPillRowH = Math.round(base * 1.05);
  const dateLineH = els.showTime && dateStr ? Math.round(base * 0.80) : 0;
  const addrLineH = Math.round(base * 0.74);
  const hasCoordsRow = Boolean((els.showCoords && coordsStr) || els.showCompass);
  const coordsLineH = hasCoordsRow ? Math.round(base * 0.78) : 0;
  const noteLineH = Math.round(base * 0.70);
  const footerLineH = Math.round(base * 0.70);

  const contentH =
    kickerH +
    Math.round(base * 0.14) +
    heroClockH +
    heroTitleH +
    nameLineH +
    Math.round(base * 0.18) +
    metaPillRowH +
    Math.round(base * 0.22) +
    dateLineH +
    addrLines.length * addrLineH +
    coordsLineH +
    noteLines.length * noteLineH +
    Math.round(base * 0.14) +
    footerLineH;

  const wmTotalH = innerPad * 2 + contentH;
  const wmX = pad;
  const wmY = h - wmTotalH - pad;
  const radius = Math.round(base * 0.48);

  if (hasBox) {
    ctx.save();
    ctx.fillStyle = tpl.boxBg;
    drawRoundedRect(ctx, wmX, wmY, maxWmWidth, wmTotalH, radius);
    ctx.fill();

    ctx.fillStyle = tpl.accent;
    drawRoundedRect(ctx, wmX, wmY, Math.max(5, Math.round(base * 0.20)), wmTotalH, [radius, 0, 0, radius]);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = Math.max(4, Math.round(base * 0.14));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wmX + 4, wmY + 6);
    ctx.lineTo(wmX + 4, wmY + wmTotalH - 6);
    ctx.stroke();
    ctx.restore();
  }

  let curX = wmX + innerPad + Math.round(base * 0.14);
  let curY = wmY + innerPad;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
  ctx.shadowBlur = Math.max(3, Math.round(base * 0.2));
  ctx.shadowOffsetY = 1.5;

  ctx.textBaseline = 'top';
  ctx.fillStyle = tpl.accent;
  ctx.font = `800 ${Math.round(base * 0.48)}px Inter, sans-serif`;
  ctx.fillText(tpl.name.toUpperCase(), curX, curY);
  curY += kickerH + Math.round(base * 0.12);

  if (isHeroClockTpl && els.showTime) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = heroClockFont;
    ctx.fillText(timeStr, curX, curY);
    curY += heroClockH;
  }

  if (isHeroTitleTpl && heroTitleLines.length > 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = heroTitleFont;
    heroTitleLines.forEach((line) => {
      ctx.fillText(line, curX, curY);
      curY += Math.round(base * 1.12);
    });
  }

  if (namaStr) {
    ctx.fillStyle = '#E2E8F0';
    ctx.font = subNameFont;
    ctx.fillText(namaStr, curX, curY);
    curY += nameLineH;
  }

  curY += Math.round(base * 0.14);

  ctx.textBaseline = 'middle';
  const badgeH = Math.round(base * 0.92);
  const badgePadX = Math.round(base * 0.34);
  const badgeGap = Math.round(base * 0.20);
  const badgeRad = Math.round(base * 0.20);
  let bx = curX;

  ctx.font = badgeFont;
  const idBoxW = ctx.measureText(idStr).width + badgePadX * 2;
  ctx.fillStyle = tpl.badgeBg;
  drawRoundedRect(ctx, bx, curY, idBoxW, badgeH, badgeRad);
  ctx.fill();
  ctx.fillStyle = tpl.badgeFg;
  ctx.fillText(idStr, bx + badgePadX, curY + badgeH / 2 + 1);
  bx += idBoxW + badgeGap;

  if (isHeroTitleTpl && els.showTime) {
    const tBoxW = ctx.measureText(timeStr).width + badgePadX * 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    drawRoundedRect(ctx, bx, curY, tBoxW, badgeH, badgeRad);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillText(timeStr, bx + badgePadX, curY + badgeH / 2 + 1);
    bx += tBoxW + badgeGap;
  }

  const progBoxW = ctx.measureText(progStr).width + badgePadX * 2;
  ctx.fillStyle = tpl.key === 'proyek' ? '#0A84FF' : '#30D158';
  drawRoundedRect(ctx, bx, curY, progBoxW, badgeH, badgeRad);
  ctx.fill();
  ctx.fillStyle = tpl.key === 'proyek' ? '#FFFFFF' : '#0F172A';
  ctx.fillText(progStr, bx + badgePadX, curY + badgeH / 2 + 1);

  curY += metaPillRowH + Math.round(base * 0.20);

  ctx.textBaseline = 'top';

  if (els.showTime && dateStr) {
    ctx.fillStyle = '#F8FAFC';
    ctx.font = dateFont;
    ctx.fillText(dateStr, curX, curY);
    curY += dateLineH;
  }

  if (addrLines.length > 0) {
    ctx.fillStyle = '#E2E8F0';
    ctx.font = addrFont;
    addrLines.forEach((line) => {
      ctx.fillText(line, curX, curY);
      curY += addrLineH;
    });
  }

  if (hasCoordsRow) {
    ctx.fillStyle = '#FDE047';
    ctx.font = coordsFont;
    const parts = [];
    if (els.showCoords && coordsStr) parts.push(coordsStr);
    if (els.showCompass) {
      const deg = Number(meta.heading || 0);
      parts.push(`${deg}° ${getCompassDirection(deg)}`);
    }
    ctx.fillText(parts.join(' • '), curX, curY + 1);
    curY += coordsLineH;
  }

  if (noteLines.length > 0) {
    ctx.fillStyle = '#BAE6FD';
    ctx.font = noteFont;
    noteLines.forEach((line) => {
      ctx.fillText(line, curX, curY + 1);
      curY += noteLineH;
    });
  }

  curY += Math.round(base * 0.12);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = footerFont;

  const smallImg = watermarkState.smallLogo?.imageObj;
  if (els.showSmallLogo && smallImg && smallImg.complete && smallImg.naturalWidth > 0) {
    const iconSz = Math.round(base * 0.64);
    ctx.save();
    drawRoundedRect(ctx, curX, curY, iconSz, iconSz, Math.round(iconSz * 0.2));
    ctx.clip();
    ctx.drawImage(smallImg, curX, curY, iconSz, iconSz);
    ctx.restore();
    ctx.fillText('Timemark BBWS menjamin keaslian waktu & GPS', curX + iconSz + 6, curY + 1);
  } else {
    ctx.fillText('✔ Timemark BBWS menjamin keaslian waktu & GPS', curX, curY);
  }

  ctx.restore();
}

export function renderWatermark(
  canvas,
  videoSource,
  rawW,
  rawH,
  userData = {},
  meta = {},
  isFrontCamera = false,
  zoomLevel = 1.0
) {
  const ctx = canvas.getContext('2d');
  const { w, h } = drawVideoFrame(
    ctx,
    canvas,
    videoSource,
    rawW,
    rawH,
    watermarkState.orientation,
    isFrontCamera,
    zoomLevel
  );

  const shortSide = Math.min(w, h);
  const base = Math.max(24, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);

  drawLogoLayer(ctx, w, h, pad, shortSide);
  drawWatermarkBlock(ctx, w, h, pad, base, userData, meta);

  return canvas.toDataURL('image/jpeg', 0.88);
}

export function renderTemplateThumbnail(tpl, tw = 220, th = 140) {
  const cvs = document.createElement('canvas');
  cvs.width = tw;
  cvs.height = th;
  const ctx = cvs.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, tw, th);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, tw, th);

  const pad = Math.round(tw * 0.05);
  const boxW = Math.round(tw * 0.86);
  const boxH = Math.round(th * 0.62);
  const boxY = th - boxH - pad;

  if (tpl.boxBg) {
    ctx.fillStyle = tpl.boxBg;
    drawRoundedRect(ctx, pad, boxY, boxW, boxH, 8);
    ctx.fill();
  }

  ctx.fillStyle = tpl.accent;
  drawRoundedRect(ctx, pad, boxY, 4, boxH, [8, 0, 0, 8]);
  ctx.fill();

  const tx = pad + 10;
  let ty = boxY + 8;

  ctx.fillStyle = tpl.accent;
  ctx.font = '800 8px Inter, sans-serif';
  ctx.fillText(tpl.name.toUpperCase(), tx, ty);
  ty += 12;

  if (tpl.key === 'timemark' || tpl.key === 'glass' || tpl.key === 'minimal') {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.fillText('07:15', tx, ty + 6);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 12px Inter, sans-serif';
    ctx.fillText(tpl.name.toUpperCase(), tx, ty + 4);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 8px Inter, sans-serif';
    ctx.fillText('07:15 • 100%', tx, ty + 20);
  }

  return cvs;
}

export function renderLivePreviewToCanvas(canvas, meta = {}, userData = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();

  const cw = Math.max(Math.round((rect.width || 300) * dpr), 300);
  const ch = Math.round(cw * 1.25);
  canvas.width = cw;
  canvas.height = ch;

  const grad = ctx.createLinearGradient(0, 0, cw, ch);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  const shortSide = Math.min(cw, ch);
  const base = Math.max(14, Math.round(shortSide * 0.042));
  const pad = Math.round(shortSide * 0.036);

  drawLogoLayer(ctx, cw, ch, pad, shortSide);
  drawWatermarkBlock(ctx, cw, ch, pad, base, userData, meta);
}
