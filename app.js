/**
 * FRONTEND APP — GRAND KENCANA Purwosari (RW 28)
 * Versi: v18.2 (Synced with Code.gs + Fitur Tgl 24 Iuran RT & HIPAM + Validasi Meteran + Mutasi Kas CASH<->TRANSFER)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';

// ==================== KONFIGURASI REKENING & KONTAK ====================
const REKENING_TUJUAN = {
  IURAN_RT: { bank: 'BCA', no_rek: '1234567890', atas_nama: 'Kas RT/RW 28 Grand Kencana', qris_url: '' },
  HIPAM: { bank: 'BRI', no_rek: '0987654321', atas_nama: 'Pengelola HIPAM RW 28', qris_url: '' },
  DEFAULT: { bank: 'BCA', no_rek: '1234567890', atas_nama: 'Kas RT/RW 28 Grand Kencana', qris_url: '' }
};

const KONTAK_PENTING = [
  { nama: 'Ketua RW 28', role: 'Pengurus RW', wa: '6281200000001', icon: 'bi-person-badge-fill', color: 'primary' },
  { nama: 'Bendahara RW', role: 'Iuran & Kas', wa: '6281200000002', icon: 'bi-wallet2', color: 'success' },
  { nama: 'Petugas HIPAM', role: 'Air & Meteran', wa: '6281200000003', icon: 'bi-droplet-fill', color: 'info' },
  { nama: 'Pos Keamanan', role: 'Darurat / Satpam 24 Jam', wa: '6281200000004', icon: 'bi-shield-check', color: 'danger' }
];

const DOC_LABELS_V177 = {
  SURAT_RT: 'Surat Izin RT',
  SURAT_RW: 'Persetujuan RW 28',
  SURAT_KELURAHAN: 'Pemberitahuan Kelurahan',
  SURAT_KECAMATAN: 'Izin Kecamatan / Dinas',
  RAB: 'Dokumen RAB',
  PROPOSAL_SPONSOR: 'Proposal Sponsorship'
};

let HIPAM_SIM_TIERS = [
  { max_m3: 10, tarif: 2000 },
  { max_m3: 20, tarif: 2500 },
  { max_m3: 30, tarif: 3500 },
  { max_m3: null, tarif: 5000 }
];

let ADMIN_HIPAM_TIERS = [
  { max_m3: 10, tarif: 2000 },
  { max_m3: 20, tarif: 2500 },
  { max_m3: 30, tarif: 3500 },
  { max_m3: null, tarif: 5000 }
];

const urlParams = new URLSearchParams(window.location.search);
const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
const hashParams = new URLSearchParams(hashQuery);
const reweToken = (urlParams.get('rewe') || hashParams.get('rewe') || '').trim();
const IS_ADMIN_URL = reweToken === ADMIN_TOKEN;
const SESSION_KEY = IS_ADMIN_URL ? 'gk_session_admin_v15' : 'gk_session_warga_v15';

let SESSION = null;
let BLOK_LIST = [];
let DASH = null;
let PROFILE_CACHE = null;

// ==================== UTILITIES ====================
function getStoredSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function saveSession(obj) { SESSION = obj; localStorage.setItem(SESSION_KEY, JSON.stringify(obj)); }
function clearSession() { SESSION = null; localStorage.removeItem(SESSION_KEY); }
function rp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }
function showEl(id, show) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); }
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function setHtml(id, val) { const el = document.getElementById(id); if (el) el.innerHTML = val; }
function toast(icon, title) { Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false }); }

function fmtTgl(val) {
  if (!val) return '-';
  const bulan = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const s = String(val).trim();

  // Jika format teks polos tanpa Z (contoh: "2027-01-01 14:23:00")
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (m && !s.endsWith('Z')) {
    const tgl = `${m[3]} ${bulan[Number(m[2]) - 1] || m[2]} ${m[1]}`;
    return (m[4] && m[5]) ? `${tgl} • ${m[4]}:${m[5]} WIB` : tgl;
  }

  // Jika format ISO dengan Z (dari Google Sheets), paksa konversi ke Asia/Jakarta (WIB)
  const d = new Date(val);
  if (!isNaN(d.getTime())) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(d);
    const get = (t) => parts.find(p => p.type === t)?.value || '';
    const tgl = `${get('day')} ${bulan[Number(get('month')) - 1] || get('month')} ${get('year')}`;
    const jam = `${get('hour')}:${get('minute')}`;
    return `${tgl} • ${jam} WIB`;
  }
  return s;
}

function copyText(text, label = 'Disalin!') {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('success', label)).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}
function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.focus(); ta.select();
  try { document.execCommand('copy'); toast('success', label); } catch (e) { toast('error', 'Gagal menyalin'); }
  document.body.removeChild(ta);
}

function toEmbedImgUrl(url) {
  if (!url) return '';
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1000`;
  return url;
}

function renderEmbedBlock(url, label = 'Buka Lampiran di Tab Baru', btnClass = 'btn-primary') {
  if (!url) return '<div class="text-muted small">Tidak ada lampiran.</div>';
  return `<div class="mb-2"><img src="${toEmbedImgUrl(url)}" class="embed-img-preview mb-2" alt="Lampiran" onerror="this.style.display='none'" /><div><a href="${url}" target="_blank" rel="noopener" class="btn btn-sm ${btnClass} rounded-pill"><i class="bi bi-box-arrow-up-right me-1"></i>${label}</a></div></div>`;
}

function extractDriveFileId(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  const m1 = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  if (m2) return m2[1];
  return '';
}

function renderEmbedThumb(url, label = 'Dokumen') {
  const u = String(url || '').trim();
  if (!u || u === '-') return `<span class="text-muted small fst-italic">-</span>`;

  const fileId = extractDriveFileId(u);
  if (!fileId) {
    return `<a href="${u}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2">Buka ${label}</a>`;
  }

  const previewUrl = `https://drive.google.com/file/d/${fileId}/preview`;
  return `
    <div class="border rounded-2 overflow-hidden bg-light" style="min-width: 180px;">
      <iframe src="${previewUrl}" style="width: 100%; height: 150px; border: 0; display: block;" allow="autoplay" loading="lazy"></iframe>
      <div class="d-flex justify-content-between align-items-center px-2 py-1 bg-white border-top">
        <span class="small text-muted" style="font-size: 0.72rem;">${label}</span>
        <a href="${u}" target="_blank" rel="noopener" class="small text-decoration-none" style="font-size: 0.72rem;">
          <i class="bi bi-box-arrow-up-right"></i> Perbesar
        </a>
      </div>
    </div>`;
}

function isFinalClosedStatus(st) {
  return ['REJECTED', 'DITOLAK', 'VOID', 'DIBATALKAN', 'CANCELLED'].includes(String(st || '').toUpperCase());
}

function getStatusBadgeClass(st) {
  const s = String(st || '').toUpperCase();
  if (s === 'SELESAI' || s === 'APPROVED') return 'bg-success';
  if (s === 'PROSES_SEKRETARIS') return 'bg-primary';
  if (s === 'PENDING_RT') return 'bg-warning text-dark';
  if (s === 'PENDING_RW') return 'bg-info text-dark';
  if (s === 'DITOLAK' || s === 'REJECTED') return 'bg-danger';
  if (s === 'DIBATALKAN' || s === 'CANCELLED' || s === 'VOID') return 'bg-dark';
  return 'bg-secondary';
}

function getStatusLabelWarga(st) {
  const s = String(st || '').toUpperCase();
  if (s === 'BARU') return 'Menunggu Sekretaris';
  if (s === 'PROSES_SEKRETARIS') return 'Diproses Sekretaris';
  if (s === 'PENDING_RT') return 'Menunggu Approval RT';
  if (s === 'PENDING_RW') return 'Menunggu Approval RW';
  if (s === 'SELESAI') return 'Selesai';
  if (s === 'DITOLAK' || s === 'REJECTED') return 'Ditolak';
  if (s === 'DIBATALKAN' || s === 'CANCELLED') return 'Dibatalkan';
  if (s === 'VOID') return 'Void (Dibatalkan Pengurus)';
  return s || '-';
}

function extractTrxReason(t) {
  const ket = String(t?.Keterangan || '');
  const st = String(t?.Status_Verif || '').toUpperCase();
  const m = ket.match(/\[(REJECTED|VOID|DIBATALKAN)[^\]]*\]/i);
  if (m) return m[0].replace(/^\[|\]$/g, '');
  if (st === 'REJECTED') return 'Ditolak oleh pengurus (tidak ada catatan alasan).';
  if (st === 'VOID') return 'Transaksi di-VOID oleh pengurus.';
  if (st === 'DIBATALKAN') return 'Dibatalkan oleh warga.';
  return '';
}

// ==================== AUTO LOAD MORE (10 ITEM PER TAMPILAN) ====================
const LOAD_MORE_STEP = 10;
const LOAD_MORE_LIST_IDS = [
  'listWTrx', 'listWMeter', 'listWTiket', 'listWUpdateData',
  'listPendingTrx', 'listVerifHistory', 'listTrxHistory',
  'listAMeter', 'listATiket', 'listProjects',
  'listAdminLKB', 'listAdminSPS', 'listDonasiWargaAlokasi',
  'listAdminPengumuman'
];
const _loadMoreLimits = {};
let _lmApplying = false;

function getLoadMoreItems(id) {
  const el = document.getElementById(id);
  if (!el) return [];
  if (id === 'tblRekapWarga' || id === 'tblRekapHipam') {
    return Array.from(el.querySelectorAll('tr')).filter(tr => !tr.querySelector('td[colspan]'));
  }
  return Array.from(el.querySelectorAll(':scope > .list-item-card'));
}

function getLoadMoreControlsHost(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  return (id === 'tblRekapWarga' || id === 'tblRekapHipam') ? (el.closest('.table-responsive') || el) : el;
}

function applyLoadMoreToId(id) {
  const el = document.getElementById(id);
  const host = getLoadMoreControlsHost(id);
  if (!el || !host) return;

  const items = getLoadMoreItems(id);
  const total = items.length;
  const ctrlId = `lmCtrl_${id}`;
  let ctrl = document.getElementById(ctrlId);

  if (total <= LOAD_MORE_STEP) {
    items.forEach(item => item.classList.remove('d-none'));
    if (ctrl) ctrl.remove();
    return;
  }

  const limit = _loadMoreLimits[id] || LOAD_MORE_STEP;
  items.forEach((item, idx) => {
    item.classList.toggle('d-none', idx >= limit);
  });

  if (!ctrl) {
    ctrl = document.createElement('div');
    ctrl.id = ctrlId;
    ctrl.className = 'lm-controls d-flex justify-content-center align-items-center flex-wrap gap-2 mt-2 mb-1';
    host.insertAdjacentElement('afterend', ctrl);
  } else if (ctrl.previousElementSibling !== host) {
    host.insertAdjacentElement('afterend', ctrl);
  }

  const shown = Math.min(limit, total);
  const sisa = total - shown;
  const stateKey = `${shown}|${total}|${sisa}`;

  if (ctrl.dataset.lmState === stateKey) return;
  ctrl.dataset.lmState = stateKey;

  if (sisa > 0) {
    const nextBatch = Math.min(LOAD_MORE_STEP, sisa);
    ctrl.innerHTML = `
      <span class="small text-muted">Menampilkan ${shown} dari ${total}</span>
      <button type="button" class="btn btn-sm btn-outline-primary rounded-pill px-3" data-lm-action="step" data-lm-id="${id}">
        <i class="bi bi-chevron-down me-1"></i>Tampilkan ${nextBatch} Lagi
      </button>
      ${sisa > LOAD_MORE_STEP ? `<button type="button" class="btn btn-sm btn-link text-decoration-none p-0 ms-1" data-lm-action="all" data-lm-id="${id}">Lihat Semua</button>` : ''}`;
  } else {
    ctrl.innerHTML = `
      <span class="small text-muted">Semua ${total} data ditampilkan</span>
      <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill px-3" data-lm-action="reset" data-lm-id="${id}">
        <i class="bi bi-chevron-up me-1"></i>Ringkas (${LOAD_MORE_STEP})
      </button>`;
  }
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('.lm-controls [data-lm-action]');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();

  const id = btn.getAttribute('data-lm-id');
  const act = btn.getAttribute('data-lm-action');
  if (!id || !act) return;

  if (act === 'step') loadMoreStep(id);
  else if (act === 'all') loadMoreAll(id);
  else if (act === 'reset') loadMoreReset(id);
}, true);

function applyAllLoadMore() {
  if (_lmApplying) return;
  _lmApplying = true;
  try {
    LOAD_MORE_LIST_IDS.forEach(applyLoadMoreToId);
    applyLoadMoreToId('tblRekapWarga');
    applyLoadMoreToId('tblRekapHipam');
  } finally {
    _lmApplying = false;
  }
}

function loadMoreStep(id) {
  _loadMoreLimits[id] = (_loadMoreLimits[id] || LOAD_MORE_STEP) + LOAD_MORE_STEP;
  applyLoadMoreToId(id);
}

function loadMoreAll(id) {
  _loadMoreLimits[id] = 999999;
  applyLoadMoreToId(id);
}

function loadMoreReset(id) {
  _loadMoreLimits[id] = LOAD_MORE_STEP;
  applyLoadMoreToId(id);
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

(function initLoadMoreObserver() {
  let timer = null;
  const obs = new MutationObserver((mutations) => {
    if (_lmApplying) return;
    const isOnlyCtrl = mutations.every(m => m.target?.closest?.('.lm-controls'));
    if (isOnlyCtrl) return;

    clearTimeout(timer);
    timer = setTimeout(applyAllLoadMore, 80);
  });
  window.addEventListener('DOMContentLoaded', () => {
    obs.observe(document.body, { childList: true, subtree: true });
    applyAllLoadMore();
  });
})();

// ==================== MOBILE CSS & MODAL FIX ====================
(function injectMobilePolishCSS() {
  if (document.getElementById('cssMobilePolishV172')) return;
  const st = document.createElement('style');
  st.id = 'cssMobilePolishV172';
  st.textContent = `
    #modalPreview .table-responsive table { min-width: 460px; }
    .lm-controls { position: relative; z-index: 20; padding: 6px 0; pointer-events: auto; }
    .lm-controls button { position: relative; z-index: 21; pointer-events: auto; cursor: pointer; }
    @media (max-width: 575.98px) {
      #modalPreview .modal-body { padding: 14px; }
      #modalPreview .doc-thumb { max-height: 120px; }
    }
  `;
  document.head.appendChild(st);
})();

document.addEventListener('hide.bs.modal', () => {
  if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
});

// ==================== GLOBAL LOADER ====================
let _loaderTimer = null;
let _loaderProgress = 0;
let _loaderActiveCount = 0;

function showLoader(title = 'Memproses Data...', sub = 'Mohon tunggu, jangan klik menu lain.') {
  _loaderActiveCount++;
  const el = document.getElementById('globalLoader');
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPercent');
  if (!el) return;
  setText('loaderTitle', title);
  setText('loaderSub', sub);
  el.classList.remove('hidden');

  if (_loaderActiveCount === 1) {
    _loaderProgress = 8;
    if (bar) bar.style.width = _loaderProgress + '%';
    if (pct) pct.textContent = _loaderProgress + '%';
    clearInterval(_loaderTimer);
    _loaderTimer = setInterval(() => {
      if (_loaderProgress < 92) {
        const step = _loaderProgress < 50 ? 9 : (_loaderProgress < 80 ? 4 : 1);
        _loaderProgress = Math.min(92, _loaderProgress + step);
        if (bar) bar.style.width = _loaderProgress + '%';
        if (pct) pct.textContent = _loaderProgress + '%';
      }
    }, 220);
  }
}

function hideLoader() {
  _loaderActiveCount = Math.max(0, _loaderActiveCount - 1);
  if (_loaderActiveCount > 0) return;
  const el = document.getElementById('globalLoader');
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPercent');
  clearInterval(_loaderTimer);
  if (bar) bar.style.width = '100%';
  if (pct) pct.textContent = '100%';
  setTimeout(() => {
    if (_loaderActiveCount === 0 && el) {
      el.classList.add('hidden');
      if (bar) bar.style.width = '0%';
      if (pct) pct.textContent = '0%';
    }
  }, 180);
}

// ==================== AUTO FORM FOCUS BLUR ====================
(function initFormFocusBlur() {
  let activeCard = null;
  document.addEventListener('focusin', (e) => {
    if (e.target.closest('.modal') || e.target.closest('.swal2-container')) return;
    const isField = e.target.matches('input, select, textarea');
    const card = e.target.closest('.card-app');
    if (isField && card && card.querySelector('form')) {
      if (activeCard && activeCard !== card) activeCard.classList.remove('is-focused-card');
      activeCard = card;
      card.classList.add('is-focused-card');
      document.body.classList.add('form-focus-active');
    }
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      const now = document.activeElement;
      if (activeCard && (!now || !activeCard.contains(now))) {
        activeCard.classList.remove('is-focused-card');
        activeCard = null;
        document.body.classList.remove('form-focus-active');
      }
    }, 120);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeCard) {
      activeCard.classList.remove('is-focused-card');
      activeCard = null;
      document.body.classList.remove('form-focus-active');
      if (document.activeElement) document.activeElement.blur();
    }
  });
})();

// ==================== INPUT MASKING ====================
function maskBlokInput(el, nextId) {
  let raw = el.value.toUpperCase();
  let letter = raw.replace(/[^A-I]/g, '').slice(0, 1);
  let nums = raw.replace(/[^0-9]/g, '').slice(0, 2);
  el.value = (letter && nums.length > 0) ? `${letter}-${nums}` : letter;
  if (letter && nums.length === 2 && nextId) document.getElementById(nextId)?.focus();
}
function handleBlokLetterInput(el, nextId) {
  el.value = el.value.toUpperCase().replace(/[^A-I]/g, '').slice(0, 1);
  if (el.value.length === 1 && nextId) document.getElementById(nextId)?.focus();
}
function handleBlokNumInput(el, nextId) {
  el.value = el.value.replace(/\D/g, '').slice(0, 2);
  if (el.value.length === 2 && nextId) document.getElementById(nextId)?.focus();
}
function handleBlokNumKeydown(e, prevId) {
  if (e.key === 'Backspace' && e.target.value === '' && prevId) document.getElementById(prevId)?.focus();
}
function getSplitBlok(letterId, numId) {
  const l = (document.getElementById(letterId)?.value || '').trim().toUpperCase();
  const n = (document.getElementById(numId)?.value || '').trim();
  if (!/^[A-I]$/.test(l) || !/^\d{2}$/.test(n)) return '';
  return `${l}-${n}`;
}
function maskDobPassword(el) {
  let d = el.value.replace(/\D/g, '').slice(0, 8);
  if (d.length > 4) el.value = `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}`;
  else if (d.length > 2) el.value = `${d.slice(0, 2)}-${d.slice(2)}`;
  else el.value = d;
}
function toggleDobVisibility() {
  const inp = document.getElementById('wDob');
  const ico = document.getElementById('iconToggleDob');
  if (!inp) return;
  const isPwd = inp.type === 'password';
  inp.type = isPwd ? 'text' : 'password';
  if (ico) ico.className = isPwd ? 'bi bi-eye-slash' : 'bi bi-eye';
}

// ==================== API & IMAGE COMPRESS ====================
async function api(payload, loaderTitle = 'Memproses Data...', loaderSub = 'Mohon tunggu, jangan klik menu lain.', useLoader = true) {
  if (useLoader) showLoader(loaderTitle, loaderSub);
  try {
    const body = { ...payload };
    if (SESSION) { body._session_role = SESSION.role; body._session_user = SESSION.id_admin || SESSION.id_user || ''; }
    const res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return await res.json();
  } finally {
    if (useLoader) hideLoader();
  }
}

function syncCameraFile(camInput, targetId, afterFnName) {
  const target = document.getElementById(targetId);
  if (!target || !camInput.files || !camInput.files[0]) return;
  const dt = new DataTransfer();
  dt.items.add(camInput.files[0]);
  target.files = dt.files;

  const fileName = camInput.files[0].name || 'Foto dari kamera';
  if (targetId === 'mFoto') setText('mFotoName', fileName);
  if (targetId === 'tnFoto') setText('tnFotoName', fileName);
  if (afterFnName === 'previewBuktiUpload') previewBuktiUpload(target);
}

function fileToBase64(file, maxWidth = 1280, maxHeight = 1280, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type || !file.type.startsWith('image/')) {
      const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; return r.readAsDataURL(file);
    }
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => resolve(ev.target.result);
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxWidth || h > maxHeight) {
          const ratio = Math.min(maxWidth / w, maxHeight / h);
          w = Math.round(w * ratio); h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < ev.target.result.length ? compressed : ev.target.result);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ==================== INIT & AUTH ====================
function switchWargaPage(page) {
  const map = { home: 'wPageHome', riwayat: 'wPageRiwayat', bayar: 'wPageBayar', tiket: 'wPageTiket', profil: 'wPageProfil' };
  document.querySelectorAll('.w-page').forEach(el => el.classList.add('hidden'));
  document.getElementById(map[page] || 'wPageHome')?.classList.remove('hidden');
  document.querySelectorAll('.hero-nav-btn').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-page') === page));
  if (page === 'profil') loadMyProfile();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('DOMContentLoaded', async () => {
  const ym = new Date().toISOString().slice(0, 7);
  ['bPeriode', 'tnPeriode'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ym; });
  ['tnBlokN', 'mBlokN', 'shBlokN'].forEach(id => { document.getElementById(id)?.setAttribute('inputmode', 'numeric'); });
  const pgSampai = document.getElementById('pgSampai');
  if (pgSampai) { const d = new Date(); d.setDate(d.getDate() + 7); pgSampai.value = d.toISOString().slice(0, 10); }
  document.body.classList.toggle('mode-admin', IS_ADMIN_URL);
  setText('topbarSubtitle', IS_ADMIN_URL ? 'Panel Pengurus & Admin RW 28' : 'Portal Digital Warga RW 28 • Purwosari');

  // 1. Cek session PALING AWAL (0 ms, tanpa nunggu API getBlokList)
  SESSION = getStoredSession();
  SESSION ? enterApp() : showLoginScreen();

  // 2. Baru ambil BLOK_LIST di background
  try {
    const res = await api({ action: 'getBlokList' }, '', '', false);
    if (res.ok) BLOK_LIST = res.list || [];
  } catch (e) {}
});

function showLoginScreen() {
  showEl('viewWarga', false); showEl('viewAdmin', false); showEl('badgeUserRole', false); showEl('btnLogout', false);
  showEl('viewLoginWarga', !IS_ADMIN_URL); showEl('viewLoginAdmin', IS_ADMIN_URL);
  if (!IS_ADMIN_URL) setTimeout(() => document.getElementById('wBlok')?.focus(), 150);
}

function enterApp() {
  showEl('viewLoginWarga', false); showEl('viewLoginAdmin', false); showEl('badgeUserRole', true); showEl('btnLogout', true);
  const isWarga = SESSION.role === 'Warga';
  document.body.classList.toggle('mode-admin', !isWarga);
  setText('badgeUserRole', isWarga ? `${SESSION.id_rumah} • ${SESSION.nama}` : `${SESSION.role} • ${SESSION.nama}`);
  showEl('viewWarga', isWarga); showEl('viewAdmin', !isWarga);
  if (isWarga) {
    setText('wHeroGreeting', `Halo, ${SESSION.nama}!`);
    setText('wHeroRoleBadge', `Login sebagai ${SESSION.login_as || 'PEMILIK'} • Portal Digital Warga`);
    setText('wHeroBlok', `Blok ${SESSION.id_rumah} • ${SESSION.rt}`);
    switchWargaPage('home');
  } else {
    applyAdminRBAC();
  }
  loadDashboard();
}

function getAdminRoleFlags() {
  const role = String(SESSION?.role || '').toUpperCase();
  const div = String(SESSION?.divisi || '').toUpperCase();
  return {
    isSuper: role === 'SUPERADMIN',
    isHipam: div === 'HIPAM' || role === 'ADMIN_HIPAM',
    isBend: div === 'BENDAHARA',
    isSek: div === 'SEKRETARIS',
    isRT: role.startsWith('ADMIN_RT'),
    isRW: role.includes('RW') || div === 'RW'
  };
}

function applyAdminRBAC() {
  const f = getAdminRoleFlags();
  showEl('navAApproval', f.isSuper || f.isHipam || f.isBend || f.isRT || f.isRW);
  showEl('boxBayarTunai', f.isSuper || f.isBend || f.isHipam);
  showEl('navAKas', f.isSuper || f.isBend || f.isHipam);
  showEl('navAHipam', f.isSuper || f.isHipam);
  showEl('navATiket', f.isSuper || f.isSek || f.isRT || f.isRW || f.isBend);
  showEl('navAProject', true);
  showEl('navARekap', f.isSuper || f.isBend || f.isHipam || f.isRT || f.isRW);
  showEl('navAPengaturan', f.isSuper || f.isBend || f.isHipam || f.isSek || f.isRT || f.isRW);
  showEl('boxTarifRT', f.isSuper || f.isBend);
  showEl('boxTarifHipam', f.isSuper || f.isHipam);
  showEl('boxPengumuman', f.isSuper || f.isSek || f.isRT || f.isRW);
}

function setTabBadge(navId, count, badgeClass = 'bg-danger') {
  const navEl = document.getElementById(navId);
  if (!navEl) return;
  const target = navEl.querySelector('a, button') || navEl;
  let badge = target.querySelector('.notif-badge');
  if (count > 0) {
    if (!badge) {
      badge = document.createElement('span');
      badge.className = `notif-badge badge rounded-pill ${badgeClass} ms-1`;
      target.appendChild(badge);
    } else {
      badge.className = `notif-badge badge rounded-pill ${badgeClass} ms-1`;
    }
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.remove('hidden');
  } else if (badge) {
    badge.remove();
  }
}

function updateAdminBadges() {
  if (!DASH || !SESSION || SESSION.role === 'Warga') return;
  const f = getAdminRoleFlags();
  const approvalCount = (DASH.pendingTrx || []).length;
  setTabBadge('navAApproval', approvalCount, 'bg-danger');

  const needReviewTiket = (DASH.tiketList || []).filter(k => {
    const st = String(k.Status || '').toUpperCase();
    const jn = String(k.Jenis || '').toUpperCase();
    if (f.isSuper || f.isSek) return st === 'BARU' || st === 'PENDING_SEKRETARIS';
    if (f.isRT || f.isRW || f.isBend) return st === 'BARU' && jn !== 'UPDATE_DATA';
    return false;
  }).length;
  setTabBadge('navATiket', needReviewTiket, 'bg-warning text-dark');
  setText('aKpiPending', approvalCount);
}

function logout() {
  try {
    localStorage.removeItem(getDashCacheKey());
    localStorage.removeItem(getProfileCacheKey());
  } catch (e) {}
  PROFILE_CACHE = null;
  DASH = null;
  clearSession();
  showLoginScreen();
}

async function handleLoginWarga(e) {
  e.preventDefault();
  const blok = (document.getElementById('wBlok')?.value || '').trim().toUpperCase();
  if (!/^[A-I]-\d{2}$/.test(blok)) return Swal.fire('Format Salah', 'Ketik blok A–I dan 2 digit angka (contoh: A-01).', 'warning');
  const rawDob = (document.getElementById('wDob')?.value || '').trim();
  const m = rawDob.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return Swal.fire('Format Salah', 'Masukkan tanggal lahir 8 digit (DD-MM-YYYY), contoh: 01012027.', 'warning');
  const res = await api({ action: 'loginWarga', id_rumah: blok, tgl_lahir: `${m[3]}-${m[2]}-${m[1]}`, no_hp: document.getElementById('wHp')?.value || '' }, 'Memverifikasi Warga...', 'Mengecek data blok & tanggal lahir.', true);
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function handleLoginAdmin(e) {
  e.preventDefault();
  const res = await api({ action: 'loginAdmin', username: document.getElementById('aUser')?.value || '', pin: document.getElementById('aPin')?.value || '', token: ADMIN_TOKEN }, 'Memverifikasi Pengurus...', 'Mengecek username & PIN akses.', true);
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

function getDashCacheKey() {
  const role = SESSION?.role || 'WARGA';
  const id = SESSION?.id || SESSION?.blok || SESSION?.username || 'default';
  return `gk_dash_cache_${role}_${id}`;
}

function saveDashCache(data) {
  try {
    if (!data) return;
    localStorage.setItem(getDashCacheKey(), JSON.stringify(data));
  } catch (e) {}
}

function loadDashCache() {
  try {
    const raw = localStorage.getItem(getDashCacheKey());
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

async function loadDashboard() {
  // 1. Render instan (0 ms) dari cache kalau ada & DASH masih kosong
  if (!DASH) {
    const cached = loadDashCache();
    if (cached && cached.ok) {
      DASH = cached;
      SESSION.role === 'Warga' ? renderWargaDashboard() : renderAdminDashboard();
    }
  }

  // 2. Tetap ambil data terbaru dari server di background
  const res = await api({ action: 'getDashboard', ...SESSION }, '', '', false);
  if (!res.ok) return toast('error', res.msg || 'Gagal memuat');

  DASH = res;
  saveDashCache(res);
  SESSION.role === 'Warga' ? renderWargaDashboard() : renderAdminDashboard();
}

// ==================== UNIVERSAL PREVIEW MODAL (FIX BACKDROP) ====================
function showModalPreview(title, bodyHtml, footerHtml) {
  const modalEl = document.getElementById('modalPreview') || document.querySelector('.modal');
  const finalFooter = footerHtml || '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (modalEl) {
    const backdrops = document.querySelectorAll('.modal-backdrop');
    if (backdrops.length > 1) backdrops.forEach((b, i) => { if (i > 0) b.remove(); });
    if (!modalEl.dataset.backdropCleanBound) {
      modalEl.dataset.backdropCleanBound = '1';
      modalEl.addEventListener('hidden.bs.modal', () => {
        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
        document.body.classList.remove('modal-open');
        document.body.style.removeProperty('overflow');
        document.body.style.removeProperty('padding-right');
      });
    }
    if (modalEl.classList.contains('show')) {
      setHtml('modalPreviewTitle', title);
      setHtml('modalPreviewBody', bodyHtml);
      setHtml('modalPreviewFooter', finalFooter);
      return;
    }
  }
  setHtml('modalPreviewTitle', title);
  setHtml('modalPreviewBody', bodyHtml);
  setHtml('modalPreviewFooter', finalFooter);
  new bootstrap.Modal(document.getElementById('modalPreview')).show();
}

// ==================== DETAIL SALDO CC & MUTASI KAS MASKED ====================
function openDetailSaldoCC() {
  const ccList = (DASH && DASH.saldoCC) ? DASH.saldoCC : [];
  if (!ccList.length) return Swal.fire('Info', 'Data saldo per Cost Center belum tersedia.', 'info');
  const totalSaldo = ccList.reduce((sum, c) => sum + Number(c.saldo || 0), 0);
  const rows = ccList.map(c => `<tr><td class="text-start fw-semibold">${c.id_cc}</td><td class="text-start">${c.nama || '-'}</td><td class="text-end fw-bold ${Number(c.saldo || 0) < 0 ? 'text-danger' : 'text-success'}">${rp(c.saldo)}</td></tr>`).join('');
  Swal.fire({
    title: 'Rincian Saldo per Cost Center',
    html: `<div class="table-responsive"><table class="table table-sm table-bordered align-middle mb-2"><thead class="table-light"><tr><th>Kode</th><th>Nama Pos</th><th class="text-end">Saldo</th></tr></thead><tbody>${rows}</tbody><tfoot class="table-light"><tr><th colspan="2" class="text-start">Total Saldo RW</th><th class="text-end text-primary">${rp(totalSaldo)}</th></tr></tfoot></table></div><button type="button" class="btn btn-sm btn-outline-primary rounded-pill mt-2" onclick="openMutasiKasTransparan()"><i class="bi bi-list-ul me-1"></i>Lihat Mutasi Kas Terbaru</button>`,
    confirmButtonText: 'Tutup', confirmButtonColor: '#0d6efd'
  });
}

function openMutasiKasTransparan() {
  const isPublik = Array.isArray(DASH?.mutasiPublik) && DASH.mutasiPublik.length > 0;
  const list = (isPublik ? DASH.mutasiPublik : (DASH?.trxHistory || [])).slice(0, 15);
  if (!list.length) return Swal.fire('Info', 'Belum ada mutasi kas yang disetujui.', 'info');

  const rows = list.map(t => {
    const tipe = String(t.tipe || t.Tipe || '').toUpperCase();
    const isOut = tipe === 'KELUAR' || Number(t.Nominal_Rp || 0) < 0;
    const tgl = t.tanggal || t.Tanggal || '-';
    const nom = Math.abs(Number(t.nominal ?? t.Nominal_Rp ?? 0));
    const label = isPublik
      ? `${t.kategori || (isOut ? 'Pengeluaran Kas' : 'Kas Masuk')}${t.id_cc ? ` <span class="text-muted">(${t.id_cc})</span>` : ''}`
      : (isOut ? (t.Keterangan || 'Pengeluaran Kas') : `${t.Mode_Ref || 'Kas Masuk'} (${t.RT || 'RW 28'})`);

    return `<tr><td class="text-start small text-nowrap">${fmtTgl(tgl)}</td><td class="text-start small">${label}</td><td class="text-end small fw-bold ${isOut ? 'text-danger' : 'text-success'}">${isOut ? '-' : '+'}${rp(nom)}</td></tr>`;
  }).join('');

  Swal.fire({
    title: 'Mutasi Kas Transparan RW 28',
    html: `<div class="small text-muted mb-2">Identitas blok/warga otomatis disamarkan demi privasi.</div><div class="table-responsive"><table class="table table-sm table-striped align-middle"><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="text-end">Nominal</th></tr></thead><tbody>${rows}</tbody></table></div>`,
    confirmButtonText: 'Tutup'
  });
}

// ==================== WARGA: PEMBAYARAN, KWITANSI, KONTAK & JADWAL ====================
function previewBuktiUpload(input) {
  const wrap = document.getElementById('wrapPrevBukti');
  const img = document.getElementById('imgPrevBukti');
  if (!wrap || !img) return;
  if (input && input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => { img.src = e.target.result; wrap.classList.remove('hidden'); };
    reader.readAsDataURL(input.files[0]);
  } else {
    wrap.classList.add('hidden');
  }
}

function renderInfoRekeningTujuan() {
  const modalBody = document.querySelector('#modalUploadBayar .modal-body');
  if (!modalBody) return;
  let box = document.getElementById('boxInfoRekening');
  if (!box) {
    box = document.createElement('div'); box.id = 'boxInfoRekening';
    box.className = 'alert alert-primary border-0 rounded-3 p-3 mb-3 small';
    modalBody.insertBefore(box, modalBody.firstChild);
  }
  const j = document.getElementById('bJenis')?.value || 'IURAN_RT';
  const r = REKENING_TUJUAN[j] || REKENING_TUJUAN.DEFAULT;
  box.innerHTML = `<div class="d-flex justify-content-between align-items-start gap-2"><div><div class="fw-bold mb-1"><i class="bi bi-bank me-1"></i>Tujuan Transfer (${j === 'HIPAM' ? 'HIPAM' : 'Iuran RT/RW'})</div><div>Bank: <strong>${r.bank}</strong> • No. Rek: <strong>${r.no_rek}</strong></div><div class="text-muted">a.n. ${r.atas_nama}</div></div><button type="button" class="btn btn-sm btn-light border rounded-pill px-3 text-nowrap" onclick="copyText('${r.no_rek}', 'Nomor rekening disalin!')"><i class="bi bi-clipboard me-1"></i>Copy</button></div>${r.qris_url ? `<div class="mt-2 text-center"><img src="${toEmbedImgUrl(r.qris_url)}" class="img-fluid rounded border" style="max-height:180px;" alt="QRIS" onerror="this.style.display='none'" /></div>` : ''}`;
}

function cetakKwitansi(id) {
  const pool = [...(DASH?.pendingTrx || []), ...(DASH?.verifHistory || []), ...(DASH?.trxHistory || []), ...(DASH?.myTrx || [])];
  const t = pool.find(x => x.ID_Transaksi === id);
  if (!t) return;
  const w = window.open('', '_blank', 'width=720,height=600');
  if (!w) return Swal.fire('Info', 'Izinkan pop-up browser untuk mencetak kwitansi.', 'info');
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/><title>Kwitansi ${t.ID_Transaksi}</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#1e293b}.box{border:2px solid #0d6efd;border-radius:12px;padding:24px;max-width:640px;margin:0 auto;position:relative}.hdr{display:flex;justify-content:space-between;border-bottom:2px dashed #cbd5e1;padding-bottom:12px;margin-bottom:16px}.row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px}.amt{font-size:22px;font-weight:800;color:#198754;background:#ecfdf5;padding:10px 14px;border-radius:8px;text-align:center;margin:16px 0}.stamp{position:absolute;right:28px;bottom:28px;border:3px solid #198754;color:#198754;font-weight:800;padding:6px 14px;border-radius:8px;transform:rotate(-10deg);font-size:18px;letter-spacing:2px;opacity:.85}@media print{.no-print{display:none}}</style></head><body><div class="box"><div class="hdr"><div><div style="font-size:18px;font-weight:800;color:#0d6efd;">GRAND KENCANA Purwosari — RW 28</div><div style="font-size:12px;color:#64748b;">Bukti Pembayaran Digital Resmi</div></div><div style="text-align:right;font-size:12px;"><strong>${t.ID_Transaksi}</strong><br/>${fmtTgl(t.Tanggal)}</div></div><div class="row"><span>Blok / RT</span><strong>${t.ID_Rumah_Ref || '-'} (${t.RT || '-'})</strong></div><div class="row"><span>Jenis Pembayaran</span><strong>${t.Mode_Ref || '-'}</strong></div><div class="row"><span>Metode</span><strong>${t.Metode || '-'}</strong></div><div class="row"><span>Keterangan</span><strong>${t.Keterangan || '-'}</strong></div><div class="amt">${rp(t.Nominal_Rp)}</div><div style="font-size:12px;color:#64748b;margin-top:20px;">Status: <strong>${t.Status_Verif}</strong> • Dicetak pada ${new Date().toLocaleString('id-ID')}</div><div class="stamp">LUNAS</div></div><div class="no-print" style="text-align:center;margin-top:16px;"><button onclick="window.print()" style="padding:10px 24px;background:#0d6efd;color:#fff;border:none;border-radius:999px;font-weight:600;cursor:pointer;">Cetak / Simpan PDF</button></div></body></html>`);
  w.document.close();
}

function renderKontakPenting() {
  const home = document.getElementById('wPageHome');
  if (!home) return;
  let box = document.getElementById('boxKontakPentingWarga');
  if (!box) {
    box = document.createElement('div');
    box.id = 'boxKontakPentingWarga';
    box.className = 'card-app mt-3';
    home.appendChild(box);
  }

  const listKontak = (DASH && Array.isArray(DASH.kontakPenting) && DASH.kontakPenting.length > 0)
    ? DASH.kontakPenting
    : KONTAK_PENTING;

  // Cari Orchestrator di listKontak; jika tidak ketemu, fallback cari di KONTAK_PENTING
  const isOrch = (k) => {
    const r = String(k?.role || '').toLowerCase().trim();
    const n = String(k?.nama || '').toLowerCase().trim();
    return r.includes('orchestrator') || n.includes('byu');
  };
  const orchestrator = listKontak.find(isOrch) || (typeof KONTAK_PENTING !== 'undefined' ? KONTAK_PENTING.find(isOrch) : null);
  const kontakLain = listKontak.filter(k => !isOrch(k));

  const blokTxt = SESSION?.id_rumah ? `Blok ${SESSION.id_rumah} (${SESSION.rt || 'RW 28'})` : 'warga RW 28';
  const waMsg = encodeURIComponent(`Halo Pengurus, saya ${blokTxt}. Mohon bantuan terkait...`);

  box.innerHTML = `<div class="card-app-header"><span class="fw-bold"><i class="bi bi-telephone-fill text-success me-2"></i>Kontak Penting & Darurat</span><span class="small text-muted">Klik untuk WhatsApp</span></div><div class="card-app-body"><div class="row g-2">${kontakLain.map(k => `<div class="col-12 col-sm-6 col-md-3"><a href="https://wa.me/${k.wa}?text=${waMsg}" target="_blank" rel="noopener" class="text-decoration-none d-block p-2 rounded-3 border bg-light h-100"><div class="d-flex align-items-center gap-2"><div class="rounded-circle bg-${k.color}-subtle text-${k.color} d-flex align-items-center justify-content-center" style="width:36px;height:36px;flex-shrink:0;"><i class="bi ${k.icon}"></i></div><div class="overflow-hidden" style="min-width:0;"><div class="fw-bold text-dark small text-truncate">${k.nama}</div><div class="text-muted text-truncate" style="font-size:11px;">${k.role}</div></div></div></a></div>`).join('')}</div></div>`;

  // Taruh Card Orchestrator paling bawah (setelah Jadwal & Tata Tertib Komplek)
  let creditBox = document.getElementById('boxCreditOrchestrator');
  if (orchestrator) {
    if (!creditBox) {
      creditBox = document.createElement('div');
      creditBox.id = 'boxCreditOrchestrator';
      creditBox.className = 'mt-3 mb-5 pb-4';
    }
    const jadwalCard = Array.from(home.querySelectorAll('.card-app')).find(el =>
      el.textContent.toLowerCase().includes('jadwal & tata tertib')
    );
    if (jadwalCard) {
      jadwalCard.insertAdjacentElement('afterend', creditBox);
    } else {
      home.appendChild(creditBox);
    }

    creditBox.innerHTML = `<a href="https://wa.me/${orchestrator.wa}?text=${encodeURIComponent('Halo ByU (Orchestrator Portal RW 28), saya ' + blokTxt + '...')}" target="_blank" rel="noopener" class="text-decoration-none d-block"><div class="card-app mb-0 border-0" style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);color:#fff;"><div class="card-app-body py-3 px-4 d-flex justify-content-between align-items-center flex-wrap gap-2"><div class="d-flex align-items-center gap-3"><div class="rounded-circle d-flex align-items-center justify-content-center" style="width:40px;height:40px;background:rgba(56,189,248,0.18);color:#38bdf8;flex-shrink:0;"><i class="bi bi-cpu-fill fs-5"></i></div><div><div class="small opacity-75" style="font-size:11px;letter-spacing:.04em;text-transform:uppercase;">System & Portal Orchestrator</div><div class="fw-bold">${orchestrator.nama} <span class="badge bg-info text-dark rounded-pill ms-1" style="font-size:10px;">${orchestrator.role}</span></div></div></div><span class="btn btn-sm btn-outline-light rounded-pill px-3"><i class="bi bi-whatsapp me-1"></i>Business Inquiry? Contact me</span></div></div></a>`;
  } else if (creditBox) {
    creditBox.remove();
  }
}

function renderInfoLingkunganDanProject() {
  const home = document.getElementById('wPageHome');
  if (!home) return;
  const projs = (DASH?.projectList || []).slice(0, 4);
  let projBox = document.getElementById('boxProjectWarga');
  if (projs.length) {
    if (!projBox) {
      projBox = document.createElement('div'); projBox.id = 'boxProjectWarga'; projBox.className = 'card-app mt-3';
      const kp = document.getElementById('boxKontakPentingWarga');
      kp ? kp.parentNode.insertBefore(projBox, kp) : home.appendChild(projBox);
    }
    projBox.innerHTML = `<div class="card-app-header"><span class="fw-bold"><i class="bi bi-kanban-fill text-primary me-2"></i>Progress Project RW 28</span><span class="small text-muted">Transparansi Dana</span></div><div class="card-app-body">${projs.map(p => { const est = Math.max(1, Number(p.Est_Anggaran_Rp || 0)), real = Number(p.Realisasi_Rp || 0), pct = Math.min(100, Math.round((real / est) * 100)); return `<div class="mb-3"><div class="d-flex justify-content-between small fw-semibold mb-1"><span>${p.Nama_Project} <span class="badge bg-light text-dark border ms-1">${p.RT_Scope || 'RW 28'}</span></span><span class="text-primary">${pct}%</span></div><div class="progress" style="height:8px;border-radius:99px;"><div class="progress-bar bg-${pct >= 100 ? 'success' : 'primary'}" style="width:${pct}%"></div></div><div class="small text-muted mt-1">Realisasi: <strong>${rp(real)}</strong> dari Est. ${rp(est)}</div></div>`; }).join('')}</div>`;
  }
  let jBox = document.getElementById('boxJadwalKomplek');
  if (!jBox) {
    jBox = document.createElement('div'); jBox.id = 'boxJadwalKomplek'; jBox.className = 'card-app mt-3';
    const kp = document.getElementById('boxKontakPentingWarga');
    kp ? kp.insertAdjacentElement('afterend', jBox) : home.appendChild(jBox);
  }
  jBox.innerHTML = `<div class="card-app-header" style="cursor:pointer;" onclick="document.getElementById('bodyJadwalKomplek').classList.toggle('hidden')"><span class="fw-bold"><i class="bi bi-calendar-week text-info me-2"></i>Jadwal & Tata Tertib Komplek</span><span class="small text-muted">Klik untuk buka/tutup <i class="bi bi-chevron-down"></i></span></div><div class="card-app-body hidden" id="bodyJadwalKomplek"><ul class="list-unstyled small mb-0"><li class="mb-2"><i class="bi bi-trash3 text-success me-2"></i><strong>Angkut Sampah:</strong> Selasa, Kamis, Sabtu (sore hari).</li><li class="mb-2"><i class="bi bi-hammer text-warning me-2"></i><strong>Jam Renovasi / Kerja Berat:</strong> Senin–Sabtu, 08.00–17.00 WIB (Minggu & Hari Besar tenang).</li><li><i class="bi bi-shield-check text-primary me-2"></i><strong>Lapor Tamu 1×24 Jam:</strong> Gunakan menu <em>Lapor & Surat → Lapor Tamu</em> jika ada tamu menginap atau tukang.</li></ul></div>`;
}

function ensureRiwayatFilters() {
  const listTrx = document.getElementById('listWTrx');
  if (listTrx && !document.getElementById('wrapFilterWTrx')) {
    const f = document.createElement('div'); f.id = 'wrapFilterWTrx'; f.className = 'row g-2 mb-3';
    f.innerHTML = `<div class="col-12 col-sm-4"><select id="fWTrxStatus" class="form-select form-select-sm" onchange="renderWTrxList()"><option value="ALL">Semua Status</option><option value="APPROVED">Approved (Lunas)</option><option value="PENDING">Pending</option><option value="REJECTED">Rejected</option></select></div><div class="col-12 col-sm-8"><input type="text" id="fWTrxCari" class="form-control form-control-sm" placeholder="Cari bulan / ket..." oninput="renderWTrxList()" /></div>`;
    listTrx.parentNode.insertBefore(f, listTrx);
  }
  const listMtr = document.getElementById('listWMeter');
  if (listMtr && !document.getElementById('wrapFilterWMeter')) {
    const f = document.createElement('div'); f.id = 'wrapFilterWMeter'; f.className = 'row g-2 mb-3';
    f.innerHTML = `<div class="col-12 col-sm-4"><select id="fWMeterStatus" class="form-select form-select-sm" onchange="renderWMeterList()"><option value="ALL">Semua Status</option><option value="LUNAS">Lunas</option><option value="BELUM">Belum Lunas</option><option value="BELUM_VALIDASI">Menunggu Validasi</option></select></div><div class="col-12 col-sm-8"><input type="text" id="fWMeterCari" class="form-control form-control-sm" placeholder="Cari periode (2026-12)..." oninput="renderWMeterList()" /></div>`;
    listMtr.parentNode.insertBefore(f, listMtr);
  }
}

function renderWTrxList() {
  const stFilter = document.getElementById('fWTrxStatus')?.value || 'ALL';
  const q = (document.getElementById('fWTrxCari')?.value || '').toLowerCase();
  const trx = (DASH?.myTrx || []).filter(t => {
    const matchSt = stFilter === 'ALL' || String(t.Status_Verif || '').toUpperCase() === stFilter;
    const matchQ = !q || String(t.Tanggal || '').toLowerCase().includes(q) || String(t.Keterangan || '').toLowerCase().includes(q) || String(t.Mode_Ref || '').toLowerCase().includes(q);
    return matchSt && matchQ;
  });
  setHtml('listWTrx', trx.length ? trx.slice().reverse().map(t => {
    const st = String(t.Status_Verif || '').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div><div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.Keterangan || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${st === 'APPROVED' ? `<button class="btn btn-sm btn-outline-success rounded-pill" onclick="cetakKwitansi('${t.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Kwitansi</button>` : ''}${(!isClosed && st === 'PENDING') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Batalkan</button>` : ''}</div></div>`;
  }).join('') : '<div class="text-muted small">Tidak ada riwayat pembayaran yang cocok.</div>');
}

function renderWMeterList() {
  const stFilter = document.getElementById('fWMeterStatus')?.value || 'ALL';
  const q = (document.getElementById('fWMeterCari')?.value || '').toLowerCase();
  const mtr = (DASH?.myMeter || []).filter(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const matchSt = stFilter === 'ALL'
      || (stFilter === 'LUNAS' ? sb === 'LUNAS'
        : stFilter === 'BELUM_VALIDASI' ? sb === 'BELUM_VALIDASI'
        : (sb !== 'LUNAS' && sb !== 'BELUM_VALIDASI'));
    const matchQ = !q || String(m.Periode || '').toLowerCase().includes(q);
    return matchSt && matchQ;
  });
  setHtml('listWMeter', mtr.length ? mtr.slice().reverse().map(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const badgeCls = sb === 'LUNAS' ? 'bg-success' : (sb === 'BELUM_VALIDASI' ? 'bg-secondary text-white' : 'bg-warning text-dark');
    const badgeTxt = sb === 'BELUM_VALIDASI' ? 'BELUM VALIDASI' : m.Status_Bayar;
    return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir}</div></div><div class="d-flex gap-2 align-items-center"><div class="text-end me-1"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge ${badgeCls} rounded-pill">${badgeTxt}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye me-1"></i>Preview</button></div></div>`;
  }).join('') : '<div class="text-muted small">Tidak ada data meter air yang cocok.</div>');
}

function renderBannerPendingWarga() {
  const bayarPage = document.getElementById('wPageBayar');
  if (!bayarPage) return;
  let banner = document.getElementById('bannerPendingBayarWarga');
  const pendings = (DASH?.myTrx || []).filter(t => String(t.Status_Verif || '').toUpperCase() === 'PENDING');
  if (!pendings.length) { if (banner) banner.remove(); return; }
  if (!banner) { banner = document.createElement('div'); banner.id = 'bannerPendingBayarWarga'; banner.className = 'alert alert-warning border-0 rounded-3 d-flex align-items-start gap-2 mb-3'; bayarPage.insertBefore(banner, bayarPage.firstChild); }
  banner.innerHTML = `<i class="bi bi-hourglass-split fs-5 mt-1"></i><div class="small">Pembayaran ${pendings.map(p => `<strong>${p.Mode_Ref} (${rp(p.Nominal_Rp)})</strong>`).join(', ')} sedang <strong>menunggu verifikasi pengurus</strong>. Mohon tidak mengunggah ulang agar tidak dobel.</div>`;
}

function openDetailTagihan(mode) {
  const info = DASH?.tagihanInfo || {};
  let rows = '';
  if (mode === 'ALL' || mode === 'IURAN_RT') (info.detailIuranBelum || []).forEach(x => { rows += `<tr><td>${x.label}</td><td class="text-end fw-bold">${rp(x.nominal)}</td></tr>`; });
  if (mode === 'ALL' || mode === 'HIPAM') (info.detailHipamBelum || []).forEach(x => { rows += `<tr><td>HIPAM Periode ${x.periode} (${x.pemakaian} m³)</td><td class="text-end fw-bold">${rp(x.nominal)}</td></tr>`; });
  if (!rows) return Swal.fire('Lunas', 'Tidak ada tunggakan pada kategori ini.', 'success');
  Swal.fire({ title: mode === 'IURAN_RT' ? 'Rincian Iuran RT Belum Bayar' : (mode === 'HIPAM' ? 'Rincian Tagihan HIPAM Belum Bayar' : 'Rincian Tagihan Belum Dibayar'), html: `<div class="table-responsive"><table class="table table-sm table-bordered align-middle"><tbody>${rows}</tbody></table></div>`, confirmButtonText: 'Tutup' });
}

function openModalUploadBayar() { syncNominalWarga(); renderInfoRekeningTujuan(); const el = document.getElementById('modalUploadBayar'); if (el) new bootstrap.Modal(el).show(); }

function syncNominalWarga() {
  if (!DASH) return;
  const bJenis = document.getElementById('bJenis');
  const bNominal = document.getElementById('bNominal');
  const bJml = document.getElementById('bJmlBulan');
  if (!bJenis || !bNominal) return;

  const j = bJenis.value;
  if (bJml) bJml.disabled = (j !== 'IURAN_RT');

  if (j === 'IURAN_RT') {
    const jmlBulan = Math.max(1, parseInt(bJml?.value || '1', 10));
    const tarif = Number(DASH.activeTarif?.iuran_rt || 40000);
    // saldoRolling: positif = ada lebih bayar (deposit), negatif = ada kurang bayar
    const saldoRolling = Number(DASH.tagihanInfo?.saldoRollingRT || 0);
    bNominal.value = Math.max(0, (tarif * jmlBulan) - saldoRolling);
  } else if (j === 'HIPAM') {
    bNominal.value = DASH.tagihanInfo?.hipamTotal || 0;
  } else {
    bNominal.value = '';
  }

  renderInfoRekeningTujuan();
}

// ==================== PENGUMUMAN BOARD ====================
function renderPengumumanBoard(pList) {
  showEl('boxPengumumanWarga', pList.length > 0);
  if (!pList.length) return;
  const meta = { INFO: { icon: 'bi-info-circle-fill', label: 'INFO' }, PENTING: { icon: 'bi-exclamation-triangle-fill', label: 'PENTING' }, KERJA_BAKTI: { icon: 'bi-tools', label: 'KERJA BAKTI' } };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  setHtml('listPengumumanWarga', pList.map((p, idx) => {
    const k = String(p.Kategori || 'INFO').toUpperCase(), m = meta[k] || meta.INFO;
    let badgeDur = '';
    if (p.Berlaku_Sampai) {
      const diffDays = Math.ceil((new Date(p.Berlaku_Sampai + 'T00:00:00') - today) / 86400000);
      badgeDur = diffDays <= 0 ? 'Berakhir hari ini' : `Tampil ${diffDays} hari lagi`;
    }
    return `<div class="col-12 col-md-4"><div class="ann-card ann-${k}" onclick="openDetailPengumuman(${idx})"><i class="bi ${m.icon} ann-icon-bg"></i><div class="d-flex justify-content-between align-items-center mb-2"><span class="badge bg-light text-dark rounded-pill"><i class="bi ${m.icon} me-1"></i>${m.label}</span><span class="small opacity-75">${fmtTgl(p.Tanggal)}</span></div><div class="fw-bold fs-6 mb-1">${p.Judul}</div><div class="small opacity-90 mb-2 text-truncate">${p.Isi}</div>${badgeDur ? `<div class="small opacity-75"><i class="bi bi-clock me-1"></i>${badgeDur}</div>` : ''}</div></div>`;
  }).join(''));
}

function openDetailPengumuman(idx) {
  const p = (DASH?.pengumuman || [])[idx];
  if (!p) return;
  const waShareText = encodeURIComponent(`*PENGUMUMAN RW 28 GRAND KENCANA Purwosari*\n*${p.Judul}*\n\n${p.Isi || ''}\n\n_(Info dari Portal Warga)_`);
  const html = `<div class="mb-2"><span class="badge bg-primary rounded-pill">${p.Kategori || 'INFO'}</span> <span class="small text-muted ms-2">${fmtTgl(p.Tanggal)}</span></div><h5 class="fw-bold mb-2">${p.Judul}</h5>${p.Link_Gambar ? renderEmbedBlock(p.Link_Gambar, 'Buka Gambar Penuh', 'btn-outline-primary') : ''}<div class="p-3 bg-light rounded-3" style="white-space:pre-wrap;">${p.Isi || ''}</div>${p.Berlaku_Sampai ? `<div class="small text-muted mt-2"><i class="bi bi-calendar-event me-1"></i>Berlaku sampai: ${fmtTgl(p.Berlaku_Sampai)}</div>` : ''}`;
  const footer = `<a href="https://wa.me/?text=${waShareText}" target="_blank" rel="noopener" class="btn btn-success rounded-pill px-3"><i class="bi bi-whatsapp me-1"></i>Share ke WA</a><button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>`;
  showModalPreview('<i class="bi bi-megaphone-fill me-2"></i>Detail Pengumuman', html, footer);
}

// ==================== KALKULATOR SIMULASI HIPAM BERTINGKAT ====================
function getHipamSimBeban() {
  const inp = document.getElementById('simHipamBeban');
  if (inp && inp.value !== '') return Math.max(0, Number(inp.value || 0));
  return Number(DASH?.activeTarif?.biaya_beban_rp || DASH?.activeTarif?.hipam_beban || 10000);
}
function getActiveHipamTiers() {
  return (DASH?.activeTarif && Array.isArray(DASH.activeTarif.hipam_tiers) && DASH.activeTarif.hipam_tiers.length) ? DASH.activeTarif.hipam_tiers : HIPAM_SIM_TIERS;
}
function hitungHipamBertingkat(pemakaianM3, bebanRp, tiers) {
  let sisa = Math.max(0, Number(pemakaianM3 || 0)), prevMax = 0, totalPemakaianRp = 0;
  const rincian = [];
  (tiers || []).forEach((t, idx) => {
    const isLast = (t.max_m3 === null || t.max_m3 === '' || t.max_m3 === undefined);
    const maxVal = isLast ? Infinity : Number(t.max_m3);
    const pakai = Math.min(sisa, isLast ? sisa : Math.max(0, maxVal - prevMax));
    const tarif = Math.max(0, Number(t.tarif || 0));
    rincian.push({ tier: idx + 1, range: isLast ? `> ${prevMax} m³` : `${prevMax === 0 ? 0 : prevMax + 1}–${maxVal} m³`, pakai, tarif, subtotal: pakai * tarif });
    totalPemakaianRp += pakai * tarif; sisa = Math.max(0, sisa - pakai); if (!isLast) prevMax = maxVal;
  });
  return { beban: Math.max(0, Number(bebanRp || 0)), totalTagihan: Math.max(0, Number(bebanRp || 0)) + totalPemakaianRp, rincian };
}
function renderKalkulatorHipamWarga() {
  const bayarPage = document.getElementById('wPageBayar'); if (!bayarPage) return;
  let box = document.getElementById('boxKalkulatorHipam');
  if (!box) { box = document.createElement('div'); box.id = 'boxKalkulatorHipam'; box.className = 'card-app mt-3'; bayarPage.appendChild(box); }
  const defaultBeban = Number(DASH?.activeTarif?.biaya_beban_rp || DASH?.activeTarif?.hipam_beban || 10000);
  const lastM = (DASH?.myMeter || []).slice().reverse()[0];
  const defaultM3 = lastM ? Number(lastM.Pemakaian_M3 || 15) : 15;
  box.innerHTML = `<div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2" style="cursor:pointer;" onclick="document.getElementById('bodyKalkulatorHipam').classList.toggle('hidden')"><span class="fw-bold"><i class="bi bi-calculator-fill text-info me-2"></i>Kalkulator Simulasi HIPAM <span class="badge bg-info-subtle text-info rounded-pill ms-1 fw-normal" style="font-size:11px;">Bertingkat</span></span><span class="small text-muted text-nowrap">Buka/tutup <i class="bi bi-chevron-down"></i></span></div><div class="card-app-body" id="bodyKalkulatorHipam"><div class="row g-2 mb-3"><div class="col-12 col-sm-6 col-md-4"><label class="form-label small fw-semibold mb-1">Pemakaian Air (m³)</label><input type="number" min="0" step="1" id="simHipamM3" class="form-control form-control-sm fw-bold" value="${defaultM3}" oninput="updateSimulasiHipamUI()" /></div><div class="col-12 col-sm-6 col-md-4"><label class="form-label small fw-semibold mb-1">Biaya Beban (Rp)</label><input type="number" min="0" step="500" id="simHipamBeban" class="form-control form-control-sm" value="${defaultBeban}" oninput="updateSimulasiHipamUI()" /></div><div class="col-12 col-md-4 d-flex align-items-end"><button type="button" class="btn btn-sm btn-outline-info rounded-pill w-100" onclick="document.getElementById('wrapEditTierHipam')?.classList.toggle('hidden')"><i class="bi bi-sliders me-1"></i>Atur Tier Bertingkat</button></div></div><div id="wrapEditTierHipam" class="hidden mb-3 p-2 p-sm-3 bg-light rounded-3 border"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"><span class="small fw-bold">Konfigurasi Simulasi Tier <span class="fw-normal text-muted">(hanya simulasi)</span></span><button type="button" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2" onclick="addSimTierHipam()">+ Tambah Tier</button></div><div id="listSimTierInputs"></div></div><div class="d-sm-none mb-2" id="mobileSimHipam"></div><div class="table-responsive d-none d-sm-block"><table class="table table-sm table-bordered align-middle mb-2 small"><thead class="table-light"><tr><th>Komponen</th><th class="text-center">Range</th><th class="text-center">Pakai</th><th class="text-end">Tarif / m³</th><th class="text-end">Subtotal</th></tr></thead><tbody id="tbodySimHipam"></tbody><tfoot class="table-light"><tr><th colspan="4">Estimasi Total Tagihan HIPAM</th><th class="text-end text-primary fs-6" id="simHipamTotal">Rp 0</th></tr></tfoot></table></div><div class="d-sm-none p-2 px-3 bg-primary-subtle rounded-3 d-flex justify-content-between align-items-center mb-2"><span class="small fw-bold text-primary-emphasis">Estimasi Total</span><span class="fw-bold text-primary fs-6" id="simHipamTotalMobile">Rp 0</span></div></div>`;
  renderSimTierInputs(); updateSimulasiHipamUI();
}
function renderSimTierInputs() {
  const wrap = document.getElementById('listSimTierInputs'); if (!wrap) return;
  const tiers = getActiveHipamTiers();
  wrap.innerHTML = tiers.map((t, idx) => `<div class="border rounded-2 bg-white p-2 mb-2"><div class="row g-2 align-items-center"><div class="col-10 col-sm-3 small fw-semibold">Tier ${idx + 1}</div><div class="col-2 col-sm-1 text-end order-sm-last">${tiers.length > 1 ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" onclick="removeSimTierHipam(${idx})"><i class="bi bi-trash"></i></button>` : ''}</div><div class="col-6 col-sm-4"><input type="number" class="form-control form-control-sm" placeholder="Batas m³ (∞)" value="${t.max_m3 === null ? '' : t.max_m3}" oninput="updateSimTierVal(${idx},'max_m3',this.value)" /></div><div class="col-6 col-sm-4"><input type="number" class="form-control form-control-sm" placeholder="Tarif / m³" value="${t.tarif}" oninput="updateSimTierVal(${idx},'tarif',this.value)" /></div></div></div>`).join('');
}
function updateSimTierVal(idx, key, val) { const tiers = getActiveHipamTiers(); if (!tiers[idx]) return; tiers[idx][key] = key === 'max_m3' ? (val === '' ? null : Number(val)) : Number(val || 0); updateSimulasiHipamUI(); }
function addSimTierHipam() { const tiers = getActiveHipamTiers(), last = tiers[tiers.length - 1]; tiers.push({ max_m3: (last && last.max_m3 !== null ? Number(last.max_m3) : 30) + 10, tarif: (last ? Number(last.tarif || 0) : 2000) + 1000 }); renderSimTierInputs(); updateSimulasiHipamUI(); }
function removeSimTierHipam(idx) { const tiers = getActiveHipamTiers(); if (tiers.length <= 1) return; tiers.splice(idx, 1); renderSimTierInputs(); updateSimulasiHipamUI(); }
function updateSimulasiHipamUI() {
  const res = hitungHipamBertingkat(Number(document.getElementById('simHipamM3')?.value || 0), getHipamSimBeban(), getActiveHipamTiers());
  const tbody = document.getElementById('tbodySimHipam');
  if (tbody) tbody.innerHTML = `<tr><td class="fw-semibold">Biaya Beban</td><td class="text-center text-muted">Tetap</td><td class="text-center">-</td><td class="text-end">-</td><td class="text-end fw-semibold">${rp(res.beban)}</td></tr>` + res.rincian.map(r => `<tr class="${r.pakai > 0 ? '' : 'text-muted opacity-50'}"><td>Tier ${r.tier}</td><td class="text-center">${r.range}</td><td class="text-center fw-bold">${r.pakai} m³</td><td class="text-end">${rp(r.tarif)}</td><td class="text-end fw-semibold">${rp(r.subtotal)}</td></tr>`).join('');
  const mWrap = document.getElementById('mobileSimHipam');
  if (mWrap) mWrap.innerHTML = `<div class="d-flex justify-content-between p-2 border rounded-2 bg-light mb-1 small"><span class="fw-semibold">Biaya Beban</span><span class="fw-bold">${rp(res.beban)}</span></div>` + res.rincian.map(r => `<div class="d-flex justify-content-between p-2 border rounded-2 mb-1 small ${r.pakai > 0 ? 'bg-white' : 'bg-light opacity-50'}"><div><div class="fw-semibold">Tier ${r.tier} (${r.range})</div><div class="text-muted" style="font-size:11px;">${r.pakai} m³ × ${rp(r.tarif)}</div></div><div class="fw-bold">${rp(r.subtotal)}</div></div>`).join('');
  setText('simHipamTotal', rp(res.totalTagihan)); setText('simHipamTotalMobile', rp(res.totalTagihan));
}

// ==================== RENDER WARGA DASHBOARD ====================
function renderWargaDashboard() {
  renderPengumumanBoard(DASH.pengumuman || []);
  const info = DASH.tagihanInfo || {};
  const tglHariIni = new Date().getDate();
  const isPeriodeBerikutnyaTerbuka = tglHariIni >= 24;

  const hasPendingRT = (DASH.myTrx || []).some(t =>
      String(t.Mode_Ref || '').toUpperCase() === 'IURAN_RT' &&
      String(t.Status_Verif || '').toUpperCase() === 'PENDING'
    );
    const hasPendingHipam = (DASH.myTrx || []).some(t =>
      String(t.Mode_Ref || '').toUpperCase() === 'HIPAM' &&
      String(t.Status_Verif || '').toUpperCase() === 'PENDING'
    );
    const hasPendingAny = hasPendingRT || hasPendingHipam;

    setText('wHomeTotal', rp(info.totalAkumulasi));
    setText('wHomeTagihanInfo', info.totalAkumulasi > 0
      ? (hasPendingAny
        ? 'Pembayaran sedang menunggu verifikasi pengurus'
        : (isPeriodeBerikutnyaTerbuka ? 'Tagihan periode berikutnya sudah terbuka (mulai tgl 24)' : 'Segera lunasi sebelum jatuh tempo'))
      : 'Semua tagihan bulan ini lunas!');

    setText('wKpiTotal', rp(info.totalAkumulasi));
    setText('wKpiInfo', info.totalAkumulasi > 0
      ? (hasPendingAny
        ? 'Pembayaran sedang menunggu verifikasi pengurus'
        : (isPeriodeBerikutnyaTerbuka ? 'Termasuk tagihan periode berikutnya (buka tgl 24)' : 'Segera lunasi sebelum jatuh tempo'))
      : 'Semua tagihan lunas!');

    setText('wKpiIuran', rp(info.iuranTotal));
    setText(
      'wKpiIuranStatus',
      info.iuranTotal > 0
        ? (hasPendingRT ? 'Menunggu Verifikasi' : 'Belum Lunas')
        : 'Lunas'
    );

    setText('wKpiHipam', rp(info.hipamTotal));
    setText(
      'wKpiHipamStatus',
      info.hipamTotal > 0
        ? (hasPendingHipam ? 'Menunggu Verifikasi' : 'Belum Lunas')
        : 'Lunas'
    );

    const kd = DASH.kelengkapanData;
    const colCheck = document.getElementById('colHomeChecklist'), colTagihan = document.getElementById('colHomeTagihan');
    if (kd && !kd.isComplete) {
      colCheck?.classList.remove('hidden'); if (colTagihan) colTagihan.className = 'col-12 col-md-6';
      setText('wCheckPct', `${kd.percent}%`); const bar = document.getElementById('wCheckBar'); if (bar) bar.style.width = `${kd.percent}%`;
      setHtml('wCheckList', (kd.items || []).map(i => `<div class="check-item"><i class="bi ${i.done ? 'bi-check-circle-fill text-success' : 'bi-circle text-secondary'}"></i><span class="${i.done ? 'text-decoration-line-through text-muted' : 'fw-semibold'}">${i.label}</span></div>`).join(''));
    } else {
      colCheck?.classList.add('hidden'); if (colTagihan) colTagihan.className = 'col-12';
    }

    const cashSaldo = DASH.posisiKas?.cash?.saldo || 0, tfSaldo = DASH.posisiKas?.transfer?.saldo || 0;
    setText('wSaldoTotalRW', rp(DASH.totalSaldoRW !== undefined ? DASH.totalSaldoRW : (cashSaldo + tfSaldo)));
    setText('wSaldoBreakdown', `Tunai: ${rp(cashSaldo)} • Bank: ${rp(tfSaldo)}`);

    syncNominalWarga();
    renderBannerPendingWarga();
    renderKontakPenting();
    renderInfoLingkunganDanProject();
    ensureRiwayatFilters();
    renderWTrxList();
    renderWMeterList();
    renderKalkulatorHipamWarga();

    const tagihanCard = document.querySelector('#colHomeTagihan .kpi-card');
    if (tagihanCard && info.totalAkumulasi > 0 && tglHariIni > 15 && !isPeriodeBerikutnyaTerbuka && !hasPendingAny) {
      tagihanCard.classList.remove('kpi-grad-teal'); tagihanCard.classList.add('kpi-grad-amber');
      setText('wHomeTagihanInfo', 'Melewati jatuh tempo tgl 15 — mohon segera dilunasi');
    }
    const addDot = (page, show) => {
      const btn = document.querySelector(`.hero-nav-btn[data-page="${page}"]`); if (!btn) return;
      let dot = btn.querySelector('.nav-dot-notif');
      if (show && !dot) {
        dot = document.createElement('span'); dot.className = 'nav-dot-notif position-absolute top-0 end-0 translate-middle p-1 bg-danger border border-light rounded-circle';
        dot.style.marginTop = '8px'; dot.style.marginRight = '8px'; btn.style.position = 'relative'; btn.appendChild(dot);
      } else if (!show && dot) dot.remove();
    };
    addDot('bayar', Number(info.totalAkumulasi || 0) > 0);
    addDot('profil', kd && !kd.isComplete);

    const tkt = DASH?.myTiket || [];
      setHtml('listWTiket', tkt.length ? tkt.slice().reverse().map(k => {
        const st = String(k.Status || '').toUpperCase(), jn = String(k.Jenis || '').toUpperCase(), isClosed = isFinalClosedStatus(st);
        const dlBtn = (jn === 'SURAT' && st === 'SELESAI' && k.Link_PDF_Surat)
          ? `<a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-success rounded-pill"><i class="bi bi-download me-1"></i>Download</a>`
          : '';
        const infoTambahan = [
          k.No_Surat ? `No: ${k.No_Surat}` : '',
          k.Catatan_Pengurus || ''
        ].filter(Boolean).join(' • ');
        return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.Judul_Keperluan || k.Judul || '-'}</div><div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis}${infoTambahan ? ` • ${infoTambahan}` : ''}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge ${getStatusBadgeClass(st)} rounded-pill">${getStatusLabelWarga(st)}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${dlBtn}${(!isClosed && (st === 'BARU' || st === 'PENDING_SEKRETARIS')) ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Batalkan</button>` : ''}</div></div>`;
      }).join('') : '<div class="text-muted small">Belum ada pengajuan.</div>');

    const upd = DASH?.myUpdateData || [];
    setHtml('listWUpdateData', upd.length ? upd.slice().reverse().map(u => {
      const st = String(u.Status || '').toUpperCase(), isClosed = isFinalClosedStatus(st);
      return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${u.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(u.Tanggal)} • ${u.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${u.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${(!isClosed && st === 'PENDING_SEKRETARIS') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${u.ID_Tiket}')">Batalkan</button>` : ''}</div></div>`;
    }).join('') : '<div class="text-muted small">Belum ada riwayat perubahan data.</div>');
}

function toggleJenisSurat() { showEl('wrapJenisSurat', document.getElementById('tJenis')?.value === 'SURAT'); }
function syncJudulSurat() { const val = document.getElementById('tJenisSurat')?.value || ''; const inp = document.getElementById('tJudul'); if (val && inp && val !== 'Lainnya') inp.value = val; }

// ==================== PREVIEW MODALS (TRX, METER, TIKET + STEPPER) ====================
function openPreviewTrx(id, isAdmin) {
  const pool = [...(DASH?.pendingTrx || []), ...(DASH?.verifHistory || []), ...(DASH?.trxHistory || []), ...(DASH?.myTrx || [])];
  const t = pool.find(x => x.ID_Transaksi === id);
  if (!t) return;
  const st = String(t.Status_Verif || '').toUpperCase();
  const isStopped = isFinalClosedStatus(st);
  const alasan = isStopped ? extractTrxReason(t) : '';
  const canEdit = isAdmin && st === 'PENDING';

  const html = `
    ${alasan ? `<div class="alert ${st === 'REJECTED' ? 'alert-danger border-danger-subtle' : 'alert-secondary border-secondary-subtle'} border rounded-3 py-2 px-3 mb-3 small d-flex align-items-start gap-2"><i class="bi ${st === 'REJECTED' ? 'bi-exclamation-octagon-fill text-danger' : 'bi-x-circle-fill text-secondary'} fs-6 mt-1"></i><div><div class="fw-bold">${st === 'REJECTED' ? 'Alasan Penolakan' : 'Status Pembatalan / Void'}</div><div>${alasan}</div></div></div>` : ''}
    <div class="row g-2 mb-3">
      <div class="col-6"><strong>ID Transaksi:</strong><br/>${t.ID_Transaksi}</div>
      <div class="col-6"><strong>Status:</strong><br/><span class="badge ${getStatusBadgeClass(st)}">${st}</span></div>
      <div class="col-6"><strong>Blok / RT:</strong><br/>${t.ID_Rumah_Ref || '-'} (${t.RT || '-'})</div>
      <div class="col-6"><strong>Tanggal:</strong><br/>${fmtTgl(t.Tanggal)}</div>
      ${canEdit ? `
        <div class="col-6">
          <label class="form-label small fw-bold mb-1">Jenis</label>
          <input type="text" id="editTrxMode" class="form-control form-control-sm" value="${t.Mode_Ref || ''}" />
        </div>
        <div class="col-6">
          <label class="form-label small fw-bold mb-1">Metode</label>
          <input type="text" id="editTrxMetode" class="form-control form-control-sm" value="${t.Metode || ''}" />
        </div>
        <div class="col-12">
          <label class="form-label small fw-bold mb-1">Nominal (Rp)</label>
          <input type="number" id="editTrxNominal" class="form-control form-control-sm fw-bold text-success" value="${t.Nominal_Rp || 0}" />
        </div>
        <div class="col-12">
          <label class="form-label small fw-bold mb-1">Keterangan</label>
          <textarea id="editTrxKet" class="form-control form-control-sm" rows="2">${t.Keterangan || ''}</textarea>
        </div>
      ` : `
        <div class="col-6"><strong>Jenis / Metode:</strong><br/>${t.Mode_Ref} • ${t.Metode}</div>
        <div class="col-6"><strong>Nominal:</strong><br/><span class="fs-5 fw-bold text-success">${rp(t.Nominal_Rp)}</span></div>
        <div class="col-12"><div class="p-3 bg-light rounded-3"><strong>Keterangan:</strong><br/>${t.Keterangan || '-'}</div></div>
      `}
    </div>
    ${renderEmbedBlock(t.Link_Bukti, 'Buka Bukti di Tab Baru', 'btn-primary')}
  `;

  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (st === 'APPROVED') footer = `<button class="btn btn-success rounded-pill px-3" onclick="cetakKwitansi('${t.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Cetak Kwitansi</button>` + footer;
  if (canEdit) footer = `<button class="btn btn-success rounded-pill px-3" onclick="submitEditApproveTrx('${t.ID_Transaksi}')"><i class="bi bi-check2-circle me-1"></i>Simpan & Approve</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button>` + footer;
  showModalPreview('<i class="bi bi-receipt me-2"></i>Preview Transaksi', html, footer);
}

async function submitEditApproveTrx(id) {
  const nominal = document.getElementById('editTrxNominal')?.value;
  const metode = document.getElementById('editTrxMetode')?.value;
  const mode_ref = document.getElementById('editTrxMode')?.value;
  const keterangan = document.getElementById('editTrxKet')?.value;

  bootstrap.Modal.getInstance(document.getElementById('modalPreview'))?.hide();

  const r = await api(
    {
      action: 'verifTransaksi',
      id_admin: SESSION.id_admin,
      id_transaksi: id,
      status: 'APPROVED',
      nominal: nominal !== undefined ? Number(nominal) : undefined,
      metode,
      mode_ref,
      keterangan
    },
    'Menyimpan & Menyetujui...',
    'Memperbarui data transaksi & saldo kas.',
    true
  );

  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH && Array.isArray(DASH.pendingTrx)) {
      DASH.pendingTrx = DASH.pendingTrx.filter(x => String(x.ID_Transaksi || x.id) !== String(id));
      saveDashCache(DASH);
      renderAdminDashboard();
    }
    loadDashboard();
  }
}

function openPreviewMeter(id) {
  const m = [...(DASH?.meterList || []), ...(DASH?.myMeter || [])].find(x => x.ID_Meter === id);
  if (!m) return;
  const sb = String(m.Status_Bayar || '').toUpperCase();
  const badgeCls = sb === 'LUNAS' ? 'bg-success' : (sb === 'BELUM_VALIDASI' ? 'bg-secondary text-white' : 'bg-warning text-dark');
  const f = getAdminRoleFlags();
  const canValidate = SESSION?.role !== 'Warga' && (f.isSuper || f.isHipam) && sb === 'BELUM_VALIDASI';

  const html = `<div class="row g-2 mb-3">
    <div class="col-6"><strong>ID Meter:</strong><br/>${m.ID_Meter}</div>
    <div class="col-6"><strong>Periode:</strong><br/>${m.Periode}</div>
    <div class="col-6"><strong>Blok / RT:</strong><br/>${m.ID_Rumah} (${m.RT})</div>
    <div class="col-6"><strong>Status Bayar:</strong><br/><span class="badge ${badgeCls}">${sb === 'BELUM_VALIDASI' ? 'BELUM VALIDASI' : m.Status_Bayar}</span></div>
    <div class="col-6"><strong>Meter Awal → Akhir:</strong><br/>${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div>
    <div class="col-6"><strong>Tagihan:</strong><br/><span class="fs-5 fw-bold text-info">${rp(m.Tagihan_Rp)}</span></div>
  </div>${renderEmbedBlock(m.Link_Foto, 'Buka Foto Meteran di Tab Baru', 'btn-info text-white')}`;

  const footer = (canValidate
    ? `<button class="btn btn-success rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); validasiMeteranHipam('${m.ID_Meter}')"><i class="bi bi-check2-circle me-1"></i>Validasi Tagihan</button>`
    : '') + '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';

  showModalPreview('<i class="bi bi-droplet-fill me-2"></i>Preview Meter Air HIPAM', html, footer);
}

function openPreviewTiket(id, isAdmin) {
  const k = [...(DASH?.tiketList || []), ...(DASH?.myTiket || []), ...(DASH?.myUpdateData || [])].find(x => x.ID_Tiket === id);
  if (!k) return;
  const st = String(k.Status || '').toUpperCase();
  const isCanceled = st === 'DIBATALKAN' || st === 'CANCELLED', isRejected = st === 'DITOLAK' || st === 'REJECTED', isStopped = isCanceled || isRejected;
  const step2 = ['PROSES', 'SELESAI', 'APPROVED', 'DITOLAK', 'REJECTED', 'DIBATALKAN', 'CANCELLED'].includes(st), step3 = ['SELESAI', 'APPROVED'].includes(st);
  const stepperHtml = `<div class="d-flex align-items-center justify-content-between mb-3 px-2"><div class="text-center" style="min-width:72px;"><div class="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold small bg-primary text-white" style="width:28px;height:28px;">1</div><div class="small mt-1 fw-semibold">Diajukan</div></div><div class="flex-grow-1 border-top border-2 ${step2 ? (isCanceled ? 'border-secondary' : (isRejected ? 'border-danger' : 'border-primary')) : 'border-secondary-subtle'} mx-1 mb-3"></div><div class="text-center" style="min-width:72px;"><div class="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold small ${step2 ? (isCanceled ? 'bg-secondary text-white' : (isRejected ? 'bg-danger text-white' : 'bg-warning text-dark')) : 'bg-light text-muted border'}" style="width:28px;height:28px;">${isCanceled ? '<i class="bi bi-x-lg"></i>' : (isRejected ? '<i class="bi bi-slash-circle"></i>' : '2')}</div><div class="small mt-1 fw-semibold">${isCanceled ? 'Dibatalkan' : (isRejected ? 'Ditolak' : 'Diproses')}</div></div>${!isStopped ? `<div class="flex-grow-1 border-top border-2 ${step3 ? 'border-success' : 'border-secondary-subtle'} mx-1 mb-3"></div><div class="text-center" style="min-width:72px;"><div class="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold small ${step3 ? 'bg-success text-white' : 'bg-light text-muted border'}" style="width:28px;height:28px;">3</div><div class="small mt-1 fw-semibold">Selesai</div></div>` : ''}</div>`;
  const reasonHtml = isStopped ? `<div class="alert ${isRejected ? 'alert-danger border-danger-subtle' : 'alert-secondary border-secondary-subtle'} border rounded-3 py-2 px-3 mb-3 small d-flex align-items-start gap-2"><i class="bi ${isRejected ? 'bi-exclamation-octagon-fill text-danger' : 'bi-x-circle-fill text-secondary'} fs-6 mt-1"></i><div><div class="fw-bold">${isRejected ? 'Alasan Penolakan' : 'Status Pembatalan'}</div><div>${String(k.Catatan_Pengurus || '').trim() || (isCanceled ? 'Pengajuan dibatalkan oleh pemohon.' : 'Belum ada catatan alasan penolakan dari pengurus.')}</div></div></div>` : '';
  const canEditWarga = isAdmin && k.Jenis === 'UPDATE_DATA' && st === 'PENDING_SEKRETARIS';

  let html = stepperHtml + reasonHtml + `<div class="mb-2"><strong>ID:</strong> ${k.ID_Tiket} | <strong>Blok:</strong> ${k.ID_Rumah} (${k.RT}) | <strong>Status:</strong> <span class="badge ${getStatusBadgeClass(st)}">${st}</span></div>`;
  if (k.Jenis === 'UPDATE_DATA') {
    const baru = JSON.parse(k.Deskripsi || '{}'), lama = (DASH.currentProfileMap || {})[String(k.ID_Rumah).toUpperCase()] || {};
    html += `<div class="table-responsive mt-3"><table class="table table-bordered table-sm align-middle"><thead class="table-light"><tr><th>Field</th><th>Data Lama</th><th>Data Baru ${canEditWarga ? '(Bisa Diedit)' : ''}</th></tr></thead><tbody>
      <tr><td>Nama</td><td>${lama.nama || '-'}</td><td>${canEditWarga ? `<input id="editWargaNama" class="form-control form-control-sm fw-bold text-success" value="${baru.nama || ''}" />` : `<span class="fw-bold text-success">${baru.nama || '-'}</span>`}</td></tr>
      <tr><td>No. HP</td><td>${lama.no_hp || '-'}</td><td>${canEditWarga ? `<input id="editWargaHp" class="form-control form-control-sm fw-bold text-success" value="${baru.no_hp || ''}" />` : `<span class="fw-bold text-success">${baru.no_hp || '-'}</span>`}</td></tr>
      <tr><td>Tgl Lahir</td><td>${lama.tgl_lahir || '-'}</td><td>${canEditWarga ? `<input type="date" id="editWargaTgl" class="form-control form-control-sm fw-bold text-success" value="${baru.tgl_lahir || ''}" />` : `<span class="fw-bold text-success">${baru.tgl_lahir || '-'}</span>`}</td></tr>
      <tr><td>Status</td><td>${lama.status_hunian || '-'}</td><td>${canEditWarga ? `<input id="editWargaStatus" class="form-control form-control-sm fw-bold text-success" value="${baru.status_hunian || ''}" />` : `<span class="fw-bold text-success">${baru.status_hunian || '-'}</span>`}</td></tr>
      <tr><td>KTP</td><td>${renderEmbedThumb(lama.link_ktp, 'KTP Lama')}</td><td>${renderEmbedThumb(baru.link_ktp, 'KTP Baru')}</td></tr>
      <tr><td>KK</td><td>${renderEmbedThumb(lama.link_kk, 'KK Lama')}</td><td>${renderEmbedThumb(baru.link_kk, 'KK Baru')}</td></tr>
    </tbody></table></div>`;
  } else {
    html += `<div class="p-3 bg-light rounded-3 mt-2">${k.Deskripsi || '-'}</div>`;
    if (k.No_Surat) html += `<div class="mt-2"><strong>No. Surat:</strong> ${k.No_Surat}</div>`;
    if (k.Catatan_Pengurus) html += `<div class="mt-1 small text-muted"><strong>Catatan Pengurus:</strong> ${k.Catatan_Pengurus}</div>`;
    if (k.Link_PDF_Surat) html += `<div class="mt-3">${renderEmbedBlock(k.Link_PDF_Surat, 'Buka Lampiran / PDF di Tab Baru', 'btn-primary')}</div>`;
  }

  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (canEditWarga) footer = `<button class="btn btn-success rounded-pill px-3" onclick="submitEditApproveWarga('${k.ID_Tiket}')"><i class="bi bi-check2-circle me-1"></i>Simpan & Setujui</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` + footer;
  if (k.Jenis !== 'UPDATE_DATA') html += getRefExpenseSummaryHtml('TIKET', k.ID_Tiket, 0);
  showModalPreview('<i class="bi bi-file-earmark-text me-2"></i>Preview Tiket / Pengajuan', html, footer);
}

async function submitEditApproveWarga(id_tiket) {
  const edited_data = {
    nama: document.getElementById('editWargaNama')?.value?.trim(),
    no_hp: document.getElementById('editWargaHp')?.value?.trim(),
    tgl_lahir: document.getElementById('editWargaTgl')?.value?.trim(),
    status_hunian: document.getElementById('editWargaStatus')?.value?.trim()
  };
  bootstrap.Modal.getInstance(document.getElementById('modalPreview'))?.hide();
  await approveWarga(id_tiket, 'APPROVED', edited_data);
}

// ==================== ADMIN DASHBOARD & FILTERS ====================
function ensureAdminFilters() {
  const listKas = document.getElementById('listTrxHistory');
  if (listKas && !document.getElementById('wrapFilterAKas')) {
    const f = document.createElement('div'); f.id = 'wrapFilterAKas'; f.className = 'row g-2 mb-3';
    f.innerHTML = `<div class="col-6 col-md-2"><select id="fAKasTipe" class="form-select form-select-sm" onchange="renderAdminTrxHistory()"><option value="ALL">Semua Tipe</option><option value="MASUK">Kas Masuk</option><option value="KELUAR">Kas Keluar</option></select></div><div class="col-6 col-md-3"><select id="fAKasCC" class="form-select form-select-sm" onchange="renderAdminTrxHistory()"><option value="ALL">Semua Cost Center</option></select></div><div class="col-6 col-md-2"><select id="fAKasMetode" class="form-select form-select-sm" onchange="renderAdminTrxHistory()"><option value="ALL">Semua Metode</option><option value="CASH">CASH</option><option value="TRANSFER">TRANSFER</option></select></div><div class="col-6 col-md-5"><input type="text" id="fAKasCari" class="form-control form-control-sm" placeholder="Cari blok, ID transaksi, atau keterangan..." oninput="renderAdminTrxHistory()" /></div>`;
    listKas.parentNode.insertBefore(f, listKas);
  }
  const selCC = document.getElementById('fAKasCC');
  if (selCC && DASH?.saldoCC) {
    const curVal = selCC.value || 'ALL';
    selCC.innerHTML = '<option value="ALL">Semua Cost Center</option>' + DASH.saldoCC.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
    selCC.value = curVal;
  }
  const listMtr = document.getElementById('listAMeter');
  if (listMtr && !document.getElementById('wrapFilterAMeter')) {
    const f = document.createElement('div'); f.id = 'wrapFilterAMeter'; f.className = 'row g-2 mb-3';
    f.innerHTML = `<div class="col-12 col-sm-4"><select id="fAMeterStatus" class="form-select form-select-sm" onchange="renderAdminMeter()">
      <option value="ALL">Semua Status Bayar</option>
      <option value="BELUM_VALIDASI">BELUM VALIDASI</option>
      <option value="BELUM">BELUM LUNAS</option>
      <option value="LUNAS">LUNAS</option>
    </select></div>`;
    listMtr.parentNode.insertBefore(f, listMtr);
  }
  const listTkt = document.getElementById('listATiket');
  if (listTkt && !document.getElementById('wrapFilterATiket')) {
    const f = document.createElement('div'); f.id = 'wrapFilterATiket'; f.className = 'row g-2 mb-3';
    f.innerHTML = `<div class="col-12 col-sm-4"><select id="fATiketJenis" class="form-select form-select-sm" onchange="renderAdminTiket()"><option value="ALL">Semua Jenis Pengajuan</option><option value="LAPORAN">Laporan Lingkungan</option><option value="SURAT">Surat Pengantar</option><option value="LAPOR_TAMU">Lapor Tamu / Tukang</option><option value="UPDATE_DATA">Edit Data Warga</option></select></div><div class="col-12 col-sm-8"><input type="text" id="fATiketCari" class="form-control form-control-sm" placeholder="Cari blok, judul keperluan, atau ID tiket..." oninput="renderAdminTiket()" /></div>`;
    listTkt.parentNode.insertBefore(f, listTkt);
  }
  const tableWrap = document.getElementById('tblRekapWarga')?.closest('.table-responsive');
  if (tableWrap && !document.getElementById('wrapFilterARekap')) {
    const f = document.createElement('div'); f.id = 'wrapFilterARekap'; f.className = 'row g-2 mb-3';
    f.innerHTML = `<div class="col-6 col-md-3"><select id="fARekapRT" class="form-select form-select-sm" onchange="renderRekapWarga()"><option value="ALL">Semua RT</option><option value="RT 20">RT 20</option><option value="RT 21">RT 21</option><option value="RT 22">RT 22</option></select></div><div class="col-6 col-md-3"><select id="fARekapStatus" class="form-select form-select-sm" onchange="renderRekapWarga()"><option value="ALL">Semua Status</option><option value="BELUM">BELUM LUNAS</option><option value="LUNAS">LUNAS</option></select></div><div class="col-12 col-md-6"><input type="text" id="fARekapCari" class="form-control form-control-sm" placeholder="Cari blok rumah (contoh: A-01)..." oninput="renderRekapWarga()" /></div>`;
    tableWrap.parentNode.insertBefore(f, tableWrap);
  }
}

function renderAdminDashboard() {
  renderCCControls();
  ensureAdminFilters();
  ensureRekapHipamCard();
  ensureKasMasukCard();
  ensureMutasiKasCard();
  syncKasMasukRBAC();
  ensureVerifHistoryCard();
  ensureProjectLkbSpsUI();
  ensurePengaturanListsUI();
  upgradeFormProjectUI();
  upgradeFormProjectSponsorUI();

  setText('aKpiCash', rp(DASH.posisiKas?.cash?.saldo || 0));
  setText('aKpiTransfer', rp(DASH.posisiKas?.transfer?.saldo || 0));
  setText('aKpiPending', (DASH.pendingTrx || []).length);
  setText('aKpiTarif', rp(DASH.activeTarif?.iuran_rt || 40000));
  const ccList = DASH.saldoCC || [];
  setHtml('exCC', ccList.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join(''));
  setHtml('listSaldoCC', ccList.map(c => `<div class="col-6 col-md-4"><div class="list-item-card mb-0"><div class="small text-muted fw-semibold">${c.id_cc} • ${c.nama}</div><div class="fs-5 fw-bold mt-1">${rp(c.saldo)}</div></div></div>`).join(''));

  applyHipamRoleLockUI();
  attachTunaiAutoListeners();
  syncNominalTunai();

  renderPendingTrxList();
  renderVerifHistoryList();
  renderAdminTrxHistory();
  renderAdminMeter();
  renderAdminTiket();
  renderProjects();
  renderAdminLkbSps();
  renderDonasiWargaAlokasi();
  renderRekapWarga();
  renderRekapHipam();
  renderAdminPengaturanLists();
  updateAdminBadges();
}

function renderPendingTrxList() {
  const q = (document.getElementById('fPendingCari')?.value || '').toLowerCase();
  const list = (DASH.pendingTrx || []).filter(t => !q || String(t.ID_Rumah_Ref).toLowerCase().includes(q) || String(t.ID_Transaksi).toLowerCase().includes(q));
  setHtml('listPendingTrx', list.length ? list.map(t => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-start gap-2"><div><div class="fw-bold">${t.ID_Rumah_Ref} (${t.RT}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref}</span></div><div class="small text-muted">${t.ID_Transaksi} • ${fmtTgl(t.Tanggal)} • ${t.Metode}</div><div class="small mt-1">${t.Keterangan || '-'}</div></div><div class="text-start text-md-end border-top border-md-0 pt-2 pt-md-0"><div class="fs-5 fw-bold mb-2">${rp(t.Nominal_Rp)}</div><div class="d-flex gap-2 justify-content-start justify-content-md-end flex-wrap"><button class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye me-1"></i>Preview</button><button class="btn btn-sm btn-success rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button></div></div></div></div>`).join('') : '<div class="text-muted small">Tidak ada antrean sesuai role Anda.</div>');
}

function ensureVerifHistoryCard() {
  const tab = document.getElementById('tabAApproval'); if (!tab || document.getElementById('boxVerifHistory')) return;
  const div = document.createElement('div'); div.id = 'boxVerifHistory'; div.className = 'card-app';
  div.innerHTML = `<div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2"><span class="fw-bold"><i class="bi bi-clock-history me-2 text-secondary"></i>Riwayat Hasil Verifikasi</span><select id="fVerifHistStatus" class="form-select form-select-sm" style="max-width:170px;" onchange="renderVerifHistoryList()"><option value="ALL">Semua Status</option><option value="APPROVED">APPROVED</option><option value="REJECTED">REJECTED</option><option value="VOID">VOID</option><option value="DIBATALKAN">DIBATALKAN</option></select></div><div class="card-app-body" id="listVerifHistory"></div>`;
  tab.appendChild(div);
}

function renderVerifHistoryList() {
  const stF = document.getElementById('fVerifHistStatus')?.value || 'ALL';
  const raw = (DASH?.verifHistory && DASH.verifHistory.length) ? DASH.verifHistory : (DASH?.trxHistory || []);
  const list = raw.filter(t => stF === 'ALL' || String(t.Status_Verif || '').toUpperCase() === stF);
  setHtml('listVerifHistory', list.length ? list.map(t => {
    const st = String(t.Status_Verif || '').toUpperCase(), alasan = isFinalClosedStatus(st) ? extractTrxReason(t) : '';
    return `<div class="list-item-card py-2 px-3 mb-2"><div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2"><div><div class="fw-bold small">${t.ID_Rumah_Ref || '-'} (${t.RT || '-'}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref || '-'}</span> <span class="badge ${getStatusBadgeClass(st)} rounded-pill ms-1">${st}</span></div><div class="text-muted" style="font-size:12px;">${t.ID_Transaksi} • ${fmtTgl(t.Tanggal)} • ${t.Metode || '-'}</div>${alasan ? `<div class="small text-danger mt-1"><i class="bi bi-info-circle me-1"></i>${alasan}</div>` : ''}</div><div class="d-flex align-items-center gap-2"><span class="fw-bold small">${rp(t.Nominal_Rp)}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye me-1"></i>Preview</button></div></div></div>`;
  }).join('') : '<div class="text-muted small">Belum ada riwayat verifikasi untuk filter ini.</div>');
}

function renderAdminTrxHistory() {
  const tipeF = document.getElementById('fAKasTipe')?.value || 'ALL', ccF = document.getElementById('fAKasCC')?.value || 'ALL', metF = document.getElementById('fAKasMetode')?.value || 'ALL', q = (document.getElementById('fAKasCari')?.value || '').toLowerCase();
  const list = (DASH.trxHistory || []).filter(t => (tipeF === 'ALL' || String(t.Tipe || '').toUpperCase() === tipeF) && (ccF === 'ALL' || String(t.ID_CC || '').toUpperCase() === ccF) && (metF === 'ALL' || String(t.Metode || '').toUpperCase() === metF) && (!q || String(t.ID_Rumah_Ref || '').toLowerCase().includes(q) || String(t.Keterangan || '').toLowerCase().includes(q) || String(t.ID_Transaksi || '').toLowerCase().includes(q) || String(t.Mode_Ref || '').toLowerCase().includes(q))).slice(0, 60);
  setHtml('listTrxHistory', list.length ? list.map(t => {
    const st = String(t.Status_Verif || '').toUpperCase(), isClosed = isFinalClosedStatus(st);
    const isMutasi = ['MUTASI_KAS', 'MUTASI_METODE'].includes(String(t.Mode_Ref || '').toUpperCase());
    const badgeMutasi = isMutasi ? '<span class="badge bg-primary-subtle text-primary rounded-pill ms-1">MUTASI</span>' : '';
    return `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref} ${badgeMutasi}${isClosed ? `<span class="badge bg-danger rounded-pill ms-1">${st}</span>` : ''}</div><div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.ID_Rumah_Ref || '-'} • ${t.Metode || '-'} • ${t.ID_Transaksi}</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span><div class="d-flex gap-2"><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye"></i></button>${!isClosed ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button>` : ''}</div></div></div>`;
  }).join('') : '<div class="text-muted small">Tidak ada riwayat kas yang cocok.</div>');
}

function renderAdminMeter() {
  const stF = document.getElementById('fAMeterStatus')?.value || 'ALL';
  const q = (document.getElementById('fAMeterCari')?.value || '').toLowerCase();
  const f = getAdminRoleFlags();
  const canValidate = f.isSuper || f.isHipam;

  const list = (DASH.meterList || []).slice().reverse().filter(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const matchSt =
      stF === 'ALL' ||
      (stF === 'LUNAS' ? sb === 'LUNAS' :
      stF === 'BELUM_VALIDASI' ? sb === 'BELUM_VALIDASI' :
      (sb !== 'LUNAS' && sb !== 'BELUM_VALIDASI'));
    return matchSt && (!q || String(m.ID_Rumah || '').toLowerCase().includes(q) || String(m.Periode || '').toLowerCase().includes(q) || String(m.RT || '').toLowerCase().includes(q));
  }).slice(0, 60);

  setHtml('listAMeter', list.length ? list.map(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const isLunas = sb === 'LUNAS';
    const isWaitVal = sb === 'BELUM_VALIDASI';
    const badgeCls = isLunas ? 'bg-success' : (isWaitVal ? 'bg-secondary text-white' : 'bg-warning text-dark');
    const badgeTxt = isWaitVal ? 'BELUM VALIDASI' : m.Status_Bayar;

    return `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
      <div>
        <div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div>
        <div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div>
      </div>
      <div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2 flex-wrap">
        <div class="text-start text-sm-end">
          <div class="fw-bold">${rp(m.Tagihan_Rp)}</div>
          <span class="badge ${badgeCls} rounded-pill">${badgeTxt}</span>
        </div>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye"></i></button>
          ${(isWaitVal && canValidate) ? `<button class="btn btn-sm btn-success rounded-pill px-3" onclick="validasiMeteranHipam('${m.ID_Meter}')"><i class="bi bi-check2-circle me-1"></i>Validasi</button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Tidak ada data meteran yang cocok.</div>');
}

async function validasiMeteranHipam(id_meter) {
  const conf = await Swal.fire({
    title: 'Validasi Meteran HIPAM?',
    text: `Data ${id_meter} akan divalidasi dan berubah status menjadi tagihan BELUM (siap ditagihkan ke warga).`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#198754',
    confirmButtonText: 'Ya, Validasi'
  });
  if (!conf.isConfirmed) return;
  const r = await api({
    action: 'validasiMeteranHipam',
    id_admin: SESSION.id_admin,
    id_meter
  }, 'Memvalidasi Meteran...', 'Mengubah status menjadi BELUM.', true);
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error');
  if (r.ok) loadDashboard();
}

function renderAdminTiket() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL', jF = document.getElementById('fATiketJenis')?.value || 'ALL', q = (document.getElementById('fATiketCari')?.value || '').toLowerCase();
  const list = (DASH.tiketList || []).filter(k => {
    const jn = String(k.Jenis || '').toUpperCase();
    return (f === 'ALL' || String(k.Status || '').toUpperCase() === f) && (jF === 'ALL' || jn === jF || (jF === 'LAPOR_TAMU' && jn === 'TAMU')) && (!q || String(k.ID_Rumah || '').toLowerCase().includes(q) || String(k.Judul_Keperluan || '').toLowerCase().includes(q) || String(k.ID_Tiket || '').toLowerCase().includes(q));
  }).slice().reverse();

  const roleUpper = String(SESSION.role || '').toUpperCase();
  const divUpper = String(SESSION.divisi || '').toUpperCase();
  const isSuper = roleUpper === 'SUPERADMIN';
  const isSekretaris = divUpper === 'SEKRETARIS';
  const isKetuaRT = roleUpper.startsWith('ADMIN_RT');
  const isRW = roleUpper === 'RW' || roleUpper === 'ADMIN_RW';

  setHtml('listATiket', list.length ? list.map(k => {
    const st = String(k.Status || '').toUpperCase(), jn = String(k.Jenis || '').toUpperCase(), isClosed = isFinalClosedStatus(st);
    let actionBtns = `<button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', true)"><i class="bi bi-eye me-1"></i>Preview</button>`;

    if (jn === 'SURAT') {
      if ((st === 'BARU' || st === 'PROSES_SEKRETARIS') && (isSekretaris || isRW || isSuper)) {
        actionBtns += `<button class="btn btn-sm btn-primary rounded-pill" onclick="openSuratPreviewModal('${k.ID_Tiket}', 'SEKRETARIS')"><i class="bi bi-pencil-square me-1"></i>Proses Surat</button>`;
      }
      if (st === 'PENDING_RT' && (isKetuaRT || isSuper)) {
        actionBtns += `<button class="btn btn-sm btn-warning rounded-pill" onclick="openSuratPreviewModal('${k.ID_Tiket}', 'RT')"><i class="bi bi-check2-circle me-1"></i>Approve RT</button>`;
      }
      if (st === 'PENDING_RW' && (isRW || isSuper)) {
        actionBtns += `<button class="btn btn-sm btn-info rounded-pill" onclick="openSuratPreviewModal('${k.ID_Tiket}', 'RW')"><i class="bi bi-check2-all me-1"></i>Approve RW</button>`;
      }
      if (st === 'SELESAI' && k.Link_PDF_Surat) {
        actionBtns += `<a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-success rounded-pill"><i class="bi bi-download me-1"></i>Download</a>`;
      }
    } else if (!isClosed) {
      if (k.Jenis === 'UPDATE_DATA' && st === 'PENDING_SEKRETARIS') {
        actionBtns += `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>`;
      } else if (st !== 'APPROVED' && st !== 'SELESAI') {
        actionBtns += `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update</button>`;
      }
    }

    return `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 flex-wrap align-items-center"><span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span>${actionBtns}</div></div></div>`;
  }).join('') : '<div class="text-muted small">Tidak ada data tiket yang cocok.</div>');
}

function renderRekapWarga() {
  const rtF = document.getElementById('fARekapRT')?.value || 'ALL', stF = document.getElementById('fARekapStatus')?.value || 'ALL', q = (document.getElementById('fARekapCari')?.value || '').toLowerCase();
  const rows = (DASH.rekapWarga || []).filter(r => (rtF === 'ALL' || String(r.rt || '').toUpperCase() === rtF) && (stF === 'ALL' || String(r.status_iuran || '').toUpperCase() === stF) && (!q || String(r.id_rumah || '').toLowerCase().includes(q)));
  setHtml('tblRekapWarga', rows.length ? rows.map(r => {
    let waNorm = String(r.no_hp || '').replace(/\D/g, ''); if (waNorm.startsWith('0')) waNorm = '62' + waNorm.slice(1);
    const msg = encodeURIComponent(`Halo Bapak/Ibu warga Blok ${r.id_rumah} (${r.rt}), mengingatkan untuk pembayaran Iuran RT periode ${r.periode} sebesar ${rp(r.nominal_iuran)}. Terima kasih.`);
    const waBtn = (r.status_iuran !== 'LUNAS' && waNorm) ? `<a href="https://wa.me/${waNorm}?text=${msg}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-success rounded-pill ms-2 py-0 px-2" title="Kirim Pengingat WA"><i class="bi bi-whatsapp"></i></a>` : '';
    return `<tr><td class="fw-bold text-nowrap">${r.id_rumah}</td><td class="text-nowrap">${r.rt}</td><td class="text-nowrap">${r.periode}</td><td class="text-nowrap">${rp(r.nominal_iuran)}</td><td class="text-nowrap"><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span>${waBtn}</td></tr>`;
  }).join('') : '<tr><td colspan="5" class="text-center text-muted small py-3">Tidak ada data warga yang cocok.</td></tr>');
}

function exportRekapCSV() {
  const csv = ['ID_Rumah,RT,No_HP,Periode,Nominal,Status'].concat((DASH.rekapWarga || []).map(r => [r.id_rumah, r.rt, r.no_hp, r.periode, r.nominal_iuran, r.status_iuran].join(','))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'Rekap_Iuran_RW28.csv'; a.click();
}

// ==================== REKAP TAGIHAN HIPAM ====================
function ensureRekapHipamCard() {
  const tab = document.getElementById('tabARekap');
  if (!tab) return;

  const f = getAdminRoleFlags();
  const canSeeRT = f.isSuper || f.isBend || f.isRT || f.isRW;
  const canSeeHipam = f.isSuper || f.isHipam || f.isRT || f.isRW;

  const cardRT = document.getElementById('tblRekapWarga')?.closest('.card-app');
  if (cardRT) cardRT.classList.toggle('hidden', !canSeeRT);

  let cardHipam = document.getElementById('boxRekapHipam');
  if (!cardHipam) {
    cardHipam = document.createElement('div');
    cardHipam.id = 'boxRekapHipam';
    cardHipam.className = 'card-app mt-3';
    cardHipam.innerHTML = `
      <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-bold"><i class="bi bi-droplet-fill text-info me-2"></i>Rekap Tagihan HIPAM</span>
        <button class="btn btn-sm btn-info text-white rounded-pill" onclick="exportRekapHipamCSV()">
          <i class="bi bi-download me-1"></i>Export CSV HIPAM
        </button>
      </div>
      <div class="card-app-body">
        <div class="row g-2 mb-3">
          <div class="col-6 col-md-3">
            <select id="fAHipamRT" class="form-select form-select-sm" onchange="renderRekapHipam()">
              <option value="ALL">Semua RT</option>
              <option value="RT 20">RT 20</option>
              <option value="RT 21">RT 21</option>
              <option value="RT 22">RT 22</option>
            </select>
          </div>
          <div class="col-6 col-md-3">
            <select id="fAHipamStatus" class="form-select form-select-sm" onchange="renderRekapHipam()">
              <option value="ALL">Semua Status</option>
              <option value="BELUM_VALIDASI">BELUM VALIDASI</option>
              <option value="BELUM">BELUM LUNAS</option>
              <option value="LUNAS">LUNAS</option>
            </select>
          </div>
          <div class="col-12 col-md-6">
            <input type="text" id="fAHipamCari" class="form-control form-control-sm" placeholder="Cari blok (A-01) atau periode (202612)..." oninput="renderRekapHipam()" />
          </div>
        </div>
        <div class="table-responsive">
          <table class="table table-sm table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Blok</th>
                <th>RT</th>
                <th>Periode</th>
                <th>Pakai</th>
                <th>Tagihan</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody id="tblRekapHipam"></tbody>
          </table>
        </div>
      </div>`;
    tab.appendChild(cardHipam);
  }
  cardHipam.classList.toggle('hidden', !canSeeHipam);
}

function renderRekapHipam() {
  const el = document.getElementById('tblRekapHipam');
  if (!el) return;

  const rtF = document.getElementById('fAHipamRT')?.value || 'ALL';
  const stF = document.getElementById('fAHipamStatus')?.value || 'ALL';
  const q = (document.getElementById('fAHipamCari')?.value || '').toLowerCase();
  const phoneMap = DASH?.phoneMap || {};

  const rows = (DASH?.meterList || []).slice().reverse().filter(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const matchRT = rtF === 'ALL' || String(m.RT || '').toUpperCase() === rtF;
    const matchSt = stF === 'ALL'
      || (stF === 'LUNAS' ? sb === 'LUNAS'
        : stF === 'BELUM_VALIDASI' ? sb === 'BELUM_VALIDASI'
        : (sb !== 'LUNAS' && sb !== 'BELUM_VALIDASI'));
    const matchQ = !q || String(m.ID_Rumah || '').toLowerCase().includes(q) || String(m.Periode || '').toLowerCase().includes(q);
    return matchRT && matchSt && matchQ;
  });

  setHtml('tblRekapHipam', rows.length ? rows.map(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const isLunas = sb === 'LUNAS';
    const isWaitVal = sb === 'BELUM_VALIDASI';
    const badgeCls = isLunas ? 'bg-success' : (isWaitVal ? 'bg-secondary text-white' : 'bg-warning text-dark');
    const idUp = String(m.ID_Rumah || '').toUpperCase();
    let waNorm = String(phoneMap[idUp] || '').replace(/\D/g, '');
    if (waNorm.startsWith('0')) waNorm = '62' + waNorm.slice(1);

    const msg = encodeURIComponent(`Halo Bapak/Ibu warga Blok ${m.ID_Rumah} (${m.RT}), mengingatkan untuk pembayaran tagihan air HIPAM periode ${m.Periode} (pemakaian ${m.Pemakaian_M3} m³) sebesar ${rp(m.Tagihan_Rp)}. Terima kasih.`);
    const waBtn = (!isLunas && !isWaitVal && waNorm)
      ? `<a href="https://wa.me/${waNorm}?text=${msg}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-success rounded-pill ms-2 py-0 px-2" title="Kirim Pengingat WA"><i class="bi bi-whatsapp"></i></a>`
      : '';

    return `<tr>
      <td class="fw-bold text-nowrap">${m.ID_Rumah}</td>
      <td class="text-nowrap">${m.RT}</td>
      <td class="text-nowrap">${m.Periode}</td>
      <td class="text-nowrap">${m.Pemakaian_M3} m³</td>
      <td class="text-nowrap fw-semibold">${rp(m.Tagihan_Rp)}</td>
      <td class="text-nowrap">
        <span class="badge ${badgeCls} rounded-pill">${isWaitVal ? 'BELUM VALIDASI' : m.Status_Bayar}</span>${waBtn}
      </td>
    </tr>`;
  }).join('') : '<tr><td colspan="6" class="text-center text-muted small py-3">Tidak ada data tagihan HIPAM yang cocok.</td></tr>');
}

function exportRekapHipamCSV() {
  const phoneMap = DASH?.phoneMap || {};
  const csv = ['ID_Rumah,RT,No_HP,Periode,Meter_Awal,Meter_Akhir,Pemakaian_M3,Tagihan_Rp,Status_Bayar']
    .concat((DASH?.meterList || []).map(m => {
      const hp = phoneMap[String(m.ID_Rumah || '').toUpperCase()] || '';
      return [m.ID_Rumah, m.RT, hp, m.Periode, m.Meter_Awal, m.Meter_Akhir, m.Pemakaian_M3, m.Tagihan_Rp, m.Status_Bayar].join(',');
    })).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'Rekap_HIPAM_RW28.csv';
  a.click();
}

// ==================== KAS MASUK, MUTASI KAS, RBAC HIPAM & AUTO NOMINAL TUNAI ====================
function applyHipamRoleLockUI() {
  const f = getAdminRoleFlags();
  const tnJenis = document.getElementById('tnJenis');
  if (tnJenis) {
    Array.from(tnJenis.options).forEach(opt => {
      const isH = opt.value === 'HIPAM';
      opt.hidden = f.isSuper ? false : (f.isHipam ? !isH : isH);
      opt.disabled = opt.hidden;
    });
    if (f.isHipam) tnJenis.value = 'HIPAM';
    else if (!f.isSuper && tnJenis.value === 'HIPAM') tnJenis.value = 'IURAN_RT';
  }
  const exCC = document.getElementById('exCC');
  if (exCC && DASH?.saldoCC?.length) {
    exCC.innerHTML = DASH.saldoCC.filter(c => f.isSuper || (f.isHipam ? String(c.id_cc).toUpperCase() === 'CC-HIPAM' : String(c.id_cc).toUpperCase() !== 'CC-HIPAM')).map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
  }
}

function syncNominalTunai() {
  if (!DASH) return;
  const jenis = document.getElementById('tnJenis')?.value || 'IURAN_RT', nomEl = document.getElementById('tnNominal');
  if (!nomEl) return;
  if (jenis === 'IURAN_RT') nomEl.value = DASH.activeTarif?.iuran_rt || 40000;
  else if (jenis === 'HIPAM') {
    const blok = getSplitBlok('tnBlokL', 'tnBlokN');
    nomEl.value = blok
      ? ((DASH.meterList || [])
          .filter(m => {
            const sb = String(m.Status_Bayar || '').toUpperCase();
            return String(m.ID_Rumah || '').toUpperCase() === blok && sb === 'BELUM';
          })
          .reduce((s, m) => s + Number(m.Tagihan_Rp || 0), 0) || '')
      : '';
  }
}

function attachTunaiAutoListeners() {
  [['tnJenis', 'change'], ['tnBlokL', 'input'], ['tnBlokN', 'input']].forEach(([id, evt]) => {
    const el = document.getElementById(id);
    if (el && !el.dataset.autoBound) { el.addEventListener(evt, syncNominalTunai); el.dataset.autoBound = '1'; }
  });
}

function ensureKasMasukCard() {
  const tab = document.getElementById('tabAKas'), histCard = document.getElementById('listTrxHistory')?.closest('.card-app');
  if (!tab || document.getElementById('boxKasMasuk')) return;
  const div = document.createElement('div'); div.id = 'boxKasMasuk'; div.className = 'card-app';
  div.innerHTML = `<div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2"><span class="fw-bold"><i class="bi bi-arrow-down-circle-fill text-success me-2"></i>Catat Pemasukan Kas / Saldo Awal</span><span class="badge bg-success-subtle text-success rounded-pill" id="badgeKasMasukHint">Non-Iuran</span></div><div class="card-app-body"><form onsubmit="handleKasMasuk(event)" class="row g-3"><div class="col-6 col-md-2"><label class="form-label small fw-semibold mb-1">Tipe</label><select class="form-select" id="inTipe"><option value="MASUK">Pemasukan Lain</option><option value="SALDO_AWAL">Saldo Awal (Migrasi)</option></select></div><div class="col-6 col-md-3"><label class="form-label small fw-semibold mb-1">Cost Center</label><select class="form-select" id="inCC" required></select></div><div class="col-6 col-md-2"><label class="form-label small fw-semibold mb-1">Lingkup</label><select class="form-select" id="inRT"><option value="RW 28">RW 28</option><option value="RT 20">RT 20</option><option value="RT 21">RT 21</option><option value="RT 22">RT 22</option></select></div><div class="col-6 col-md-2"><label class="form-label small fw-semibold mb-1">Metode</label><select class="form-select" id="inMetode"><option value="TRANSFER">TRANSFER</option><option value="CASH">CASH</option></select></div><div class="col-12 col-md-3"><label class="form-label small fw-semibold mb-1">Nominal (Rp)</label><input type="number" class="form-control" id="inNominal" min="1" required /></div><div class="col-12 col-md-6"><label class="form-label small fw-semibold mb-1">Keterangan</label><input type="text" class="form-control" id="inKet" placeholder="Contoh: Saldo awal buku kas / Bunga bank" required /></div><div class="col-12 col-md-6"><label class="form-label small fw-semibold mb-1">Bukti / Foto Buku Kas (Opsional)</label><input type="file" class="form-control" id="inFoto" accept="image/*" /></div><div class="col-12"><button type="submit" class="btn btn-success rounded-pill px-4"><i class="bi bi-plus-circle me-1"></i>Simpan Pemasukan</button></div></form></div>`;
  histCard ? tab.insertBefore(div, histCard) : tab.appendChild(div);
}

function syncKasMasukRBAC() {
  const f = getAdminRoleFlags(), inTipe = document.getElementById('inTipe');
  if (inTipe) {
    Array.from(inTipe.options).forEach(opt => { if (opt.value === 'SALDO_AWAL') { opt.hidden = !f.isSuper; opt.disabled = !f.isSuper; } });
    if (!f.isSuper && inTipe.value === 'SALDO_AWAL') inTipe.value = 'MASUK';
  }
  const hint = document.getElementById('badgeKasMasukHint');
  if (hint) hint.textContent = f.isSuper ? 'Superadmin: Bisa Saldo Awal Migrasi' : (f.isHipam ? 'Khusus CC-HIPAM' : 'Non-Iuran');
  const inCC = document.getElementById('inCC');
  if (inCC && DASH?.saldoCC?.length) {
    inCC.innerHTML = DASH.saldoCC.filter(c => f.isSuper || (f.isHipam ? String(c.id_cc).toUpperCase() === 'CC-HIPAM' : String(c.id_cc).toUpperCase() !== 'CC-HIPAM')).map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
  }
  const mkCC = document.getElementById('mkCC');
  if (mkCC && DASH?.saldoCC?.length) {
    mkCC.innerHTML = DASH.saldoCC
      .filter(c => f.isSuper || (f.isHipam ? String(c.id_cc).toUpperCase() === 'CC-HIPAM' : String(c.id_cc).toUpperCase() !== 'CC-HIPAM'))
      .map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`)
      .join('');
  }
}

function ensureMutasiKasCard() {
  const tab = document.getElementById('tabAKas');
  const histCard = document.getElementById('listTrxHistory')?.closest('.card-app');
  if (!tab || document.getElementById('boxMutasiKas')) return;

  const div = document.createElement('div');
  div.id = 'boxMutasiKas';
  div.className = 'card-app';
  div.innerHTML = `
    <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
      <span class="fw-bold"><i class="bi bi-arrow-left-right text-primary me-2"></i>Pindah Saldo / Mutasi Kas (CASH ⇄ TRANSFER)</span>
      <span class="badge bg-primary-subtle text-primary rounded-pill">2 Baris Berpasangan (OUT &amp; IN)</span>
    </div>
    <div class="card-app-body">
      <form onsubmit="handleMutasiKas(event)" class="row g-3">
        <div class="col-12 col-md-3">
          <label class="form-label small fw-semibold mb-1">Cost Center</label>
          <select class="form-select" id="mkCC" required></select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small fw-semibold mb-1">Dari</label>
          <select class="form-select" id="mkDari" onchange="syncMutasiTujuan()" required>
            <option value="CASH">CASH (Tunai)</option>
            <option value="TRANSFER">TRANSFER (Bank)</option>
          </select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small fw-semibold mb-1">Ke</label>
          <select class="form-select" id="mkKe" disabled>
            <option value="TRANSFER">TRANSFER (Bank)</option>
            <option value="CASH">CASH (Tunai)</option>
          </select>
        </div>
        <div class="col-12 col-md-5">
          <label class="form-label small fw-semibold mb-1">Nominal Pindah Saldo (Rp)</label>
          <input type="number" class="form-control" id="mkNominal" min="1" required />
        </div>
        <div class="col-12 col-md-6">
          <label class="form-label small fw-semibold mb-1">Keterangan</label>
          <input type="text" class="form-control" id="mkKet" placeholder="Contoh: Setor tunai iuran ke rekening BCA" required />
        </div>
        <div class="col-12 col-md-6">
          <label class="form-label small fw-semibold mb-1">Bukti Setor / Tarik (Opsional)</label>
          <input type="file" class="form-control" id="mkFoto" accept="image/*" />
        </div>
        <div class="col-12">
          <button type="submit" class="btn btn-primary rounded-pill px-4">
            <i class="bi bi-arrow-left-right me-1"></i>Simpan Pindah Saldo
          </button>
        </div>
      </form>
    </div>`;
  histCard ? tab.insertBefore(div, histCard) : tab.appendChild(div);
  syncMutasiTujuan();
}

function syncMutasiTujuan() {
  const dari = document.getElementById('mkDari')?.value || 'CASH';
  const keEl = document.getElementById('mkKe');
  if (keEl) keEl.value = dari === 'CASH' ? 'TRANSFER' : 'CASH';
}

async function handleMutasiKas(e) {
  e.preventDefault();
  const id_cc = document.getElementById('mkCC').value;
  const dari_metode = document.getElementById('mkDari').value;
  const ke_metode = dari_metode === 'CASH' ? 'TRANSFER' : 'CASH';
  const nominal = Number(document.getElementById('mkNominal').value || 0);
  const keterangan = document.getElementById('mkKet').value;

  if (nominal <= 0) {
    return Swal.fire('Nominal Tidak Valid', 'Masukkan nominal lebih dari Rp 0.', 'warning');
  }

  // Cek saldo metode asal per Cost Center (sinkron dengan backend submitMutasiKas)
  const isTunai = dari_metode === 'CASH';
  const saldoAsal = (DASH?.trxHistory || []).reduce((sum, x) => {
    if (String(x.Status_Verif || '').toUpperCase() !== 'APPROVED') return sum;
    if (String(x.ID_CC || '').toUpperCase() !== String(id_cc || '').toUpperCase()) return sum;
    const m = String(x.Metode || '').toUpperCase();
    const rowIsTunai = m.includes('TUNAI') || m.includes('CASH');
    if (rowIsTunai !== isTunai) return sum;
    const nom = Math.abs(Number(x.Nominal_Rp || 0));
    return sum + (String(x.Tipe || '').toUpperCase() === 'KELUAR' ? -nom : nom);
  }, 0);

  if (saldoAsal <= 0 || nominal > saldoAsal) {
    return Swal.fire({
      icon: 'error',
      title: `Saldo ${dari_metode} Tidak Cukup!`,
      html: `Saldo <strong>${dari_metode}</strong> di <strong>${id_cc}</strong> saat ini hanya <strong>${rp(Math.max(0, saldoAsal))}</strong>.<br/>Tidak bisa memindahkan <strong>${rp(nominal)}</strong> ke <strong>${ke_metode}</strong>.`
    });
  }

  const conf = await Swal.fire({
    title: 'Konfirmasi Pindah Saldo',
    html: `Pindahkan <strong>${rp(nominal)}</strong><br/>dari <strong>${dari_metode}</strong> ke <strong>${ke_metode}</strong> (${id_cc})?`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Ya, Pindahkan'
  });
  if (!conf.isConfirmed) return;

  const res = await api({
    action: 'submitMutasiKas',
    id_admin: SESSION.id_admin,
    id_cc,
    dari_metode,
    nominal,
    keterangan,
    foto_base64: await fileToBase64(document.getElementById('mkFoto').files[0])
  }, 'Memproses Pindah Saldo...', 'Mencatat pasangan OUT & IN ke buku kas.', true);

  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH?.posisiKas) {
      const asalKey = isTunai ? 'cash' : 'transfer';
      const tujuanKey = isTunai ? 'transfer' : 'cash';
      if (DASH.posisiKas[asalKey]) {
        DASH.posisiKas[asalKey].saldo = Math.max(0, Number(DASH.posisiKas[asalKey].saldo || 0) - nominal);
      }
      if (DASH.posisiKas[tujuanKey]) {
        DASH.posisiKas[tujuanKey].saldo = Number(DASH.posisiKas[tujuanKey].saldo || 0) + nominal;
      }
    }
    e.target.reset();
    syncMutasiTujuan();
    loadDashboard();
  }
}

// ==================== PROJECT, SPONSORSHIP, LKB BATCH, SPS & ALOKASI DONASI ====================
function upgradeFormProjectUI() {
  const form = document.querySelector('#tabAProject form[onsubmit="handleSubmitProject(event)"]');
  if (!form || form.dataset.upgradedV177) return;
  form.dataset.upgradedV177 = '1';
  form.innerHTML = `<div class="col-12 col-md-5"><label class="form-label small fw-semibold mb-1">Nama Project</label><input type="text" class="form-control" id="prNama" placeholder="Contoh: Perbaikan Drainase Blok C" required /></div><div class="col-6 col-md-2"><label class="form-label small fw-semibold mb-1">Scope</label><select class="form-select" id="prScope" required><option value="RW 28">RW 28</option><option value="RT 20">RT 20</option><option value="RT 21">RT 21</option><option value="RT 22">RT 22</option></select></div><div class="col-6 col-md-3"><label class="form-label small fw-semibold mb-1">Estimasi Anggaran (Rp)</label><input type="number" class="form-control" id="prEst" min="0" required /></div><div class="col-12 col-md-2"><label class="form-label small fw-semibold mb-1">PIC</label><input type="text" class="form-control" id="prPic" required /></div><div class="col-6 col-md-3"><label class="form-label small fw-semibold mb-1">Tgl Mulai</label><input type="date" class="form-control" id="prMulai" /></div><div class="col-6 col-md-3"><label class="form-label small fw-semibold mb-1">Tgl Selesai (Target)</label><input type="date" class="form-control" id="prSelesai" /></div><div class="col-12 col-md-6"><label class="form-label small fw-semibold mb-1">Detail / Latar Belakang Project</label><textarea class="form-control" id="prKet" rows="2"></textarea></div><div class="col-12"><label class="form-label small fw-semibold mb-1 d-block">Dokumen Persetujuan yang Dibutuhkan</label><div class="d-flex flex-wrap gap-3 p-2 px-3 bg-light rounded-3 border small">${Object.entries(DOC_LABELS_V177).map(([v, l]) => `<label class="form-check-label ${v === 'PROPOSAL_SPONSOR' ? 'text-primary fw-semibold' : ''}"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="${v}" />${l}</label>`).join('')}</div></div><div class="col-12"><button type="submit" class="btn btn-brand rounded-pill px-4"><i class="bi bi-plus-circle me-1"></i>Simpan Project</button></div>`;
}

function upgradeFormProjectSponsorUI() {
  const form = document.querySelector('#tabAProject form[onsubmit="handleSubmitProject(event)"]');
  if (!form || form.dataset.upgradedV178) return;
  form.dataset.upgradedV178 = '1';
  const submitBtnCol = form.querySelector('button[type="submit"]')?.closest('.col-12');
  const sponsorBox = document.createElement('div'); sponsorBox.className = 'col-12';
  sponsorBox.innerHTML = `<div class="p-3 bg-light rounded-3 border"><div class="form-check form-switch mb-0"><input class="form-check-input" type="checkbox" id="prSponsorToggle" onchange="toggleSponsorConfigBox()" /><label class="form-check-label fw-semibold text-primary" for="prSponsorToggle">Aktifkan Proposal Sponsorship & Paket Dukungan</label></div><div id="prSponsorConfigWrap" class="mt-3 d-none"><div class="row g-2">${[1,2,3,4].map(i => `<div class="col-12 col-md-3"><input type="text" class="form-control form-control-sm" id="pkt${i}Nama" value="${['Platinum','Gold','Silver','Donatur Bebas'][i-1]}" /></div><div class="col-12 col-md-3"><input type="text" class="form-control form-control-sm" id="pkt${i}Nom" value="${['≥ Rp 2.500.000','Rp 1.000.000 – 2.499.000','Rp 500.000 – 999.000','Sukarela / In-Kind'][i-1]}" /></div><div class="col-12 col-md-6"><input type="text" class="form-control form-control-sm" id="pkt${i}Ben" value="${['Logo utama di spanduk, publikasi grup & Portal Warga RW 28','Logo sedang di spanduk & publikasi Portal Warga RW 28','Pencantuman nama/logo di banner acara','Ucapan terima kasih di LPJ & Portal Warga'][i-1]}" /></div>`).join('')}<div class="col-12 mt-2"><input type="text" class="form-control form-control-sm" id="pktCatatan" placeholder="Catatan tambahan sponsorship (opsional)" /></div></div></div></div>`;
  submitBtnCol ? form.insertBefore(sponsorBox, submitBtnCol) : form.appendChild(sponsorBox);
}

function toggleSponsorConfigBox() {
  document.getElementById('prSponsorConfigWrap')?.classList.toggle('d-none', !document.getElementById('prSponsorToggle')?.checked);
}

function ensureProjectLkbSpsUI() {
  const tab = document.getElementById('tabAProject'); if (!tab) return;
  if (!document.getElementById('boxAdminLKB')) {
    const cardLkb = document.createElement('div'); cardLkb.id = 'boxAdminLKB'; cardLkb.className = 'card-app';
    cardLkb.innerHTML = `
      <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-bold"><i class="bi bi-list-check me-2 text-primary"></i>Kebutuhan Project (LKB Batch)</span>
        <button type="button" class="btn btn-sm btn-outline-primary rounded-pill" onclick="addLkbRow()"><i class="bi bi-plus-lg me-1"></i>Tambah Baris</button>
      </div>
      <div class="card-app-body">
        <div class="row g-2 mb-3">
          <div class="col-12 col-md-5"><select class="form-select form-select-sm" id="lkbPrj" required></select></div>
        </div>
        <div id="lkbBatchRows" class="vstack gap-2 mb-3"></div>
        <div class="mb-3"><button type="button" class="btn btn-sm btn-brand rounded-pill px-4" onclick="submitLkbBatchForm()"><i class="bi bi-save me-1"></i>Simpan Semua Baris LKB</button></div>
        <div id="listAdminLKB"></div>
      </div>`;
    tab.appendChild(cardLkb);
    addLkbRow();
  }
  if (!document.getElementById('boxAdminSPS')) {
    const cardSps = document.createElement('div'); cardSps.id = 'boxAdminSPS'; cardSps.className = 'card-app';
    cardSps.innerHTML = `<div class="card-app-header"><span class="fw-bold"><i class="bi bi-gift-fill me-2 text-success"></i>Sumbangan Barang / Jasa (SPS)</span></div><div class="card-app-body"><form onsubmit="handleSubmitSPS(event)" class="row g-2 mb-3"><div class="col-12 col-md-3"><select class="form-select form-select-sm" id="spsPrj" required></select></div><div class="col-6 col-md-3"><input type="text" class="form-control form-control-sm" id="spsDonatur" placeholder="Nama Donatur" required /></div><div class="col-6 col-md-3"><input type="text" class="form-control form-control-sm" id="spsBarang" placeholder="Barang / Jasa" required /></div><div class="col-4 col-md-1"><input type="number" class="form-control form-control-sm" id="spsQty" placeholder="Qty" min="1" required /></div><div class="col-4 col-md-2"><input type="text" class="form-control form-control-sm" id="spsSatuan" placeholder="Satuan" value="unit" required /></div><div class="col-6 col-md-3"><input type="number" class="form-control form-control-sm" id="spsNilai" placeholder="Est. Nilai (Rp)" min="0" /></div><div class="col-6 col-md-3"><input type="text" class="form-control form-control-sm" id="spsLkbRef" placeholder="ID LKB Ref (opsional)" /></div><div class="col-12 col-md-6"><input type="file" class="form-control form-control-sm" id="spsFoto" accept="image/*" /></div><div class="col-12"><button type="submit" class="btn btn-sm btn-success rounded-pill px-3"><i class="bi bi-plus-circle me-1"></i>Simpan Sumbangan</button></div></form><div id="listAdminSPS"></div></div>`;
    tab.appendChild(cardSps);
  }
  if (!document.getElementById('boxAlokasiDonasi')) {
    const cardDon = document.createElement('div');
    cardDon.id = 'boxAlokasiDonasi';
    cardDon.className = 'card-app';
    cardDon.innerHTML = `
      <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-bold"><i class="bi bi-wallet2 me-2 text-warning"></i>Sumbangan / Donasi Warga (Siap Alokasi ke Project)</span>
        <span class="badge bg-warning-subtle text-dark rounded-pill">Wajib Ke-Trace</span>
      </div>
      <div class="card-app-body" id="listDonasiWargaAlokasi"></div>`;
    tab.appendChild(cardDon);
  }
}

function addLkbRow() {
  const wrap = document.getElementById('lkbBatchRows'); if (!wrap) return;
  const row = document.createElement('div');
  row.className = 'row g-2 align-items-center lkb-batch-item';
  row.innerHTML = `<div class="col-12 col-md-5"><input type="text" class="form-control form-control-sm lkb-nama" placeholder="Nama barang / jasa"></div><div class="col-4 col-md-2"><input type="number" class="form-control form-control-sm lkb-qty" placeholder="Qty" value="1" min="1"></div><div class="col-4 col-md-2"><input type="text" class="form-control form-control-sm lkb-satuan" placeholder="Satuan" value="pcs"></div><div class="col-3 col-md-2"><input type="number" class="form-control form-control-sm lkb-harga" placeholder="Harga" value="0" min="0"></div><div class="col-1 text-end"><button type="button" class="btn btn-outline-danger btn-sm" onclick="this.closest('.lkb-batch-item').remove()">×</button></div>`;
  wrap.appendChild(row);
}

async function submitLkbBatchForm() {
  const idPrj = document.getElementById('lkbPrj')?.value || '';
  if (!idPrj) return Swal.fire('Info', 'Pilih Project terlebih dahulu!', 'warning');
  const items = [];
  document.querySelectorAll('#lkbBatchRows .lkb-batch-item').forEach(el => {
    const nama = el.querySelector('.lkb-nama')?.value.trim();
    if (!nama) return;
    items.push({ nama_barang: nama, qty_rencana: Number(el.querySelector('.lkb-qty')?.value || 1), satuan: el.querySelector('.lkb-satuan')?.value.trim() || 'pcs', est_harga_satuan: Number(el.querySelector('.lkb-harga')?.value || 0) });
  });
  if (!items.length) return Swal.fire('Info', 'Isi minimal 1 baris barang!', 'warning');
  const res = await api({ action: 'submitLKBBatch', id_admin: SESSION.id_admin, id_project: idPrj, items }, 'Menyimpan LKB Batch...', 'Mengirim semua baris kebutuhan project.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { const wrap = document.getElementById('lkbBatchRows'); if (wrap) { wrap.innerHTML = ''; addLkbRow(); } loadDashboard(); }
}

function renderAdminLkbSps() {
  const prjOpts = (DASH?.projectList || []).length ? DASH.projectList.map(p => `<option value="${p.ID_Project}">${p.ID_Project} - ${p.Nama_Project}</option>`).join('') : '<option value="">Belum ada project</option>';
  const lkbPrj = document.getElementById('lkbPrj'), spsPrj = document.getElementById('spsPrj');
  if (lkbPrj) lkbPrj.innerHTML = prjOpts;
  if (spsPrj) spsPrj.innerHTML = prjOpts;

  setHtml('listAdminLKB', (DASH?.lkbList || []).length ? DASH.lkbList.slice().reverse().map(x => `<div class="list-item-card py-2 px-3 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold small">${x.Nama_Barang} <span class="badge bg-light text-dark border ms-1">${x.ID_Project}</span></div><div class="text-muted" style="font-size:12px;">${x.ID_LKB} • ${x.Qty_Rencana} ${x.Satuan} × ${rp(x.Est_Harga_Satuan)}</div></div><div class="text-end"><div class="fw-bold text-primary small">${rp(x.Est_Total)}</div><span class="badge bg-secondary rounded-pill" style="font-size:10px;">${x.Status || 'PENGAJUAN'}</span></div></div>`).join('') : '<div class="text-muted small">Belum ada kebutuhan project (LKB).</div>');
  setHtml('listAdminSPS', (DASH?.spsList || []).length ? DASH.spsList.slice().reverse().map(x => {
    const isVoid = String(x.Status || '').toUpperCase() === 'VOID';
    return `<div class="list-item-card py-2 px-3 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2 ${isVoid ? 'opacity-50' : ''}">
      <div>
        <div class="fw-bold small">${x.Nama_Barang_Jasa} <span class="badge bg-success-subtle text-success ms-1">${x.Nama_Donatur}</span> ${isVoid ? '<span class="badge bg-danger ms-1">VOID</span>' : ''}</div>
        <div class="text-muted" style="font-size:12px;">${x.ID_SPS} • ${fmtTgl(x.Tanggal)} • ${x.ID_Project} • ${x.Qty} ${x.Satuan}</div>
      </div>
      <div class="text-end d-flex align-items-center gap-2">
        <span class="fw-bold ${isVoid ? 'text-decoration-line-through text-muted' : 'text-success'} small">${rp(x.Est_Nilai_Rp)}</span>
        ${x.Link_Bukti ? `<a href="${x.Link_Bukti}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2"><i class="bi bi-eye"></i></a>` : ''}
        ${!isVoid ? `<button class="btn btn-sm btn-outline-danger rounded-pill py-0 px-2" onclick="voidSPS('${x.ID_SPS}')">Batal</button>` : ''}
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada sumbangan barang/jasa (SPS).</div>');
}

function renderDonasiWargaAlokasi() {
  const el = document.getElementById('listDonasiWargaAlokasi');
  if (!el) return;
  const prjIds = new Set((DASH?.projectList || []).map(p => String(p.ID_Project || '').toUpperCase()));
  const donasiList = (DASH?.trxHistory || []).filter(t => {
    const mode = String(t.Mode_Ref || '').toUpperCase();
    const isDonasi = mode.includes('SUMBANG') || mode.includes('DONASI');
    const st = String(t.Status_Verif || '').toUpperCase();
    return isDonasi && st === 'APPROVED' && t.Tipe === 'MASUK';
  });

  if (!donasiList.length) {
    el.innerHTML = '<div class="text-muted small">Belum ada transaksi sumbangan/donasi warga yang disetujui.</div>';
    return;
  }

  const prjOpts = (DASH?.projectList || []).map(p => `<option value="${p.ID_Project}">${p.ID_Project} - ${p.Nama_Project}</option>`).join('');
  el.innerHTML = donasiList.map(t => {
    const refUp = String(t.ID_Rumah_Ref || '').toUpperCase();
    const sudahLink = prjIds.has(refUp);
    return `
      <div class="list-item-card py-2 px-3 mb-2 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2">
        <div>
          <div class="fw-bold small">${t.ID_Transaksi} • ${rp(t.Nominal_Rp)}
            ${sudahLink ? `<span class="badge bg-success-subtle text-success ms-1">Teralokasi: ${t.ID_Rumah_Ref}</span>` : `<span class="badge bg-danger-subtle text-danger ms-1">Belum Dialokasikan</span>`}
          </div>
          <div class="text-muted" style="font-size:12px;">${fmtTgl(t.Tanggal)} • ${t.Keterangan || '-'} • dari ${t.ID_Rumah_Ref || '-'}</div>
        </div>
        ${!sudahLink && prjOpts ? `
          <div class="d-flex gap-2 align-items-center">
            <select class="form-select form-select-sm" id="alokPrj_${t.ID_Transaksi}" style="min-width:170px;">${prjOpts}</select>
            <button class="btn btn-sm btn-warning rounded-pill px-3 text-nowrap" onclick="alokasikanDonasiKeProject('${t.ID_Transaksi}')">Alokasikan</button>
          </div>` : (sudahLink ? `
          <button class="btn btn-sm btn-outline-danger rounded-pill px-3 text-nowrap" onclick="batalAlokasiDonasi('${t.ID_Transaksi}')">Batal Alokasi</button>` : '')}
      </div>`;
  }).join('');
}

async function alokasikanDonasiKeProject(id_transaksi) {
  const id_project = document.getElementById(`alokPrj_${id_transaksi}`)?.value;
  if (!id_project) return Swal.fire('Info', 'Pilih project tujuan dulu!', 'warning');
  const res = await api({ action: 'alokasiDonasiProject', id_admin: SESSION.id_admin, id_transaksi, id_project }, 'Mengalokasikan Sumbangan...', 'Menghubungkan donasi warga ke project.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) loadDashboard();
}

async function batalAlokasiDonasi(id_transaksi) {
  const conf = await Swal.fire({
    title: 'Batalkan Alokasi Donasi?',
    text: `Donasi ${id_transaksi} akan dilepas dari project dan kembali ke daftar Belum Dialokasikan.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc3545',
    confirmButtonText: 'Ya, Lepas'
  });
  if (!conf.isConfirmed) return;
  const res = await api({ action: 'batalAlokasiDonasi', id_admin: SESSION.id_admin, id_transaksi }, 'Melepas Alokasi...', 'Mengembalikan status donasi.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) loadDashboard();
}

async function voidSPS(id_sps) {
  const { value: alasan } = await Swal.fire({
    title: 'Batalkan / Void SPS?',
    input: 'text',
    inputPlaceholder: 'Alasan pembatalan (wajib)',
    showCancelButton: true,
    confirmButtonColor: '#dc3545',
    confirmButtonText: 'Ya, Void'
  });
  if (!alasan) return;
  const res = await api({ action: 'voidSPS', id_admin: SESSION.id_admin, id_sps, alasan }, 'Membatalkan SPS...', 'Memperbarui catatan project.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) loadDashboard();
}

function renderProjects() {
  const f = getAdminRoleFlags(), canEdit = f.isSuper || f.isBend || f.isRT || f.isRW;
  const trxPool = [...(DASH?.trxHistory || []), ...(DASH?.verifHistory || [])];

  setHtml('listProjects', (DASH.projectList || []).length ? DASH.projectList.map(p => {
    const st = String(p.Status || 'AKTIF').toUpperCase(), isClosed = isFinalClosedStatus(st), isDone = st === 'SELESAI';
    const est = Number(p.Est_Anggaran_Rp || 0);

    const prjIdUp = String(p.ID_Project || '').toUpperCase();
    // Hitung total pengeluaran kas yang ditautkan ke project ini
    const refTrx = trxPool.filter(x =>
      String(x.Status_Verif || '').toUpperCase() === 'APPROVED' &&
      String(x.Ref_Type || '').toUpperCase() === 'PROJECT' &&
      String(x.Ref_ID || '').toUpperCase() === prjIdUp
    );
    const refReal = refTrx.reduce((sum, x) => sum + Math.abs(Number(x.Nominal_Rp || 0)), 0);
    const real = Math.max(Number(p.Realisasi_Rp || 0), refReal);
    const pct = est > 0 ? Math.min(100, Math.round((real / est) * 100)) : 0;

    const spsItems = (DASH?.spsList || []).filter(s => String(s.ID_Project || '').toUpperCase() === prjIdUp && String(s.Status || '').toUpperCase() !== 'VOID');
    const spsTotal = spsItems.reduce((sum, s) => sum + Number(s.Est_Nilai_Rp || 0), 0);
    const lkbCount = (DASH?.lkbList || []).filter(x => String(x.ID_Project || '').toUpperCase() === prjIdUp).length;

    let approvalBtns = '';
    if (st === 'PENDING_RT' && (f.isRT || f.isSuper)) approvalBtns = `<button class="btn btn-sm btn-success rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RT','APPROVED')"><i class="bi bi-check2 me-1"></i>Approve RT</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RT','REJECTED')">Tolak</button>`;
    else if (st === 'PENDING_RW' && (f.isRW || f.isSuper)) approvalBtns = `<button class="btn btn-sm btn-success rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RW','APPROVED')"><i class="bi bi-check2-all me-1"></i>Approve RW</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RW','REJECTED')">Tolak</button>`;

    return `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between gap-2"><div class="flex-grow-1"><div class="fw-bold">${p.Nama_Project} (${p.RT_Scope}) <span class="badge ${getStatusBadgeClass(st)} rounded-pill ms-1">${st}</span></div><div class="small text-muted">${p.ID_Project} • PIC: ${p.PIC || '-'} ${p.Tgl_Mulai ? `• ${fmtTgl(p.Tgl_Mulai)}` : ''}</div>${p.Keterangan ? `<div class="small text-muted mt-1">${p.Keterangan}</div>` : ''}<div class="progress mt-2" style="height:6px;max-width:340px;border-radius:99px;"><div class="progress-bar bg-${pct >= 100 ? 'success' : 'primary'}" style="width:${pct}%"></div></div><div class="small text-muted mt-1">Realisasi Kas: <strong>${rp(real)}</strong> / ${rp(est)} (${pct}%)${refTrx.length ? ` • <span class="text-danger">${refTrx.length} trx kas</span>` : ''}</div><div class="mt-2 d-flex flex-wrap gap-1"><span class="badge bg-success-subtle text-success border border-success-subtle rounded-pill"><i class="bi bi-gift-fill me-1"></i>SPS: ${rp(spsTotal)} (${spsItems.length} item)</span><span class="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill"><i class="bi bi-list-check me-1"></i>LKB: ${lkbCount} item</span></div></div><div class="d-flex gap-2 flex-wrap align-items-start"><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openDetailProject('${p.ID_Project}')"><i class="bi bi-eye me-1"></i>Detail</button>${approvalBtns}${(!isClosed && !isDone && st === 'AKTIF' && canEdit) ? `<button class="btn btn-sm btn-success rounded-pill" onclick="promptRealisasiProject('${p.ID_Project}','${String(p.Nama_Project).replace(/'/g, "\\'")}')"><i class="bi bi-camera me-1"></i>+ Realisasi</button><button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptTutupProject('${p.ID_Project}','${String(p.Nama_Project).replace(/'/g, "\\'")}',${est},${real})"><i class="bi bi-check2-circle me-1"></i>Selesai</button>` : ''}</div></div></div>`;
  }).join('') : '<div class="text-muted small">Belum ada project.</div>');
}

function openDetailProject(id_project) {
  const p = (DASH?.projectList || []).find(x => x.ID_Project === id_project); if (!p) return;
  const prjIdUp = String(id_project || '').toUpperCase();
  const docs = String(p.Dokumen_Wajib || '').split(',').map(s => s.trim()).filter(Boolean);
  const realList = (DASH?.trxHistory || []).filter(t => {
    const isRefNew = String(t.Ref_Type || '').toUpperCase() === 'PROJECT' && String(t.Ref_ID || '').toUpperCase() === prjIdUp;
    const isRefOld = String(t.ID_Rumah_Ref || '').toUpperCase() === prjIdUp && t.Tipe === 'KELUAR';
    return isRefNew || isRefOld;
  });
  const lkbList = (DASH?.lkbList || []).filter(x => String(x.ID_Project || '').toUpperCase() === prjIdUp);
  const spsList = (DASH?.spsList || []).filter(x => String(x.ID_Project || '').toUpperCase() === prjIdUp && String(x.Status || '').toUpperCase() !== 'VOID');
  const spsTotal = spsList.reduce((sum, x) => sum + Number(x.Est_Nilai_Rp || 0), 0);
  const refRealTotal = realList.reduce((sum, x) => sum + Math.abs(Number(x.Nominal_Rp || 0)), 0);
  const realFinal = Math.max(Number(p.Realisasi_Rp || 0), refRealTotal);
  const totalCapaian = realFinal + spsTotal;

  const html = `
    <div class="row g-2 mb-3 small">
      <div class="col-6"><strong>ID Project:</strong><br/>${p.ID_Project}</div>
      <div class="col-6"><strong>Scope / PIC:</strong><br/>${p.RT_Scope} • ${p.PIC || '-'}</div>
      <div class="col-6"><strong>Jadwal:</strong><br/>${p.Tgl_Mulai ? fmtTgl(p.Tgl_Mulai) : '-'} s/d ${p.Tgl_Selesai ? fmtTgl(p.Tgl_Selesai) : '-'}</div>
      <div class="col-6"><strong>Anggaran:</strong><br/>Est: ${rp(p.Est_Anggaran_Rp)} • <strong class="text-success">Real: ${rp(realFinal)}</strong></div>
    </div>
    <div class="p-3 bg-light rounded-3 mb-3 small"><strong>Detail / Latar Belakang:</strong><br/>${p.Keterangan || '-'}</div>
    <div class="mb-3"><strong class="small d-block mb-1">Dokumen Persetujuan:</strong>${docs.length ? docs.map(d => `<span class="badge bg-primary-subtle text-primary border rounded-pill me-1 mb-1">${DOC_LABELS_V177[d] || d}</span>`).join('') : '<span class="small text-muted">Tidak ada dokumen wajib dipilih.</span>'}</div>
    <div class="mb-3"><strong class="small d-block mb-1">Kebutuhan / RAB (LKB): ${lkbList.length} item</strong>${lkbList.length ? `<ul class="small mb-0 ps-3">${lkbList.map(x => `<li>${x.Nama_Barang} (${x.Qty_Rencana} ${x.Satuan}) — ${rp(x.Est_Total)}</li>`).join('')}</ul>` : '<span class="small text-muted">Belum ada item LKB.</span>'}</div>
    <div><strong class="small d-block mb-2">Riwayat & Foto Realisasi (${realList.length}):</strong>${realList.length ? realList.map(r => `<div class="border rounded-3 p-2 mb-2 small d-flex justify-content-between align-items-center gap-2"><div><div class="fw-semibold">${r.Keterangan || '-'}</div><div class="text-muted">${fmtTgl(r.Tanggal)} • ${r.ID_CC} • ${r.Metode}</div></div><div class="text-end"><div class="fw-bold text-danger">${rp(Math.abs(Number(r.Nominal_Rp || 0)))}</div>${r.Link_Bukti ? `<a href="${r.Link_Bukti}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2 mt-1"><i class="bi bi-image me-1"></i>Foto</a>` : ''}</div></div>`).join('') : '<span class="small text-muted">Belum ada realisasi tercatat.</span>'}</div>
    <div class="mb-3 mt-3">
      <strong class="small d-block mb-1">Sumbangan Barang / Jasa (SPS): ${spsList.length} item — Total <span class="text-success">${rp(spsTotal)}</span></strong>
      <div class="small text-muted mb-1">Total Capaian Project (Realisasi Kas + SPS): <strong class="text-primary">${rp(totalCapaian)}</strong></div>
      ${spsList.length ? `<ul class="small mb-0 ps-3">${spsList.map(x => `<li><strong>${x.Nama_Donatur}</strong>: ${x.Nama_Barang_Jasa} (${x.Qty} ${x.Satuan}) — ${rp(x.Est_Nilai_Rp)} ${x.ID_LKB_Ref ? `<span class="badge bg-info-subtle text-info">${x.ID_LKB_Ref}</span>` : ''} ${x.Link_Bukti ? `<a href="${x.Link_Bukti}" target="_blank" rel="noopener" class="ms-1">[Foto]</a>` : ''}</li>`).join('')}</ul>` : '<span class="small text-muted">Belum ada sumbangan SPS untuk project ini.</span>'}
    </div>
    ${getRefExpenseSummaryHtml('PROJECT', p.ID_Project, p.Est_Anggaran_Rp || 0)}`;
    const linkProposal = String(p.Link_Dok_PROPOSAL || '').trim();
    const linkSuratIzin = String(p.Link_Dok_SURAT_IZIN || '').trim();

    const btnProposal = linkProposal
      ? `<a href="${linkProposal}" target="_blank" rel="noopener" class="btn btn-success rounded-pill px-3"><i class="bi bi-eye me-1"></i>Preview Proposal</a>`
      : `<button class="btn btn-primary rounded-pill px-3" onclick="generateDocProjectToDrive('${id_project}','PROPOSAL')"><i class="bi bi-file-earmark-richtext me-1"></i>Proposal (Drive)</button>`;

    const btnSuratIzin = linkSuratIzin
      ? `<a href="${linkSuratIzin}" target="_blank" rel="noopener" class="btn btn-outline-success rounded-pill px-3"><i class="bi bi-eye me-1"></i>Preview Surat Izin</a>`
      : `<button class="btn btn-outline-dark rounded-pill px-3" onclick="generateDocProjectToDrive('${id_project}','SURAT_IZIN')"><i class="bi bi-file-earmark-text me-1"></i>Surat Izin (Drive)</button>`;

    const footer = `${btnProposal}${btnSuratIzin}<button type="button" class="btn btn-secondary rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>`;
    showModalPreview(`<i class="bi bi-kanban me-2"></i>${p.Nama_Project}`, html, footer);
}

async function handleApproveProject(id_project, stage, decision) {
  const p = (DASH?.projectList || DASH?.projects || []).find(x => String(x.ID_Project).toUpperCase() === String(id_project).toUpperCase()) || {};

  if (decision === 'APPROVED') {
    const { value: edited } = await Swal.fire({
      title: `Edit & Setujui Project (${stage})`,
      html: `
        <div class="text-start small">
          <label class="form-label fw-bold mb-1">Nama Project</label>
          <input id="swPrjNama" class="form-control form-control-sm mb-2" value="${p.Nama_Project || ''}" />
          <label class="form-label fw-bold mb-1">Estimasi Anggaran (Rp)</label>
          <input id="swPrjAnggaran" type="number" class="form-control form-control-sm mb-2" value="${p.Est_Anggaran_Rp ?? p.Estimasi_Anggaran ?? p.Est_Anggaran ?? ''}" />
          <label class="form-label fw-bold mb-1">PIC</label>
          <input id="swPrjPic" class="form-control form-control-sm mb-2" value="${p.PIC || ''}" />
          <label class="form-label fw-bold mb-1">Keterangan</label>
          <textarea id="swPrjKet" class="form-control form-control-sm" rows="2">${p.Keterangan || ''}</textarea>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Simpan & Setujui',
      confirmButtonColor: '#198754',
      preConfirm: () => ({
        nama: document.getElementById('swPrjNama')?.value?.trim(),
        est_anggaran: document.getElementById('swPrjAnggaran')?.value,
        pic: document.getElementById('swPrjPic')?.value?.trim(),
        keterangan: document.getElementById('swPrjKet')?.value?.trim()
      })
    });
    if (!edited) return;

    const res = await api(
      { action: 'approveProject', id_admin: SESSION.id_admin, id_project, stage, decision, ...edited },
      `Memproses Approval ${stage}...`,
      'Menyimpan perubahan & persetujuan.',
      true
    );
    Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
    if (res.ok) {
      if (DASH && Array.isArray(DASH.projectList)) {
        DASH.projectList = DASH.projectList.map(x =>
          String(x.ID_Project).toUpperCase() === String(id_project).toUpperCase()
            ? {
                ...x,
                Nama_Project: edited.nama || x.Nama_Project,
                Est_Anggaran_Rp: edited.est_anggaran !== '' ? Number(edited.est_anggaran) : x.Est_Anggaran_Rp,
                PIC: edited.pic || x.PIC,
                Keterangan: edited.keterangan || x.Keterangan,
                Status: stage === 'RT' ? 'PENDING_RW' : 'AKTIF'
              }
            : x
        );
        saveDashCache(DASH);
        renderAdminDashboard();
      }
      loadDashboard();
    }
    return;
  }

  const conf = await Swal.fire({
    title: `Tolak Project (${stage})?`,
    text: `Project ${id_project} akan di-${decision} pada tahap ${stage}.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Ya, Tolak',
    confirmButtonColor: '#dc3545'
  });
  if (!conf.isConfirmed) return;
  const res = await api({ action: 'approveProject', id_admin: SESSION.id_admin, id_project, stage, decision }, `Memproses Approval ${stage}...`, 'Menyimpan status persetujuan.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) loadDashboard();
}

async function generateDocProjectToDrive(id_project, mode) {
  const rek = REKENING_TUJUAN.DEFAULT || { bank: 'BCA', no_rek: '-', atas_nama: 'Kas RW 28 Grand Kencana' };
  const res = await api({
    action: 'generateDocProjectDrive',
    id_admin: SESSION.id_admin,
    id_project,
    mode,
    bank: rek.bank,
    no_rek: rek.no_rek,
    atas_nama: rek.atas_nama
  }, 'Membuat Google Docs di Drive...', 'Mengisi template, RAB dinamis, TTD & stempel resmi.', true);

  if (res.ok && res.url) {
    Swal.fire({
      icon: 'success',
      title: 'Dokumen Berhasil Dibuat!',
      html: `<div class="small mb-2">${res.msg}</div><a href="${res.url}" target="_blank" rel="noopener" class="btn btn-primary rounded-pill px-4"><i class="bi bi-google me-1"></i>Buka di Google Docs</a>`,
      showConfirmButton: false,
      showCloseButton: true
    });
    loadDashboard(); // biar state link dokumen terbaru langsung masuk & tombol berubah jadi Preview
  } else if (res.alreadyExists && res.url) {
    Swal.fire({
      icon: 'info',
      title: 'Dokumen Sudah Ada',
      html: `<div class="small mb-2">${res.msg}</div><a href="${res.url}" target="_blank" rel="noopener" class="btn btn-outline-primary rounded-pill px-4"><i class="bi bi-eye me-1"></i>Preview Dokumen</a>`,
      showConfirmButton: false,
      showCloseButton: true
    });
    loadDashboard();
  } else {
    Swal.fire('Gagal', res.msg || 'Gagal membuat dokumen.', 'error');
  }
}

async function promptRealisasiProject(id_project, nama) {
  const ccOpts = (DASH?.saldoCC || []).map(c => `<option value="${c.id_cc}" ${c.id_cc === 'CC-P' ? 'selected' : ''}>${c.id_cc} - ${c.nama} (Saldo: ${rp(c.saldo)})</option>`).join('');
  const { value: form } = await Swal.fire({
    title: 'Catat Realisasi Project',
    html: `<div class="text-start small mb-2 fw-semibold text-primary">${nama} (${id_project})</div><div class="text-start mb-2"><label class="form-label small mb-1">Sumber Dana</label><select id="swPrjCC" class="form-select form-select-sm">${ccOpts}</select></div><div class="row g-2 mb-2 text-start"><div class="col-6"><label class="form-label small mb-1">Nominal (Rp)</label><input type="number" id="swPrjNom" class="form-control form-control-sm" min="1" /></div><div class="col-6"><label class="form-label small mb-1">Metode</label><select id="swPrjMet" class="form-select form-select-sm"><option value="CASH">CASH</option><option value="TRANSFER">TRANSFER</option></select></div></div><div class="text-start mb-2"><label class="form-label small mb-1">Keterangan</label><input type="text" id="swPrjKet" class="form-control form-control-sm" /></div><div class="text-start"><label class="form-label small mb-1">Foto Nota</label><input type="file" id="swPrjFoto" class="form-control form-control-sm" accept="image/*" /></div>`,
    showCancelButton: true, confirmButtonText: 'Simpan Realisasi',
    preConfirm: async () => {
      const id_cc = document.getElementById('swPrjCC').value;
      const nom = Number(document.getElementById('swPrjNom').value || 0);
      if (nom <= 0) { Swal.showValidationMessage('Nominal wajib lebih dari 0'); return false; }

      const ccObj = (DASH?.saldoCC || []).find(c => String(c.id_cc).toUpperCase() === String(id_cc).toUpperCase());
      const saldoCC = Number(ccObj?.saldo || 0);
      if (nom > saldoCC) {
        Swal.showValidationMessage(`Saldo ${id_cc} hanya ${rp(saldoCC)}! Tidak boleh minus.`);
        return false;
      }

      return { id_cc, nominal: nom, metode: document.getElementById('swPrjMet').value, keterangan: document.getElementById('swPrjKet').value, foto_base64: await fileToBase64(document.getElementById('swPrjFoto').files[0]) };
    }
  });
  if (!form) return;
  const r = await api({ action: 'submitRealisasiProject', id_admin: SESSION.id_admin, id_project, ...form }, 'Menyimpan Realisasi...', 'Mengompres foto & mencatat kas keluar.', true);
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error'); if (r.ok) loadDashboard();
}

async function promptTutupProject(id_project, nama, est, real) {
  const { value: form } = await Swal.fire({
    title: 'Konfirmasi Project Selesai',
    html: `<div class="text-start small mb-2"><strong>${nama}</strong> (${id_project})<br/>Realisasi Tercatat: <strong>${rp(real)}</strong></div><div class="text-start mb-2"><label class="form-label small fw-semibold mb-1">Dana Aktual Cair (Rp)</label><input type="number" id="swDanaAktual" class="form-control" value="${est}" min="0" /></div><div class="text-start"><label class="form-label small fw-semibold mb-1">Metode Penampungan Sisa</label><select id="swMetodeSisa" class="form-select"><option value="TRANSFER">TRANSFER</option><option value="CASH">CASH</option></select></div>`,
    showCancelButton: true, confirmButtonText: 'Project Selesai & Parkir Sisa',
    preConfirm: () => ({ dana_aktual: Number(document.getElementById('swDanaAktual').value || 0), metode: document.getElementById('swMetodeSisa').value })
  });
  if (!form) return;
  const r = await api({ action: 'tutupProjectSisa', id_admin: SESSION.id_admin, id_project, ...form, konfirmasi_selesai: true }, 'Menutup Project...', 'Memarkir sisa dana ke CC-P.', true);
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error'); if (r.ok) loadDashboard();
}

// ==================== PENGATURAN ADMIN (v18.2 — SYNCED CODE.GS) ====================
function ensurePengaturanListsUI() {
  const tab = document.getElementById('tabAPengaturan');
  if (!tab) return;

  let boxTarif = document.getElementById('boxRiwayatTarifAdmin');
  if (!boxTarif) {
    boxTarif = document.createElement('div');
    boxTarif.id = 'boxRiwayatTarifAdmin';
    boxTarif.className = 'card-app mb-3';
    boxTarif.innerHTML = `
      <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-bold"><i class="bi bi-tags-fill me-2 text-success"></i>Ringkasan Tarif Aktif Saat Ini</span>
        <span class="badge bg-success-subtle text-success rounded-pill">Berlaku Sekarang</span>
      </div>
      <div class="card-app-body" id="bodyAdminTarifAktif"></div>`;
    tab.insertBefore(boxTarif, tab.firstChild);
  } else if (tab.firstElementChild !== boxTarif) {
    tab.insertBefore(boxTarif, tab.firstChild);
  }

  const formHipam = document.querySelector('#boxTarifHipam form');
  if (formHipam && !document.getElementById('wrapAdminHipamTiers')) {
    const tierWrap = document.createElement('div');
    tierWrap.id = 'wrapAdminHipamTiers';
    tierWrap.className = 'col-12';
    tierWrap.innerHTML = `
      <div class="p-3 bg-light rounded-3 border">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <span class="small fw-bold"><i class="bi bi-layers me-1 text-info"></i>Skema Tier HIPAM Bertingkat</span>
          <button type="button" class="btn btn-sm btn-outline-info rounded-pill py-0 px-3" onclick="addAdminHipamTier()">
            <i class="bi bi-plus-lg me-1"></i>Tambah Tier
          </button>
        </div>
        <div id="listAdminHipamTiers" class="vstack gap-2"></div>
        <div class="form-text small">Kosongkan batas m³ pada tier terakhir untuk artinya "&gt; tier sebelumnya (tanpa batas)".</div>
      </div>`;
    const btnCol = formHipam.querySelector('button[type="submit"]')?.closest('.col-12, .col-md-12') || formHipam.querySelector('button[type="submit"]')?.parentElement;
    btnCol ? formHipam.insertBefore(tierWrap, btnCol) : formHipam.appendChild(tierWrap);
  }

  if (!document.getElementById('boxListPengumumanAdmin')) {
    const div = document.createElement('div');
    div.id = 'boxListPengumumanAdmin';
    div.className = 'card-app mt-3';
    div.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-megaphone me-2 text-primary"></i>Daftar Pengumuman Aktif</span></div>
      <div class="card-app-body" id="listAdminPengumuman"></div>`;
    tab.appendChild(div);
  }

  if (!document.getElementById('boxPreferensiAdmin')) {
    const div = document.createElement('div');
    div.id = 'boxPreferensiAdmin';
    div.className = 'card-app mt-3';
    div.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-sliders2 me-2 text-secondary"></i>Preferensi Admin</span></div>
      <div class="card-app-body">
        <form onsubmit="handleSavePreferensiAdmin(event)" class="row g-2">
          <div class="col-12 col-md-4">
            <label class="form-label small fw-semibold mb-1">Nama Lengkap</label>
            <input type="text" class="form-control form-control-sm" id="prefNama" value="${SESSION?.nama || ''}" required />
          </div>
          <div class="col-6 col-md-4">
            <label class="form-label small fw-semibold mb-1">Alias / Panggilan</label>
            <input type="text" class="form-control form-control-sm" id="prefAlias" placeholder="Contoh: Bendahara RW" />
          </div>
          <div class="col-6 col-md-4">
            <label class="form-label small fw-semibold mb-1">No. WA Kontak</label>
            <input type="text" class="form-control form-control-sm" id="prefWa" value="${SESSION?.no_hp || ''}" placeholder="62812..." />
          </div>
          <div class="col-6 col-md-4">
            <label class="form-label small fw-semibold mb-1">PIN Lama <span class="text-muted fw-normal">(isi jika ganti PIN)</span></label>
            <input type="password" class="form-control form-control-sm" id="prefPinLama" placeholder="••••" />
          </div>
          <div class="col-6 col-md-4">
            <label class="form-label small fw-semibold mb-1">PIN Baru <span class="text-muted fw-normal">(min. 4 digit)</span></label>
            <input type="password" class="form-control form-control-sm" id="prefPinBaru" placeholder="••••" />
          </div>
          <div class="col-12 col-md-4 d-flex align-items-end">
            <button type="submit" class="btn btn-sm btn-outline-primary rounded-pill px-4 w-100">
              <i class="bi bi-save me-1"></i>Simpan Preferensi
            </button>
          </div>
        </form>
      </div>`;
    tab.appendChild(div);
  }

  const f = getAdminRoleFlags();
  let boxSuper = document.getElementById('boxSuperAdminPanel');
  if (f.isSuper && !boxSuper) {
    boxSuper = document.createElement('div');
    boxSuper.id = 'boxSuperAdminPanel';
    boxSuper.className = 'card-app mt-3 border-danger-subtle';
    boxSuper.innerHTML = `
      <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="fw-bold text-danger"><i class="bi bi-shield-lock-fill me-2"></i>Panel SuperAdmin</span>
        <button type="button" class="btn btn-sm btn-outline-dark rounded-pill px-3" onclick="loadAdminUsersList()">
          <i class="bi bi-people me-1"></i>Muat Daftar User
        </button>
      </div>
      <div class="card-app-body">
        <div id="listSuperAdminUsers" class="vstack gap-2 mb-3">
          <div class="text-muted small">Klik "Muat Daftar User" untuk melihat & mengelola status akun admin.</div>
        </div>
        <div class="d-flex flex-wrap gap-2 pt-2 border-top">
          <button type="button" class="btn btn-sm btn-outline-dark rounded-pill px-3" onclick="loadDashboard()">
            <i class="bi bi-arrow-clockwise me-1"></i>Refresh Data Sistem
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="if(confirm('Bersihkan sesi lokal & login ulang?')){logout();}">
            <i class="bi bi-box-arrow-right me-1"></i>Reset Sesi Lokal
          </button>
        </div>
      </div>`;
    tab.appendChild(boxSuper);
  } else if (boxSuper) {
    boxSuper.classList.toggle('hidden', !f.isSuper);
  }
}

function renderAdminHipamTiers() {
  const wrap = document.getElementById('listAdminHipamTiers');
  if (!wrap) return;
  wrap.innerHTML = ADMIN_HIPAM_TIERS.map((t, idx) => `
    <div class="row g-2 align-items-center bg-white border rounded-2 p-2 mx-0">
      <div class="col-10 col-sm-2 small fw-bold">Tier ${idx + 1}</div>
      <div class="col-2 col-sm-1 text-end order-sm-last">
        ${ADMIN_HIPAM_TIERS.length > 1 ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" onclick="removeAdminHipamTier(${idx})"><i class="bi bi-trash"></i></button>` : ''}
      </div>
      <div class="col-6 col-sm-4">
        <input type="number" class="form-control form-control-sm" placeholder="Batas m³ (kosong = ∞)" value="${t.max_m3 === null || t.max_m3 === undefined ? '' : t.max_m3}" oninput="updateAdminHipamTier(${idx}, 'max_m3', this.value)" />
      </div>
      <div class="col-6 col-sm-5">
        <input type="number" class="form-control form-control-sm" placeholder="Tarif / m³ (Rp)" value="${t.tarif || 0}" oninput="updateAdminHipamTier(${idx}, 'tarif', this.value)" />
      </div>
    </div>`).join('');
}

function addAdminHipamTier() {
  const last = ADMIN_HIPAM_TIERS[ADMIN_HIPAM_TIERS.length - 1];
  ADMIN_HIPAM_TIERS.push({
    max_m3: (last && last.max_m3 !== null ? Number(last.max_m3) : 30) + 10,
    tarif: (last ? Number(last.tarif || 0) : 2000) + 1000
  });
  renderAdminHipamTiers();
}

function removeAdminHipamTier(idx) {
  if (ADMIN_HIPAM_TIERS.length <= 1) return;
  ADMIN_HIPAM_TIERS.splice(idx, 1);
  renderAdminHipamTiers();
}

function updateAdminHipamTier(idx, key, val) {
  if (!ADMIN_HIPAM_TIERS[idx]) return;
  ADMIN_HIPAM_TIERS[idx][key] = key === 'max_m3' ? (val === '' ? null : Number(val)) : Number(val || 0);
}

function renderAdminPengaturanLists() {
  const f = getAdminRoleFlags(), canDel = f.isSuper || f.isSek || f.isRT || f.isRW;
  setHtml('listAdminPengumuman', (DASH?.pengumuman || []).length ? DASH.pengumuman.map(p => `<div class="list-item-card py-2 px-3 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold small">${p.Judul} <span class="badge bg-primary-subtle text-primary rounded-pill ms-1">${p.Kategori || 'INFO'}</span></div><div class="text-muted" style="font-size:12px;">${fmtTgl(p.Tanggal)} • Berlaku s/d ${fmtTgl(p.Berlaku_Sampai)}</div></div>${canDel ? `<button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="nonaktifkanPengumuman('${p.ID}','${String(p.Judul || '').replace(/'/g, "\\'")}')"><i class="bi bi-trash me-1"></i>Nonaktifkan</button>` : ''}</div>`).join('') : '<div class="text-muted small">Tidak ada pengumuman aktif saat ini.</div>');

  const tr = DASH?.activeTarif || {};
  if (Array.isArray(tr.hipam_tiers) && tr.hipam_tiers.length) {
    ADMIN_HIPAM_TIERS = tr.hipam_tiers.map(t => ({
      max_m3: (t.max_m3 === null || t.max_m3 === '' || t.max_m3 === undefined) ? null : Number(t.max_m3),
      tarif: Number(t.tarif || 0)
    }));
  }
  renderAdminHipamTiers();

  const tierBadges = ADMIN_HIPAM_TIERS.map((t, i) => {
    const prev = i === 0 ? 0 : (ADMIN_HIPAM_TIERS[i - 1].max_m3 || 0);
    const range = t.max_m3 === null ? `&gt; ${prev} m³` : `${prev === 0 ? 0 : prev + 1}–${t.max_m3} m³`;
    return `<span class="badge bg-info-subtle text-info-emphasis border border-info-subtle rounded-pill me-1 mb-1">Tier ${i + 1} (${range}): ${rp(t.tarif)}/m³</span>`;
  }).join('');

  setHtml('bodyAdminTarifAktif', `
    <div class="row g-2 mb-2">
      <div class="col-12 col-sm-4"><div class="p-3 bg-light rounded-3 border"><div class="small text-muted">Iuran RT Aktif</div><div class="fs-5 fw-bold text-primary">${rp(tr.iuran_rt || 0)}</div></div></div>
      <div class="col-6 col-sm-4"><div class="p-3 bg-light rounded-3 border"><div class="small text-muted">Beban HIPAM</div><div class="fs-5 fw-bold text-info">${rp(tr.biaya_beban_rp || tr.hipam_beban || 0)}</div></div></div>
      <div class="col-6 col-sm-4"><div class="p-3 bg-light rounded-3 border"><div class="small text-muted">Tarif Dasar / m³</div><div class="fs-5 fw-bold text-info">${rp(tr.hipam_per_m3 || 0)}</div></div></div>
    </div>
    <div class="small text-muted mb-1 fw-semibold">Tier HIPAM Aktif:</div>
    <div class="d-flex flex-wrap">${tierBadges}</div>`);
}

async function handleSavePreferensiAdmin(e) {
  e.preventDefault();
  const nama_lengkap = document.getElementById('prefNama')?.value.trim();
  const alias = document.getElementById('prefAlias')?.value.trim();
  const no_wa = document.getElementById('prefWa')?.value.trim();
  const pin_lama = document.getElementById('prefPinLama')?.value.trim();
  const pin_baru = document.getElementById('prefPinBaru')?.value.trim();

  const payload = {
    action: 'updateMyAdminProfile',
    id_admin: SESSION.id_admin,
    nama_lengkap,
    alias,
    no_wa
  };
  if (pin_baru) {
    payload.pin_lama = pin_lama;
    payload.pin_baru = pin_baru;
  }

  const res = await api(payload, 'Menyimpan Preferensi...', 'Memperbarui profil & keamanan admin.', true);
  if (res.ok) {
    saveSession({ ...SESSION, nama: nama_lengkap || SESSION.nama, no_hp: no_wa || '' });
    setText('badgeUserRole', `${SESSION.role} • ${SESSION.nama}`);
    if (document.getElementById('prefPinLama')) document.getElementById('prefPinLama').value = '';
    if (document.getElementById('prefPinBaru')) document.getElementById('prefPinBaru').value = '';
  }
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
}

async function loadAdminUsersList() {
  const wrap = document.getElementById('listSuperAdminUsers');
  if (!wrap) return;
  wrap.innerHTML = '<div class="text-muted small">Memuat daftar akun admin...</div>';
  const res = await api({ action: 'getAdminUsers', id_admin: SESSION.id_admin }, '', '', false);
  if (!res.ok) {
    wrap.innerHTML = `<div class="text-danger small">${res.msg || 'Gagal memuat daftar user.'}</div>`;
    return;
  }

  // Form Tambah Admin Baru (langsung muncul di atas daftar)
  const formHtml = `
    <div class="card border-0 bg-light rounded-4 p-3 mb-3">
      <div class="fw-bold small mb-2">➕ Tambah User Admin Baru</div>
      <div class="row g-2">
        <div class="col-md-4"><input id="newAdmNama" class="form-control form-control-sm" placeholder="Nama Lengkap *"></div>
        <div class="col-md-4"><input id="newAdmUsername" class="form-control form-control-sm" placeholder="Username (tanpa spasi) *"></div>
        <div class="col-md-4"><input id="newAdmPin" type="password" class="form-control form-control-sm" placeholder="PIN (min 4 karakter) *"></div>
        <div class="col-md-4"><input id="newAdmAlias" class="form-control form-control-sm" placeholder="Alias / Panggilan (untuk kontak)"></div>
        <div class="col-md-4"><input id="newAdmWA" class="form-control form-control-sm" placeholder="No. WA (08... / 628...)"></div>
        <div class="col-md-4">
          <select id="newAdmRT" class="form-select form-select-sm">
            <option value="RW 28">RW 28 (Semua RT)</option>
            <option value="RT 20">RT 20</option>
            <option value="RT 21">RT 21</option>
            <option value="RT 22">RT 22</option>
          </select>
        </div>
        <div class="col-md-6">
          <select id="newAdmRole" class="form-select form-select-sm">
            <option value="ADMIN_RT20">ADMIN_RT20 (Ketua RT 20)</option>
            <option value="ADMIN_RT21">ADMIN_RT21 (Ketua RT 21)</option>
            <option value="ADMIN_RT22">ADMIN_RT22 (Ketua RT 22)</option>
            <option value="PENGURUS_RT20">PENGURUS_RT20</option>
            <option value="PENGURUS_RT21">PENGURUS_RT21</option>
            <option value="PENGURUS_RT22">PENGURUS_RT22</option>
            <option value="RW">RW (Ketua RW)</option>
            <option value="ADMIN_HIPAM">ADMIN_HIPAM</option>
            <option value="SUPERADMIN">SUPERADMIN</option>
          </select>
        </div>
        <div class="col-md-6">
          <select id="newAdmDivisi" class="form-select form-select-sm">
            <option value="">- Tanpa Divisi Khusus -</option>
            <option value="BENDAHARA">BENDAHARA</option>
            <option value="SEKRETARIS">SEKRETARIS</option>
            <option value="HIPAM">HIPAM</option>
          </select>
        </div>
        <div class="col-12 mt-2">
          <button type="button" class="btn btn-sm btn-primary rounded-pill px-4" onclick="submitNewAdminUser()">Simpan Admin Baru</button>
        </div>
      </div>
    </div>
  `;

  const rows = (res.list || []).map(u => {
    const isAktif = u.status_aktif === 'AKTIF';
    const isSelf = String(u.id_admin) === String(SESSION.id_admin);
    return `
      <div class="list-item-card py-2 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <div class="fw-bold small">${u.nama} <span class="badge ${isAktif ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'} rounded-pill ms-1">${u.status_aktif}</span></div>
          <div class="text-muted" style="font-size:12px;">@${u.username} • ${u.role} (${u.divisi || '-'})${u.rt_akses ? ' • ' + u.rt_akses : ''}</div>
        </div>
        ${isSelf
          ? '<span class="badge bg-primary-subtle text-primary rounded-pill">Sedang dipakai</span>'
          : `<button type="button" class="btn btn-sm ${isAktif ? 'btn-outline-danger' : 'btn-outline-success'} rounded-pill px-3" onclick="toggleAdminUser('${u.id_admin}', '${isAktif ? 'NONAKTIF' : 'AKTIF'}', '${String(u.nama || '').replace(/'/g, "\\'")}')">
              ${isAktif ? 'Nonaktifkan' : 'Aktifkan'}
            </button>`
        }
      </div>`;
  }).join('');

  wrap.innerHTML = formHtml + (rows || '<div class="text-muted small">Tidak ada data admin.</div>');
}

async function submitNewAdminUser() {
  const payload = {
    action: 'addAdminUser',
    id_admin: SESSION.id_admin,
    nama_lengkap: (document.getElementById('newAdmNama')?.value || '').trim(),
    username: (document.getElementById('newAdmUsername')?.value || '').trim().toLowerCase(),
    pin: (document.getElementById('newAdmPin')?.value || '').trim(),
    alias: (document.getElementById('newAdmAlias')?.value || '').trim(),
    no_wa: (document.getElementById('newAdmWA')?.value || '').trim(),
    role: document.getElementById('newAdmRole')?.value || '',
    divisi: document.getElementById('newAdmDivisi')?.value || '',
    rt_akses: document.getElementById('newAdmRT')?.value || 'RW 28'
  };

  if (!payload.nama_lengkap || !payload.username || !payload.pin || !payload.role) {
    alert('Nama Lengkap, Username, PIN, dan Role wajib diisi!');
    return;
  }

  const res = await api(payload, 'Menyimpan admin baru...', '', true);
  if (res.ok) {
    alert(res.msg || 'User admin berhasil ditambahkan!');
    loadAdminUsersList();
  } else {
    alert(res.msg || 'Gagal menambah user admin.');
  }
}

async function toggleAdminUser(target_id_admin, status_aktif, nama) {
  const conf = await Swal.fire({
    title: `${status_aktif === 'AKTIF' ? 'Aktifkan' : 'Nonaktifkan'} Akun?`,
    text: `Ubah status akun ${nama} menjadi ${status_aktif}?`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Ya, ubah',
    cancelButtonText: 'Batal'
  });
  if (!conf.isConfirmed) return;
  const res = await api({
    action: 'toggleAdminUserStatus',
    id_admin: SESSION.id_admin,
    target_id_admin,
    status_aktif
  }, 'Memperbarui Status...', 'Menyimpan perubahan akun admin.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) loadAdminUsersList();
}

async function nonaktifkanPengumuman(id, judul) {
  const conf = await Swal.fire({ title: 'Nonaktifkan Pengumuman?', text: `"${judul}" akan disembunyikan dari warga.`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#dc3545', confirmButtonText: 'Ya, Nonaktifkan' });
  if (!conf.isConfirmed) return;
  const r = await api({ action: 'hapusPengumuman', id_admin: SESSION.id_admin, id }, 'Menonaktifkan Pengumuman...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}

// ==================== PROFIL RUMAH ====================
function getProfileCacheKey() {
  const id = SESSION?.id_user || SESSION?.id_rumah || 'default';
  const as = SESSION?.login_as || 'WARGA';
  return `gk_profile_cache_${id}_${as}`;
}

function saveProfileCache(p) {
  try {
    if (!p) return;
    localStorage.setItem(getProfileCacheKey(), JSON.stringify(p));
  } catch (e) {}
}

function loadProfileCache() {
  try {
    const raw = localStorage.getItem(getProfileCacheKey());
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function applyProfileToUI(p) {
  if (!p) return;
  PROFILE_CACHE = p;
  const isPemilikLogin = p.login_as === 'PEMILIK';

  // Normalisasi status hunian biar cocok dengan <option value="...">
  let statusHunian = String(p.status_hunian || 'DIHUNI_PEMILIK').trim().toUpperCase();
  if (statusHunian === 'PEMILIK') statusHunian = 'DIHUNI_PEMILIK';

  if (document.getElementById('pmNama')) document.getElementById('pmNama').value = p.pemilik?.nama || '';
  if (document.getElementById('pmHp')) document.getElementById('pmHp').value = p.pemilik?.no_hp || '';
  if (document.getElementById('pmDob')) document.getElementById('pmDob').value = p.pemilik?.tgl_lahir || '';

  // Set dropdown Status Rumah di Card 1 (pastikan selalu valid, tidak kosong)
  const statusEl = document.getElementById('pmStatusRumah');
  if (statusEl) {
    const validOptions = [...statusEl.options].map(o => o.value);
    statusEl.value = validOptions.includes(statusHunian) ? statusHunian : 'DIHUNI_PEMILIK';
    statusEl.disabled = true; // default terkunci sampai klik Edit
  }

  showEl('badgePemilikMasked', !isPemilikLogin);
  showEl('btnEditPemilik', isPemilikLogin);
  showEl('wrapPmDocKtp', isPemilikLogin);
  showEl('wrapPmDocKk', isPemilikLogin);

  if (isPemilikLogin) {
    setHtml('prevPmKtp', renderEmbedThumb(p.pemilik?.link_ktp, 'Lihat KTP Tersimpan'));
    setHtml('prevPmKk', renderEmbedThumb(p.pemilik?.link_kk, 'Lihat KK Tersimpan'));
  }

  if (document.getElementById('pPenanggungRT')) {
    document.getElementById('pPenanggungRT').value = p.penanggung_rt || 'PEMILIK';
    document.getElementById('pPenanggungRT').disabled = true;
  }
  if (document.getElementById('pPenanggungHIPAM')) {
    document.getElementById('pPenanggungHIPAM').value = p.penanggung_hipam || 'PEMILIK';
    document.getElementById('pPenanggungHIPAM').disabled = true;
  }

  if (document.getElementById('pgNama')) document.getElementById('pgNama').value = p.penghuni?.nama || '';
  if (document.getElementById('pgHp')) document.getElementById('pgHp').value = p.penghuni?.no_hp || '';
  if (document.getElementById('pgDob')) document.getElementById('pgDob').value = p.penghuni?.tgl_lahir || '';
  if (document.getElementById('pgMasuk')) document.getElementById('pgMasuk').value = p.penghuni?.tgl_masuk || '';
  if (document.getElementById('pgKeluar')) document.getElementById('pgKeluar').value = p.penghuni?.tgl_keluar || '';

  setHtml('prevPgKtp', renderEmbedThumb(p.penghuni?.link_ktp, 'Lihat KTP Penghuni'));
  setHtml('prevPgKk', renderEmbedThumb(p.penghuni?.link_kk, 'Lihat KK Penghuni'));

  setCardEdit('pemilik', false);
  setCardEdit('penghuni', false);
  handleChangeStatusRumah();
}

async function loadMyProfile() {
  // 1. Render instan (0 ms) dari memori atau localStorage
  const cached = PROFILE_CACHE || loadProfileCache();
  if (cached) applyProfileToUI(cached);

  // 2. Tetap sinkron data terbaru dari server di background
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, login_as: SESSION.login_as }, '', '', false);
  if (!res.ok) return;
  saveProfileCache(res.profile);
  applyProfileToUI(res.profile);
}

function setCardEdit(card, editing) {
  const isPemilikLogin = (PROFILE_CACHE?.login_as || SESSION?.login_as) === 'PEMILIK';
  if (card === 'pemilik') {
    if (editing && !isPemilikLogin) return;
    document.querySelectorAll('.pm-input').forEach(el => { el.disabled = !editing; });
    showEl('wrapPmActions', editing);
    showEl('btnEditPemilik', isPemilikLogin && !editing);
  } else {
    document.querySelectorAll('.pg-input').forEach(el => { el.disabled = !editing; });
    document.querySelectorAll('.owner-only-input').forEach(el => { el.disabled = !(editing && isPemilikLogin); });
    showEl('wrapPgActions', editing);
    showEl('btnEditPenghuni', !editing);
  }
}

function toggleFormKontrak() {
  const on = Boolean(document.getElementById('chkKontrak')?.checked);
  showEl('wrapFormPenghuni', on); showEl('wrapPenanggung', on);
}

// ==================== ALL FORM HANDLERS ====================
function syncOptimisticUI(isWarga = false) {
  if (!DASH) return;
  saveDashCache(DASH);
  isWarga ? renderWargaDashboard() : renderAdminDashboard();
}

function toggleDocSama(inputId, chkId) {
  const isSama = !!document.getElementById(chkId)?.checked;
  const input = document.getElementById(inputId);
  if (!input) return;
  input.disabled = isSama;
  if (isSama) input.value = '';
}

async function handleSubmitProfilPemilik(e) {
  e.preventDefault();
  const ktpSama = !!document.getElementById('chkPmKtpSama')?.checked;
  const kkSama = !!document.getElementById('chkPmKkSama')?.checked;
  const fKtp = document.getElementById('pmKtp')?.files?.[0];
  const fKk = document.getElementById('pmKk')?.files?.[0];

  const payloadData = {
    target_type: 'PEMILIK',
    nama: document.getElementById('pmNama').value,
    no_hp: document.getElementById('pmHp').value,
    tgl_lahir: document.getElementById('pmDob').value,
    status_hunian: document.getElementById('pmStatusRumah')?.value || 'DIHUNI_PEMILIK',
    penanggung_rt: document.getElementById('pPenanggungRT')?.value || 'PEMILIK',
    penanggung_hipam: document.getElementById('pPenanggungHIPAM')?.value || 'PEMILIK',
    ktp_sama: ktpSama,
    kk_sama: kkSama
  };

  const res = await api(
    {
      action: 'submitUpdateWarga',
      id_user: SESSION.id_user,
      id_rumah: SESSION.id_rumah,
      login_as: SESSION.login_as,
      ...payloadData,
      ktp_base64: (!ktpSama && fKtp) ? await fileToBase64(fKtp) : null,
      kk_base64: (!kkSama && fKk) ? await fileToBase64(fKk) : null
    },
    'Mengajukan Perubahan Pemilik...',
    'Memproses dokumen & mengirim ke pengurus.',
    true
  );

  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (!Array.isArray(DASH.myUpdateData)) DASH.myUpdateData = [];
      DASH.myUpdateData.unshift({
        ID_Tiket: res.id_tiket || res.id || `TMP-${Date.now()}`,
        ID_Rumah: SESSION.id_rumah,
        RT: SESSION.rt,
        Jenis: 'UPDATE_DATA',
        Status: 'PENDING_SEKRETARIS',
        Tanggal: new Date().toISOString().slice(0, 10),
        Deskripsi: JSON.stringify(payloadData)
      });
      syncOptimisticUI(true);
    }
    setCardEdit('pemilik', false);
    handleChangeStatusRumah();
    loadDashboard();
  }
}

async function handleSubmitProfilPenghuni(e) {
  e.preventDefault();
  const ktpSama = !!document.getElementById('chkPgKtpSama')?.checked;
  const kkSama = !!document.getElementById('chkPgKkSama')?.checked;
  const fKtp = document.getElementById('pgKtp')?.files?.[0];
  const fKk = document.getElementById('pgKk')?.files?.[0];

  const payloadData = {
    target_type: 'PENGHUNI',
    nama: document.getElementById('pgNama').value,
    no_hp: document.getElementById('pgHp').value,
    tgl_lahir: document.getElementById('pgDob').value,
    status_hunian: document.getElementById('pmStatusRumah')?.value || PROFILE_CACHE?.status_hunian || 'KONTRAK',
    tgl_masuk: document.getElementById('pgMasuk').value,
    tgl_keluar: document.getElementById('pgKeluar').value,
    penanggung_rt: document.getElementById('pPenanggungRT')?.value || 'PEMILIK',
    penanggung_hipam: document.getElementById('pPenanggungHIPAM')?.value || 'PEMILIK',
    ktp_sama: ktpSama,
    kk_sama: kkSama
  };

  const res = await api(
    {
      action: 'submitUpdateWarga',
      id_user: SESSION.id_user,
      id_rumah: SESSION.id_rumah,
      login_as: SESSION.login_as,
      ...payloadData,
      ktp_base64: (!ktpSama && fKtp) ? await fileToBase64(fKtp) : null,
      kk_base64: (!kkSama && fKk) ? await fileToBase64(fKk) : null
    },
    'Mengajukan Perubahan Penghuni...',
    'Memproses dokumen & mengirim ke pengurus.',
    true
  );

  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (!Array.isArray(DASH.myUpdateData)) DASH.myUpdateData = [];
      DASH.myUpdateData.unshift({
        ID_Tiket: res.id_tiket || res.id || `TMP-${Date.now()}`,
        ID_Rumah: SESSION.id_rumah,
        RT: SESSION.rt,
        Jenis: 'UPDATE_DATA',
        Status: 'PENDING_SEKRETARIS',
        Tanggal: new Date().toISOString().slice(0, 10),
        Deskripsi: JSON.stringify(payloadData)
      });
      syncOptimisticUI(true);
    }
    setCardEdit('penghuni', false);
    loadDashboard();
  }
}

async function handleSubmitBayar(e) {
  e.preventDefault();
  const jenis = document.getElementById('bJenis').value;
  const periode_tagihan = document.getElementById('bPeriode').value;
  const metode = document.getElementById('bMetode').value;
  const nominal = Number(document.getElementById('bNominal').value) || 0;
  const keterangan = document.getElementById('bKet').value;
  const jml_bulan = Math.max(1, parseInt(document.getElementById('bJmlBulan')?.value || '1', 10));
  const foto_base64 = await fileToBase64(document.getElementById('bFoto').files[0]);

  const res = await api(
    {
      action: 'submitBayar',
      id_user: SESSION.id_user,
      id_rumah: SESSION.id_rumah,
      rt: SESSION.rt,
      jenis,
      periode_tagihan,
      jml_bulan,
      metode,
      nominal,
      keterangan,
      foto_base64
    },
    'Mengirim Bukti Bayar...',
    'Mengompres foto & menyimpan data.',
    true
  );

  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (!Array.isArray(DASH.myTrx)) DASH.myTrx = [];
      DASH.myTrx.unshift({
        ID_Transaksi: res.id || res.id_transaksi || `TMP-${Date.now()}`,
        Tanggal: new Date().toISOString().slice(0, 10),
        ID_Rumah_Ref: SESSION.id_rumah,
        RT: SESSION.rt,
        Mode_Ref: jenis,
        Metode: metode,
        Nominal_Rp: nominal,
        Status_Verif: 'PENDING',
        Keterangan: keterangan || `Pembayaran ${jenis} ${periode_tagihan}`
      });
      syncOptimisticUI(true);
    }

    e.target.reset();
    bootstrap.Modal.getInstance(document.getElementById('modalUploadBayar'))?.hide();
    loadDashboard();
  }
}

async function cancelTrx(id) {
  const r = await api({ action: 'cancelTransaksi', id_transaksi: id, id_rumah: SESSION.id_rumah }, 'Membatalkan Transaksi...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH && Array.isArray(DASH.myTrx)) {
      DASH.myTrx = DASH.myTrx.map(x => String(x.ID_Transaksi) === String(id) ? { ...x, Status_Verif: 'DIBATALKAN' } : x);
      syncOptimisticUI(true);
    }
    loadDashboard();
  }
}

async function cancelTiket(id) {
  const r = await api({ action: 'cancelTiket', id_tiket: id, id_rumah: SESSION.id_rumah }, 'Membatalkan Pengajuan...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH) {
      ['myTiket', 'myUpdateData'].forEach(k => {
        if (Array.isArray(DASH[k])) {
          DASH[k] = DASH[k].map(x => String(x.ID_Tiket) === String(id) ? { ...x, Status: 'DIBATALKAN' } : x);
        }
      });
      syncOptimisticUI(true);
    }
    loadDashboard();
  }
}

async function handleSubmitTiket(e) {
  e.preventDefault();
  const jenis = document.getElementById('tJenis').value;
  const judul = document.getElementById('tJudul').value;
  const deskripsi = document.getElementById('tDesc').value;
  const foto_base64 = await fileToBase64(document.getElementById('tFoto').files[0]);

  const nama_pemohon = document.getElementById('tNamaPemohon')?.value.trim() || '';
  const nik_pemohon = document.getElementById('tNikPemohon')?.value.trim() || '';
    if (String(jenis || '').toUpperCase() === 'SURAT') {
    if (!nama_pemohon) {
      return Swal.fire('Wajib Diisi', 'Atas Nama pemohon (sesuai KTP) wajib diisi.', 'warning');
    }
    if (!/^\d{16}$/.test(nik_pemohon)) {
      return Swal.fire('NIK Tidak Valid', 'NIK pemohon wajib diisi 16 digit angka.', 'warning');
    }
  }
  const res = await api(
    { action: 'submitTiket', id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis, judul, deskripsi, foto_base64, nama_pemohon, nik_pemohon },
    'Mengirim Pengajuan...',
    'Mengompres lampiran & menyimpan data.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (!Array.isArray(DASH.myTiket)) DASH.myTiket = [];
      DASH.myTiket.unshift({
        ID_Tiket: res.id_tiket || res.id || `TMP-${Date.now()}`,
        ID_Rumah: SESSION.id_rumah,
        RT: SESSION.rt,
        Jenis: jenis,
        Judul: judul,
        Deskripsi: deskripsi,
        Status: 'PENDING',
        Tanggal: new Date().toISOString().slice(0, 10)
      });
      syncOptimisticUI(true);
    }
    e.target.reset();
    document.getElementById('wrapSuratWargaFields')?.classList.add('d-none');
    toggleJenisSurat();
    loadDashboard();
  }
}

async function verifTrx(id, status) {
  let catatan = '';
  if (status === 'REJECTED') {
    const { value } = await Swal.fire({ title: 'Alasan Penolakan', input: 'text', showCancelButton: true });
    if (value === undefined) return;
    catatan = value;
  }

  const r = await api(
    { action: 'verifTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, status, catatan },
    status === 'APPROVED' ? 'Menyetujui Pembayaran...' : 'Menolak Pembayaran...',
    'Memperbarui status & saldo kas.',
    true
  );

  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH) {
      if (Array.isArray(DASH.pending_trx)) DASH.pending_trx = DASH.pending_trx.filter(x => String(x.ID_Transaksi || x.id) !== String(id));
      if (Array.isArray(DASH.pendingTrx)) DASH.pendingTrx = DASH.pendingTrx.filter(x => String(x.ID_Transaksi || x.id) !== String(id));
      if (Array.isArray(DASH.verifHistory)) {
        DASH.verifHistory = DASH.verifHistory.map(x => String(x.ID_Transaksi) === String(id) ? { ...x, Status_Verif: status } : x);
      }
      if (Array.isArray(DASH.transaksi)) {
        DASH.transaksi = DASH.transaksi.map(x => String(x.ID_Transaksi || x.id) === String(id) ? { ...x, Status: status, Catatan: catatan || x.Catatan } : x);
      }
      syncOptimisticUI(false);
    }
    loadDashboard();
  }
}

async function voidTrx(id) {
  const { value: alasan } = await Swal.fire({ title: 'Alasan Void Transaksi', input: 'text', showCancelButton: true });
  if (!alasan) return;
  const r = await api({ action: 'voidTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, alasan }, 'Membatalkan (Void)...', 'Memperbarui pembukuan kas.', true);
  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH) {
      ['verifHistory', 'trxHistory', 'pendingTrx'].forEach(k => {
        if (Array.isArray(DASH[k])) {
          DASH[k] = DASH[k].map(x => String(x.ID_Transaksi) === String(id) ? { ...x, Status_Verif: 'VOID', Keterangan: `${x.Keterangan || ''} | [VOID: ${alasan}]` } : x);
        }
      });
      syncOptimisticUI(false);
    }
    loadDashboard();
  }
}

async function handleBayarTunai(e) {
  e.preventDefault();
  const blok = getSplitBlok('tnBlokL', 'tnBlokN');
  if (!blok) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const jenis = document.getElementById('tnJenis').value;
  const periode_tagihan = document.getElementById('tnPeriode').value;
  const nominal = Number(document.getElementById('tnNominal').value) || 0;
  const keterangan = document.getElementById('tnKet').value;
  const foto_base64 = await fileToBase64(document.getElementById('tnFoto').files[0]);

  const res = await api(
    { action: 'submitBayarTunai', id_admin: SESSION.id_admin, id_rumah: blok, jenis, periode_tagihan, nominal, keterangan, foto_base64 },
    'Menyimpan Bayar Tunai...',
    'Auto-approve & memperbarui saldo.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (!Array.isArray(DASH.trxHistory)) DASH.trxHistory = [];
      DASH.trxHistory.unshift({
        ID_Transaksi: res.id || res.id_transaksi || `TMP-${Date.now()}`,
        Tanggal: new Date().toISOString().slice(0, 10),
        ID_Rumah_Ref: blok,
        Mode_Ref: jenis,
        Metode: 'TUNAI',
        Nominal_Rp: nominal,
        Status_Verif: 'APPROVED',
        Keterangan: keterangan || `Bayar Tunai ${jenis} ${periode_tagihan}`
      });
      syncOptimisticUI(false);
    }
    e.target.reset();
    loadDashboard();
  }
}

async function handleKasMasuk(e) {
  e.preventDefault();
  const tipe = document.getElementById('inTipe').value;
  const id_cc = document.getElementById('inCC').value;
  const rt = document.getElementById('inRT').value;
  const metode = document.getElementById('inMetode').value;
  const nominal = Number(document.getElementById('inNominal').value) || 0;
  const keterangan = document.getElementById('inKet').value;
  const foto_base64 = await fileToBase64(document.getElementById('inFoto').files[0]);

  const res = await api(
    { action: 'submitKasMasuk', id_admin: SESSION.id_admin, tipe, id_cc, rt, metode, nominal, keterangan, foto_base64 },
    tipe === 'SALDO_AWAL' ? 'Menyimpan Saldo Awal...' : 'Menyimpan Pemasukan...',
    'Mencatat ke pembukuan kas.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (Array.isArray(DASH.saldoCC)) {
        const ccObj = DASH.saldoCC.find(c => String(c.id_cc).toUpperCase() === String(id_cc).toUpperCase());
        if (ccObj) ccObj.saldo = Number(ccObj.saldo || 0) + nominal;
      }
      if (!Array.isArray(DASH.trxHistory)) DASH.trxHistory = [];
      DASH.trxHistory.unshift({
        ID_Transaksi: res.id || `TMP-${Date.now()}`,
        Tanggal: new Date().toISOString().slice(0, 10),
        ID_CC: id_cc,
        RT: rt,
        Mode_Ref: tipe,
        Metode: metode,
        Nominal_Rp: nominal,
        Status_Verif: 'APPROVED',
        Keterangan: keterangan
      });
      syncOptimisticUI(false);
    }
    e.target.reset();
    syncKasMasukRBAC();
    loadDashboard();
  }
}

function isClosedStatus_(status) {
  const closed = ['SELESAI', 'DONE', 'CLOSED', 'CANCEL', 'CANCELLED', 'DIBATALKAN', 'REVOKE', 'REVOKED', 'REJECTED', 'DITOLAK', 'VOID'];
  return closed.includes(String(status || '').trim().toUpperCase());
}

function syncExRefOptions() {
  const type = document.getElementById('exRefType')?.value || '';
  const wrap = document.getElementById('wrapExRefId');
  const sel = document.getElementById('exRefId');
  if (!wrap || !sel) return;

  if (!type) {
    wrap.style.display = 'none';
    sel.innerHTML = '';
    return;
  }

  wrap.style.display = 'block';
  if (type === 'PROJECT') {
    const list = (DASH?.projectList || DASH?.projects || []).filter(p => !isClosedStatus_(p.Status));
    sel.innerHTML = list.length
      ? `<option value="">-- Pilih Project Aktif --</option>` +
        list.map(p => `<option value="${p.ID_Project}">${p.ID_Project} - ${p.Nama_Project || ''} (${p.Status || 'AKTIF'})</option>`).join('')
      : `<option value="">(Tidak ada project aktif)</option>`;
  } else {
    const list = (DASH?.tiketList || []).filter(t => !isClosedStatus_(t.Status));
    sel.innerHTML = list.length
      ? `<option value="">-- Pilih Tiket Aktif --</option>` +
        list.map(t => `<option value="${t.ID_Tiket}">${t.ID_Tiket} - ${t.Judul || t.Jenis || ''} (${t.ID_Rumah || ''})</option>`).join('')
      : `<option value="">(Tidak ada tiket aktif)</option>`;
  }
}

function getRefExpenseSummaryHtml(refType, refId, estimasi = 0) {
  const pool = [...(DASH?.trxHistory || []), ...(DASH?.verifHistory || [])];
  const matched = pool.filter(x =>
    String(x.Status_Verif || '').toUpperCase() === 'APPROVED' &&
    String(x.Ref_Type || '').toUpperCase() === String(refType).toUpperCase() &&
    String(x.Ref_ID || '').toUpperCase() === String(refId).toUpperCase()
  );

  const totalTerpakai = matched.reduce((sum, x) => sum + Math.abs(Number(x.Nominal_Rp || 0)), 0);
  const est = Number(estimasi || 0);
  const sisa = est - totalTerpakai;

  return `
    <div class="p-3 bg-light border rounded-3 mt-3">
      <div class="fw-bold small mb-2"><i class="bi bi-cash-coin me-1"></i>Summary Pengeluaran (${matched.length} transaksi)</div>
      <div class="row g-2 small mb-2">
        ${est > 0 ? `<div class="col-4"><span class="text-muted">Estimasi:</span><br/><strong>${rp(est)}</strong></div>` : ''}
        <div class="col-4"><span class="text-muted">Terpakai:</span><br/><strong class="text-danger">${rp(totalTerpakai)}</strong></div>
        ${est > 0 ? `<div class="col-4"><span class="text-muted">Sisa:</span><br/><strong class="${sisa >= 0 ? 'text-success' : 'text-danger'}">${rp(sisa)}</strong></div>` : ''}
      </div>
      ${matched.length > 0 ? `
        <ul class="list-group list-group-flush small mt-2">
          ${matched.map(m => `
            <li class="list-group-item bg-transparent px-0 py-1 d-flex justify-content-between">
              <span>${fmtTgl(m.Tanggal)} • ${m.Keterangan || m.ID_CC || '-'}</span>
              <span class="fw-bold text-danger">-${rp(Math.abs(Number(m.Nominal_Rp || 0)))}</span>
            </li>
          `).join('')}
        </ul>
      ` : '<div class="text-muted small fst-italic">Belum ada pengeluaran kas yang ditautkan.</div>'}
    </div>
  `;
}

async function handlePengeluaran(e) {
  e.preventDefault();
  const idCC = document.getElementById('exCC').value;
  const rt = document.getElementById('exRT').value;
  const metode = document.getElementById('exMetode').value;
  const nominal = Number(document.getElementById('exNominal').value || 0);
  const keterangan = document.getElementById('exKet').value;
  const ref_type = document.getElementById('exRefType')?.value || '';
  const ref_id = document.getElementById('exRefId')?.value || '';
  const ccObj = (DASH?.saldoCC || []).find(c => String(c.id_cc).toUpperCase() === String(idCC).toUpperCase());
  const saldoCC = Number(ccObj?.saldo || 0);

  if (nominal <= 0) {
    return Swal.fire('Nominal Tidak Valid', 'Masukkan nominal lebih dari Rp 0.', 'warning');
  }

  // 1. Cek Saldo Cost Center (CC)
  if (nominal > saldoCC) {
    return Swal.fire({
      icon: 'error',
      title: 'Saldo Cost Center Tidak Cukup!',
      html: `Saldo <strong>${idCC}</strong> saat ini hanya <strong>${rp(saldoCC)}</strong>.<br/>Tidak bisa melakukan pengeluaran sebesar <strong>${rp(nominal)}</strong> (CC tidak boleh minus).`
    });
  }

  // 2. Cek Saldo per Metode (TUNAI / BANK / TRANSFER)
  const metodeUp = String(metode || '').toUpperCase();
  const isTunai = metodeUp.includes('TUNAI') || metodeUp.includes('CASH');
  const trxList = DASH?.trxHistory || [];

  const hitungSaldoMetode = (ccFilter, tunaiFlag) => trxList.reduce((sum, x) => {
    if (String(x.Status_Verif || '').toUpperCase() !== 'APPROVED') return sum;
    if (ccFilter && String(x.ID_CC || '').toUpperCase() !== String(ccFilter).toUpperCase()) return sum;
    const m = String(x.Metode || '').toUpperCase();
    const rowIsTunai = m.includes('TUNAI') || m.includes('CASH');
    if (rowIsTunai !== tunaiFlag) return sum;
    const nom = Math.abs(Number(x.Nominal_Rp || 0));
    return sum + (String(x.Tipe || '').toUpperCase() === 'KELUAR' ? -nom : nom);
  }, 0);

  // Prioritaskan saldo akurat dari server, fallback ke hitung manual yang sudah cek Tipe
  const saldoMetodeGlobal = DASH?.posisiKas
    ? Number(isTunai ? DASH.posisiKas.cash?.saldo || 0 : DASH.posisiKas.transfer?.saldo || 0)
    : hitungSaldoMetode('', isTunai);
  const labelMetode = isTunai ? 'TUNAI / CASH' : 'BANK / TRANSFER';

  if (saldoMetodeGlobal <= 0 || nominal > saldoMetodeGlobal) {
    return Swal.fire({
      icon: 'error',
      title: `Saldo ${labelMetode} Tidak Cukup!`,
      html: `Saldo <strong>${labelMetode}</strong> saat ini hanya <strong>${rp(Math.max(0, saldoMetodeGlobal))}</strong>.<br/>Silakan lakukan <strong>Mutasi Saldo (${isTunai ? 'Bank → Tunai' : 'Tunai → Bank'})</strong> terlebih dahulu sebelum melakukan pengeluaran.`
    });
  }

  const res = await api(
    {
      action: 'submitPengeluaran',
      id_admin: SESSION.id_admin,
      id_cc: idCC,
      rt,
      metode,
      nominal,
      keterangan,
      ref_type,
      ref_id,
      foto_base64: await fileToBase64(document.getElementById('exFoto').files[0])
    },
    'Menyimpan Pengeluaran...',
    'Mengompres nota & mencatat kas keluar.',
    true
  );

  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH) {
      if (ccObj) ccObj.saldo = Math.max(0, saldoCC - nominal);
      // Ikut kurangi posisiKas lokal agar sinkron sebelum loadDashboard() selesai
      if (DASH.posisiKas) {
        const key = isTunai ? 'cash' : 'transfer';
        if (DASH.posisiKas[key]) {
          DASH.posisiKas[key].saldo = Math.max(0, Number(DASH.posisiKas[key].saldo || 0) - nominal);
        }
      }
      if (!Array.isArray(DASH.trxHistory)) DASH.trxHistory = [];
      DASH.trxHistory.unshift({
        ID_Transaksi: res.id || `TMP-${Date.now()}`,
        Tanggal: new Date().toISOString().slice(0, 10),
        ID_CC: idCC,
        RT: rt,
        Tipe: 'KELUAR',
        Mode_Ref: 'PENGELUARAN',
        Metode: metode,
        Nominal_Rp: nominal,
        Status_Verif: 'APPROVED',
        Keterangan: keterangan,
        Ref_Type: ref_type,
        Ref_ID: ref_id
      });
      syncOptimisticUI(false);
    }
    e.target.reset();
    if (typeof syncExRefOptions === 'function') syncExRefOptions();
    loadDashboard();
  }
}

function syncMeterAwal() {
  const id = getSplitBlok('mBlokL', 'mBlokN'); if (!id) return;
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  if (b && document.getElementById('mAwal')) document.getElementById('mAwal').value = b.meter_akhir || 0;
}

async function handleInputMeter(e) {
  e.preventDefault();
  const id = getSplitBlok('mBlokL', 'mBlokN');
  if (!id) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  const meter_awal = Number(document.getElementById('mAwal').value) || 0;
  const meter_akhir = Number(document.getElementById('mAkhir').value) || 0;
  const kondisi = document.getElementById('mKondisi').value;

  const res = await api(
    { action: 'inputMeteran', id_admin: SESSION.id_admin, id_rumah: id, rt: b ? b.rt : 'RW 28', meter_awal, meter_akhir, kondisi, foto_base64: await fileToBase64(document.getElementById('mFoto').files[0]) },
    'Menyimpan Meteran...',
    'Menghitung tagihan.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (b) b.meter_akhir = meter_akhir;
    if (DASH && Array.isArray(DASH.meterList)) {
      DASH.meterList.unshift({
        ID_Meter: res.id || `TMP-${Date.now()}`,
        ID_Rumah: id,
        RT: b ? b.rt : 'RW 28',
        Meter_Awal: meter_awal,
        Meter_Akhir: meter_akhir,
        Pemakaian_M3: Math.max(0, meter_akhir - meter_awal),
        Tagihan_Rp: res.tagihan || 0,
        Status_Bayar: 'BELUM',
        Kondisi_Meter: kondisi
      });
      syncOptimisticUI(false);
    }
    e.target.reset();
    loadDashboard();
  }
}

async function handleStatusHipam(e) {
  e.preventDefault();
  const id = getSplitBlok('shBlokL', 'shBlokN');
  if (!id) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const res = await api({ action: 'updateStatusHipam', id_admin: SESSION.id_admin, id_rumah: id, status_hipam: document.getElementById('shStatus').value }, 'Memperbarui Status HIPAM...', 'Mohon tunggu sebentar.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); loadDashboard(); }
}

async function approveWarga(id_tiket, status, edited_data = null) {
  const payload = { action: 'approveUpdateWarga', id_admin: SESSION.id_admin, id_tiket, status };
  if (edited_data) payload.edited_data = edited_data;
  const r = await api(payload, status === 'APPROVED' ? 'Menyetujui Data Warga...' : 'Menolak Perubahan...', 'Memperbarui database penghuni.', true);
  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH && Array.isArray(DASH.tiketList)) {
      DASH.tiketList = DASH.tiketList.map(x => x.ID_Tiket === id_tiket ? { ...x, Status: status } : x);
      syncOptimisticUI(false);
    }
    loadDashboard();
  }
}

async function promptUpdateTiket(id_tiket) {
  const { value: form } = await Swal.fire({ title: 'Update Status Tiket', html: `<select id="swSt" class="form-select mb-2"><option>PROSES</option><option>SELESAI</option><option>DITOLAK</option></select><input id="swNo" class="form-control mb-2" placeholder="No. Surat (opsional)"/><input id="swCat" class="form-control" placeholder="Catatan pengurus"/>`, preConfirm: () => ({ status: document.getElementById('swSt').value, no_surat: document.getElementById('swNo').value, catatan: document.getElementById('swCat').value }) });
  if (!form) return;
  const r = await api({ action: 'updateTiket', id_tiket, ...form }, 'Memperbarui Tiket...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) {
    if (DASH && Array.isArray(DASH.tiketList)) {
      DASH.tiketList = DASH.tiketList.map(x => x.ID_Tiket === id_tiket ? { ...x, Status: form.status, No_Surat: form.no_surat || x.No_Surat, Catatan_Pengurus: form.catatan || x.Catatan_Pengurus } : x);
      syncOptimisticUI(false);
    }
    loadDashboard();
  }
}

async function handleSubmitProject(e) {
  e.preventDefault();
  const docs = Array.from(document.querySelectorAll('.pr-doc-chk:checked')).map(c => c.value);
  const spOn = Boolean(document.getElementById('prSponsorToggle')?.checked);
  if (spOn && !docs.includes('PROPOSAL_SPONSOR')) docs.push('PROPOSAL_SPONSOR');
  const packages = [];
  if (spOn) for (let i = 1; i <= 4; i++) {
    const nama = (document.getElementById(`pkt${i}Nama`)?.value || '').trim();
    if (nama) packages.push({ nama, nominal: (document.getElementById(`pkt${i}Nom`)?.value || '').trim(), benefit: (document.getElementById(`pkt${i}Ben`)?.value || '').trim() });
  }
  const nama = document.getElementById('prNama').value;
  const rt_scope = document.getElementById('prScope').value;
  const est_anggaran = document.getElementById('prEst').value;
  const pic = document.getElementById('prPic').value;
  const tgl_mulai = document.getElementById('prMulai')?.value || '';
  const tgl_selesai = document.getElementById('prSelesai')?.value || '';
  const keterangan = document.getElementById('prKet')?.value || '';

  const res = await api(
    { action: 'submitProject', id_admin: SESSION.id_admin, nama, rt_scope, est_anggaran, pic, tgl_mulai, tgl_selesai, keterangan, dokumen_wajib: docs.join(','), sponsor_config: JSON.stringify({ enabled: spOn, packages, catatan: (document.getElementById('pktCatatan')?.value || '').trim() }) },
    'Menyimpan Project...',
    'Menyimpan detail, dokumen wajib & sponsorship.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH && Array.isArray(DASH.projectList)) {
      DASH.projectList.unshift({
        ID_Project: res.id_project || res.id || `TMP-${Date.now()}`,
        Nama_Project: nama,
        RT_Scope: rt_scope,
        Estimasi_Anggaran: Number(est_anggaran) || 0,
        PIC: pic,
        Tgl_Mulai: tgl_mulai,
        Tgl_Selesai: tgl_selesai,
        Keterangan: keterangan,
        Status: 'PENDING_RT'
      });
      syncOptimisticUI(false);
    }
    e.target.reset();
    toggleSponsorConfigBox();
    loadDashboard();
  }
}

async function handleSubmitSPS(e) {
  e.preventDefault();
  const id_project = document.getElementById('spsPrj').value;
  const nama_donatur = document.getElementById('spsDonatur').value;
  const nama_barang = document.getElementById('spsBarang').value;
  const qty = document.getElementById('spsQty').value;
  const satuan = document.getElementById('spsSatuan').value;
  const est_nilai_rp = document.getElementById('spsNilai').value;
  const id_lkb_ref = document.getElementById('spsLkbRef').value;

  const res = await api(
    { action: 'submitSPS', id_admin: SESSION.id_admin, id_project, nama_donatur, nama_barang, qty, satuan, est_nilai_rp, id_lkb_ref, foto_base64: await fileToBase64(document.getElementById('spsFoto').files[0]) },
    'Menyimpan Sumbangan (SPS)...',
    'Mengompres bukti & menyimpan data.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); loadDashboard(); }
}

function addTarifCCRow(id_cc = '', nama_cc = '', nominal_rp = '') {
  const wrap = document.getElementById('tarifCCRows');
  if (!wrap) return;
  const row = document.createElement('div');
  row.className = 'row g-2 align-items-center tarif-cc-row';
  row.innerHTML = `
    <div class="col-4 col-md-3">
      <input type="text" class="form-control form-control-sm text-uppercase cc-id" placeholder="ID CC (misal: CC-KEAMANAN)" value="${id_cc}" required />
    </div>
    <div class="col-4 col-md-4">
      <input type="text" class="form-control form-control-sm cc-nama" placeholder="Nama CC" value="${nama_cc}" required />
    </div>
    <div class="col-3 col-md-4">
      <input type="number" class="form-control form-control-sm cc-nom" placeholder="Nominal (Rp)" min="0" value="${nominal_rp}" oninput="recalcTarifTotal()" required />
    </div>
    <div class="col-1 text-end">
      <button type="button" class="btn btn-sm btn-outline-danger" onclick="this.closest('.tarif-cc-row').remove(); recalcTarifTotal();">
        <i class="bi bi-trash"></i>
      </button>
    </div>
  `;
  wrap.appendChild(row);
  recalcTarifTotal();
}

function recalcTarifTotal() {
  const total = Array.from(document.querySelectorAll('.tarif-cc-row .cc-nom'))
    .reduce((sum, el) => sum + (Number(el.value) || 0), 0);
  const trNom = document.getElementById('trNominal');
  if (trNom) trNom.value = total;
}

function renderCCControls() {
  const ccList = DASH?.saldoCC || [];
  // 1. Render Card Active / Inactive CC
  const wrapToggle = document.getElementById('listToggleCC');
  if (wrapToggle) {
    wrapToggle.innerHTML = ccList.map(c => {
      const id = c.id_cc || c.ID_CC;
      const nama = c.nama_cc || c.Nama_CC || id;
      const st = String(c.status || c.Status || 'AKTIF').toUpperCase();
      const isAktif = st === 'AKTIF';
      return `
        <div class="col-12 col-md-4">
          <div class="p-2 border rounded-3 d-flex justify-content-between align-items-center ${isAktif ? 'bg-light' : 'bg-secondary-subtle opacity-75'}">
            <div>
              <div class="fw-bold small">${id}</div>
              <div class="text-muted" style="font-size:11px;">${nama} • ${rp(c.saldo || 0)}</div>
            </div>
            <button type="button" class="btn btn-sm ${isAktif ? 'btn-success' : 'btn-secondary'} rounded-pill"
              onclick="handleToggleCC('${id}', '${isAktif ? 'NONAKTIF' : 'AKTIF'}')">
              ${isAktif ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // 2. Isi dropdown Mutasi CC
  const opts = ccList.map(c => {
    const id = c.id_cc || c.ID_CC;
    return `<option value="${id}">${id} (${rp(c.saldo || 0)})</option>`;
  }).join('');
  const fromEl = document.getElementById('mutFromCC');
  const toEl = document.getElementById('mutToCC');
  if (fromEl) fromEl.innerHTML = `<option value="">-- Pilih CC Asal --</option>${opts}`;
  if (toEl) toEl.innerHTML = `<option value="">-- Pilih CC Tujuan --</option>${opts}`;

  // 3. Inisialisasi baris awal Tarif RT jika kosong
  const rowsWrap = document.getElementById('tarifCCRows');
  if (rowsWrap && rowsWrap.children.length === 0) {
    ccList.filter(c => String(c.status || c.Status || 'AKTIF').toUpperCase() === 'AKTIF').forEach(c => {
      addTarifCCRow(c.id_cc || c.ID_CC, c.nama_cc || c.Nama_CC || '', c.nominal_rp || c.Nominal_Rp || 0);
    });
  }
}

async function handleUpdateTarif(e) {
  e.preventDefault();
  const cc_items = Array.from(document.querySelectorAll('.tarif-cc-row')).map(row => ({
    id_cc: row.querySelector('.cc-id')?.value?.trim().toUpperCase(),
    nama_cc: row.querySelector('.cc-nama')?.value?.trim(),
    nominal_rp: Number(row.querySelector('.cc-nom')?.value || 0)
  })).filter(x => x.id_cc);

  const nominal_rp = Number(document.getElementById('trNominal').value || 0);
  const res = await api(
    {
      action: 'updateMasterTarif',
      id_admin: SESSION.id_admin,
      nominal_rp,
      berlaku_mulai: document.getElementById('trMulai').value,
      keterangan: document.getElementById('trKet').value,
      cc_items
    },
    'Memperbarui Tarif RT & Cost Center...',
    'Menyimpan alokasi per CC.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { loadDashboard(); }
}

async function handleToggleCC(id_cc, status) {
  const res = await api(
    { action: 'toggleStatusCC', id_admin: SESSION.id_admin, id_cc, status },
    'Memperbarui Status CC...',
    `${id_cc} -> ${status}`,
    true
  );
  toast(res.ok ? 'success' : 'error', res.msg);
  if (res.ok) {
    if (DASH && Array.isArray(DASH.saldoCC)) {
      const target = DASH.saldoCC.find(c => String(c.id_cc || c.ID_CC).toUpperCase() === String(id_cc).toUpperCase());
      if (target) { target.status = status; target.Status = status; }
      syncOptimisticUI(false);
    }
    renderCCControls();
    loadDashboard();
  }
}

async function handleMutasiCC(e) {
  e.preventDefault();
  const from_cc = document.getElementById('mutFromCC').value;
  const to_cc = document.getElementById('mutToCC').value;
  const nominal = Number(document.getElementById('mutNominal').value || 0);
  const keterangan = document.getElementById('mutKet').value;

  const fromObj = (DASH?.saldoCC || []).find(c => String(c.id_cc || c.ID_CC).toUpperCase() === from_cc.toUpperCase());
  const saldoAsal = Number(fromObj?.saldo || 0);
  if (from_cc === to_cc) return Swal.fire('Tidak Valid', 'CC Asal dan CC Tujuan tidak boleh sama.', 'warning');
  if (nominal <= 0) return Swal.fire('Nominal Salah', 'Masukkan nominal lebih dari Rp 0.', 'warning');
  if (nominal > saldoAsal) {
    return Swal.fire('Saldo Tidak Cukup', `Saldo ${from_cc} saat ini hanya ${rp(saldoAsal)}.`, 'error');
  }

  const res = await api(
    { action: 'mutasiKasCC', id_admin: SESSION.id_admin, from_cc, to_cc, nominal, keterangan },
    'Memproses Mutasi Antar CC...',
    `Memindahkan ${rp(nominal)} dari ${from_cc} ke ${to_cc}.`,
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH && Array.isArray(DASH.saldoCC)) {
      if (fromObj) fromObj.saldo = saldoAsal - nominal;
      const toObj = DASH.saldoCC.find(c => String(c.id_cc || c.ID_CC).toUpperCase() === to_cc.toUpperCase());
      if (toObj) toObj.saldo = Number(toObj.saldo || 0) + nominal;
      syncOptimisticUI(false);
    }
    e.target.reset();
    renderCCControls();
    loadDashboard();
  }
}

async function handleUpdateTarifHipam(e) {
  e.preventDefault();
  const res = await api({
    action: 'updateMasterTarifHipam',
    id_admin: SESSION.id_admin,
    biaya_beban_rp: document.getElementById('thBeban').value,
    tarif_per_m3_rp: document.getElementById('thPerM3').value,
    tiers: ADMIN_HIPAM_TIERS,
    berlaku_mulai: document.getElementById('thMulai').value,
    keterangan: document.getElementById('thKet').value
  }, 'Memperbarui Tarif HIPAM...', 'Menyimpan skema tier bertingkat.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); loadDashboard(); }
}

async function handleSubmitPengumuman(e) {
  e.preventDefault();
  const judul = document.getElementById('pgJudul').value;
  const kategori = document.getElementById('pgKat').value;
  const berlaku_sampai = document.getElementById('pgSampai').value;
  const isi = document.getElementById('pgIsi').value;

  const res = await api(
    { action: 'submitPengumuman', id_admin: SESSION.id_admin, judul, kategori, berlaku_sampai, isi, foto_base64: await fileToBase64(document.getElementById('pgFoto')?.files?.[0]) },
    'Mempublikasikan Pengumuman...',
    'Menyimpan ke papan pengumuman warga.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    if (DASH && Array.isArray(DASH.pengumumanList)) {
      DASH.pengumumanList.unshift({
        Judul: judul,
        Kategori: kategori,
        Berlaku_Sampai: berlaku_sampai,
        Isi: isi,
        Tanggal: new Date().toISOString().slice(0, 10)
      });
      syncOptimisticUI(false);
    }
    e.target.reset();
    loadDashboard();
  }
}

let _spMeta = { rt: 'RT 20', nama_rw: '-', nomor_surat_preview: '' };

function bindSuratLivePreview() {
  document.querySelectorAll('.sp-live').forEach(el => {
    el.oninput = renderSuratLivePreview;
    el.onchange = renderSuratLivePreview;
  });
}

function renderSuratLivePreview() {
  const g = (id) => document.getElementById(id)?.value || '-';
  document.getElementById('pvJenis').textContent = g('spJenis').toUpperCase();
  document.getElementById('pvJenis2').textContent = g('spJenis');
  document.getElementById('pvPerihal').textContent = g('spJenis');
  document.getElementById('pvTujuan').textContent = g('spTujuan');
  document.getElementById('pvAlamatTujuan').textContent = g('spAlamatTujuan');
  document.getElementById('pvLampiran').textContent = g('spLampiran');
  document.getElementById('pvNama').textContent = g('spNamaWarga');
  document.getElementById('pvNamaTtd').textContent = g('spNamaWarga');
  document.getElementById('pvNik').textContent = g('spNik');
  document.getElementById('pvAlamat').textContent = g('spAlamat');
  document.getElementById('pvKeperluan').textContent = g('spKeperluan');
  document.getElementById('pvKetuaRT').textContent = g('spKetuaRT');
  document.getElementById('pvNomor').textContent = _spMeta.nomor_surat_preview || '(Otomatis saat Approve)';
  document.getElementById('pvRtScope').textContent = `Ketua ${_spMeta.rt}`;
  document.getElementById('pvNamaRW').textContent = _spMeta.nama_rw || '-';
  document.getElementById('pvTgl').textContent = `Purwosari, ${new Date().toLocaleDateString('id-ID')}`;

  const lvl = document.getElementById('spLevel')?.value || 'RT_DAN_RW';
  const kopEl = document.getElementById('pvKopUtama');
  if (kopEl) {
    const rtNum = String(_spMeta?.rt || '').replace(/\D/g, '').padStart(2, '0');
    kopEl.textContent = lvl === 'RT_ONLY'
      ? `PENGURUS RUKUN TETANGGA ${rtNum} (RT${rtNum})`
      : 'PENGURUS RUKUN WARGA (RW) 28';
  }

  document.getElementById('pvColRW').style.opacity = lvl === 'RT_ONLY' ? '0.25' : '1';

  const pembukaEl = document.getElementById('pvPembuka');
  if (pembukaEl) {
    const pengurusTeks = lvl === 'RT_ONLY'
      ? `Pengurus ${_spMeta.rt}`
      : `Pengurus ${_spMeta.rt} dan RW 28`;
    pembukaEl.textContent = `Yang bertanda tangan di bawah ini, ${pengurusTeks} Perumahan Grand Kencana Purwosari, menerangkan bahwa warga kami dengan identitas berikut ini benar berdomisili di wilayah kami:`;
  }
}

async function openSuratPreviewModal(idTiket, stage = 'SEKRETARIS') {
  const res = await api({ action: 'getSuratPreviewData', id_admin: SESSION.id_admin, id_tiket: idTiket }, 'Memuat Preview Surat...', 'Mengambil data tiket & template.');
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');

  const d = res.data;
  _spMeta = { rt: d.rt, nama_rw: d.nama_rw, nomor_surat_preview: d.nomor_surat_preview };

  document.getElementById('spIdTiket').value = idTiket;
  document.getElementById('spStage').value = stage;
  document.getElementById('spJenis').value = d.jenis_surat || '';
  document.getElementById('spTujuan').value = d.tujuan_surat || '';
  document.getElementById('spAlamatTujuan').value = d.alamat_tujuan || '';
  document.getElementById('spLampiran').value = d.lampiran || '';
  document.getElementById('spNamaWarga').value = d.nama_warga || '';
  document.getElementById('spNik').value = d.nik || '';
  document.getElementById('spAlamat').value = d.alamat || '';
  document.getElementById('spKeperluan').value = d.keperluan || '';
  document.getElementById('spKetuaRT').value = d.nama_ketua_rt || '';
  document.getElementById('spLevel').value = d.level_approval || 'RT_DAN_RW';

  const isApproveStage = (stage === 'RT' || stage === 'RW');
  document.getElementById('spWrapLevel').classList.toggle('d-none', isApproveStage);
  document.getElementById('spWrapCatatan').classList.toggle('d-none', !isApproveStage);

  const dlWrap = document.getElementById('spDownloadWrap');
  dlWrap.innerHTML = res.link_pdf
    ? `<a href="${res.link_pdf}" target="_blank" class="btn btn-outline-success btn-sm"><i class="bi bi-download me-1"></i>Download Surat (PDF/Doc)</a>`
    : `<span class="badge bg-secondary">${res.status}</span>`;

  const actWrap = document.getElementById('spActionButtons');
  if (stage === 'SEKRETARIS') {
    actWrap.innerHTML = `
      <button type="button" class="btn btn-outline-primary btn-sm" onclick="submitDraftSurat(false)">Simpan Draft</button>
      <button type="button" class="btn btn-primary btn-sm" onclick="submitDraftSurat(true)">Simpan & Ajukan Approval</button>`;
  } else if (stage === 'RT' || stage === 'RW') {
    actWrap.innerHTML = `
      <button type="button" class="btn btn-danger btn-sm" onclick="submitApproveSurat('${stage}', 'REJECTED')">Tolak</button>
      <button type="button" class="btn btn-success btn-sm" onclick="submitApproveSurat('${stage}', 'APPROVED')">Setujui (${stage})</button>`;
  } else {
    actWrap.innerHTML = '';
  }

  bindSuratLivePreview();
  renderSuratLivePreview();
  new bootstrap.Modal(document.getElementById('modalSuratPreview')).show();
}

function collectSuratDraftPayload() {
  return {
    id_tiket: document.getElementById('spIdTiket')?.value || '',
    jenis_surat: document.getElementById('spJenis')?.value || '',
    tujuan_surat: document.getElementById('spTujuan')?.value || '',
    alamat_tujuan: document.getElementById('spAlamatTujuan')?.value || '',
    lampiran: document.getElementById('spLampiran')?.value || '-',
    nama_warga: document.getElementById('spNamaWarga')?.value || '',
    nik: document.getElementById('spNik')?.value || '',
    alamat: document.getElementById('spAlamat')?.value || '',
    keperluan: document.getElementById('spKeperluan')?.value || '',
    nama_ketua_rt: document.getElementById('spKetuaRT')?.value || '',
    level_approval: document.getElementById('spLevel')?.value || 'RT_DAN_RW'
  };
}

async function submitDraftSurat(ajukanApproval) {
  const payload = {
    action: 'simpanDraftSuratSekretaris',
    id_admin: SESSION.id_admin,
    ajukan_approval: ajukanApproval,
    ...collectSuratDraftPayload()
  };
  const res = await api(payload, ajukanApproval ? 'Mengajukan Approval...' : 'Menyimpan Draft...', 'Menyimpan perubahan ke server.');
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    bootstrap.Modal.getInstance(document.getElementById('modalSuratPreview'))?.hide();
    loadDashboard();
  }
}

async function submitApproveSurat(stage, decision) {
  const payload = {
    action: 'approveSuratTiket',
    id_admin: SESSION.id_admin,
    id_tiket: document.getElementById('spIdTiket').value,
    stage,
    decision,
    catatan: document.getElementById('spCatatan').value,
    edited_draft: collectSuratDraftPayload()
  };
  const res = await api(payload, decision === 'APPROVED' ? 'Memproses Approval & Generate Surat...' : 'Menolak Tiket...', 'Mohon tunggu sebentar.');
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    bootstrap.Modal.getInstance(document.getElementById('modalSuratPreview'))?.hide();
    loadDashboard();
  }
}

document.getElementById('tJenis')?.addEventListener('change', (e) => {
  const isSurat = String(e.target.value || '').toUpperCase() === 'SURAT';
  const wrap = document.getElementById('wrapSuratWargaFields');
  if (wrap) wrap.classList.toggle('d-none', !isSurat);
  if (isSurat && !document.getElementById('tNamaPemohon').value) {
    document.getElementById('tNamaPemohon').value = SESSION.nama || '';
  }
});

function handleChangeStatusRumah() {
  const statusEl = document.getElementById('pmStatusRumah');
  if (!statusEl) return;

  const status = statusEl.value;
  const needPenghuni = (status === 'KONTRAK' || status === 'DIHUNI_KELUARGA');

  // Update badge & teks info di Card 2
  const badge = document.getElementById('badgeStatusHunian');
  const label = document.getElementById('labelStatusPenghuni');
  if (badge) badge.textContent = status;

  const labelMap = {
    DIHUNI_PEMILIK: 'Dihuni Pemilik',
    KONTRAK: 'Dikontrakkan',
    KOSONG: 'Kosong',
    SINGGAH: 'Singgah',
    DIHUNI_KELUARGA: 'Dihuni Keluarga (Beda Nama)'
  };
  if (label) label.textContent = 'Status Hunian: ' + (labelMap[status] || status);

  // Tampilkan/sembunyikan form penghuni & tombol editnya
  const wrapForm = document.getElementById('wrapFormPenghuni');
  const wrapPenanggung = document.getElementById('wrapPenanggung');
  const btnEditPg = document.getElementById('btnEditPenghuni');

  if (wrapForm) wrapForm.classList.toggle('hidden', !needPenghuni);
  if (wrapPenanggung) wrapPenanggung.classList.toggle('hidden', !needPenghuni);
  if (btnEditPg) btnEditPg.classList.toggle('hidden', !needPenghuni);
}