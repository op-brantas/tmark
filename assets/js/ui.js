// ============================================================
// ui.js — Toast, modal, confirm, loading (ganti alert/confirm)
// ============================================================
import { UI } from './config.js';
import { escapeHtml } from './format.js';

let toastTimer = null;
let toastEl = null;

function ensureToast() {
  if (toastEl) return toastEl;
  toastEl = document.getElementById('globalToast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'globalToast';
    toastEl.className = 'global-toast hidden';
    toastEl.innerHTML = `
      <span class="global-toast-dot"></span>
      <span class="global-toast-text"></span>`;
    document.body.appendChild(toastEl);
  }
  return toastEl;
}

/**
 * @param {string} msg
 * @param {'success'|'error'|'warning'|'info'} type
 */
export function toast(msg, type = 'success') {
  const el = ensureToast();
  const dot = el.querySelector('.global-toast-dot');
  const text = el.querySelector('.global-toast-text');
  text.textContent = msg;
  dot.className = 'global-toast-dot ' + type;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), UI.toastMs);
}

/**
 * Konfirmasi modal. Return Promise<boolean>.
 */
export function confirmDialog({ title, message, okText = 'Ya', cancelText = 'Batal', danger = false }) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'ui-modal-overlay';
    overlay.innerHTML = `
      <div class="ui-modal-box">
        <h3 class="ui-modal-title">${escapeHtml(title)}</h3>
        <p class="ui-modal-message">${escapeHtml(message)}</p>
        <div class="ui-modal-actions">
          <button type="button" data-act="cancel" class="ui-btn ui-btn-ghost">${escapeHtml(cancelText)}</button>
          <button type="button" data-act="ok" class="ui-btn ${danger ? 'ui-btn-danger' : 'ui-btn-primary'}">${escapeHtml(okText)}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const cleanup = (val) => {
      overlay.remove();
      resolve(val);
    };
    overlay.querySelector('[data-act=cancel]').onclick = () => cleanup(false);
    overlay.querySelector('[data-act=ok]').onclick = () => cleanup(true);
    overlay.onclick = (e) => { if (e.target === overlay) cleanup(false); };
  });
}

/**
 * Set loading state pada tombol.
 */
export function setLoading(btn, isLoading, loadingText = 'Memuat...') {
  if (!btn) return;
  if (isLoading) {
    btn.dataset.originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = loadingText;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalText) btn.textContent = btn.dataset.originalText;
  }
}

/**
 * Render empty state di container.
 */
export function emptyState(container, { icon = '📭', title = 'Belum ada data', desc = '' } = {}) {
  container.innerHTML = `
    <div class="ui-empty">
      <div class="ui-empty-icon">${icon}</div>
      <p class="ui-empty-title">${title}</p>
      ${desc ? `<p class="ui-empty-desc">${desc}</p>` : ''}
    </div>`;
}

/**
 * Render error state.
 */
export function errorState(container, message, onRetry) {
  container.innerHTML = `
    <div class="ui-empty">
      <div class="ui-empty-icon">⚠️</div>
      <p class="ui-empty-title">Gagal memuat</p>
      <p class="ui-empty-desc">${escapeHtml(message)}</p>
      ${onRetry ? `<button type="button" class="ui-btn ui-btn-primary ui-empty-retry">Coba Lagi</button>` : ''}
    </div>`;
  if (onRetry) {
    container.querySelector('.ui-empty-retry').onclick = onRetry;
  }
}

/**
 * Render skeleton loading.
 */
export function skeleton(container, rows = 3) {
  container.innerHTML = Array.from({ length: rows }).map(() => `
    <div class="ui-skeleton-row">
      <div class="ui-skeleton ui-skeleton-circle"></div>
      <div class="ui-skeleton-lines">
        <div class="ui-skeleton ui-skeleton-line w-70"></div>
        <div class="ui-skeleton ui-skeleton-line w-40"></div>
      </div>
    </div>
  `).join('');
}