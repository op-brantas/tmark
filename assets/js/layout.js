// assets/js/layout.js
import { logout, getDriveImageUrl } from './supabase1.js';
import { toast } from './ui.js';

const escapeAttr = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// iOS Safari tidak mendukung navigator.vibrate. Sejak iOS 17.4, mengklik
// <input type="checkbox" switch> memicu haptic bawaan sistem, jadi kita pakai itu.
let hapticSwitch = null;
function iosHaptic() {
  if (!hapticSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    hapticSwitch = document.createElement('input');
    hapticSwitch.type = 'checkbox';
    hapticSwitch.setAttribute('switch', '');
    hapticSwitch.tabIndex = -1;
    label.appendChild(hapticSwitch);
    document.body.appendChild(label);
  }
  hapticSwitch.click();
}

export function triggerHaptic(ms = 10) {
  if (typeof navigator === 'undefined') return;
  if (navigator.vibrate) {
    try { navigator.vibrate(ms); } catch (_) {}
  } else {
    try { iosHaptic(); } catch (_) {}
  }
}

function adminMenuHtml(activeMenu) {
  return `
    <div id="sidebarAdmin">
      <div class="pt-3 pb-1">
        <p class="px-4 text-[10px] font-bold text-white/40 uppercase tracking-wider">Administrator</p>
      </div>
      <a href="admin-pegawai.html" class="sidebar-menu ${activeMenu === 'admin' ? 'active' : ''}">
        <i data-lucide="users" class="w-5 h-5"></i> Kelola Pegawai
      </a>
    </div>`;
}

let currentActiveMenu = '';

// Dipanggil setelah autentikasi selesai: layout sudah tampil dari cache, di sini hanya disegarkan.
export function updateLayoutProfile(profile, pageTitle) {
  if (!profile) return;
  const avatar = document.getElementById('headerProfileAvatar');
  if (avatar) avatar.src = getDriveImageUrl(profile.foto_apps || profile.foto_pegawai, 'assets/img/pegawai.png');
  const title = document.getElementById('navCenterTitle');
  if (title && pageTitle != null) title.textContent = pageTitle;

  const nav = document.querySelector('.sidebar nav');
  const adminBlock = document.getElementById('sidebarAdmin');
  if (profile.role === 'admin' && nav && !adminBlock) {
    nav.insertAdjacentHTML('beforeend', adminMenuHtml(currentActiveMenu));
    if (window.lucide) lucide.createIcons();
  } else if (profile.role !== 'admin' && adminBlock) {
    adminBlock.remove();
  }
}

export function renderLayout(activeMenu, pageTitle, profile, options = {}) {
  const { showSync = false, onSync = null, alwaysShowCenterTitle = false } = options;
  currentActiveMenu = activeMenu;

  // 1. Render Sidebar Desktop
  const sidebarEl = document.getElementById('app-sidebar');
  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <aside class="sidebar">
        <div class="flex items-center gap-3 px-2 mb-8">
          <img src="assets/img/logo.png" onerror="this.src='assets/img/pegawai.png'" alt="Logo" class="w-10 h-10 rounded-xl bg-white/10 p-1">
          <div>
            <h1 class="text-white font-extrabold text-sm leading-tight">BBWS Brantas</h1>
            <p class="text-[10px] text-amber-300 font-bold">PUPR • Pelaporan OP</p>
          </div>
        </div>
        <nav class="flex-1 space-y-1">
          <a href="home.html" class="sidebar-menu ${activeMenu === 'home' ? 'active' : ''}">
            <i data-lucide="home" class="w-5 h-5"></i> Beranda
          </a>
          <a href="tugas.html" class="sidebar-menu ${activeMenu === 'tugas' ? 'active' : ''}">
            <i data-lucide="clipboard-list" class="w-5 h-5"></i> Tugas
          </a>
          <a href="kamera.html" class="sidebar-menu ${activeMenu === 'kamera' ? 'active' : ''}">
            <i data-lucide="camera" class="w-5 h-5"></i> Kamera
          </a>
          <a href="laporan.html" class="sidebar-menu ${activeMenu === 'laporan' ? 'active' : ''}">
            <i data-lucide="file-text" class="w-5 h-5"></i> Laporan
          </a>
          <a href="raport.html" class="sidebar-menu ${activeMenu === 'raport' ? 'active' : ''}">
            <i data-lucide="bar-chart-2" class="w-5 h-5"></i> Raport
          </a>
          <a href="profile.html" class="sidebar-menu ${activeMenu === 'profile' ? 'active' : ''}">
            <i data-lucide="user" class="w-5 h-5"></i> Profil
          </a>
          ${profile?.role === 'admin' ? adminMenuHtml(activeMenu) : ''}
        </nav>
        <div class="mt-auto pt-4 border-t border-white/10">
          <button id="btnLogoutGlobal" class="flex items-center gap-3 w-full px-4 py-3 text-red-300 hover:text-white hover:bg-red-500/20 rounded-xl transition text-sm font-bold ios-tap">
            <i data-lucide="log-out" class="w-5 h-5"></i> Keluar Sesi
          </button>
        </div>
      </aside>
    `;
  }

  // 2. Render Header Mobile (Collapsing Large Title)
  const headerEl = document.getElementById('app-header');
  if (headerEl) {
    const rawFoto = profile?.foto_apps || profile?.foto_pegawai;
    const fotoUrl = getDriveImageUrl(rawFoto, 'assets/img/pegawai.png');
    headerEl.innerHTML = `
      <header class="mobile-header ${alwaysShowCenterTitle ? 'scrolled' : ''}" id="mobileHeader">
        <a href="profile.html" class="w-9 h-9 rounded-full overflow-hidden ring-2 ring-white/80 dark:ring-white/15 shadow-xs shrink-0 ios-tap z-10">
          <img id="headerProfileAvatar" src="${escapeAttr(fotoUrl)}" onerror="this.src='assets/img/pegawai.png'" class="w-full h-full object-cover">
        </a>
        <span class="nav-center-title" id="navCenterTitle">${escapeAttr(pageTitle)}</span>
        <div class="flex items-center gap-1.5 z-10">
          ${showSync ? `
          <button id="btnMobileSync" aria-label="Sinkronkan" class="toolbar-reveal-btn w-8 h-8 rounded-full bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center text-[#007AFF] ios-tap">
            <i id="mobileSyncIcon" data-lucide="refresh-cw" class="w-[15px] h-[15px]"></i>
          </button>
          ` : ''}
          <button id="btnThemeMobile" aria-label="Ganti Tema" class="w-8 h-8 rounded-full bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center text-[var(--text-main)] ios-tap">
            <i id="iconThemeMobile" data-lucide="sun" class="w-[15px] h-[15px]"></i>
          </button>
          <button aria-label="Notifikasi" class="w-8 h-8 rounded-full bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center text-[var(--text-main)] ios-tap">
            <i data-lucide="bell" class="w-[15px] h-[15px]"></i>
          </button>
        </div>
      </header>
    `;
  }

  // 3. Render Bottom Nav Mobile (Interactive Dynamic Pill)
  const navEl = document.getElementById('app-bottom-nav');
  if (navEl) {
    navEl.innerHTML = `
      <nav class="bottom-nav" id="bottomNav" aria-label="Navigasi Utama">
        <div class="pill-expand-trigger" id="pillExpandTrigger" title="Buka Menu Navigasi">
          <i data-lucide="layout-grid" class="w-6 h-6"></i>
        </div>
        <div class="nav-items-wrapper">
          <a href="home.html" class="nav-item ${activeMenu === 'home' ? 'active' : ''}">
            <i data-lucide="home" class="w-5 h-5"></i><span>Beranda</span>
          </a>
          <a href="tugas.html" class="nav-item ${activeMenu === 'tugas' ? 'active' : ''}">
            <i data-lucide="clipboard-list" class="w-5 h-5"></i><span>Tugas</span>
          </a>
          <a href="kamera.html" class="nav-item flex flex-col items-center justify-center" style="color: var(--pupr-blue);">
            <div class="w-11 h-11 rounded-full bg-gradient-to-b from-[#0A84FF] to-[#0066CC] text-white flex items-center justify-center -mt-5 ring-4 ring-white dark:ring-[#1C1C1E] shadow-md shadow-blue-500/30">
              <i data-lucide="camera" class="w-5 h-5"></i>
            </div>
            <span class="mt-0.5 font-bold">Kamera</span>
          </a>
          <a href="laporan.html" class="nav-item ${activeMenu === 'laporan' ? 'active' : ''}">
            <i data-lucide="file-text" class="w-5 h-5"></i><span>Laporan</span>
          </a>
          <a href="profile.html" class="nav-item ${activeMenu === 'profile' || activeMenu === 'admin' ? 'active' : ''}">
            <i data-lucide="user" class="w-5 h-5"></i><span>Profil</span>
          </a>
        </div>
      </nav>
    `;
  }

  // 4. Render iOS Action Sheet Modal (Logout)
  if (!document.getElementById('logoutSheetBackdrop')) {
    const sheetDiv = document.createElement('div');
    sheetDiv.innerHTML = `
      <div id="logoutSheetBackdrop" class="ios-sheet-backdrop">
        <div class="ios-action-sheet space-y-2">
          <div class="ios-glass-dynamic rounded-[16px] overflow-hidden border border-white/40 dark:border-white/10 shadow-xl">
            <div class="px-4 py-3.5 text-center border-b border-black/10 dark:border-white/10">
              <p class="text-[13px] font-semibold text-[#8E8E93]">Keluar dari Akun BBWS Brantas?</p>
              <p class="text-[11px] text-[#8E8E93] mt-0.5">Sesi login Anda akan diakhiri pada perangkat ini.</p>
            </div>
            <button id="confirmLogoutAction" class="w-full py-3.5 text-center text-[17px] font-semibold text-[#FF3B30] active:bg-black/5 dark:active:bg-white/5 transition">
              Keluar Sesi
            </button>
          </div>
          <button id="cancelLogoutAction" class="w-full py-3.5 rounded-[16px] bg-white dark:bg-[#2C2C2E] text-center text-[17px] font-bold text-[#007AFF] shadow-lg ios-tap">
            Batal
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(sheetDiv.firstElementChild);
  }

  // 5. Inisialisasi
  if (window.lucide) lucide.createIcons();
  if (showSync && typeof onSync === 'function') {
    document.getElementById('btnMobileSync')?.addEventListener('click', onSync);
  }
  initScrollInteractions(alwaysShowCenterTitle);
  initLogoutEvent();
  initThemeToggle();
  initGlobalHaptics();
  initSheetGestures();

  requestAnimationFrame(() => {
    document.body.classList.add('app-ready');
  });
}

// Haptic Feedback Otomatis pada tombol .ios-tap & .nav-item
let hapticsInitialized = false;
function initGlobalHaptics() {
  if (hapticsInitialized) return;
  hapticsInitialized = true;
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.ios-tap, .nav-item, .ui-btn')) {
      triggerHaptic(10);
    }
  }, { passive: true });
}

// Animasi Scroll (Collapsing Large Title & Dynamic Pill Nav)
let scrollListenerAdded = false;
function initScrollInteractions(alwaysShowCenterTitle = false) {
  if (scrollListenerAdded) return;
  scrollListenerAdded = true;

  let lastScrollY = window.scrollY;
  const nav = document.getElementById('bottomNav');
  const header = document.getElementById('mobileHeader');
  const largeTitle = document.getElementById('largeTitleBlock');
  const collapseThreshold = 42;

  if (!nav || !header) return;

  window.addEventListener('scroll', () => {
    const currentY = Math.max(window.scrollY, 0);

    if (currentY > collapseThreshold || alwaysShowCenterTitle) {
      header.classList.add('scrolled');
      if (largeTitle) {
        largeTitle.style.opacity = '0';
        largeTitle.style.transform = 'translateY(-10px) scale(0.95)';
      }
    } else {
      header.classList.remove('scrolled');
      if (largeTitle) {
        const progress = currentY / collapseThreshold;
        largeTitle.style.opacity = String(1 - progress);
        largeTitle.style.transform = `translateY(${-progress * 10}px) scale(${1 - progress * 0.05})`;
      }
    }

    if (currentY > lastScrollY && currentY > 50) {
      nav.classList.add('collapsed');
    } else if (currentY < lastScrollY - 10 || currentY <= 15) {
      nav.classList.remove('collapsed');
    }

    lastScrollY = currentY;
  }, { passive: true });
  
  nav.addEventListener('click', (e) => {
    if (nav.classList.contains('collapsed')) {
      e.preventDefault();
      e.stopPropagation();
      triggerHaptic(12);
      nav.classList.remove('collapsed');
    }
  });
}

// Tarik grabber / header sheet ke bawah untuk menutup (seperti sheet iOS)
let sheetGesturesInit = false;
function initSheetGestures() {
  if (sheetGesturesInit) return;
  sheetGesturesInit = true;

  document.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.ios-grabber, .ios-sheet-header');
    if (!handle || e.target.closest('button, input, select, textarea, a')) return;
    const sheet = handle.closest('.ios-bottom-sheet');
    const backdrop = sheet?.closest('.ios-sheet-backdrop');
    if (!sheet || !backdrop) return;

    const startY = e.clientY;
    let lastY = startY, lastT = performance.now(), velocity = 0, dy = 0;
    sheet.style.transition = 'none';
    backdrop.style.transition = 'none';

    const onMove = (ev) => {
      dy = Math.max(0, ev.clientY - startY);
      const now = performance.now();
      velocity = (ev.clientY - lastY) / Math.max(1, now - lastT);
      lastY = ev.clientY; lastT = now;
      sheet.style.transform = `translateY(${dy}px)`;
      backdrop.style.opacity = String(1 - Math.min(dy / sheet.offsetHeight, 1) * 0.8);
    };
    const onEnd = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      const shouldClose = dy > sheet.offsetHeight * 0.3 || velocity > 0.6;
      sheet.style.transition = '';
      backdrop.style.transition = '';
      sheet.style.transform = '';
      backdrop.style.opacity = '';
      if (shouldClose) { backdrop.classList.remove('open'); triggerHaptic(8); }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  });
}

function initLogoutEvent() {
  const sheet = document.getElementById('logoutSheetBackdrop');
  document.getElementById('btnLogoutGlobal')?.addEventListener('click', () => sheet?.classList.add('open'));
  document.getElementById('cancelLogoutAction')?.addEventListener('click', () => sheet?.classList.remove('open'));
  sheet?.addEventListener('click', (e) => { if (e.target === sheet) sheet.classList.remove('open'); });
  document.getElementById('confirmLogoutAction')?.addEventListener('click', async () => {
    sheet?.classList.remove('open');
    await logout();
  });
}

export function initThemeToggle() {
  const updateUI = (theme) => {
    const isDark = theme === 'dark';
    const iconMobile = document.getElementById('iconThemeMobile');
    const iconDesktop = document.getElementById('iconThemeDesktop');
    const labelDesktop = document.getElementById('labelThemeDesktop');
    const metaTheme = document.getElementById('metaThemeColor');

    if (iconMobile) iconMobile.setAttribute('data-lucide', isDark ? 'moon' : 'sun');
    if (iconDesktop) iconDesktop.setAttribute('data-lucide', isDark ? 'moon' : 'sun');
    if (labelDesktop) labelDesktop.textContent = isDark ? 'Mode Gelap' : 'Mode Terang';
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#000000' : '#F2F2F7');

    if (window.lucide) lucide.createIcons();
  };

  const current = document.documentElement.getAttribute('data-theme') || 'light';
  updateUI(current);

  const handleToggle = () => {
    const active = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = active === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('bbws_theme', next);
    updateUI(next);
    toast(next === 'dark' ? 'Mode Gelap aktif' : 'Mode Terang aktif', 'info');
  };

  document.getElementById('btnThemeMobile')?.addEventListener('click', handleToggle);
  document.getElementById('btnThemeDesktop')?.addEventListener('click', handleToggle);
}