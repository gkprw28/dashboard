/**
 * FRONTEND APP — GRAND KENCANA T1 (RW 28)
 * Versi: v16.8 (Full Base + UX Warga: Credit ByU, WA Pre-filled, Mutasi Kas Masked, Project RW, Jadwal Komplek, Multi-Bulan, Preview Bukti, Stepper, Badge Dot, Share WA) (Kontak Penting dari Pengaturan_Admin) (Universal Embedded Preview + 5 Fitur Warga: Rek/QRIS Copy, Kwitansi Digital, Kontak WA, Filter Riwayat, Banner Pending)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';

// ==================== KONFIGURASI REKENING & KONTAK (EDIT SESUAI DATA ASLI RW 28) ====================
const REKENING_TUJUAN = {
  IURAN_RT: {
    bank: 'BCA',
    no_rek: '1234567890',
    atas_nama: 'Kas RT/RW 28 Grand Kencana',
    qris_url: '' // Isi URL gambar QRIS jika ada (link Drive/HTTPS)
  },
  HIPAM: {
    bank: 'BRI',
    no_rek: '0987654321',
    atas_nama: 'Pengelola HIPAM RW 28',
    qris_url: ''
  },
  DEFAULT: {
    bank: 'BCA',
    no_rek: '1234567890',
    atas_nama: 'Kas RT/RW 28 Grand Kencana',
    qris_url: ''
  }
};

const KONTAK_PENTING = [
  { nama: 'Ketua RW 28', role: 'Pengurus RW', wa: '6281200000001', icon: 'bi-person-badge-fill', color: 'primary' },
  { nama: 'Bendahara RW', role: 'Iuran & Kas', wa: '6281200000002', icon: 'bi-wallet2', color: 'success' },
  { nama: 'Petugas HIPAM', role: 'Air & Meteran', wa: '6281200000003', icon: 'bi-droplet-fill', color: 'info' },
  { nama: 'Pos Keamanan', role: 'Darurat / Satpam 24 Jam', wa: '6281200000004', icon: 'bi-shield-check', color: 'danger' }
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

function getStoredSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function saveSession(obj) { SESSION = obj; localStorage.setItem(SESSION_KEY, JSON.stringify(obj)); }
function clearSession() { SESSION = null; localStorage.removeItem(SESSION_KEY); }
function rp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }
function fmtTgl(val) {
  if (!val) return '-';
  const bulan = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const s = String(val).trim();

  // Jika format string dari backend: "2026-12-27 14:06:12" atau "2026-12-27"
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (m && !s.endsWith('Z')) {
    const tgl = `${m[3]} ${bulan[Number(m[2]) - 1] || m[2]} ${m[1]}`;
    return (m[4] && m[5]) ? `${tgl} • ${m[4]}:${m[5]} WIB` : tgl;
  }

  // Jika format ISO UTC dari Google Sheets: "2026-12-27T08:00:00.000Z"
  const d = new Date(val);
  if (!isNaN(d.getTime())) {
    const tgl = `${String(d.getDate()).padStart(2, '0')} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
    const jam = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${tgl} • ${jam} WIB`;
  }
  return s;
}
function showEl(id, show) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); }
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function setHtml(id, val) { const el = document.getElementById(id); if (el) el.innerHTML = val; }
function toast(icon, title) { Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false }); }

// ==================== COPY TEXT HELPER ====================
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

// ==================== UNIVERSAL EMBEDDED IMAGE HELPER ====================
function toEmbedImgUrl(url) {
  if (!url) return '';
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1000`;
  }
  return url;
}

function renderEmbedBlock(url, label = 'Buka Lampiran di Tab Baru', btnClass = 'btn-primary') {
  if (!url) return '<div class="text-muted small">Tidak ada lampiran.</div>';
  const imgUrl = toEmbedImgUrl(url);
  return `
    <div class="mb-2">
      <img src="${imgUrl}" class="embed-img-preview mb-2" alt="Lampiran" onerror="this.style.display='none'" />
      <div><a href="${url}" target="_blank" rel="noopener" class="btn btn-sm ${btnClass} rounded-pill"><i class="bi bi-box-arrow-up-right me-1"></i>${label}</a></div>
    </div>
  `;
}

function renderEmbedThumb(url, label = 'Lihat Dokumen') {
  if (!url) return '<span class="small text-muted">Belum ada dokumen</span>';
  const imgUrl = toEmbedImgUrl(url);
  return `
    <div>
      <img src="${imgUrl}" class="doc-thumb mb-1" alt="${label}" onerror="this.style.display='none'" />
      <div><a href="${url}" target="_blank" rel="noopener" class="small"><i class="bi bi-box-arrow-up-right me-1"></i>${label}</a></div>
    </div>
  `;
}

// ==================== FIX BOOTSTRAP aria-hidden WARNING ====================
document.addEventListener('hide.bs.modal', () => {
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
});

// ==================== GLOBAL LOADER (SPINNER + PROGRESS BAR) ====================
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

// ==================== AUTO FORM FOCUS BLUR (SPOTLIGHT) ====================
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

// ==================== MASKING BLOK WARGA TUNGGAL (X-##) ====================
function maskBlokInput(el, nextId) {
  let raw = el.value.toUpperCase();
  let letter = raw.replace(/[^A-I]/g, '').slice(0, 1);
  let nums = raw.replace(/[^0-9]/g, '').slice(0, 2);
  el.value = (letter && nums.length > 0) ? `${letter}-${nums}` : letter;
  if (letter && nums.length === 2 && nextId) {
    const nxt = document.getElementById(nextId);
    if (nxt) nxt.focus();
  }
}

// ==================== SPLIT BLOK INPUT (A-I + 2 DIGIT - FORM ADMIN) ====================
function handleBlokLetterInput(el, nextId) {
  el.value = el.value.toUpperCase().replace(/[^A-I]/g, '').slice(0, 1);
  if (el.value.length === 1 && nextId) {
    const nxt = document.getElementById(nextId);
    if (nxt) nxt.focus();
  }
}
function handleBlokNumInput(el, nextId) {
  el.value = el.value.replace(/\D/g, '').slice(0, 2);
  if (el.value.length === 2 && nextId) {
    const nxt = document.getElementById(nextId);
    if (nxt) nxt.focus();
  }
}
function handleBlokNumKeydown(e, prevId) {
  if (e.key === 'Backspace' && e.target.value === '' && prevId) {
    const prv = document.getElementById(prevId);
    if (prv) prv.focus();
  }
}
function getSplitBlok(letterId, numId) {
  const l = (document.getElementById(letterId)?.value || '').trim().toUpperCase();
  const n = (document.getElementById(numId)?.value || '').trim();
  if (!/^[A-I]$/.test(l) || !/^\d{2}$/.test(n)) return '';
  return `${l}-${n}`;
}

// ==================== PASSWORD TANGGAL LAHIR (DD-MM-YYYY MASK) ====================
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

// ==================== API HELPER ====================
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

// ==================== AUTO COMPRESS GAMBAR KE BASE64 ====================
function fileToBase64(file, maxWidth = 1280, maxHeight = 1280, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type || !file.type.startsWith('image/')) {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      return r.readAsDataURL(file);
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
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < ev.target.result.length ? compressed : ev.target.result);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ==================== NAVIGASI WARGA (HERO BOTTOM NAVBAR) ====================
function switchWargaPage(page) {
  const map = {
    home: 'wPageHome',
    riwayat: 'wPageRiwayat',
    bayar: 'wPageBayar',
    tiket: 'wPageTiket',
    profil: 'wPageProfil'
  };
  document.querySelectorAll('.w-page').forEach(el => el.classList.add('hidden'));
  const target = document.getElementById(map[page] || 'wPageHome');
  if (target) target.classList.remove('hidden');

  document.querySelectorAll('.hero-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-page') === page);
  });

  if (page === 'profil') loadMyProfile();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('DOMContentLoaded', async () => {
  const ym = new Date().toISOString().slice(0, 7);
  ['bPeriode', 'tnPeriode'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ym; });
  const pgSampai = document.getElementById('pgSampai');
  if (pgSampai) {
    const d = new Date(); d.setDate(d.getDate() + 7);
    pgSampai.value = d.toISOString().slice(0, 10);
  }
  document.body.classList.toggle('mode-admin', IS_ADMIN_URL);
  setText('topbarSubtitle', IS_ADMIN_URL ? 'Panel Pengurus & Admin RW 28' : 'Portal Digital Warga RW 28 • Purwosari');

  try {
    const res = await api({ action: 'getBlokList' }, '', '', false);
    if (res.ok) BLOK_LIST = res.list || [];
  } catch (e) {}

  SESSION = getStoredSession();
  SESSION ? enterApp() : showLoginScreen();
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
  const div  = String(SESSION?.divisi || '').toUpperCase();
  return {
    isSuper: role === 'SUPERADMIN',
    isHipam: div === 'HIPAM' || role === 'ADMIN_HIPAM',
    isBend: div === 'BENDAHARA',
    isSek: div === 'SEKRETARIS',
    isRT: role.startsWith('ADMIN_RT')
  };
}

function applyAdminRBAC() {
  const f = getAdminRoleFlags();
  showEl('navAApproval', f.isSuper || f.isHipam || f.isBend || f.isRT);
  showEl('boxBayarTunai', f.isSuper || f.isBend);
  showEl('navAKas', f.isSuper || f.isBend);
  showEl('navAHipam', f.isSuper || f.isHipam);
  showEl('navATiket', f.isSuper || f.isSek || f.isRT || f.isBend);
  showEl('navAProject', f.isSuper || f.isBend || f.isRT);
  showEl('navARekap', f.isSuper || f.isBend || f.isRT);
  showEl('navAPengaturan', f.isSuper || f.isBend || f.isHipam || f.isSek || f.isRT);
  showEl('boxTarifRT', f.isSuper || f.isBend);
  showEl('boxTarifHipam', f.isSuper || f.isHipam);
  showEl('boxPengumuman', f.isSuper || f.isSek || f.isRT);
}

// ==================== BADGE NOTIFIKASI OTOMATIS PER ROLE ====================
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
  const pendingTrxList = DASH.pendingTrx || [];
  let approvalCount = 0;
  if (f.isSuper || f.isBend || f.isRT) approvalCount = pendingTrxList.length;
  else if (f.isHipam) approvalCount = pendingTrxList.filter(t => String(t.Mode_Ref || '').toUpperCase() === 'HIPAM').length;
  setTabBadge('navAApproval', approvalCount, 'bg-danger');

  const tiketList = DASH.tiketList || [];
  const needReviewTiket = tiketList.filter(k => {
    const st = String(k.Status || '').toUpperCase();
    const jn = String(k.Jenis || '').toUpperCase();
    if (f.isSuper || f.isSek) return st === 'BARU' || st === 'PENDING_SEKRETARIS';
    if (f.isRT || f.isBend) return st === 'BARU' && jn !== 'UPDATE_DATA';
    return false;
  }).length;
  setTabBadge('navATiket', needReviewTiket, 'bg-warning text-dark');
  setText('aKpiPending', approvalCount);
}

function logout() { clearSession(); showLoginScreen(); }

async function handleLoginWarga(e) {
  e.preventDefault();
  const blok = (document.getElementById('wBlok')?.value || '').trim().toUpperCase();
  if (!/^[A-I]-\d{2}$/.test(blok)) return Swal.fire('Format Salah', 'Ketik blok A–I dan 2 digit angka (contoh: A-01).', 'warning');

  const rawDob = (document.getElementById('wDob')?.value || '').trim();
  const m = rawDob.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return Swal.fire('Format Salah', 'Masukkan tanggal lahir 8 digit (DD-MM-YYYY), contoh: 01012027.', 'warning');
  const dobIso = `${m[3]}-${m[2]}-${m[1]}`;

  const res = await api(
    { action: 'loginWarga', id_rumah: blok, tgl_lahir: dobIso, no_hp: document.getElementById('wHp')?.value || '' },
    'Memverifikasi Warga...',
    'Mengecek data blok & tanggal lahir.',
    true
  );
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function handleLoginAdmin(e) {
  e.preventDefault();
  const res = await api(
    { action: 'loginAdmin', username: document.getElementById('aUser')?.value || '', pin: document.getElementById('aPin')?.value || '', token: ADMIN_TOKEN },
    'Memverifikasi Pengurus...',
    'Mengecek username & PIN akses.',
    true
  );
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function loadDashboard() {
  const res = await api({ action: 'getDashboard', ...SESSION }, '', '', false);
  if (!res.ok) return toast('error', res.msg || 'Gagal memuat');
  DASH = res;
  SESSION.role === 'Warga' ? renderWargaDashboard() : renderAdminDashboard();
}

// ==================== DETAIL SALDO PER COST CENTER (CC) ====================
function openDetailSaldoCC() {
  const ccList = (DASH && DASH.saldoCC) ? DASH.saldoCC : [];
  if (!ccList.length) {
    return Swal.fire('Info', 'Data saldo per Cost Center belum tersedia.', 'info');
  }
  const totalSaldo = ccList.reduce((sum, c) => sum + Number(c.saldo || 0), 0);
  const rows = ccList.map(c => `
    <tr>
      <td class="text-start fw-semibold">${c.id_cc}</td>
      <td class="text-start">${c.nama || '-'}</td>
      <td class="text-end fw-bold ${Number(c.saldo || 0) < 0 ? 'text-danger' : 'text-success'}">${rp(c.saldo)}</td>
    </tr>
  `).join('');

  Swal.fire({
    title: 'Rincian Saldo per Cost Center',
    html: `
      <div class="table-responsive">
        <table class="table table-sm table-bordered align-middle mb-2">
          <thead class="table-light">
            <tr>
              <th>Kode</th>
              <th>Nama Pos</th>
              <th class="text-end">Saldo</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
          <tfoot class="table-light">
            <tr>
              <th colspan="2" class="text-start">Total Saldo RW</th>
              <th class="text-end text-primary">${rp(totalSaldo)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    `,
    confirmButtonText: 'Tutup',
    confirmButtonColor: '#0d6efd'
  });
}

// ==================== FITUR 1: INFO REKENING & QRIS DI MODAL BAYAR ====================
function renderInfoRekeningTujuan() {
  const modalBody = document.querySelector('#modalUploadBayar .modal-body');
  if (!modalBody) return;
  let box = document.getElementById('boxInfoRekening');
  if (!box) {
    box = document.createElement('div');
    box.id = 'boxInfoRekening';
    box.className = 'alert alert-primary border-0 rounded-3 p-3 mb-3 small';
    modalBody.insertBefore(box, modalBody.firstChild);
  }
  const j = document.getElementById('bJenis')?.value || 'IURAN_RT';
  const r = REKENING_TUJUAN[j] || REKENING_TUJUAN.DEFAULT;
  box.innerHTML = `
    <div class="d-flex justify-content-between align-items-start gap-2">
      <div>
        <div class="fw-bold mb-1"><i class="bi bi-bank me-1"></i>Tujuan Transfer (${j === 'HIPAM' ? 'HIPAM' : 'Iuran RT/RW'})</div>
        <div>Bank: <strong>${r.bank}</strong> • No. Rek: <strong id="rekNumText">${r.no_rek}</strong></div>
        <div class="text-muted">a.n. ${r.atas_nama}</div>
      </div>
      <button type="button" class="btn btn-sm btn-light border rounded-pill px-3 text-nowrap" onclick="copyText('${r.no_rek}', 'Nomor rekening disalin!')">
        <i class="bi bi-clipboard me-1"></i>Copy
      </button>
    </div>
    ${r.qris_url ? `<div class="mt-2 text-center"><img src="${toEmbedImgUrl(r.qris_url)}" class="img-fluid rounded border" style="max-height:180px;" alt="QRIS" onerror="this.style.display='none'" /></div>` : ''}
  `;
}

// ==================== FITUR 2: CETAK KWITANSI DIGITAL ====================
function cetakKwitansi(id) {
  const pool = [...(DASH?.pendingTrx || []), ...(DASH?.trxHistory || []), ...(DASH?.myTrx || [])];
  const t = pool.find(x => x.ID_Transaksi === id);
  if (!t) return;
  const w = window.open('', '_blank', 'width=720,height=600');
  if (!w) return Swal.fire('Info', 'Izinkan pop-up browser untuk mencetak kwitansi.', 'info');
  w.document.write(`
    <!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/><title>Kwitansi ${t.ID_Transaksi}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #1e293b; }
      .box { border: 2px solid #0d6efd; border-radius: 12px; padding: 24px; max-width: 640px; margin: 0 auto; position: relative; }
      .hdr { display: flex; justify-content: space-between; border-bottom: 2px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 16px; }
      .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 14px; }
      .amt { font-size: 22px; font-weight: 800; color: #198754; background: #ecfdf5; padding: 10px 14px; border-radius: 8px; text-align: center; margin: 16px 0; }
      .stamp { position: absolute; right: 28px; bottom: 28px; border: 3px solid #198754; color: #198754; font-weight: 800; padding: 6px 14px; border-radius: 8px; transform: rotate(-10deg); font-size: 18px; letter-spacing: 2px; opacity: 0.85; }
      @media print { .no-print { display: none; } }
    </style></head><body>
      <div class="box">
        <div class="hdr">
          <div><div style="font-size:18px;font-weight:800;color:#0d6efd;">GRAND KENCANA T1 — RW 28</div><div style="font-size:12px;color:#64748b;">Bukti Pembayaran Digital Resmi</div></div>
          <div style="text-align:right;font-size:12px;"><strong>${t.ID_Transaksi}</strong><br/>${fmtTgl(t.Tanggal)}</div>
        </div>
        <div class="row"><span>Blok / RT</span><strong>${t.ID_Rumah_Ref || '-'} (${t.RT || '-'})</strong></div>
        <div class="row"><span>Jenis Pembayaran</span><strong>${t.Mode_Ref || '-'}</strong></div>
        <div class="row"><span>Metode</span><strong>${t.Metode || '-'}</strong></div>
        <div class="row"><span>Keterangan</span><strong>${t.Keterangan || '-'}</strong></div>
        <div class="amt">${rp(t.Nominal_Rp)}</div>
        <div style="font-size:12px;color:#64748b;margin-top:20px;">Status: <strong>${t.Status_Verif}</strong> • Dicetak pada ${new Date().toLocaleString('id-ID')}</div>
        <div class="stamp">LUNAS</div>
      </div>
      <div class="no-print" style="text-align:center;margin-top:16px;">
        <button onclick="window.print()" style="padding:10px 24px;background:#0d6efd;color:#fff;border:none;border-radius:999px;font-weight:600;cursor:pointer;">Cetak / Simpan PDF</button>
      </div>
    </body></html>
  `);
  w.document.close();
}

// ==================== FITUR 3: DIREKTORI KONTAK PENTING (WA) ====================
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

  // Pisahkan Orchestrator (ByU) dari daftar kontak pengurus
  const orchestrator = listKontak.find(k =>
    String(k.role || '').toLowerCase().includes('orchestrator') ||
    String(k.nama || '').toLowerCase() === 'byu'
  );
  const kontakLain = listKontak.filter(k => k !== orchestrator);

  box.innerHTML = `
    <div class="card-app-header">
      <span class="fw-bold"><i class="bi bi-telephone-fill text-success me-2"></i>Kontak Penting & Darurat</span>
      <span class="small text-muted">Klik untuk WhatsApp</span>
    </div>
    <div class="card-app-body">
      <div class="row g-2">
        ${kontakLain.map(k => `
          <div class="col-12 col-sm-6 col-md-3">
            <a href="https://wa.me/${k.wa}" target="_blank" rel="noopener" class="text-decoration-none d-block p-2 rounded-3 border bg-light h-100">
              <div class="d-flex align-items-center gap-2">
                <div class="rounded-circle bg-${k.color}-subtle text-${k.color} d-flex align-items-center justify-content-center" style="width:36px;height:36px;flex-shrink:0;">
                  <i class="bi ${k.icon}"></i>
                </div>
                <div class="overflow-hidden" style="min-width:0;">
                  <div class="fw-bold text-dark small text-truncate">${k.nama}</div>
                  <div class="text-muted text-truncate" style="font-size:11px;">${k.role}</div>
                </div>
              </div>
            </a>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  // Card Kredit Orchestrator tersendiri di bawah Kontak Penting
  let creditBox = document.getElementById('boxCreditOrchestrator');
  if (orchestrator) {
    if (!creditBox) {
      creditBox = document.createElement('div');
      creditBox.id = 'boxCreditOrchestrator';
      creditBox.className = 'mt-3 mb-2';
      box.insertAdjacentElement('afterend', creditBox);
    }
    creditBox.innerHTML = `
      <a href="https://wa.me/${orchestrator.wa}" target="_blank" rel="noopener" class="text-decoration-none d-block">
        <div class="card-app mb-0 border-0" style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #fff;">
          <div class="card-app-body py-3 px-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div class="d-flex align-items-center gap-3">
              <div class="rounded-circle d-flex align-items-center justify-content-center" style="width:40px;height:40px;background:rgba(56,189,248,0.18);color:#38bdf8;flex-shrink:0;">
                <i class="bi bi-cpu-fill fs-5"></i>
              </div>
              <div>
                <div class="small opacity-75" style="font-size:11px;letter-spacing:0.04em;text-transform:uppercase;">System & Portal Orchestrator</div>
                <div class="fw-bold">${orchestrator.nama} <span class="badge bg-info text-dark rounded-pill ms-1" style="font-size:10px;">${orchestrator.role}</span></div>
              </div>
            </div>
            <span class="btn btn-sm btn-outline-light rounded-pill px-3"><i class="bi bi-whatsapp me-1"></i>Hubungi</span>
          </div>
        </div>
      </a>
    `;
  } else if (creditBox) {
    creditBox.remove();
  }
}

// ==================== FITUR 4: FILTER RIWAYAT PEMBAYARAN & METERAN ====================
function ensureRiwayatFilters() {
  const listTrx = document.getElementById('listWTrx');
  if (listTrx && !document.getElementById('wrapFilterWTrx')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterWTrx';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-12 col-sm-4">
        <select id="fWTrxStatus" class="form-select form-select-sm" onchange="renderWTrxList()">
          <option value="ALL">Semua Status</option>
          <option value="APPROVED">Approved (Lunas)</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>
      <div class="col-12 col-sm-8">
        <input type="text" id="fWTrxCari" class="form-control form-control-sm" placeholder="Cari bulan / ket..." oninput="renderWTrxList()" />
      </div>
    `;
    listTrx.parentNode.insertBefore(f, listTrx);
  }
  const listMtr = document.getElementById('listWMeter');
  if (listMtr && !document.getElementById('wrapFilterWMeter')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterWMeter';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-12 col-sm-4">
        <select id="fWMeterStatus" class="form-select form-select-sm" onchange="renderWMeterList()">
          <option value="ALL">Semua Status</option>
          <option value="LUNAS">Lunas</option>
          <option value="BELUM">Belum Lunas</option>
        </select>
      </div>
      <div class="col-12 col-sm-8">
        <input type="text" id="fWMeterCari" class="form-control form-control-sm" placeholder="Cari periode (2026-12)..." oninput="renderWMeterList()" />
      </div>
    `;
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
  setHtml('listWTrx', trx.length ? trx.slice().reverse().map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div><div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.Keterangan || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-${t.Status_Verif === 'APPROVED' ? 'success' : t.Status_Verif === 'PENDING' ? 'warning text-dark' : 'secondary'} rounded-pill">${t.Status_Verif}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${t.Status_Verif === 'APPROVED' ? `<button class="btn btn-sm btn-outline-success rounded-pill" onclick="cetakKwitansi('${t.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Kwitansi</button>` : ''}${t.Status_Verif === 'PENDING' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Tidak ada riwayat pembayaran yang cocok.</div>');
}

function renderWMeterList() {
  const stFilter = document.getElementById('fWMeterStatus')?.value || 'ALL';
  const q = (document.getElementById('fWMeterCari')?.value || '').toLowerCase();
  const mtr = (DASH?.myMeter || []).filter(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const matchSt = stFilter === 'ALL' || (stFilter === 'LUNAS' ? sb === 'LUNAS' : sb !== 'LUNAS');
    const matchQ = !q || String(m.Periode || '').toLowerCase().includes(q);
    return matchSt && matchQ;
  });
  setHtml('listWMeter', mtr.length ? mtr.slice().reverse().map(m => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir}</div></div><div class="d-flex gap-2 align-items-center"><div class="text-end me-1"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye me-1"></i>Preview</button></div></div>`).join('') : '<div class="text-muted small">Tidak ada data meter air yang cocok.</div>');
}

// ==================== FITUR 5: BANNER INDIKATOR PENDING DI TAB BAYAR ====================
function renderBannerPendingWarga() {
  const bayarPage = document.getElementById('wPageBayar');
  if (!bayarPage) return;
  let banner = document.getElementById('bannerPendingBayarWarga');
  const pendings = (DASH?.myTrx || []).filter(t => String(t.Status_Verif || '').toUpperCase() === 'PENDING');
  if (!pendings.length) {
    if (banner) banner.remove();
    return;
  }
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'bannerPendingBayarWarga';
    banner.className = 'alert alert-warning border-0 rounded-3 d-flex align-items-start gap-2 mb-3';
    bayarPage.insertBefore(banner, bayarPage.firstChild);
  }
  const listTxt = pendings.map(p => `<strong>${p.Mode_Ref} (${rp(p.Nominal_Rp)})</strong>`).join(', ');
  banner.innerHTML = `<i class="bi bi-hourglass-split fs-5 mt-1"></i><div class="small">Pembayaran ${listTxt} sedang <strong>menunggu verifikasi pengurus</strong>. Mohon tidak mengunggah ulang agar tidak dobel.</div>`;
}

// ==================== DETAIL TAGIHAN & MODAL UPLOAD BAYAR ====================
function openDetailTagihan(mode) {
  const info = DASH?.tagihanInfo || {};
  let rows = '';
  let title = 'Rincian Tagihan Belum Dibayar';
  if (mode === 'ALL' || mode === 'IURAN_RT') {
    (info.detailIuranBelum || []).forEach(x => {
      rows += `<tr><td>${x.label}</td><td class="text-end fw-bold">${rp(x.nominal)}</td></tr>`;
    });
  }
  if (mode === 'ALL' || mode === 'HIPAM') {
    (info.detailHipamBelum || []).forEach(x => {
      rows += `<tr><td>HIPAM Periode ${x.periode} (${x.pemakaian} m³)</td><td class="text-end fw-bold">${rp(x.nominal)}</td></tr>`;
    });
  }
  if (mode === 'IURAN_RT') title = 'Rincian Iuran RT Belum Bayar';
  if (mode === 'HIPAM') title = 'Rincian Tagihan HIPAM Belum Bayar';

  if (!rows) {
    return Swal.fire('Lunas', 'Tidak ada tunggakan pada kategori ini.', 'success');
  }
  Swal.fire({
    title,
    html: `<div class="table-responsive"><table class="table table-sm table-bordered align-middle"><tbody>${rows}</tbody></table></div>`,
    confirmButtonText: 'Tutup'
  });
}

function openModalUploadBayar() {
  syncNominalWarga();
  renderInfoRekeningTujuan();
  const el = document.getElementById('modalUploadBayar');
  if (el) new bootstrap.Modal(el).show();
}

// ==================== PENGUMUMAN BOARD FULL COLOR + MODAL DETAIL ====================
function renderPengumumanBoard(pList) {
  showEl('boxPengumumanWarga', pList.length > 0);
  if (!pList.length) return;
  const meta = {
    INFO: { icon: 'bi-info-circle-fill', label: 'INFO' },
    PENTING: { icon: 'bi-exclamation-triangle-fill', label: 'PENTING' },
    KERJA_BAKTI: { icon: 'bi-tools', label: 'KERJA BAKTI' }
  };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  setHtml('listPengumumanWarga', pList.map((p, idx) => {
    const k = String(p.Kategori || 'INFO').toUpperCase();
    const m = meta[k] || meta.INFO;
    let badgeDur = '';
    if (p.Berlaku_Sampai) {
      const exp = new Date(p.Berlaku_Sampai + 'T00:00:00');
      const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
      badgeDur = diffDays <= 0 ? 'Berakhir hari ini' : `Tampil ${diffDays} hari lagi`;
    }
    return `<div class="col-12 col-md-4">
      <div class="ann-card ann-${k}" onclick="openDetailPengumuman(${idx})">
        <i class="bi ${m.icon} ann-icon-bg"></i>
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="badge bg-light text-dark rounded-pill"><i class="bi ${m.icon} me-1"></i>${m.label}</span>
          <span class="small opacity-75">${fmtTgl(p.Tanggal)}</span>
        </div>
        <div class="fw-bold fs-6 mb-1">${p.Judul}</div>
        <div class="small opacity-90 mb-2 text-truncate">${p.Isi}</div>
        ${badgeDur ? `<div class="small opacity-75"><i class="bi bi-clock me-1"></i>${badgeDur}</div>` : ''}
      </div>
    </div>`;
  }).join(''));
}

function openDetailPengumuman(idx) {
  const p = (DASH?.pengumuman || [])[idx];
  if (!p) return;
  const html = `
    <div class="mb-2"><span class="badge bg-primary rounded-pill">${p.Kategori || 'INFO'}</span> <span class="small text-muted ms-2">${fmtTgl(p.Tanggal)}</span></div>
    <h5 class="fw-bold mb-2">${p.Judul}</h5>
    ${p.Link_Gambar ? renderEmbedBlock(p.Link_Gambar, 'Buka Gambar Penuh', 'btn-outline-primary') : ''}
    <div class="p-3 bg-light rounded-3" style="white-space: pre-wrap;">${p.Isi || ''}</div>
    ${p.Berlaku_Sampai ? `<div class="small text-muted mt-2"><i class="bi bi-calendar-event me-1"></i>Berlaku sampai: ${fmtTgl(p.Berlaku_Sampai)}</div>` : ''}
  `;
  showModalPreview('<i class="bi bi-megaphone-fill me-2"></i>Detail Pengumuman', html);
}

function renderWargaDashboard() {
  renderPengumumanBoard(DASH.pengumuman || []);

  const info = DASH.tagihanInfo || {};
  setText('wHomeTotal', rp(info.totalAkumulasi));
  setText('wHomeTagihanInfo', info.totalAkumulasi > 0 ? 'Segera lunasi sebelum jatuh tempo' : 'Semua tagihan bulan ini lunas!');
  setText('wKpiTotal', rp(info.totalAkumulasi));
  setText('wKpiInfo', info.totalAkumulasi > 0 ? 'Segera lunasi sebelum jatuh tempo' : 'Semua tagihan lunas!');
  setText('wKpiIuran', rp(info.iuranTotal));
  setText('wKpiIuranStatus', info.iuranTotal > 0 ? 'Belum Lunas' : 'Lunas');
  setText('wKpiHipam', rp(info.hipamTotal));
  setText('wKpiHipamStatus', info.hipamTotal > 0 ? 'Belum Lunas' : 'Lunas');

  // Checklist Kelengkapan Data
  const kd = DASH.kelengkapanData;
  const colCheck = document.getElementById('colHomeChecklist');
  const colTagihan = document.getElementById('colHomeTagihan');
  if (kd && !kd.isComplete) {
    if (colCheck) colCheck.classList.remove('hidden');
    if (colTagihan) colTagihan.className = 'col-12 col-md-6';
    setText('wCheckPct', `${kd.percent}%`);
    const bar = document.getElementById('wCheckBar');
    if (bar) bar.style.width = `${kd.percent}%`;
    setHtml('wCheckList', (kd.items || []).map(i => `
      <div class="check-item">
        <i class="bi ${i.done ? 'bi-check-circle-fill text-success' : 'bi-circle text-secondary'}"></i>
        <span class="${i.done ? 'text-decoration-line-through text-muted' : 'fw-semibold'}">${i.label}</span>
      </div>
    `).join(''));
  } else {
    if (colCheck) colCheck.classList.add('hidden');
    if (colTagihan) colTagihan.className = 'col-12';
  }

  const cashSaldo = DASH.posisiKas?.cash?.saldo || 0;
  const tfSaldo = DASH.posisiKas?.transfer?.saldo || 0;
  const totalSaldoRW = Number(DASH.totalSaldoRW !== undefined ? DASH.totalSaldoRW : (cashSaldo + tfSaldo));
  setText('wSaldoTotalRW', rp(totalSaldoRW));
  setText('wSaldoBreakdown', `Tunai: ${rp(cashSaldo)} • Bank: ${rp(tfSaldo)}`);

  syncNominalWarga();
  renderBannerPendingWarga();
  renderKontakPenting();
  ensureRiwayatFilters();
  renderWTrxList();
  renderWMeterList();

  const tkt = DASH.myTiket || [];
  setHtml('listWTiket', tkt.length ? tkt.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-info-subtle text-info rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${(k.Status === 'BARU' || k.Status === 'PENDING_SEKRETARIS') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada pengajuan.</div>');

  const upd = DASH.myUpdateData || [];
  setHtml('listWUpdateData', upd.length ? upd.slice().reverse().map(u => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${u.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(u.Tanggal)} • ${u.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-${u.Status === 'APPROVED' ? 'success' : u.Status === 'REJECTED' ? 'danger' : 'warning text-dark'} rounded-pill">${u.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${u.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${u.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${u.ID_Tiket}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat perubahan data.</div>');
}

function syncNominalWarga() {
  if (!DASH) return;
  const bJenis = document.getElementById('bJenis');
  const bNominal = document.getElementById('bNominal');
  if (!bJenis || !bNominal) return;
  const j = bJenis.value;
  bNominal.value = j === 'IURAN_RT' ? (DASH.activeTarif?.iuran_rt || 40000) : (j === 'HIPAM' ? (DASH.tagihanInfo?.hipamTotal || 0) : '');
  renderInfoRekeningTujuan();
}

// ==================== LAPOR & SURAT (14 JENIS) ====================
function toggleJenisSurat() {
  const j = document.getElementById('tJenis')?.value;
  showEl('wrapJenisSurat', j === 'SURAT');
}
function syncJudulSurat() {
  const val = document.getElementById('tJenisSurat')?.value || '';
  const inp = document.getElementById('tJudul');
  if (val && inp && val !== 'Lainnya') inp.value = val;
}

// ==================== ADMIN RENDER ====================
function renderAdminDashboard() {
  setText('aKpiCash', rp(DASH.posisiKas?.cash?.saldo || 0));
  setText('aKpiTransfer', rp(DASH.posisiKas?.transfer?.saldo || 0));
  setText('aKpiPending', (DASH.pendingTrx || []).length);
  setText('aKpiTarif', rp(DASH.activeTarif?.iuran_rt || 40000));
  const ccList = DASH.saldoCC || [];
  setHtml('exCC', ccList.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join(''));
  setHtml('listSaldoCC', ccList.map(c => `<div class="col-6 col-md-4"><div class="list-item-card mb-0"><div class="small text-muted fw-semibold">${c.id_cc} • ${c.nama}</div><div class="fs-5 fw-bold mt-1">${rp(c.saldo)}</div></div></div>`).join(''));
  renderPendingTrxList(); renderAdminTrxHistory(); renderAdminMeter(); renderAdminTiket(); renderProjects(); renderRekapWarga();
  updateAdminBadges();
}

function renderPendingTrxList() {
  const q = (document.getElementById('fPendingCari')?.value || '').toLowerCase();
  const list = (DASH.pendingTrx || []).filter(t => !q || String(t.ID_Rumah_Ref).toLowerCase().includes(q) || String(t.ID_Transaksi).toLowerCase().includes(q));
  setHtml('listPendingTrx', list.length ? list.map(t => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-start gap-2"><div><div class="fw-bold">${t.ID_Rumah_Ref} (${t.RT}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref}</span></div><div class="small text-muted">${t.ID_Transaksi} • ${fmtTgl(t.Tanggal)} • ${t.Metode}</div><div class="small mt-1">${t.Keterangan || '-'}</div></div><div class="text-start text-md-end border-top border-md-0 pt-2 pt-md-0"><div class="fs-5 fw-bold mb-2">${rp(t.Nominal_Rp)}</div><div class="d-flex gap-2 justify-content-start justify-content-md-end flex-wrap"><button class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye me-1"></i>Preview</button><button class="btn btn-sm btn-success rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button></div></div></div></div>`).join('') : '<div class="text-muted small">Tidak ada antrean sesuai role Anda.</div>');
}

function renderAdminTrxHistory() {
  const list = (DASH.trxHistory || []).slice(0, 20);
  setHtml('listTrxHistory', list.length ? list.map(t => `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</div><div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.ID_Rumah_Ref || '-'} • ${t.ID_Transaksi}</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span><div class="d-flex gap-2"><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye"></i></button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button></div></div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat.</div>');
}

function renderAdminMeter() {
  const list = (DASH.meterList || []).slice().reverse().slice(0, 25);
  setHtml('listAMeter', list.length ? list.map(m => `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><div class="text-start text-sm-end"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye"></i></button></div></div>`).join('') : '<div class="text-muted small">Belum ada data meteran.</div>');
}

function renderAdminTiket() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const list = (DASH.tiketList || []).filter(k => f === 'ALL' || k.Status === f).slice().reverse();
  setHtml('listATiket', list.length ? list.map(k => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 flex-wrap align-items-center"><span class="badge bg-secondary rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', true)"><i class="bi bi-eye me-1"></i>Preview</button>${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` : `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update</button>`}</div></div></div>`).join('') : '<div class="text-muted small">Tidak ada data.</div>');
}

// ==================== UNIVERSAL PREVIEW MODAL ====================
function showModalPreview(title, bodyHtml, footerHtml) {
  setHtml('modalPreviewTitle', title);
  setHtml('modalPreviewBody', bodyHtml);
  setHtml('modalPreviewFooter', footerHtml || '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>');
  new bootstrap.Modal(document.getElementById('modalPreview')).show();
}

function openPreviewTrx(id, isAdmin) {
  const pool = [...(DASH.pendingTrx || []), ...(DASH.trxHistory || []), ...(DASH.myTrx || [])];
  const t = pool.find(x => x.ID_Transaksi === id);
  if (!t) return;
  const html = `
    <div class="row g-2 mb-3">
      <div class="col-6"><strong>ID Transaksi:</strong><br/>${t.ID_Transaksi}</div>
      <div class="col-6"><strong>Status:</strong><br/><span class="badge bg-primary">${t.Status_Verif}</span></div>
      <div class="col-6"><strong>Blok / RT:</strong><br/>${t.ID_Rumah_Ref || '-'} (${t.RT || '-'})</div>
      <div class="col-6"><strong>Jenis / Metode:</strong><br/>${t.Mode_Ref} • ${t.Metode}</div>
      <div class="col-6"><strong>Tanggal:</strong><br/>${fmtTgl(t.Tanggal)}</div>
      <div class="col-6"><strong>Nominal:</strong><br/><span class="fs-5 fw-bold text-success">${rp(t.Nominal_Rp)}</span></div>
    </div>
    <div class="p-3 bg-light rounded-3 mb-3"><strong>Keterangan:</strong><br/>${t.Keterangan || '-'}</div>
    ${renderEmbedBlock(t.Link_Bukti, 'Buka Bukti di Tab Baru', 'btn-primary')}
  `;
  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (t.Status_Verif === 'APPROVED') {
    footer = `<button class="btn btn-success rounded-pill px-3" onclick="cetakKwitansi('${t.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Cetak Kwitansi</button>` + footer;
  }
  if (isAdmin && t.Status_Verif === 'PENDING') {
    footer = `<button class="btn btn-success rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button>` + footer;
  }
  showModalPreview('<i class="bi bi-receipt me-2"></i>Preview Transaksi', html, footer);
}

function openPreviewMeter(id) {
  const pool = [...(DASH.meterList || []), ...(DASH.myMeter || [])];
  const m = pool.find(x => x.ID_Meter === id);
  if (!m) return;
  const html = `
    <div class="row g-2 mb-3">
      <div class="col-6"><strong>ID Meter:</strong><br/>${m.ID_Meter}</div>
      <div class="col-6"><strong>Periode:</strong><br/>${m.Periode}</div>
      <div class="col-6"><strong>Blok / RT:</strong><br/>${m.ID_Rumah} (${m.RT})</div>
      <div class="col-6"><strong>Status Bayar:</strong><br/><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'}">${m.Status_Bayar}</span></div>
      <div class="col-6"><strong>Meter Awal → Akhir:</strong><br/>${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div>
      <div class="col-6"><strong>Tagihan:</strong><br/><span class="fs-5 fw-bold text-info">${rp(m.Tagihan_Rp)}</span></div>
    </div>
    ${renderEmbedBlock(m.Link_Foto, 'Buka Foto Meteran di Tab Baru', 'btn-info text-white')}
  `;
  showModalPreview('<i class="bi bi-droplet-fill me-2"></i>Preview Meter Air HIPAM', html);
}

function openPreviewTiket(id, isAdmin) {
  const pool = [...(DASH.tiketList || []), ...(DASH.myTiket || []), ...(DASH.myUpdateData || [])];
  const k = pool.find(x => x.ID_Tiket === id);
  if (!k) return;
  let html = `<div class="mb-2"><strong>ID:</strong> ${k.ID_Tiket} | <strong>Blok:</strong> ${k.ID_Rumah} (${k.RT}) | <strong>Status:</strong> <span class="badge bg-primary">${k.Status}</span></div>`;
  if (k.Jenis === 'UPDATE_DATA') {
    const baru = JSON.parse(k.Deskripsi || '{}');
    const lama = (DASH.currentProfileMap || {})[String(k.ID_Rumah).toUpperCase()] || {};
    html += `<div class="table-responsive mt-3"><table class="table table-bordered table-sm"><thead class="table-light"><tr><th>Field</th><th>Data Lama (Saat Ini)</th><th>Data Baru (Diajukan)</th></tr></thead><tbody>
      <tr><td>Nama</td><td>${lama.nama || '-'}</td><td class="fw-bold text-success">${baru.nama || '-'}</td></tr>
      <tr><td>No. HP</td><td>${lama.no_hp || '-'}</td><td class="fw-bold text-success">${baru.no_hp || '-'}</td></tr>
      <tr><td>Tgl Lahir</td><td>${lama.tgl_lahir || '-'}</td><td class="fw-bold text-success">${baru.tgl_lahir || '-'}</td></tr>
      <tr><td>Status</td><td>${lama.status_hunian || '-'}</td><td class="fw-bold text-success">${baru.status_hunian || '-'}</td></tr>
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
  if (isAdmin && k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS') {
    footer = `<button class="btn btn-success rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` + footer;
  }
  showModalPreview('<i class="bi bi-file-earmark-text me-2"></i>Preview Tiket / Pengajuan', html, footer);
}

// ==================== PROJECT & PARKIR SISA KE CC-P ====================
function renderProjects() {
  const list = DASH.projectList || [];
  const f = getAdminRoleFlags();
  const canClose = f.isSuper || f.isBend || f.isRT;

  setHtml('listProjects', list.length ? list.map(p => {
    const isDone = String(p.Status || '').toUpperCase() === 'SELESAI';
    const est = Number(p.Est_Anggaran_Rp || 0);
    const real = Number(p.Realisasi_Rp || 0);
    return `<div class="list-item-card">
      <div class="d-flex flex-column flex-sm-row justify-content-between gap-2">
        <div>
          <div class="fw-bold">${p.Nama_Project} (${p.RT_Scope}) ${isDone ? '<span class="badge bg-secondary rounded-pill ms-1">SELESAI</span>' : '<span class="badge bg-success-subtle text-success rounded-pill ms-1">AKTIF</span>'}</div>
          <div class="small text-muted">${p.ID_Project} • PIC: ${p.PIC}</div>
          ${p.Keterangan ? `<div class="small text-muted mt-1">${p.Keterangan}</div>` : ''}
        </div>
        <div class="text-start text-sm-end">
          <div class="small text-muted">Est: ${rp(est)}</div>
          <div class="fw-bold text-success">Real: ${rp(real)}</div>
          ${(!isDone && canClose) ? `<button class="btn btn-sm btn-outline-primary rounded-pill mt-2" onclick="promptTutupProject('${p.ID_Project}', '${String(p.Nama_Project).replace(/'/g, "\\'")}', ${est}, ${real})"><i class="bi bi-check2-circle me-1"></i>Project Selesai</button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada project.</div>');
}

async function promptTutupProject(id_project, nama, est, real) {
  const { value: form } = await Swal.fire({
    title: 'Konfirmasi Project Selesai',
    html: `
      <div class="text-start small mb-2">
        <strong>${nama}</strong> (${id_project})<br/>
        Realisasi Tercatat: <strong>${rp(real)}</strong>
      </div>
      <div class="text-start mb-2">
        <label class="form-label small fw-semibold mb-1">Dana Aktual yang Tersedia / Cair (Rp)</label>
        <input type="number" id="swDanaAktual" class="form-control" value="${est}" min="0" />
        <div class="form-text small">Sisa = Dana Aktual − Realisasi (${rp(real)})</div>
      </div>
      <div class="text-start">
        <label class="form-label small fw-semibold mb-1">Metode / Rekening Penampungan Sisa</label>
        <select id="swMetodeSisa" class="form-select">
          <option value="TRANSFER">TRANSFER</option>
          <option value="CASH">CASH</option>
        </select>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Project Selesai & Parkir Sisa',
    preConfirm: () => ({
      dana_aktual: Number(document.getElementById('swDanaAktual').value || 0),
      metode: document.getElementById('swMetodeSisa').value
    })
  });
  if (!form) return;

  const r = await api(
    {
      action: 'tutupProjectSisa',
      id_admin: SESSION.id_admin,
      id_project,
      dana_aktual: form.dana_aktual,
      metode: form.metode,
      konfirmasi_selesai: true
    },
    'Menutup Project...',
    'Mengonfirmasi selesai & memarkir sisa dana ke CC-P.',
    true
  );
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error');
  if (r.ok) loadDashboard();
}

function renderRekapWarga() {
  setHtml('tblRekapWarga', (DASH.rekapWarga || []).map(r => `<tr><td class="fw-bold text-nowrap">${r.id_rumah}</td><td class="text-nowrap">${r.rt}</td><td class="text-nowrap">${r.periode}</td><td class="text-nowrap">${rp(r.nominal_iuran)}</td><td><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span></td></tr>`).join(''));
}

function exportRekapCSV() {
  const rows = DASH.rekapWarga || [];
  const csv = ['ID_Rumah,RT,No_HP,Periode,Nominal,Status'].concat(rows.map(r => [r.id_rumah, r.rt, r.no_hp, r.periode, r.nominal_iuran, r.status_iuran].join(','))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `Rekap_Iuran_RW28.csv`; a.click();
}

// ==================== PROFIL RUMAH (2 CARDBOARD + PEMILIK VS PENGHUNI) ====================
async function loadMyProfile() {
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, login_as: SESSION.login_as }, '', '', false);
  if (!res.ok) return;
  const p = res.profile;
  PROFILE_CACHE = p;

  const isPemilikLogin = p.login_as === 'PEMILIK';
  const isKontrak = p.status_hunian === 'KONTRAK';

  // Cardboard 1: Data Pemilik
  if (document.getElementById('pmNama')) document.getElementById('pmNama').value = p.pemilik?.nama || '';
  if (document.getElementById('pmHp')) document.getElementById('pmHp').value = p.pemilik?.no_hp || '';
  if (document.getElementById('pmDob')) document.getElementById('pmDob').value = p.pemilik?.tgl_lahir || '';
  showEl('badgePemilikMasked', !isPemilikLogin);
  showEl('btnEditPemilik', isPemilikLogin);
  showEl('wrapPmDocKtp', isPemilikLogin);
  showEl('wrapPmDocKk', isPemilikLogin);
  if (isPemilikLogin) {
    setHtml('prevPmKtp', renderEmbedThumb(p.pemilik?.link_ktp, 'Lihat KTP Tersimpan'));
    setHtml('prevPmKk', renderEmbedThumb(p.pemilik?.link_kk, 'Lihat KK Tersimpan'));
  }

  // Cardboard 2: Status Kontrak & Data Penghuni
  const chk = document.getElementById('chkKontrak');
  if (chk) { chk.checked = isKontrak; chk.disabled = true; }
  const penRT = document.getElementById('pPenanggungRT');
  const penHP = document.getElementById('pPenanggungHIPAM');
  if (penRT) { penRT.value = p.penanggung_rt || 'PEMILIK'; penRT.disabled = true; }
  if (penHP) { penHP.value = p.penanggung_hipam || 'PEMILIK'; penHP.disabled = true; }

  if (document.getElementById('pgNama')) document.getElementById('pgNama').value = p.penghuni?.nama || '';
  if (document.getElementById('pgHp')) document.getElementById('pgHp').value = p.penghuni?.no_hp || '';
  if (document.getElementById('pgDob')) document.getElementById('pgDob').value = p.penghuni?.tgl_lahir || '';
  if (document.getElementById('pgMasuk')) document.getElementById('pgMasuk').value = p.penghuni?.tgl_masuk || '';
  if (document.getElementById('pgKeluar')) document.getElementById('pgKeluar').value = p.penghuni?.tgl_keluar || '';
  setHtml('prevPgKtp', renderEmbedThumb(p.penghuni?.link_ktp, 'Lihat KTP Penghuni'));
  setHtml('prevPgKk', renderEmbedThumb(p.penghuni?.link_kk, 'Lihat KK Penghuni'));

  setCardEdit('pemilik', false);
  setCardEdit('penghuni', false);
  toggleFormKontrak();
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
    const chk = document.getElementById('chkKontrak');
    if (chk) chk.disabled = !(editing && isPemilikLogin);
    showEl('wrapPgActions', editing);
    showEl('btnEditPenghuni', !editing);
  }
}

function toggleFormKontrak() {
  const isKontrak = document.getElementById('chkKontrak')?.checked;
  showEl('wrapFormPenghuni', Boolean(isKontrak));
  showEl('wrapPenanggung', Boolean(isKontrak));
}

async function handleSubmitProfilPemilik(e) {
  e.preventDefault();
  const res = await api(
    {
      action: 'submitUpdateWarga',
      id_user: SESSION.id_user,
      id_rumah: SESSION.id_rumah,
      login_as: SESSION.login_as,
      target_type: 'PEMILIK',
      nama: document.getElementById('pmNama').value,
      no_hp: document.getElementById('pmHp').value,
      tgl_lahir: document.getElementById('pmDob').value,
      status_hunian: document.getElementById('chkKontrak')?.checked ? 'KONTRAK' : 'PEMILIK',
      penanggung_rt: document.getElementById('pPenanggungRT')?.value || 'PEMILIK',
      penanggung_hipam: document.getElementById('pPenanggungHIPAM')?.value || 'PEMILIK',
      ktp_base64: await fileToBase64(document.getElementById('pmKtp').files[0]),
      kk_base64: await fileToBase64(document.getElementById('pmKk').files[0])
    },
    'Mengajukan Perubahan Pemilik...',
    'Mengompres dokumen & mengirim ke pengurus.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { setCardEdit('pemilik', false); loadDashboard(); }
}

async function handleSubmitProfilPenghuni(e) {
  e.preventDefault();
  const isKontrak = document.getElementById('chkKontrak')?.checked;
  const res = await api(
    {
      action: 'submitUpdateWarga',
      id_user: SESSION.id_user,
      id_rumah: SESSION.id_rumah,
      login_as: SESSION.login_as,
      target_type: 'PENGHUNI',
      nama: document.getElementById('pgNama').value,
      no_hp: document.getElementById('pgHp').value,
      tgl_lahir: document.getElementById('pgDob').value,
      status_hunian: isKontrak ? 'KONTRAK' : 'PEMILIK',
      tgl_masuk: document.getElementById('pgMasuk').value,
      tgl_keluar: document.getElementById('pgKeluar').value,
      penanggung_rt: document.getElementById('pPenanggungRT')?.value || 'PEMILIK',
      penanggung_hipam: document.getElementById('pPenanggungHIPAM')?.value || 'PEMILIK',
      ktp_base64: await fileToBase64(document.getElementById('pgKtp').files[0]),
      kk_base64: await fileToBase64(document.getElementById('pgKk').files[0])
    },
    'Mengajukan Perubahan Penghuni...',
    'Mengompres dokumen & mengirim ke pengurus.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { setCardEdit('penghuni', false); loadDashboard(); }
}

// ==================== HANDLERS ====================
async function handleSubmitBayar(e) {
  e.preventDefault();
  const res = await api(
    { action: 'submitBayar', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('bJenis').value, periode_tagihan: document.getElementById('bPeriode').value, metode: document.getElementById('bMetode').value, nominal: document.getElementById('bNominal').value, keterangan: document.getElementById('bKet').value, foto_base64: await fileToBase64(document.getElementById('bFoto').files[0]) },
    'Mengirim Bukti Bayar...',
    'Mengompres foto & menyimpan data.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    e.target.reset();
    const modalEl = document.getElementById('modalUploadBayar');
    const inst = modalEl ? bootstrap.Modal.getInstance(modalEl) : null;
    if (inst) inst.hide();
    loadDashboard();
  }
}
async function cancelTrx(id) {
  const r = await api({ action: 'cancelTransaksi', id_transaksi: id, id_rumah: SESSION.id_rumah }, 'Membatalkan Transaksi...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function cancelTiket(id) {
  const r = await api({ action: 'cancelTiket', id_tiket: id, id_rumah: SESSION.id_rumah }, 'Membatalkan Pengajuan...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function handleSubmitTiket(e) {
  e.preventDefault();
  const res = await api(
    { action: 'submitTiket', id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('tJenis').value, judul: document.getElementById('tJudul').value, deskripsi: document.getElementById('tDesc').value, foto_base64: await fileToBase64(document.getElementById('tFoto').files[0]) },
    'Mengirim Pengajuan...',
    'Mengompres lampiran & menyimpan data.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); toggleJenisSurat(); loadDashboard(); }
}
async function verifTrx(id, status) {
  let catatan = ''; if (status === 'REJECTED') { const { value } = await Swal.fire({ title: 'Alasan Penolakan', input: 'text', showCancelButton: true }); if (value === undefined) return; catatan = value; }
  const r = await api({ action: 'verifTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, status, catatan }, status === 'APPROVED' ? 'Menyetujui Pembayaran...' : 'Menolak Pembayaran...', 'Memperbarui status & saldo kas.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function voidTrx(id) {
  const { value: alasan } = await Swal.fire({ title: 'Alasan Void Transaksi', input: 'text', showCancelButton: true }); if (!alasan) return;
  const r = await api({ action: 'voidTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, alasan }, 'Membatalkan (Void)...', 'Memperbarui pembukuan kas.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function handleBayarTunai(e) {
  e.preventDefault();
  const blok = getSplitBlok('tnBlokL', 'tnBlokN');
  if (!blok) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const res = await api(
    { action: 'submitBayarTunai', id_admin: SESSION.id_admin, id_rumah: blok, jenis: document.getElementById('tnJenis').value, periode_tagihan: document.getElementById('tnPeriode').value, nominal: document.getElementById('tnNominal').value, keterangan: document.getElementById('tnKet').value, foto_base64: await fileToBase64(document.getElementById('tnFoto').files[0]) },
    'Menyimpan Bayar Tunai...',
    'Auto-approve & memperbarui saldo.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handlePengeluaran(e) {
  e.preventDefault();
  const res = await api(
    { action: 'submitPengeluaran', id_admin: SESSION.id_admin, id_cc: document.getElementById('exCC').value, rt: document.getElementById('exRT').value, metode: document.getElementById('exMetode').value, nominal: document.getElementById('exNominal').value, keterangan: document.getElementById('exKet').value, foto_base64: await fileToBase64(document.getElementById('exFoto').files[0]) },
    'Menyimpan Pengeluaran...',
    'Mengompres nota & mencatat kas keluar.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
function syncMeterAwal() {
  const id = getSplitBlok('mBlokL', 'mBlokN');
  if (!id) return;
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  if (b && document.getElementById('mAwal')) document.getElementById('mAwal').value = b.meter_akhir || 0;
}
async function handleInputMeter(e) {
  e.preventDefault();
  const id = getSplitBlok('mBlokL', 'mBlokN');
  if (!id) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  const res = await api(
    { action: 'inputMeteran', id_admin: SESSION.id_admin, id_rumah: id, rt: b ? b.rt : 'RW 28', meter_awal: document.getElementById('mAwal').value, meter_akhir: document.getElementById('mAkhir').value, kondisi: document.getElementById('mKondisi').value, foto_base64: await fileToBase64(document.getElementById('mFoto').files[0]) },
    'Menyimpan Meteran...',
    'Mengompres foto meter & menghitung tagihan.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleStatusHipam(e) {
  e.preventDefault();
  const id = getSplitBlok('shBlokL', 'shBlokN');
  if (!id) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const res = await api(
    { action: 'updateStatusHipam', id_admin: SESSION.id_admin, id_rumah: id, status_hipam: document.getElementById('shStatus').value },
    'Memperbarui Status HIPAM...',
    'Mohon tunggu sebentar.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function approveWarga(id_tiket, status) {
  const r = await api({ action: 'approveUpdateWarga', id_admin: SESSION.id_admin, id_tiket, status }, status === 'APPROVED' ? 'Menyetujui Data Warga...' : 'Menolak Perubahan...', 'Memperbarui database penghuni.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function promptUpdateTiket(id_tiket) {
  const { value: form } = await Swal.fire({
    title: 'Update Status Tiket',
    html: `<select id="swSt" class="form-select mb-2"><option>PROSES</option><option>SELESAI</option><option>DITOLAK</option></select><input id="swNo" class="form-control mb-2" placeholder="No. Surat (opsional)"/><input id="swCat" class="form-control" placeholder="Catatan pengurus"/>`,
    preConfirm: () => ({ status: document.getElementById('swSt').value, no_surat: document.getElementById('swNo').value, catatan: document.getElementById('swCat').value })
  });
  if (!form) return;
  const r = await api({ action: 'updateTiket', id_tiket, ...form }, 'Memperbarui Tiket...', 'Mohon tunggu sebentar.', true);
  toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function handleSubmitProject(e) {
  e.preventDefault();
  const res = await api(
    { action: 'submitProject', nama: document.getElementById('prNama').value, rt_scope: document.getElementById('prScope').value, est_anggaran: document.getElementById('prEst').value, pic: document.getElementById('prPic').value },
    'Menyimpan Project...',
    'Mohon tunggu sebentar.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleUpdateTarif(e) {
  e.preventDefault();
  const res = await api(
    { action: 'updateMasterTarif', id_admin: SESSION.id_admin, nominal_rp: document.getElementById('trNominal').value, berlaku_mulai: document.getElementById('trMulai').value, keterangan: document.getElementById('trKet').value },
    'Memperbarui Tarif RT...',
    'Mohon tunggu sebentar.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleUpdateTarifHipam(e) {
  e.preventDefault();
  const res = await api(
    { action: 'updateMasterTarifHipam', id_admin: SESSION.id_admin, biaya_beban_rp: document.getElementById('thBeban').value, tarif_per_m3_rp: document.getElementById('thPerM3').value, berlaku_mulai: document.getElementById('thMulai').value, keterangan: document.getElementById('thKet').value },
    'Memperbarui Tarif HIPAM...',
    'Mohon tunggu sebentar.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleSubmitPengumuman(e) {
  e.preventDefault();
  const res = await api(
    {
      action: 'submitPengumuman',
      id_admin: SESSION.id_admin,
      judul: document.getElementById('pgJudul').value,
      kategori: document.getElementById('pgKat').value,
      berlaku_sampai: document.getElementById('pgSampai').value,
      isi: document.getElementById('pgIsi').value,
      foto_base64: await fileToBase64(document.getElementById('pgFoto')?.files?.[0])
    },
    'Mempublikasikan Pengumuman...',
    'Menyimpan ke papan pengumuman warga.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}

// =========================================================================
// PATCH v16.6 — FITUR BARU HALAMAN WARGA (NON-DESTRUCTIVE / ADDITIVE)
// =========================================================================

// 1. Preview Foto Bukti Instan Sebelum Upload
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

// 2. Override syncNominalWarga untuk dukung Bayar Multi-Bulan (1/3/6/12)
const _origSyncNominalWarga = typeof syncNominalWarga === 'function' ? syncNominalWarga : null;
syncNominalWarga = function() {
  if (!DASH) return;
  const bJenis = document.getElementById('bJenis');
  const bNominal = document.getElementById('bNominal');
  const bJml = document.getElementById('bJmlBulan');
  if (!bJenis || !bNominal) return;
  const j = bJenis.value;
  if (bJml) bJml.disabled = (j !== 'IURAN_RT');
  const mult = (j === 'IURAN_RT' && bJml) ? Math.max(1, Number(bJml.value || 1)) : 1;
  if (j === 'IURAN_RT') bNominal.value = (DASH.activeTarif?.iuran_rt || 40000) * mult;
  else if (j === 'HIPAM') bNominal.value = DASH.tagihanInfo?.hipamTotal || 0;
  else bNominal.value = '';
  if (typeof renderInfoRekeningTujuan === 'function') renderInfoRekeningTujuan();
};

// 3. Tombol "Lihat Mutasi Bulan Ini" (Masked) di popup Detail Saldo CC
openDetailSaldoCC = function() {
  const ccList = (DASH && DASH.saldoCC) ? DASH.saldoCC : [];
  if (!ccList.length) return Swal.fire('Info', 'Data saldo per Cost Center belum tersedia.', 'info');
  const totalSaldo = ccList.reduce((sum, c) => sum + Number(c.saldo || 0), 0);
  const rows = ccList.map(c => `
    <tr>
      <td class="text-start fw-semibold">${c.id_cc}</td>
      <td class="text-start">${c.nama || '-'}</td>
      <td class="text-end fw-bold ${Number(c.saldo || 0) < 0 ? 'text-danger' : 'text-success'}">${rp(c.saldo)}</td>
    </tr>
  `).join('');

  Swal.fire({
    title: 'Rincian Saldo per Cost Center',
    html: `
      <div class="table-responsive">
        <table class="table table-sm table-bordered align-middle mb-2">
          <thead class="table-light"><tr><th>Kode</th><th>Nama Pos</th><th class="text-end">Saldo</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot class="table-light"><tr><th colspan="2" class="text-start">Total Saldo RW</th><th class="text-end text-primary">${rp(totalSaldo)}</th></tr></tfoot>
        </table>
      </div>
      <button type="button" class="btn btn-sm btn-outline-primary rounded-pill mt-2" onclick="openMutasiKasTransparan()">
        <i class="bi bi-list-ul me-1"></i>Lihat Mutasi Kas Terbaru
      </button>
    `,
    confirmButtonText: 'Tutup',
    confirmButtonColor: '#0d6efd'
  });
};

function openMutasiKasTransparan() {
  const list = (DASH?.trxHistory || []).slice(0, 15);
  if (!list.length) return Swal.fire('Info', 'Belum ada mutasi kas yang disetujui.', 'info');
  const rows = list.map(t => {
    const isOut = String(t.Tipe || '').toUpperCase() === 'KELUAR';
    const label = isOut ? (t.Keterangan || 'Pengeluaran Kas') : `${t.Mode_Ref || 'Kas Masuk'} (${t.RT || 'RW 28'})`;
    return `<tr>
      <td class="text-start small text-nowrap">${fmtTgl(t.Tanggal)}</td>
      <td class="text-start small">${label}</td>
      <td class="text-end small fw-bold ${isOut ? 'text-danger' : 'text-success'}">${isOut ? '-' : '+'}${rp(t.Nominal_Rp)}</td>
    </tr>`;
  }).join('');
  Swal.fire({
    title: 'Mutasi Kas Transparan RW 28',
    html: `<div class="small text-muted mb-2">Identitas blok/warga otomatis disamarkan demi privasi.</div>
      <div class="table-responsive"><table class="table table-sm table-striped align-middle">
      <thead><tr><th>Tanggal</th><th>Keterangan</th><th class="text-end">Nominal</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`,
    confirmButtonText: 'Tutup'
  });
}

// 4. Kontak Penting Responsif + WA Pre-filled Blok + Credit Orchestrator (ByU)
renderKontakPenting = function() {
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
    ? DASH.kontakPenting : KONTAK_PENTING;

  const orchestrator = listKontak.find(k =>
    String(k.role || '').toLowerCase().includes('orchestrator') ||
    String(k.nama || '').toLowerCase() === 'byu'
  );
  const kontakLain = listKontak.filter(k => k !== orchestrator);
  const blokTxt = SESSION?.id_rumah ? `Blok ${SESSION.id_rumah} (${SESSION.rt || 'RW 28'})` : 'warga RW 28';
  const waMsg = encodeURIComponent(`Halo Pengurus, saya ${blokTxt}. Mohon bantuan terkait...`);

  box.innerHTML = `
    <div class="card-app-header">
      <span class="fw-bold"><i class="bi bi-telephone-fill text-success me-2"></i>Kontak Penting & Darurat</span>
      <span class="small text-muted">Klik untuk WhatsApp</span>
    </div>
    <div class="card-app-body">
      <div class="row g-2">
        ${kontakLain.map(k => `
          <div class="col-12 col-sm-6 col-md-3">
            <a href="https://wa.me/${k.wa}?text=${waMsg}" target="_blank" rel="noopener" class="text-decoration-none d-block p-2 rounded-3 border bg-light h-100">
              <div class="d-flex align-items-center gap-2">
                <div class="rounded-circle bg-${k.color}-subtle text-${k.color} d-flex align-items-center justify-content-center" style="width:36px;height:36px;flex-shrink:0;">
                  <i class="bi ${k.icon}"></i>
                </div>
                <div class="overflow-hidden" style="min-width:0;">
                  <div class="fw-bold text-dark small text-truncate">${k.nama}</div>
                  <div class="text-muted text-truncate" style="font-size:11px;">${k.role}</div>
                </div>
              </div>
            </a>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  let creditBox = document.getElementById('boxCreditOrchestrator');
  if (orchestrator) {
    if (!creditBox) {
      creditBox = document.createElement('div');
      creditBox.id = 'boxCreditOrchestrator';
      creditBox.className = 'mt-3 mb-2';
      box.insertAdjacentElement('afterend', creditBox);
    }
    creditBox.innerHTML = `
      <a href="https://wa.me/${orchestrator.wa}?text=${encodeURIComponent('Halo ByU (Orchestrator Portal RW 28), saya ' + blokTxt + '...')}" target="_blank" rel="noopener" class="text-decoration-none d-block">
        <div class="card-app mb-0 border-0" style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #fff;">
          <div class="card-app-body py-3 px-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div class="d-flex align-items-center gap-3">
              <div class="rounded-circle d-flex align-items-center justify-content-center" style="width:40px;height:40px;background:rgba(56,189,248,0.18);color:#38bdf8;flex-shrink:0;">
                <i class="bi bi-cpu-fill fs-5"></i>
              </div>
              <div>
                <div class="small opacity-75" style="font-size:11px;letter-spacing:0.04em;text-transform:uppercase;">System & Portal Orchestrator</div>
                <div class="fw-bold">${orchestrator.nama} <span class="badge bg-info text-dark rounded-pill ms-1" style="font-size:10px;">${orchestrator.role}</span></div>
              </div>
            </div>
            <span class="btn btn-sm btn-outline-light rounded-pill px-3"><i class="bi bi-whatsapp me-1"></i>Hubungi</span>
          </div>
        </div>
      </a>
    `;
  } else if (creditBox) {
    creditBox.remove();
  }
};

// 5. Filter Riwayat Responsif (Mobile Friendly)
ensureRiwayatFilters = function() {
  const listTrx = document.getElementById('listWTrx');
  if (listTrx && !document.getElementById('wrapFilterWTrx')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterWTrx';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-12 col-sm-4">
        <select id="fWTrxStatus" class="form-select form-select-sm" onchange="renderWTrxList()">
          <option value="ALL">Semua Status</option>
          <option value="APPROVED">Approved (Lunas)</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>
      <div class="col-12 col-sm-8">
        <input type="text" id="fWTrxCari" class="form-control form-control-sm" placeholder="Cari bulan / ket..." oninput="renderWTrxList()" />
      </div>
    `;
    listTrx.parentNode.insertBefore(f, listTrx);
  }
  const listMtr = document.getElementById('listWMeter');
  if (listMtr && !document.getElementById('wrapFilterWMeter')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterWMeter';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-12 col-sm-4">
        <select id="fWMeterStatus" class="form-select form-select-sm" onchange="renderWMeterList()">
          <option value="ALL">Semua Status</option>
          <option value="LUNAS">Lunas</option>
          <option value="BELUM">Belum Lunas</option>
        </select>
      </div>
      <div class="col-12 col-sm-8">
        <input type="text" id="fWMeterCari" class="form-control form-control-sm" placeholder="Cari periode (2026-12)..." oninput="renderWMeterList()" />
      </div>
    `;
    listMtr.parentNode.insertBefore(f, listMtr);
  }
};

// 6. Info Jadwal Komplek & Progress Project RW (Read-Only) di Home
function renderInfoLingkunganDanProject() {
  const home = document.getElementById('wPageHome');
  if (!home) return;

  // Progress Project RW
  const projs = (DASH?.projectList || []).slice(0, 4);
  let projBox = document.getElementById('boxProjectWarga');
  if (projs.length) {
    if (!projBox) {
      projBox = document.createElement('div');
      projBox.id = 'boxProjectWarga';
      projBox.className = 'card-app mt-3';
      const kp = document.getElementById('boxKontakPentingWarga');
      if (kp) kp.parentNode.insertBefore(projBox, kp);
      else home.appendChild(projBox);
    }
    projBox.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-kanban-fill text-primary me-2"></i>Progress Project RW 28</span><span class="small text-muted">Transparansi Dana</span></div>
      <div class="card-app-body">
        ${projs.map(p => {
          const est = Math.max(1, Number(p.Est_Anggaran_Rp || 0));
          const real = Number(p.Realisasi_Rp || 0);
          const pct = Math.min(100, Math.round((real / est) * 100));
          return `<div class="mb-3 last-mb-0">
            <div class="d-flex justify-content-between small fw-semibold mb-1">
              <span>${p.Nama_Project} <span class="badge bg-light text-dark border ms-1">${p.RT_Scope || 'RW 28'}</span></span>
              <span class="text-primary">${pct}%</span>
            </div>
            <div class="progress" style="height:8px;border-radius:99px;"><div class="progress-bar bg-${pct >= 100 ? 'success' : 'primary'}" style="width:${pct}%"></div></div>
            <div class="small text-muted mt-1">Realisasi: <strong>${rp(real)}</strong> dari Est. ${rp(est)}</div>
          </div>`;
        }).join('')}
      </div>
    `;
  }

  // Jadwal Penting Komplek (Collapsible)
  let jBox = document.getElementById('boxJadwalKomplek');
  if (!jBox) {
    jBox = document.createElement('div');
    jBox.id = 'boxJadwalKomplek';
    jBox.className = 'card-app mt-3';
    const kp = document.getElementById('boxKontakPentingWarga');
    if (kp) kp.insertAdjacentElement('afterend', jBox);
    else home.appendChild(jBox);
  }
  jBox.innerHTML = `
    <div class="card-app-header" style="cursor:pointer;" onclick="document.getElementById('bodyJadwalKomplek').classList.toggle('hidden')">
      <span class="fw-bold"><i class="bi bi-calendar-week text-info me-2"></i>Jadwal & Tata Tertib Komplek</span>
      <span class="small text-muted">Klik untuk buka/tutup <i class="bi bi-chevron-down"></i></span>
    </div>
    <div class="card-app-body hidden" id="bodyJadwalKomplek">
      <ul class="list-unstyled small mb-0">
        <li class="mb-2"><i class="bi bi-trash3 text-success me-2"></i><strong>Angkut Sampah:</strong> Senin, Rabu, Jumat (pagi hari).</li>
        <li class="mb-2"><i class="bi bi-hammer text-warning me-2"></i><strong>Jam Renovasi / Kerja Berat:</strong> Senin–Sabtu, 08.00–17.00 WIB (Minggu & Hari Besar tenang).</li>
        <li><i class="bi bi-shield-check text-primary me-2"></i><strong>Lapor Tamu 1×24 Jam:</strong> Gunakan menu <em>Lapor & Surat → Lapor Tamu</em> jika ada tamu menginap atau tukang.</li>
      </ul>
    </div>
  `;
}

// 7. Tombol Share Pengumuman ke Grup WA
const _origOpenDetailPengumuman = typeof openDetailPengumuman === 'function' ? openDetailPengumuman : null;
openDetailPengumuman = function(idx) {
  const p = (DASH?.pengumuman || [])[idx];
  if (!p) return;
  const waShareText = encodeURIComponent(`*PENGUMUMAN RW 28 GRAND KENCANA T1*
*${p.Judul}*

${p.Isi || ''}

_(Info dari Portal Warga)_`);
  const html = `
    <div class="mb-2"><span class="badge bg-primary rounded-pill">${p.Kategori || 'INFO'}</span> <span class="small text-muted ms-2">${fmtTgl(p.Tanggal)}</span></div>
    <h5 class="fw-bold mb-2">${p.Judul}</h5>
    ${p.Link_Gambar ? renderEmbedBlock(p.Link_Gambar, 'Buka Gambar Penuh', 'btn-outline-primary') : ''}
    <div class="p-3 bg-light rounded-3" style="white-space: pre-wrap;">${p.Isi || ''}</div>
    ${p.Berlaku_Sampai ? `<div class="small text-muted mt-2"><i class="bi bi-calendar-event me-1"></i>Berlaku sampai: ${fmtTgl(p.Berlaku_Sampai)}</div>` : ''}
  `;
  const footer = `<a href="https://wa.me/?text=${waShareText}" target="_blank" rel="noopener" class="btn btn-success rounded-pill px-3"><i class="bi bi-whatsapp me-1"></i>Share ke WA</a><button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>`;
  showModalPreview('<i class="bi bi-megaphone-fill me-2"></i>Detail Pengumuman', html, footer);
};

// 8. Badge Dot di Bottom Navbar + Peringatan Jatuh Tempo + Hook ke renderWargaDashboard
const _origRenderWargaDashboard = typeof renderWargaDashboard === 'function' ? renderWargaDashboard : null;
renderWargaDashboard = function() {
  if (_origRenderWargaDashboard) _origRenderWargaDashboard();
  renderInfoLingkunganDanProject();

  // Peringatan Jatuh Tempo (lewat tanggal 15)
  const info = DASH?.tagihanInfo || {};
  const todayDate = new Date().getDate();
  const tagihanCard = document.querySelector('#colHomeTagihan .kpi-card');
  if (tagihanCard && info.totalAkumulasi > 0 && todayDate > 15) {
    tagihanCard.classList.remove('kpi-grad-teal');
    tagihanCard.classList.add('kpi-grad-amber');
    setText('wHomeTagihanInfo', 'Melewati jatuh tempo tgl 15 — mohon segera dilunasi');
  }

  // Badge Dot di Bottom Navbar (Bayar & Profil)
  const addDot = (page, show) => {
    const btn = document.querySelector(`.hero-nav-btn[data-page="${page}"]`);
    if (!btn) return;
    let dot = btn.querySelector('.nav-dot-notif');
    if (show) {
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'nav-dot-notif position-absolute top-0 end-0 translate-middle p-1 bg-danger border border-light rounded-circle';
        dot.style.marginTop = '8px'; dot.style.marginRight = '8px';
        btn.style.position = 'relative';
        btn.appendChild(dot);
      }
    } else if (dot) {
      dot.remove();
    }
  };
  addDot('bayar', Number(info.totalAkumulasi || 0) > 0);
  addDot('profil', DASH?.kelengkapanData && !DASH.kelengkapanData.isComplete);
};


// =========================================================================
// PATCH v16.7 — KALKULATOR SIMULASI HIPAM BERTINGKAT & TIMELINE STEPPER
// =========================================================================

// Default skema tarif bertingkat HIPAM (bisa di-override dari DASH.activeTarif.hipam_tiers)
let HIPAM_SIM_TIERS = [
  { max_m3: 10, tarif: 2000 },   // Tier 1: 1 - 10 m3 pertama
  { max_m3: 20, tarif: 2500 },   // Tier 2: 11 - 20 m3 kedua
  { max_m3: 30, tarif: 3500 },   // Tier 3: 21 - 30 m3 ketiga
  { max_m3: null, tarif: 5000 }  // Tier 4: > 30 m3 (null = tak terbatas)
];

function getHipamSimBeban() {
  const inp = document.getElementById('simHipamBeban');
  if (inp && inp.value !== '') return Math.max(0, Number(inp.value || 0));
  return Number(DASH?.activeTarif?.biaya_beban_rp || DASH?.activeTarif?.hipam_beban || 10000);
}

function getActiveHipamTiers() {
  if (DASH?.activeTarif && Array.isArray(DASH.activeTarif.hipam_tiers) && DASH.activeTarif.hipam_tiers.length) {
    return DASH.activeTarif.hipam_tiers;
  }
  return HIPAM_SIM_TIERS;
}

/**
 * Hitung Tagihan HIPAM Bertingkat:
 * Tagihan = Beban + (Biaya1 * m3_tier1) + (Biaya2 * m3_tier2) + ... + (BiayaX * m3_tierX)
 */
function hitungHipamBertingkat(pemakaianM3, bebanRp, tiers) {
  const totalM3 = Math.max(0, Number(pemakaianM3 || 0));
  const beban = Math.max(0, Number(bebanRp || 0));
  let sisa = totalM3;
  let prevMax = 0;
  let totalPemakaianRp = 0;
  const rincian = [];

  (tiers || []).forEach((t, idx) => {
    const isLastUnlimited = (t.max_m3 === null || t.max_m3 === '' || t.max_m3 === undefined);
    const maxVal = isLastUnlimited ? Infinity : Number(t.max_m3);
    const kapasitas = isLastUnlimited ? sisa : Math.max(0, maxVal - prevMax);
    const pakai = Math.min(sisa, kapasitas);
    const tarif = Math.max(0, Number(t.tarif || 0));
    const subtotal = pakai * tarif;

    const labelRange = isLastUnlimited
      ? `> ${prevMax} m³`
      : `${prevMax === 0 ? 0 : prevMax + 1}–${maxVal} m³`;

    rincian.push({
      tier: idx + 1,
      range: labelRange,
      pakai,
      tarif,
      subtotal
    });

    totalPemakaianRp += subtotal;
    sisa = Math.max(0, sisa - pakai);
    if (!isLastUnlimited) prevMax = maxVal;
  });

  return {
    totalM3,
    beban,
    totalPemakaianRp,
    totalTagihan: beban + totalPemakaianRp,
    rincian
  };
}

function renderKalkulatorHipamWarga() {
  const bayarPage = document.getElementById('wPageBayar');
  if (!bayarPage) return;

  let box = document.getElementById('boxKalkulatorHipam');
  if (!box) {
    box = document.createElement('div');
    box.id = 'boxKalkulatorHipam';
    box.className = 'card-app mt-3';
    bayarPage.appendChild(box);
  }

  const defaultBeban = Number(DASH?.activeTarif?.biaya_beban_rp || DASH?.activeTarif?.hipam_beban || 10000);
  const lastM = (DASH?.myMeter || []).slice().reverse()[0];
  const defaultM3 = lastM ? Number(lastM.Pemakaian_M3 || 15) : 15;

  box.innerHTML = `
    <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2" style="cursor:pointer;" onclick="document.getElementById('bodyKalkulatorHipam').classList.toggle('hidden')">
      <span class="fw-bold"><i class="bi bi-calculator-fill text-info me-2"></i>Kalkulator Simulasi HIPAM <span class="badge bg-info-subtle text-info rounded-pill ms-1 fw-normal" style="font-size:11px;">Bertingkat</span></span>
      <span class="small text-muted text-nowrap">Buka/tutup <i class="bi bi-chevron-down"></i></span>
    </div>
    <div class="card-app-body" id="bodyKalkulatorHipam">
      <div class="row g-2 mb-3">
        <div class="col-12 col-sm-6 col-md-4">
          <label class="form-label small fw-semibold mb-1">Pemakaian Air (m³)</label>
          <input type="number" min="0" step="1" id="simHipamM3" class="form-control form-control-sm fw-bold" value="${defaultM3}" oninput="updateSimulasiHipamUI()" />
        </div>
        <div class="col-12 col-sm-6 col-md-4">
          <label class="form-label small fw-semibold mb-1">Biaya Beban (Rp)</label>
          <input type="number" min="0" step="500" id="simHipamBeban" class="form-control form-control-sm" value="${defaultBeban}" oninput="updateSimulasiHipamUI()" />
        </div>
        <div class="col-12 col-md-4 d-flex align-items-end">
          <button type="button" class="btn btn-sm btn-outline-info rounded-pill w-100" onclick="toggleEditTierHipam()">
            <i class="bi bi-sliders me-1"></i>Atur Tier Bertingkat
          </button>
        </div>
      </div>

      <div id="wrapEditTierHipam" class="hidden mb-3 p-2 p-sm-3 bg-light rounded-3 border">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <span class="small fw-bold">Konfigurasi Simulasi Tier <span class="fw-normal text-muted">(hanya simulasi)</span></span>
          <button type="button" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2" onclick="addSimTierHipam()">+ Tambah Tier</button>
        </div>
        <div id="listSimTierInputs"></div>
      </div>

      <!-- Mobile Card View (< 576px) -->
      <div class="d-sm-none mb-2" id="mobileSimHipam"></div>

      <!-- Tablet / Desktop Table View (>= 576px) -->
      <div class="table-responsive d-none d-sm-block">
        <table class="table table-sm table-bordered align-middle mb-2 small">
          <thead class="table-light">
            <tr>
              <th class="text-nowrap">Komponen</th>
              <th class="text-center text-nowrap">Range</th>
              <th class="text-center text-nowrap">Pakai</th>
              <th class="text-end text-nowrap">Tarif / m³</th>
              <th class="text-end text-nowrap">Subtotal</th>
            </tr>
          </thead>
          <tbody id="tbodySimHipam"></tbody>
          <tfoot class="table-light">
            <tr>
              <th colspan="4" class="text-start">Estimasi Total Tagihan HIPAM</th>
              <th class="text-end text-primary fs-6 text-nowrap" id="simHipamTotal">Rp 0</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="d-sm-none p-2 px-3 bg-primary-subtle rounded-3 d-flex justify-content-between align-items-center mb-2">
        <span class="small fw-bold text-primary-emphasis">Estimasi Total</span>
        <span class="fw-bold text-primary fs-6" id="simHipamTotalMobile">Rp 0</span>
      </div>

      <div class="small text-muted">
        <i class="bi bi-info-circle me-1"></i>Rumus: <strong>Beban + (Tarif₁ × m³ tier 1) + (Tarif₂ × m³ tier 2) + ... + (Tarifₓ × m³ tier x)</strong>.
      </div>
    </div>
  `;

  renderSimTierInputs();
  updateSimulasiHipamUI();
}

function toggleEditTierHipam() {
  const el = document.getElementById('wrapEditTierHipam');
  if (el) el.classList.toggle('hidden');
}

function renderSimTierInputs() {
  const wrap = document.getElementById('listSimTierInputs');
  if (!wrap) return;
  const tiers = getActiveHipamTiers();
  wrap.innerHTML = tiers.map((t, idx) => `
    <div class="border rounded-2 bg-white p-2 mb-2">
      <div class="row g-2 align-items-center">
        <div class="col-10 col-sm-3 small fw-semibold">Tier ${idx + 1}</div>
        <div class="col-2 col-sm-1 text-end order-sm-last">
          ${tiers.length > 1 ? `<button type="button" class="btn btn-sm btn-link text-danger p-0" onclick="removeSimTierHipam(${idx})" title="Hapus tier"><i class="bi bi-trash"></i></button>` : ''}
        </div>
        <div class="col-6 col-sm-4">
          <label class="form-label text-muted mb-0 d-sm-none" style="font-size:10px;">Batas m³ (kosong=∞)</label>
          <input type="number" class="form-control form-control-sm" placeholder="Batas m³ (∞)" value="${t.max_m3 === null ? '' : t.max_m3}" oninput="updateSimTierVal(${idx}, 'max_m3', this.value)" />
        </div>
        <div class="col-6 col-sm-4">
          <label class="form-label text-muted mb-0 d-sm-none" style="font-size:10px;">Tarif / m³ (Rp)</label>
          <input type="number" class="form-control form-control-sm" placeholder="Tarif / m³" value="${t.tarif}" oninput="updateSimTierVal(${idx}, 'tarif', this.value)" />
        </div>
      </div>
    </div>
  `).join('');
}

function updateSimTierVal(idx, key, val) {
  const tiers = getActiveHipamTiers();
  if (!tiers[idx]) return;
  if (key === 'max_m3') tiers[idx].max_m3 = val === '' ? null : Number(val);
  else tiers[idx][key] = Number(val || 0);
  updateSimulasiHipamUI();
}

function addSimTierHipam() {
  const tiers = getActiveHipamTiers();
  const last = tiers[tiers.length - 1];
  const prevMax = (last && last.max_m3 !== null) ? Number(last.max_m3) : 30;
  tiers.push({ max_m3: prevMax + 10, tarif: (last ? Number(last.tarif || 0) : 2000) + 1000 });
  renderSimTierInputs();
  updateSimulasiHipamUI();
}

function removeSimTierHipam(idx) {
  const tiers = getActiveHipamTiers();
  if (tiers.length <= 1) return;
  tiers.splice(idx, 1);
  renderSimTierInputs();
  updateSimulasiHipamUI();
}

function updateSimulasiHipamUI() {
  const m3 = Number(document.getElementById('simHipamM3')?.value || 0);
  const beban = getHipamSimBeban();
  const res = hitungHipamBertingkat(m3, beban, getActiveHipamTiers());

  // Update table (tablet/desktop)
  const tbody = document.getElementById('tbodySimHipam');
  if (tbody) {
    let rows = `
      <tr>
        <td class="fw-semibold text-nowrap">Biaya Beban</td>
        <td class="text-center text-muted text-nowrap">Tetap</td>
        <td class="text-center">-</td>
        <td class="text-end">-</td>
        <td class="text-end fw-semibold text-nowrap">${rp(res.beban)}</td>
      </tr>
    `;
    rows += res.rincian.map(r => `
      <tr class="${r.pakai > 0 ? '' : 'text-muted opacity-50'}">
        <td class="text-nowrap">Tier ${r.tier}</td>
        <td class="text-center text-nowrap">${r.range}</td>
        <td class="text-center fw-bold text-nowrap">${r.pakai} m³</td>
        <td class="text-end text-nowrap">${rp(r.tarif)}</td>
        <td class="text-end fw-semibold text-nowrap">${rp(r.subtotal)}</td>
      </tr>
    `).join('');
    tbody.innerHTML = rows;
  }

  // Update card list (mobile)
  const mWrap = document.getElementById('mobileSimHipam');
  if (mWrap) {
    let cards = `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-2 bg-light mb-1 small">
        <div><span class="fw-semibold">Biaya Beban</span> <span class="text-muted">(Tetap)</span></div>
        <div class="fw-bold">${rp(res.beban)}</div>
      </div>
    `;
    cards += res.rincian.map(r => `
      <div class="d-flex justify-content-between align-items-center p-2 border rounded-2 mb-1 small ${r.pakai > 0 ? 'bg-white' : 'bg-light opacity-50'}">
        <div>
          <div class="fw-semibold">Tier ${r.tier} <span class="text-muted fw-normal">(${r.range})</span></div>
          <div class="text-muted" style="font-size:11px;">${r.pakai} m³ × ${rp(r.tarif)}</div>
        </div>
        <div class="fw-bold text-nowrap">${rp(r.subtotal)}</div>
      </div>
    `).join('');
    mWrap.innerHTML = cards;
  }

  setText('simHipamTotal', rp(res.totalTagihan));
  setText('simHipamTotalMobile', rp(res.totalTagihan));
}

// Timeline Stepper + Highlight Alasan Ditolak / Dibatalkan di openPreviewTiket
const _origOpenPreviewTiket_v166 = typeof openPreviewTiket === 'function' ? openPreviewTiket : null;
openPreviewTiket = function(id, isAdmin) {
  if (_origOpenPreviewTiket_v166) _origOpenPreviewTiket_v166(id, isAdmin);
  const pool = [...(DASH?.tiketList || []), ...(DASH?.myTiket || []), ...(DASH?.myUpdateData || [])];
  const k = pool.find(x => x.ID_Tiket === id);
  if (!k) return;
  const body = document.getElementById('modalPreviewBody');
  if (!body) return;

  const st = String(k.Status || '').toUpperCase();
  const isCanceled = st === 'DIBATALKAN' || st === 'CANCELLED';
  const isRejected = st === 'DITOLAK' || st === 'REJECTED';
  const isStopped  = isCanceled || isRejected;

  const step1 = true;
  const step2 = ['PROSES', 'SELESAI', 'APPROVED', 'DITOLAK', 'REJECTED', 'DIBATALKAN', 'CANCELLED'].includes(st);
  const step3 = ['SELESAI', 'APPROVED'].includes(st);

  const step2Class = step2
    ? (isCanceled ? 'bg-secondary text-white' : (isRejected ? 'bg-danger text-white' : 'bg-warning text-dark'))
    : 'bg-light text-muted border';
  const step2Label = isCanceled ? 'Dibatalkan' : (isRejected ? 'Ditolak' : 'Diproses');
  const step2Icon  = isCanceled ? '<i class="bi bi-x-lg"></i>' : (isRejected ? '<i class="bi bi-slash-circle"></i>' : '2');
  const line1Class = step2
    ? (isCanceled ? 'border-secondary' : (isRejected ? 'border-danger' : 'border-primary'))
    : 'border-secondary-subtle';

  const stepperHtml = `
    <div class="d-flex align-items-center justify-content-between mb-3 px-2">
      <div class="text-center" style="min-width:72px;">
        <div class="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold small ${step1 ? 'bg-primary text-white' : 'bg-light text-muted border'}" style="width:28px;height:28px;">1</div>
        <div class="small mt-1 fw-semibold">Diajukan</div>
      </div>
      <div class="flex-grow-1 border-top border-2 ${line1Class} mx-1 mb-3"></div>
      <div class="text-center" style="min-width:72px;">
        <div class="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold small ${step2Class}" style="width:28px;height:28px;">${step2Icon}</div>
        <div class="small mt-1 fw-semibold">${step2Label}</div>
      </div>
      ${!isStopped ? `
        <div class="flex-grow-1 border-top border-2 ${step3 ? 'border-success' : 'border-secondary-subtle'} mx-1 mb-3"></div>
        <div class="text-center" style="min-width:72px;">
          <div class="rounded-circle mx-auto d-flex align-items-center justify-content-center fw-bold small ${step3 ? 'bg-success text-white' : 'bg-light text-muted border'}" style="width:28px;height:28px;">3</div>
          <div class="small mt-1 fw-semibold">Selesai</div>
        </div>
      ` : ''}
    </div>
  `;

  let reasonHtml = '';
  if (isStopped) {
    const alasan = String(k.Catatan_Pengurus || '').trim() || (isCanceled ? 'Pengajuan dibatalkan oleh pemohon.' : 'Belum ada catatan alasan penolakan dari pengurus.');
    const alertClass = isRejected ? 'alert-danger border-danger-subtle' : 'alert-secondary border-secondary-subtle';
    const iconClass  = isRejected ? 'bi-exclamation-octagon-fill text-danger' : 'bi-x-circle-fill text-secondary';
    const titleText  = isRejected ? 'Alasan Penolakan' : 'Status Pembatalan';
    reasonHtml = `
      <div class="alert ${alertClass} border rounded-3 py-2 px-3 mb-3 small d-flex align-items-start gap-2">
        <i class="bi ${iconClass} fs-6 mt-1"></i>
        <div>
          <div class="fw-bold">${titleText}</div>
          <div>${alasan}</div>
        </div>
      </div>
    `;
  }

  body.insertAdjacentHTML('afterbegin', stepperHtml + reasonHtml);
};

// Hook renderKalkulatorHipamWarga ke renderWargaDashboard
const _origRenderWargaDashboard_v166 = typeof renderWargaDashboard === 'function' ? renderWargaDashboard : null;
renderWargaDashboard = function() {
  if (_origRenderWargaDashboard_v166) _origRenderWargaDashboard_v166();
  renderKalkulatorHipamWarga();
};
// =========================================================================
// PATCH v16.9 — PRIORITAS 2: FILTER, PENCARIAN & FOLLOW-UP WA ADMIN
// =========================================================================

function ensureAdminFilters() {
  // 1. Filter Riwayat Kas (#listTrxHistory)
  const listKas = document.getElementById('listTrxHistory');
  if (listKas && !document.getElementById('wrapFilterAKas')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterAKas';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-6 col-md-2">
        <select id="fAKasTipe" class="form-select form-select-sm" onchange="renderAdminTrxHistory()">
          <option value="ALL">Semua Tipe</option>
          <option value="MASUK">Kas Masuk</option>
          <option value="KELUAR">Kas Keluar</option>
        </select>
      </div>
      <div class="col-6 col-md-3">
        <select id="fAKasCC" class="form-select form-select-sm" onchange="renderAdminTrxHistory()">
          <option value="ALL">Semua Cost Center</option>
        </select>
      </div>
      <div class="col-6 col-md-2">
        <select id="fAKasMetode" class="form-select form-select-sm" onchange="renderAdminTrxHistory()">
          <option value="ALL">Semua Metode</option>
          <option value="CASH">CASH</option>
          <option value="TRANSFER">TRANSFER</option>
        </select>
      </div>
      <div class="col-6 col-md-5">
        <input type="text" id="fAKasCari" class="form-control form-control-sm" placeholder="Cari blok, ID transaksi, atau keterangan..." oninput="renderAdminTrxHistory()" />
      </div>
    `;
    listKas.parentNode.insertBefore(f, listKas);
  }
  const selCC = document.getElementById('fAKasCC');
  if (selCC && DASH?.saldoCC) {
    const curVal = selCC.value || 'ALL';
    selCC.innerHTML = '<option value="ALL">Semua Cost Center</option>' +
      DASH.saldoCC.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
    selCC.value = curVal;
  }

  // 2. Filter Riwayat Meteran HIPAM (#listAMeter)
  const listMtr = document.getElementById('listAMeter');
  if (listMtr && !document.getElementById('wrapFilterAMeter')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterAMeter';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-12 col-sm-4">
        <select id="fAMeterStatus" class="form-select form-select-sm" onchange="renderAdminMeter()">
          <option value="ALL">Semua Status Bayar</option>
          <option value="LUNAS">LUNAS</option>
          <option value="BELUM">BELUM LUNAS</option>
        </select>
      </div>
      <div class="col-12 col-sm-8">
        <input type="text" id="fAMeterCari" class="form-control form-control-sm" placeholder="Cari blok (A-01) atau periode (202612)..." oninput="renderAdminMeter()" />
      </div>
    `;
    listMtr.parentNode.insertBefore(f, listMtr);
  }

  // 3. Filter Jenis & Pencarian Tiket (#listATiket)
  const listTkt = document.getElementById('listATiket');
  if (listTkt && !document.getElementById('wrapFilterATiket')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterATiket';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-12 col-sm-4">
        <select id="fATiketJenis" class="form-select form-select-sm" onchange="renderAdminTiket()">
          <option value="ALL">Semua Jenis Pengajuan</option>
          <option value="LAPORAN">Laporan Lingkungan</option>
          <option value="SURAT">Surat Pengantar</option>
          <option value="LAPOR_TAMU">Lapor Tamu / Tukang</option>
          <option value="UPDATE_DATA">Edit Data Warga</option>
        </select>
      </div>
      <div class="col-12 col-sm-8">
        <input type="text" id="fATiketCari" class="form-control form-control-sm" placeholder="Cari blok, judul keperluan, atau ID tiket..." oninput="renderAdminTiket()" />
      </div>
    `;
    listTkt.parentNode.insertBefore(f, listTkt);
  }

  // 4. Filter Rekap Iuran Warga (#tblRekapWarga)
  const tblRekap = document.getElementById('tblRekapWarga');
  const tableWrap = tblRekap ? tblRekap.closest('.table-responsive') : null;
  if (tableWrap && !document.getElementById('wrapFilterARekap')) {
    const f = document.createElement('div');
    f.id = 'wrapFilterARekap';
    f.className = 'row g-2 mb-3';
    f.innerHTML = `
      <div class="col-6 col-md-3">
        <select id="fARekapRT" class="form-select form-select-sm" onchange="renderRekapWarga()">
          <option value="ALL">Semua RT</option>
          <option value="RT 20">RT 20</option>
          <option value="RT 21">RT 21</option>
          <option value="RT 22">RT 22</option>
        </select>
      </div>
      <div class="col-6 col-md-3">
        <select id="fARekapStatus" class="form-select form-select-sm" onchange="renderRekapWarga()">
          <option value="ALL">Semua Status</option>
          <option value="BELUM">BELUM LUNAS</option>
          <option value="LUNAS">LUNAS</option>
        </select>
      </div>
      <div class="col-12 col-md-6">
        <input type="text" id="fARekapCari" class="form-control form-control-sm" placeholder="Cari blok rumah (contoh: A-01)..." oninput="renderRekapWarga()" />
      </div>
    `;
    tableWrap.parentNode.insertBefore(f, tableWrap);
  }
}

// Override renderAdminTrxHistory dengan filter lengkap + limit 60 item
renderAdminTrxHistory = function() {
  const tipeF = document.getElementById('fAKasTipe')?.value || 'ALL';
  const ccF = document.getElementById('fAKasCC')?.value || 'ALL';
  const metF = document.getElementById('fAKasMetode')?.value || 'ALL';
  const q = (document.getElementById('fAKasCari')?.value || '').toLowerCase();

  const filtered = (DASH.trxHistory || []).filter(t => {
    const matchTipe = tipeF === 'ALL' || String(t.Tipe || '').toUpperCase() === tipeF;
    const matchCC = ccF === 'ALL' || String(t.ID_CC || '').toUpperCase() === ccF;
    const matchMet = metF === 'ALL' || String(t.Metode || '').toUpperCase() === metF;
    const matchQ = !q ||
      String(t.ID_Rumah_Ref || '').toLowerCase().includes(q) ||
      String(t.Keterangan || '').toLowerCase().includes(q) ||
      String(t.ID_Transaksi || '').toLowerCase().includes(q) ||
      String(t.Mode_Ref || '').toLowerCase().includes(q);
    return matchTipe && matchCC && matchMet && matchQ;
  });

  const list = filtered.slice(0, 60);
  setHtml('listTrxHistory', list.length ? list.map(t => `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</div><div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.ID_Rumah_Ref || '-'} • ${t.Metode || '-'} • ${t.ID_Transaksi}</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span><div class="d-flex gap-2"><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye"></i></button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button></div></div></div>`).join('') : '<div class="text-muted small">Tidak ada riwayat kas yang cocok.</div>');
};

// Override renderAdminMeter dengan filter status & pencarian blok/periode
renderAdminMeter = function() {
  const stF = document.getElementById('fAMeterStatus')?.value || 'ALL';
  const q = (document.getElementById('fAMeterCari')?.value || '').toLowerCase();

  const filtered = (DASH.meterList || []).slice().reverse().filter(m => {
    const sb = String(m.Status_Bayar || '').toUpperCase();
    const matchSt = stF === 'ALL' || (stF === 'LUNAS' ? sb === 'LUNAS' : sb !== 'LUNAS');
    const matchQ = !q ||
      String(m.ID_Rumah || '').toLowerCase().includes(q) ||
      String(m.Periode || '').toLowerCase().includes(q) ||
      String(m.RT || '').toLowerCase().includes(q);
    return matchSt && matchQ;
  });

  const list = filtered.slice(0, 60);
  setHtml('listAMeter', list.length ? list.map(m => `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><div class="text-start text-sm-end"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye"></i></button></div></div>`).join('') : '<div class="text-muted small">Tidak ada data meteran yang cocok.</div>');
};

// Override renderAdminTiket dengan filter jenis (termasuk LAPOR_TAMU) & pencarian
renderAdminTiket = function() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const jF = document.getElementById('fATiketJenis')?.value || 'ALL';
  const q = (document.getElementById('fATiketCari')?.value || '').toLowerCase();

  const list = (DASH.tiketList || []).filter(k => {
    const matchSt = f === 'ALL' || String(k.Status || '').toUpperCase() === f;
    const jn = String(k.Jenis || '').toUpperCase();
    const matchJn = jF === 'ALL' || jn === jF || (jF === 'LAPOR_TAMU' && jn === 'TAMU');
    const matchQ = !q ||
      String(k.ID_Rumah || '').toLowerCase().includes(q) ||
      String(k.Judul_Keperluan || '').toLowerCase().includes(q) ||
      String(k.ID_Tiket || '').toLowerCase().includes(q);
    return matchSt && matchJn && matchQ;
  }).slice().reverse();

  setHtml('listATiket', list.length ? list.map(k => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 flex-wrap align-items-center"><span class="badge bg-secondary rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', true)"><i class="bi bi-eye me-1"></i>Preview</button>${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` : `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update</button>`}</div></div></div>`).join('') : '<div class="text-muted small">Tidak ada data tiket yang cocok.</div>');
};

// Override renderRekapWarga dengan filter RT, status, pencarian & tombol Follow-Up WA
renderRekapWarga = function() {
  const rtF = document.getElementById('fARekapRT')?.value || 'ALL';
  const stF = document.getElementById('fARekapStatus')?.value || 'ALL';
  const q = (document.getElementById('fARekapCari')?.value || '').toLowerCase();

  const rows = (DASH.rekapWarga || []).filter(r => {
    const matchRT = rtF === 'ALL' || String(r.rt || '').toUpperCase() === rtF;
    const matchSt = stF === 'ALL' || String(r.status_iuran || '').toUpperCase() === stF;
    const matchQ = !q || String(r.id_rumah || '').toLowerCase().includes(q);
    return matchRT && matchSt && matchQ;
  });

  setHtml('tblRekapWarga', rows.length ? rows.map(r => {
    let waNorm = String(r.no_hp || '').replace(/\D/g, '');
    if (waNorm.startsWith('0')) waNorm = '62' + waNorm.slice(1);
    const msg = encodeURIComponent(`Halo Bapak/Ibu warga Blok ${r.id_rumah} (${r.rt}), mengingatkan untuk pembayaran Iuran RT periode ${r.periode} sebesar ${rp(r.nominal_iuran)}. Terima kasih.`);
    const waBtn = (r.status_iuran !== 'LUNAS' && waNorm)
      ? `<a href="https://wa.me/${waNorm}?text=${msg}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-success rounded-pill ms-2 py-0 px-2" title="Kirim Pengingat WA"><i class="bi bi-whatsapp"></i></a>`
      : '';
    return `<tr>
      <td class="fw-bold text-nowrap">${r.id_rumah}</td>
      <td class="text-nowrap">${r.rt}</td>
      <td class="text-nowrap">${r.periode}</td>
      <td class="text-nowrap">${rp(r.nominal_iuran)}</td>
      <td class="text-nowrap"><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span>${waBtn}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="5" class="text-center text-muted small py-3">Tidak ada data warga yang cocok.</td></tr>');
};

// Hook ensureAdminFilters ke renderAdminDashboard
const _origRenderAdminDashboard_v169 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  ensureAdminFilters();
  if (_origRenderAdminDashboard_v169) _origRenderAdminDashboard_v169();
};
// =========================================================================
// PATCH v17.0 — PRIORITAS 3: AUTO-NOMINAL TUNAI & UI LKB / SPS PROJECT
// =========================================================================

// 1. Auto-isi Nominal di Form Pembayaran Tunai 1-Klik (#boxBayarTunai)
function syncNominalTunai() {
  if (!DASH) return;
  const jenis = document.getElementById('tnJenis')?.value || 'IURAN_RT';
  const nomEl = document.getElementById('tnNominal');
  if (!nomEl) return;

  if (jenis === 'IURAN_RT') {
    nomEl.value = DASH.activeTarif?.iuran_rt || 40000;
  } else if (jenis === 'HIPAM') {
    const blok = getSplitBlok('tnBlokL', 'tnBlokN');
    if (blok) {
      const totalHipam = (DASH.meterList || [])
        .filter(m => String(m.ID_Rumah || '').toUpperCase() === blok && String(m.Status_Bayar || '').toUpperCase() !== 'LUNAS')
        .reduce((s, m) => s + Number(m.Tagihan_Rp || 0), 0);
      nomEl.value = totalHipam || '';
    } else {
      nomEl.value = '';
    }
  } else {
    nomEl.value = '';
  }
}

function attachTunaiAutoListeners() {
  const jEl = document.getElementById('tnJenis');
  const lEl = document.getElementById('tnBlokL');
  const nEl = document.getElementById('tnBlokN');
  if (jEl && !jEl.dataset.autoBound) {
    jEl.addEventListener('change', syncNominalTunai);
    jEl.dataset.autoBound = '1';
  }
  if (lEl && !lEl.dataset.autoBound) {
    lEl.addEventListener('input', syncNominalTunai);
    lEl.dataset.autoBound = '1';
  }
  if (nEl && !nEl.dataset.autoBound) {
    nEl.addEventListener('input', syncNominalTunai);
    nEl.dataset.autoBound = '1';
  }
}

// 2. Sisipkan UI LKB (Kebutuhan Project) & SPS (Sumbangan Barang/Jasa) di #tabAProject
function ensureProjectLkbSpsUI() {
  const tab = document.getElementById('tabAProject');
  if (!tab) return;

  if (!document.getElementById('boxAdminLKB')) {
    const cardLkb = document.createElement('div');
    cardLkb.id = 'boxAdminLKB';
    cardLkb.className = 'card-app';
    cardLkb.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-list-check me-2 text-primary"></i>Kebutuhan Project (LKB)</span></div>
      <div class="card-app-body">
        <form onsubmit="handleSubmitLKB(event)" class="row g-2 mb-3">
          <div class="col-12 col-md-3">
            <select class="form-select form-select-sm" id="lkbPrj" required></select>
          </div>
          <div class="col-12 col-md-3">
            <input type="text" class="form-control form-control-sm" id="lkbBarang" placeholder="Nama Barang / Kebutuhan" required />
          </div>
          <div class="col-4 col-md-2">
            <input type="number" class="form-control form-control-sm" id="lkbQty" placeholder="Qty" min="1" required />
          </div>
          <div class="col-4 col-md-2">
            <input type="text" class="form-control form-control-sm" id="lkbSatuan" placeholder="Satuan (pcs/sak)" value="pcs" required />
          </div>
          <div class="col-4 col-md-2">
            <input type="number" class="form-control form-control-sm" id="lkbHarga" placeholder="Est. Harga/unit" min="0" required />
          </div>
          <div class="col-12">
            <button type="submit" class="btn btn-sm btn-brand rounded-pill px-3"><i class="bi bi-plus-circle me-1"></i>Simpan LKB</button>
          </div>
        </form>
        <div id="listAdminLKB"></div>
      </div>
    `;
    tab.appendChild(cardLkb);
  }

  if (!document.getElementById('boxAdminSPS')) {
    const cardSps = document.createElement('div');
    cardSps.id = 'boxAdminSPS';
    cardSps.className = 'card-app';
    cardSps.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-gift-fill me-2 text-success"></i>Sumbangan Barang / Jasa (SPS)</span></div>
      <div class="card-app-body">
        <form onsubmit="handleSubmitSPS(event)" class="row g-2 mb-3">
          <div class="col-12 col-md-3">
            <select class="form-select form-select-sm" id="spsPrj" required></select>
          </div>
          <div class="col-6 col-md-3">
            <input type="text" class="form-control form-control-sm" id="spsDonatur" placeholder="Nama Donatur" required />
          </div>
          <div class="col-6 col-md-3">
            <input type="text" class="form-control form-control-sm" id="spsBarang" placeholder="Barang / Jasa" required />
          </div>
          <div class="col-4 col-md-1">
            <input type="number" class="form-control form-control-sm" id="spsQty" placeholder="Qty" min="1" required />
          </div>
          <div class="col-4 col-md-2">
            <input type="text" class="form-control form-control-sm" id="spsSatuan" placeholder="Satuan" value="unit" required />
          </div>
          <div class="col-6 col-md-3">
            <input type="number" class="form-control form-control-sm" id="spsNilai" placeholder="Est. Nilai (Rp)" min="0" />
          </div>
          <div class="col-6 col-md-3">
            <input type="text" class="form-control form-control-sm" id="spsLkbRef" placeholder="ID LKB Ref (opsional)" />
          </div>
          <div class="col-12 col-md-6">
            <input type="file" class="form-control form-control-sm" id="spsFoto" accept="image/*" />
          </div>
          <div class="col-12">
            <button type="submit" class="btn btn-sm btn-success rounded-pill px-3"><i class="bi bi-plus-circle me-1"></i>Simpan Sumbangan</button>
          </div>
        </form>
        <div id="listAdminSPS"></div>
      </div>
    `;
    tab.appendChild(cardSps);
  }
}

function renderAdminLkbSps() {
  const projs = DASH?.projectList || [];
  const prjOpts = projs.length
    ? projs.map(p => `<option value="${p.ID_Project}">${p.ID_Project} - ${p.Nama_Project}</option>`).join('')
    : '<option value="">Belum ada project</option>';

  const lkbPrj = document.getElementById('lkbPrj');
  const spsPrj = document.getElementById('spsPrj');
  if (lkbPrj) lkbPrj.innerHTML = prjOpts;
  if (spsPrj) spsPrj.innerHTML = prjOpts;

  const lkbList = (DASH?.lkbList || []).slice().reverse();
  setHtml('listAdminLKB', lkbList.length ? lkbList.map(x => `
    <div class="list-item-card py-2 px-3 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div>
        <div class="fw-bold small">${x.Nama_Barang} <span class="badge bg-light text-dark border ms-1">${x.ID_Project}</span></div>
        <div class="text-muted" style="font-size:12px;">${x.ID_LKB} • ${x.Qty_Rencana} ${x.Satuan} × ${rp(x.Est_Harga_Satuan)}</div>
      </div>
      <div class="text-end">
        <div class="fw-bold text-primary small">${rp(x.Est_Total)}</div>
        <span class="badge bg-secondary rounded-pill" style="font-size:10px;">${x.Status || 'PENGAJUAN'}</span>
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada kebutuhan project (LKB).</div>');

  const spsList = (DASH?.spsList || []).slice().reverse();
  setHtml('listAdminSPS', spsList.length ? spsList.map(x => `
    <div class="list-item-card py-2 px-3 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div>
        <div class="fw-bold small">${x.Nama_Barang_Jasa} <span class="badge bg-success-subtle text-success ms-1">${x.Nama_Donatur}</span></div>
        <div class="text-muted" style="font-size:12px;">${x.ID_SPS} • ${fmtTgl(x.Tanggal)} • ${x.ID_Project} • ${x.Qty} ${x.Satuan}</div>
      </div>
      <div class="text-end d-flex align-items-center gap-2">
        <span class="fw-bold text-success small">${rp(x.Est_Nilai_Rp)}</span>
        ${x.Link_Bukti ? `<a href="${x.Link_Bukti}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2"><i class="bi bi-eye"></i></a>` : ''}
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada sumbangan barang/jasa (SPS).</div>');
}

async function handleSubmitLKB(e) {
  e.preventDefault();
  const res = await api(
    {
      action: 'submitLKB',
      id_admin: SESSION.id_admin,
      id_project: document.getElementById('lkbPrj').value,
      nama_barang: document.getElementById('lkbBarang').value,
      qty_rencana: document.getElementById('lkbQty').value,
      satuan: document.getElementById('lkbSatuan').value,
      est_harga_satuan: document.getElementById('lkbHarga').value
    },
    'Menyimpan Kebutuhan Project...',
    'Mohon tunggu sebentar.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); loadDashboard(); }
}

async function handleSubmitSPS(e) {
  e.preventDefault();
  const res = await api(
    {
      action: 'submitSPS',
      id_admin: SESSION.id_admin,
      id_project: document.getElementById('spsPrj').value,
      nama_donatur: document.getElementById('spsDonatur').value,
      nama_barang: document.getElementById('spsBarang').value,
      qty: document.getElementById('spsQty').value,
      satuan: document.getElementById('spsSatuan').value,
      est_nilai_rp: document.getElementById('spsNilai').value,
      id_lkb_ref: document.getElementById('spsLkbRef').value,
      foto_base64: await fileToBase64(document.getElementById('spsFoto').files[0])
    },
    'Menyimpan Sumbangan (SPS)...',
    'Mengompres bukti & menyimpan data.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); loadDashboard(); }
}

// Hook ke renderAdminDashboard
const _origRenderAdminDashboard_v170 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  if (_origRenderAdminDashboard_v170) _origRenderAdminDashboard_v170();
  attachTunaiAutoListeners();
  syncNominalTunai();
  ensureProjectLkbSpsUI();
  renderAdminLkbSps();
};

// =========================================================================
// PATCH v17.1 — TAB PENGATURAN: DAFTAR PENGUMUMAN AKTIF & RIWAYAT TARIF
// =========================================================================

function ensurePengaturanListsUI() {
  const tab = document.getElementById('tabAPengaturan');
  if (!tab) return;

  if (!document.getElementById('boxListPengumumanAdmin')) {
    const div = document.createElement('div');
    div.id = 'boxListPengumumanAdmin';
    div.className = 'card-app';
    div.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-megaphone me-2 text-primary"></i>Daftar Pengumuman Aktif</span></div>
      <div class="card-app-body" id="listAdminPengumuman"></div>
    `;
    tab.appendChild(div);
  }

  if (!document.getElementById('boxRiwayatTarifAdmin')) {
    const div = document.createElement('div');
    div.id = 'boxRiwayatTarifAdmin';
    div.className = 'card-app';
    div.innerHTML = `
      <div class="card-app-header"><span class="fw-bold"><i class="bi bi-tags me-2 text-success"></i>Ringkasan Tarif Aktif Saat Ini</span></div>
      <div class="card-app-body" id="bodyAdminTarifAktif"></div>
    `;
    tab.appendChild(div);
  }
}

function renderAdminPengaturanLists() {
  const f = getAdminRoleFlags();
  const canDel = f.isSuper || f.isSek || f.isRT;
  const pList = DASH?.pengumuman || [];

  setHtml('listAdminPengumuman', pList.length ? pList.map(p => `
    <div class="list-item-card py-2 px-3 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div>
        <div class="fw-bold small">${p.Judul} <span class="badge bg-primary-subtle text-primary rounded-pill ms-1">${p.Kategori || 'INFO'}</span></div>
        <div class="text-muted" style="font-size:12px;">${fmtTgl(p.Tanggal)} • Berlaku s/d ${fmtTgl(p.Berlaku_Sampai)}</div>
      </div>
      ${canDel ? `<button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="nonaktifkanPengumuman('${p.ID}', '${String(p.Judul || '').replace(/'/g, "\\'")}')"><i class="bi bi-trash me-1"></i>Nonaktifkan</button>` : ''}
    </div>
  `).join('') : '<div class="text-muted small">Tidak ada pengumuman aktif saat ini.</div>');

  const tr = DASH?.activeTarif || {};
  setHtml('bodyAdminTarifAktif', `
    <div class="row g-2">
      <div class="col-12 col-sm-4">
        <div class="p-3 bg-light rounded-3 border">
          <div class="small text-muted">Iuran RT Aktif</div>
          <div class="fs-5 fw-bold text-primary">${rp(tr.iuran_rt || 0)}</div>
        </div>
      </div>
      <div class="col-6 col-sm-4">
        <div class="p-3 bg-light rounded-3 border">
          <div class="small text-muted">Beban HIPAM</div>
          <div class="fs-5 fw-bold text-info">${rp(tr.hipam_beban || 0)}</div>
        </div>
      </div>
      <div class="col-6 col-sm-4">
        <div class="p-3 bg-light rounded-3 border">
          <div class="small text-muted">Tarif HIPAM / m³</div>
          <div class="fs-5 fw-bold text-info">${rp(tr.hipam_per_m3 || 0)}</div>
        </div>
      </div>
    </div>
  `);
}

async function nonaktifkanPengumuman(id, judul) {
  const conf = await Swal.fire({
    title: 'Nonaktifkan Pengumuman?',
    text: `"${judul}" akan disembunyikan dari papan pengumuman warga.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc3545',
    confirmButtonText: 'Ya, Nonaktifkan'
  });
  if (!conf.isConfirmed) return;

  const r = await api(
    { action: 'hapusPengumuman', id_admin: SESSION.id_admin, id },
    'Menonaktifkan Pengumuman...',
    'Mohon tunggu sebentar.',
    true
  );
  toast(r.ok ? 'success' : 'error', r.msg);
  if (r.ok) loadDashboard();
}

// Hook ke renderAdminDashboard
const _origRenderAdminDashboard_v171 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  if (_origRenderAdminDashboard_v171) _origRenderAdminDashboard_v171();
  ensurePengaturanListsUI();
  renderAdminPengaturanLists();
};
// =========================================================================
// PATCH v17.2 — PRIORITAS 4: RESPONSIVITAS MOBILE
// =========================================================================

(function injectMobilePolishCSS() {
  if (document.getElementById('cssMobilePolishV172')) return;
  const st = document.createElement('style');
  st.id = 'cssMobilePolishV172';
  st.textContent = `
    #modalPreview .table-responsive table {
      min-width: 460px;
    }
    @media (max-width: 575.98px) {
      #modalPreview .modal-body { padding: 14px; }
      #modalPreview .doc-thumb { max-height: 120px; }
    }
  `;
  document.head.appendChild(st);
})();

document.addEventListener('DOMContentLoaded', () => {
  ['tnBlokN', 'mBlokN', 'shBlokN'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.setAttribute('inputmode', 'numeric');
  });
});
// =========================================================================
// PATCH v17.3 — SINKRONISASI RBAC CC-HIPAM DI UI ADMIN
// =========================================================================

// 1. Izinkan role HIPAM melihat Pembayaran Tunai & Tab Kas (khusus CC-HIPAM)
const _origApplyAdminRBAC_v173 = typeof applyAdminRBAC === 'function' ? applyAdminRBAC : null;
applyAdminRBAC = function() {
  if (_origApplyAdminRBAC_v173) _origApplyAdminRBAC_v173();
  const f = getAdminRoleFlags();
  showEl('boxBayarTunai', f.isSuper || f.isBend || f.isHipam);
  showEl('navAKas', f.isSuper || f.isBend || f.isHipam);
};

// 2. Kunci dropdown #tnJenis (Bayar Tunai) & #exCC (Pengeluaran) sesuai role
function applyHipamRoleLockUI() {
  const f = getAdminRoleFlags();

  // --- Form Pembayaran Tunai 1-Klik (#tnJenis) ---
  const tnJenis = document.getElementById('tnJenis');
  if (tnJenis) {
    Array.from(tnJenis.options).forEach(opt => {
      const isHipamOpt = opt.value === 'HIPAM';
      if (f.isSuper) {
        opt.hidden = false;
        opt.disabled = false;
      } else if (f.isHipam) {
        opt.hidden = !isHipamOpt;
        opt.disabled = !isHipamOpt;
      } else {
        opt.hidden = isHipamOpt;
        opt.disabled = isHipamOpt;
      }
    });

    if (f.isHipam) {
      tnJenis.value = 'HIPAM';
    } else if (!f.isSuper && tnJenis.value === 'HIPAM') {
      tnJenis.value = 'IURAN_RT';
    }
  }

  // --- Form Catat Pengeluaran Kas (#exCC) ---
  const exCC = document.getElementById('exCC');
  const ccList = DASH?.saldoCC || [];
  if (exCC && ccList.length) {
    const filteredCC = ccList.filter(c => {
      const isHipamCC = String(c.id_cc || '').toUpperCase() === 'CC-HIPAM';
      if (f.isSuper) return true;
      return f.isHipam ? isHipamCC : !isHipamCC;
    });
    exCC.innerHTML = filteredCC.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
  }
}

// 3. Hook ke renderAdminDashboard
const _origRenderAdminDashboard_v173 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  if (_origRenderAdminDashboard_v173) _origRenderAdminDashboard_v173();
  applyHipamRoleLockUI();
  if (typeof syncNominalTunai === 'function') syncNominalTunai();
};
// =========================================================================
// PATCH v17.4 — RIWAYAT VERIFIKASI BAYAR & ALASAN REJECT DI PREVIEW TRX
// =========================================================================

// 1. Helper ekstrak alasan [REJECTED ...], [VOID ...], [DIBATALKAN ...] dari Keterangan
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

// 2. Sisipkan card Riwayat Hasil Verifikasi di bawah Antrean Verifikasi Bayar
function ensureVerifHistoryCard() {
  const tab = document.getElementById('tabAApproval');
  if (!tab || document.getElementById('boxVerifHistory')) return;

  const div = document.createElement('div');
  div.id = 'boxVerifHistory';
  div.className = 'card-app';
  div.innerHTML = `
    <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
      <span class="fw-bold"><i class="bi bi-clock-history me-2 text-secondary"></i>Riwayat Hasil Verifikasi</span>
      <select id="fVerifHistStatus" class="form-select form-select-sm" style="max-width:170px;" onchange="renderVerifHistoryList()">
        <option value="ALL">Semua Status</option>
        <option value="APPROVED">APPROVED</option>
        <option value="REJECTED">REJECTED</option>
        <option value="VOID">VOID</option>
        <option value="DIBATALKAN">DIBATALKAN</option>
      </select>
    </div>
    <div class="card-app-body" id="listVerifHistory"></div>
  `;
  tab.appendChild(div);
}

function renderVerifHistoryList() {
  const stF = document.getElementById('fVerifHistStatus')?.value || 'ALL';
  const raw = (DASH?.verifHistory && DASH.verifHistory.length) ? DASH.verifHistory : (DASH?.trxHistory || []);
  const list = raw.filter(t => stF === 'ALL' || String(t.Status_Verif || '').toUpperCase() === stF);

  setHtml('listVerifHistory', list.length ? list.map(t => {
    const st = String(t.Status_Verif || '').toUpperCase();
    const badgeCls = st === 'APPROVED' ? 'success' : (st === 'REJECTED' ? 'danger' : 'secondary');
    const alasan = ['REJECTED', 'VOID', 'DIBATALKAN'].includes(st) ? extractTrxReason(t) : '';
    return `<div class="list-item-card py-2 px-3 mb-2">
      <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2">
        <div>
          <div class="fw-bold small">${t.ID_Rumah_Ref || '-'} (${t.RT || '-'}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref || '-'}</span> <span class="badge bg-${badgeCls} rounded-pill ms-1">${st}</span></div>
          <div class="text-muted" style="font-size:12px;">${t.ID_Transaksi} • ${fmtTgl(t.Tanggal)} • ${t.Metode || '-'}</div>
          ${alasan ? `<div class="small text-${st === 'REJECTED' ? 'danger' : 'secondary'} mt-1"><i class="bi bi-info-circle me-1"></i>${alasan}</div>` : ''}
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="fw-bold small">${rp(t.Nominal_Rp)}</span>
          <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye me-1"></i>Preview</button>
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada riwayat verifikasi untuk filter ini.</div>');
}

// 3. Override openPreviewTrx agar selalu cari di verifHistory & tampilkan kotak alasan
openPreviewTrx = function(id, isAdmin) {
  const pool = [
    ...(DASH?.pendingTrx || []),
    ...(DASH?.verifHistory || []),
    ...(DASH?.trxHistory || []),
    ...(DASH?.myTrx || [])
  ];
  const t = pool.find(x => x.ID_Transaksi === id);
  if (!t) return;

  const st = String(t.Status_Verif || '').toUpperCase();
  const badgeCls = st === 'APPROVED' ? 'success' : (st === 'PENDING' ? 'warning text-dark' : (st === 'REJECTED' ? 'danger' : 'secondary'));
  const isStopped = ['REJECTED', 'VOID', 'DIBATALKAN'].includes(st);
  const alasan = isStopped ? extractTrxReason(t) : '';
  const alertCls = st === 'REJECTED' ? 'alert-danger border-danger-subtle' : 'alert-secondary border-secondary-subtle';

  const html = `
    ${alasan ? `
      <div class="alert ${alertCls} border rounded-3 py-2 px-3 mb-3 small d-flex align-items-start gap-2">
        <i class="bi ${st === 'REJECTED' ? 'bi-exclamation-octagon-fill text-danger' : 'bi-x-circle-fill text-secondary'} fs-6 mt-1"></i>
        <div>
          <div class="fw-bold">${st === 'REJECTED' ? 'Alasan Penolakan' : 'Status Pembatalan / Void'}</div>
          <div>${alasan}</div>
        </div>
      </div>
    ` : ''}
    <div class="row g-2 mb-3">
      <div class="col-6"><strong>ID Transaksi:</strong><br/>${t.ID_Transaksi}</div>
      <div class="col-6"><strong>Status:</strong><br/><span class="badge bg-${badgeCls}">${st}</span></div>
      <div class="col-6"><strong>Blok / RT:</strong><br/>${t.ID_Rumah_Ref || '-'} (${t.RT || '-'})</div>
      <div class="col-6"><strong>Jenis / Metode:</strong><br/>${t.Mode_Ref} • ${t.Metode}</div>
      <div class="col-6"><strong>Tanggal:</strong><br/>${fmtTgl(t.Tanggal)}</div>
      <div class="col-6"><strong>Nominal:</strong><br/><span class="fs-5 fw-bold text-success">${rp(t.Nominal_Rp)}</span></div>
    </div>
    <div class="p-3 bg-light rounded-3 mb-3"><strong>Keterangan:</strong><br/>${t.Keterangan || '-'}</div>
    ${renderEmbedBlock(t.Link_Bukti, 'Buka Bukti di Tab Baru', 'btn-primary')}
  `;

  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (st === 'APPROVED') {
    footer = `<button class="btn btn-success rounded-pill px-3" onclick="cetakKwitansi('${t.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Cetak Kwitansi</button>` + footer;
  }
  if (isAdmin && st === 'PENDING') {
    footer = `<button class="btn btn-success rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button>` + footer;
  }
  showModalPreview('<i class="bi bi-receipt me-2"></i>Preview Transaksi', html, footer);
};

// 4. Sinkronkan badge notif tab Verifikasi Bayar
updateAdminBadges = function() {
  if (!DASH || !SESSION || SESSION.role === 'Warga') return;
  const f = getAdminRoleFlags();
  const approvalCount = (DASH.pendingTrx || []).length;
  setTabBadge('navAApproval', approvalCount, 'bg-danger');

  const tiketList = DASH.tiketList || [];
  const needReviewTiket = tiketList.filter(k => {
    const st = String(k.Status || '').toUpperCase();
    const jn = String(k.Jenis || '').toUpperCase();
    if (f.isSuper || f.isSek) return st === 'BARU' || st === 'PENDING_SEKRETARIS';
    if (f.isRT || f.isBend) return st === 'BARU' && jn !== 'UPDATE_DATA';
    return false;
  }).length;
  setTabBadge('navATiket', needReviewTiket, 'bg-warning text-dark');
  setText('aKpiPending', approvalCount);
};

// 5. Hook ke renderAdminDashboard
const _origRenderAdminDashboard_v174 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  if (_origRenderAdminDashboard_v174) _origRenderAdminDashboard_v174();
  ensureVerifHistoryCard();
  renderVerifHistoryList();
};
// =========================================================================
// PATCH v17.5 — FORM PEMASUKAN KAS & SALDO AWAL (MIGRASI SUPERADMIN ONLY)
// =========================================================================

function ensureKasMasukCard() {
  const tab = document.getElementById('tabAKas');
  const listKas = document.getElementById('listTrxHistory');
  const histCard = listKas ? listKas.closest('.card-app') : null;
  if (!tab || document.getElementById('boxKasMasuk')) return;

  const div = document.createElement('div');
  div.id = 'boxKasMasuk';
  div.className = 'card-app';
  div.innerHTML = `
    <div class="card-app-header d-flex justify-content-between align-items-center flex-wrap gap-2">
      <span class="fw-bold"><i class="bi bi-arrow-down-circle-fill text-success me-2"></i>Catat Pemasukan Kas / Saldo Awal</span>
      <span class="badge bg-success-subtle text-success rounded-pill" id="badgeKasMasukHint">Non-Iuran</span>
    </div>
    <div class="card-app-body">
      <form onsubmit="handleKasMasuk(event)" class="row g-3">
        <div class="col-6 col-md-2">
          <label class="form-label small fw-semibold mb-1">Tipe</label>
          <select class="form-select" id="inTipe">
            <option value="MASUK">Pemasukan Lain</option>
            <option value="SALDO_AWAL">Saldo Awal (Migrasi)</option>
          </select>
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label small fw-semibold mb-1">Cost Center</label>
          <select class="form-select" id="inCC" required></select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small fw-semibold mb-1">Lingkup</label>
          <select class="form-select" id="inRT">
            <option value="RW 28">RW 28</option>
            <option value="RT 20">RT 20</option>
            <option value="RT 21">RT 21</option>
            <option value="RT 22">RT 22</option>
          </select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small fw-semibold mb-1">Metode</label>
          <select class="form-select" id="inMetode">
            <option value="TRANSFER">TRANSFER</option>
            <option value="CASH">CASH</option>
          </select>
        </div>
        <div class="col-12 col-md-3">
          <label class="form-label small fw-semibold mb-1">Nominal (Rp)</label>
          <input type="number" class="form-control" id="inNominal" min="1" placeholder="Nominal" required />
        </div>
        <div class="col-12 col-md-6">
          <label class="form-label small fw-semibold mb-1">Keterangan</label>
          <input type="text" class="form-control" id="inKet" placeholder="Contoh: Saldo awal buku kas per Des 2026 / Bunga bank" required />
        </div>
        <div class="col-12 col-md-6">
          <label class="form-label small fw-semibold mb-1">Bukti / Foto Buku Kas (Opsional)</label>
          <input type="file" class="form-control" id="inFoto" accept="image/*" />
        </div>
        <div class="col-12">
          <button type="submit" class="btn btn-success rounded-pill px-4">
            <i class="bi bi-plus-circle me-1"></i>Simpan Pemasukan
          </button>
        </div>
      </form>
    </div>
  `;

  if (histCard) tab.insertBefore(div, histCard);
  else tab.appendChild(div);
}

function syncKasMasukRBAC() {
  const f = getAdminRoleFlags();

  // Kunci opsi SALDO_AWAL hanya untuk SUPERADMIN
  const inTipe = document.getElementById('inTipe');
  if (inTipe) {
    Array.from(inTipe.options).forEach(opt => {
      if (opt.value === 'SALDO_AWAL') {
        opt.hidden = !f.isSuper;
        opt.disabled = !f.isSuper;
      }
    });
    if (!f.isSuper && inTipe.value === 'SALDO_AWAL') {
      inTipe.value = 'MASUK';
    }
  }

  const hint = document.getElementById('badgeKasMasukHint');
  if (hint) {
    hint.textContent = f.isSuper ? 'Superadmin: Bisa Saldo Awal Migrasi' : (f.isHipam ? 'Khusus CC-HIPAM' : 'Non-Iuran');
  }

  // Isi dropdown Cost Center sesuai role
  const inCC = document.getElementById('inCC');
  const ccList = DASH?.saldoCC || [];
  if (inCC && ccList.length) {
    const filteredCC = ccList.filter(c => {
      const isHipamCC = String(c.id_cc || '').toUpperCase() === 'CC-HIPAM';
      if (f.isSuper) return true;
      return f.isHipam ? isHipamCC : !isHipamCC;
    });
    inCC.innerHTML = filteredCC.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
  }
}

async function handleKasMasuk(e) {
  e.preventDefault();
  const tipe = document.getElementById('inTipe').value;
  const res = await api(
    {
      action: 'submitKasMasuk',
      id_admin: SESSION.id_admin,
      tipe,
      id_cc: document.getElementById('inCC').value,
      rt: document.getElementById('inRT').value,
      metode: document.getElementById('inMetode').value,
      nominal: document.getElementById('inNominal').value,
      keterangan: document.getElementById('inKet').value,
      foto_base64: await fileToBase64(document.getElementById('inFoto').files[0])
    },
    tipe === 'SALDO_AWAL' ? 'Menyimpan Saldo Awal...' : 'Menyimpan Pemasukan...',
    'Mencatat ke pembukuan kas & audit log.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    e.target.reset();
    syncKasMasukRBAC();
    loadDashboard();
  }
}

// Hook ke renderAdminDashboard
const _origRenderAdminDashboard_v175 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  if (_origRenderAdminDashboard_v175) _origRenderAdminDashboard_v175();
  ensureKasMasukCard();
  syncKasMasukRBAC();
};

// =========================================================================
// PATCH v17.6 — STATUS FINAL (REJECT/VOID/CANCEL): BADGE MERAH & LOCK AKSI
// =========================================================================

function isFinalClosedStatus(st) {
  return ['REJECTED', 'DITOLAK', 'VOID', 'DIBATALKAN', 'CANCELLED'].includes(String(st || '').toUpperCase());
}

function getStatusBadgeClass(st) {
  const s = String(st || '').toUpperCase();
  if (isFinalClosedStatus(s)) return 'bg-danger text-white';
  if (s === 'APPROVED' || s === 'SELESAI' || s === 'LUNAS') return 'bg-success text-white';
  if (s === 'PENDING' || s === 'PENDING_SEKRETARIS' || s === 'PROSES') return 'bg-warning text-dark';
  return 'bg-info-subtle text-info';
}

// 1. Riwayat Pembayaran Warga (Badge merah + hilangkan tombol Batalkan/Kwitansi jika final)
renderWTrxList = function() {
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
    return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div>
        <div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div>
        <div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.Keterangan || '-'}</div>
      </div>
      <div class="d-flex gap-2 align-items-center flex-wrap">
        <span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span>
        <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', false)"><i class="bi bi-eye me-1"></i>Preview</button>
        ${st === 'APPROVED' ? `<button class="btn btn-sm btn-outline-success rounded-pill" onclick="cetakKwitansi('${t.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Kwitansi</button>` : ''}
        ${(!isClosed && st === 'PENDING') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Batalkan</button>` : ''}
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Tidak ada riwayat pembayaran yang cocok.</div>');
};

// 2. Riwayat Hasil Verifikasi Admin (Badge merah semua status reject/void/dibatalkan)
renderVerifHistoryList = function() {
  const stF = document.getElementById('fVerifHistStatus')?.value || 'ALL';
  const raw = (DASH?.verifHistory && DASH.verifHistory.length) ? DASH.verifHistory : (DASH?.trxHistory || []);
  const list = raw.filter(t => stF === 'ALL' || String(t.Status_Verif || '').toUpperCase() === stF);

  setHtml('listVerifHistory', list.length ? list.map(t => {
    const st = String(t.Status_Verif || '').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    const alasan = isClosed ? extractTrxReason(t) : '';
    return `<div class="list-item-card py-2 px-3 mb-2">
      <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2">
        <div>
          <div class="fw-bold small">${t.ID_Rumah_Ref || '-'} (${t.RT || '-'}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref || '-'}</span> <span class="badge ${getStatusBadgeClass(st)} rounded-pill ms-1">${st}</span></div>
          <div class="text-muted" style="font-size:12px;">${t.ID_Transaksi} • ${fmtTgl(t.Tanggal)} • ${t.Metode || '-'}</div>
          ${alasan ? `<div class="small text-danger mt-1"><i class="bi bi-info-circle me-1"></i>${alasan}</div>` : ''}
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="fw-bold small">${rp(t.Nominal_Rp)}</span>
          <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye me-1"></i>Preview</button>
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada riwayat verifikasi untuk filter ini.</div>');
};

// 3. Riwayat Kas Admin (Hilangkan tombol Void jika status sudah final)
const _origRenderAdminTrxHistory_v176 = typeof renderAdminTrxHistory === 'function' ? renderAdminTrxHistory : null;
renderAdminTrxHistory = function() {
  const tipeF = document.getElementById('fAKasTipe')?.value || 'ALL';
  const ccF = document.getElementById('fAKasCC')?.value || 'ALL';
  const metF = document.getElementById('fAKasMetode')?.value || 'ALL';
  const q = (document.getElementById('fAKasCari')?.value || '').toLowerCase();

  const filtered = (DASH.trxHistory || []).filter(t => {
    const matchTipe = tipeF === 'ALL' || String(t.Tipe || '').toUpperCase() === tipeF;
    const matchCC = ccF === 'ALL' || String(t.ID_CC || '').toUpperCase() === ccF;
    const matchMet = metF === 'ALL' || String(t.Metode || '').toUpperCase() === metF;
    const matchQ = !q ||
      String(t.ID_Rumah_Ref || '').toLowerCase().includes(q) ||
      String(t.Keterangan || '').toLowerCase().includes(q) ||
      String(t.ID_Transaksi || '').toLowerCase().includes(q) ||
      String(t.Mode_Ref || '').toLowerCase().includes(q);
    return matchTipe && matchCC && matchMet && matchQ;
  });

  const list = filtered.slice(0, 60);
  setHtml('listTrxHistory', list.length ? list.map(t => {
    const st = String(t.Status_Verif || '').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    return `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
      <div>
        <div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref} ${isClosed ? `<span class="badge bg-danger rounded-pill ms-1">${st}</span>` : ''}</div>
        <div class="small text-muted">${fmtTgl(t.Tanggal)} • ${t.ID_Rumah_Ref || '-'} • ${t.Metode || '-'} • ${t.ID_Transaksi}</div>
      </div>
      <div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2">
        <span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span>
        <div class="d-flex gap-2">
          <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye"></i></button>
          ${!isClosed ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Tidak ada riwayat kas yang cocok.</div>');
};

// 4. Tiket & Update Data Admin (Badge merah + hilangkan tombol Setujui/Tolak/Update jika final)
renderAdminTiket = function() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const jF = document.getElementById('fATiketJenis')?.value || 'ALL';
  const q = (document.getElementById('fATiketCari')?.value || '').toLowerCase();

  const list = (DASH.tiketList || []).filter(k => {
    const matchSt = f === 'ALL' || String(k.Status || '').toUpperCase() === f;
    const jn = String(k.Jenis || '').toUpperCase();
    const matchJn = jF === 'ALL' || jn === jF || (jF === 'LAPOR_TAMU' && jn === 'TAMU');
    const matchQ = !q ||
      String(k.ID_Rumah || '').toLowerCase().includes(q) ||
      String(k.Judul_Keperluan || '').toLowerCase().includes(q) ||
      String(k.ID_Tiket || '').toLowerCase().includes(q);
    return matchSt && matchJn && matchQ;
  }).slice().reverse();

  setHtml('listATiket', list.length ? list.map(k => {
    const st = String(k.Status || '').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    let actionBtns = `<button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', true)"><i class="bi bi-eye me-1"></i>Preview</button>`;
    if (!isClosed) {
      if (k.Jenis === 'UPDATE_DATA' && st === 'PENDING_SEKRETARIS') {
        actionBtns += `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>`;
      } else if (st !== 'APPROVED' && st !== 'SELESAI') {
        actionBtns += `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update</button>`;
      }
    }
    return `<div class="list-item-card">
      <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2">
        <div>
          <div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div>
          <div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div>
        </div>
        <div class="d-flex gap-2 flex-wrap align-items-center">
          <span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span>
          ${actionBtns}
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Tidak ada data tiket yang cocok.</div>');
};

// 5. Riwayat Tiket & Edit Data Warga (Badge merah + hilangkan tombol Batalkan jika final)
const _origRenderWargaDashboard_v176 = typeof renderWargaDashboard === 'function' ? renderWargaDashboard : null;
renderWargaDashboard = function() {
  if (_origRenderWargaDashboard_v176) _origRenderWargaDashboard_v176();

  const tkt = DASH?.myTiket || [];
  setHtml('listWTiket', tkt.length ? tkt.slice().reverse().map(k => {
    const st = String(k.Status || '').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(k.Tanggal)} • ${k.Jenis}</div></div>
      <div class="d-flex gap-2 align-items-center flex-wrap">
        <span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span>
        <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>
        ${(!isClosed && (st === 'BARU' || st === 'PENDING_SEKRETARIS')) ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Batalkan</button>` : ''}
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada pengajuan.</div>');

  const upd = DASH?.myUpdateData || [];
  setHtml('listWUpdateData', upd.length ? upd.slice().reverse().map(u => {
    const st = String(u.Status || '').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    return `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div><div class="fw-bold">${u.Judul_Keperluan}</div><div class="small text-muted">${fmtTgl(u.Tanggal)} • ${u.Catatan_Pengurus || '-'}</div></div>
      <div class="d-flex gap-2 align-items-center flex-wrap">
        <span class="badge ${getStatusBadgeClass(st)} rounded-pill">${st}</span>
        <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${u.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>
        ${(!isClosed && st === 'PENDING_SEKRETARIS') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${u.ID_Tiket}')">Batalkan</button>` : ''}
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada riwayat perubahan data.</div>');
};
// =========================================================================
// PATCH v17.7 — PROJECT LENGKAP: DETAIL, DOKUMEN, FOTO REALISASI & GENERATOR PROPOSAL
// =========================================================================

// 1. Upgrade Form Buat Project Baru di #tabAProject
function upgradeFormProjectUI() {
  const form = document.querySelector('#tabAProject form[onsubmit="handleSubmitProject(event)"]');
  if (!form || form.dataset.upgradedV177) return;
  form.dataset.upgradedV177 = '1';

  form.innerHTML = `
    <div class="col-12 col-md-5">
      <label class="form-label small fw-semibold mb-1">Nama Project</label>
      <input type="text" class="form-control" id="prNama" placeholder="Contoh: Perbaikan Drainase Blok C" required />
    </div>
    <div class="col-6 col-md-2">
      <label class="form-label small fw-semibold mb-1">Scope</label>
      <select class="form-select" id="prScope" required>
        <option value="RW 28">RW 28</option>
        <option value="RT 20">RT 20</option>
        <option value="RT 21">RT 21</option>
        <option value="RT 22">RT 22</option>
      </select>
    </div>
    <div class="col-6 col-md-3">
      <label class="form-label small fw-semibold mb-1">Estimasi Anggaran (Rp)</label>
      <input type="number" class="form-control" id="prEst" placeholder="0" min="0" required />
    </div>
    <div class="col-12 col-md-2">
      <label class="form-label small fw-semibold mb-1">PIC</label>
      <input type="text" class="form-control" id="prPic" placeholder="Nama PIC" required />
    </div>
    <div class="col-6 col-md-3">
      <label class="form-label small fw-semibold mb-1">Tgl Mulai</label>
      <input type="date" class="form-control" id="prMulai" />
    </div>
    <div class="col-6 col-md-3">
      <label class="form-label small fw-semibold mb-1">Tgl Selesai (Target)</label>
      <input type="date" class="form-control" id="prSelesai" />
    </div>
    <div class="col-12 col-md-6">
      <label class="form-label small fw-semibold mb-1">Detail / Latar Belakang Project</label>
      <textarea class="form-control" id="prKet" rows="2" placeholder="Tujuan, lokasi, manfaat bagi warga..."></textarea>
    </div>
    <div class="col-12">
      <label class="form-label small fw-semibold mb-1 d-block">Dokumen Persetujuan yang Dibutuhkan (Opsional)</label>
      <div class="d-flex flex-wrap gap-3 p-2 px-3 bg-light rounded-3 border small">
        <label class="form-check-label"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="SURAT_RT" />Surat Izin RT</label>
        <label class="form-check-label"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="SURAT_RW" />Persetujuan RW 28</label>
        <label class="form-check-label"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="SURAT_KELURAHAN" />Pemberitahuan Kelurahan</label>
        <label class="form-check-label"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="SURAT_KECAMATAN" />Izin Kecamatan / Dinas</label>
        <label class="form-check-label"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="RAB" />Dokumen RAB</label>
        <label class="form-check-label text-primary fw-semibold"><input type="checkbox" class="form-check-input me-1 pr-doc-chk" value="PROPOSAL_SPONSOR" />Proposal Sponsorship</label>
      </div>
    </div>
    <div class="col-12">
      <button type="submit" class="btn btn-brand rounded-pill px-4"><i class="bi bi-plus-circle me-1"></i>Simpan Project</button>
    </div>
  `;
}

// 2. Override handleSubmitProject
handleSubmitProject = async function(e) {
  e.preventDefault();
  const docs = Array.from(document.querySelectorAll('.pr-doc-chk:checked')).map(c => c.value);
  const res = await api(
    {
      action: 'submitProject',
      id_admin: SESSION.id_admin,
      nama: document.getElementById('prNama').value,
      rt_scope: document.getElementById('prScope').value,
      est_anggaran: document.getElementById('prEst').value,
      pic: document.getElementById('prPic').value,
      tgl_mulai: document.getElementById('prMulai')?.value || '',
      tgl_selesai: document.getElementById('prSelesai')?.value || '',
      keterangan: document.getElementById('prKet')?.value || '',
      dokumen_wajib: docs.join(',')
    },
    'Menyimpan Project...',
    'Menyimpan detail & kebutuhan dokumen project.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); loadDashboard(); }
};

// 3. Helper label dokumen & ambil kontak WA RW/Sekretaris/Bendahara dari DASH.kontakPenting
const DOC_LABELS_V177 = {
  SURAT_RT: 'Surat Izin RT',
  SURAT_RW: 'Persetujuan RW 28',
  SURAT_KELURAHAN: 'Pemberitahuan Kelurahan',
  SURAT_KECAMATAN: 'Izin Kecamatan / Dinas',
  RAB: 'Dokumen RAB',
  PROPOSAL_SPONSOR: 'Proposal Sponsorship'
};

function getSponsorContactsText() {
  const list = (DASH && Array.isArray(DASH.kontakPenting)) ? DASH.kontakPenting : [];
  const match = list.filter(k => {
    const tag = `${k.nama || ''} ${k.role || ''}`.toUpperCase();
    return tag.includes('RW') || tag.includes('SEKRETARIS') || tag.includes('BENDAHARA');
  });
  return match.length ? match : list.slice(0, 3);
}

// 4. Override renderProjects dengan tombol Detail, + Realisasi, & Selesai
renderProjects = function() {
  const list = DASH.projectList || [];
  const f = getAdminRoleFlags();
  const canEdit = f.isSuper || f.isBend || f.isRT;

  setHtml('listProjects', list.length ? list.map(p => {
    const isDone = String(p.Status || '').toUpperCase() === 'SELESAI';
    const est = Number(p.Est_Anggaran_Rp || 0);
    const real = Number(p.Realisasi_Rp || 0);
    const pct = est > 0 ? Math.min(100, Math.round((real / est) * 100)) : 0;
    const docs = String(p.Dokumen_Wajib || '').split(',').map(s => s.trim()).filter(Boolean);
    const needSponsor = docs.includes('PROPOSAL_SPONSOR');

    return `<div class="list-item-card">
      <div class="d-flex flex-column flex-md-row justify-content-between gap-2">
        <div class="flex-grow-1">
          <div class="fw-bold">
            ${p.Nama_Project} (${p.RT_Scope})
            ${isDone ? '<span class="badge bg-secondary rounded-pill ms-1">SELESAI</span>' : '<span class="badge bg-success-subtle text-success rounded-pill ms-1">AKTIF</span>'}
            ${needSponsor ? '<span class="badge bg-primary-subtle text-primary rounded-pill ms-1">Sponsor</span>' : ''}
          </div>
          <div class="small text-muted">${p.ID_Project} • PIC: ${p.PIC || '-'} ${p.Tgl_Mulai ? `• ${fmtTgl(p.Tgl_Mulai)}` : ''}</div>
          ${p.Keterangan ? `<div class="small text-muted mt-1">${p.Keterangan}</div>` : ''}
          <div class="progress mt-2" style="height:6px;max-width:340px;border-radius:99px;">
            <div class="progress-bar bg-${pct >= 100 ? 'success' : 'primary'}" style="width:${pct}%"></div>
          </div>
          <div class="small text-muted mt-1">Realisasi: <strong>${rp(real)}</strong> / ${rp(est)} (${pct}%)</div>
        </div>
        <div class="d-flex flex-column align-items-start align-items-md-end justify-content-between gap-2">
          <div class="d-flex gap-2 flex-wrap">
            <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openDetailProject('${p.ID_Project}')"><i class="bi bi-eye me-1"></i>Detail</button>
            ${(!isDone && canEdit) ? `<button class="btn btn-sm btn-success rounded-pill" onclick="promptRealisasiProject('${p.ID_Project}', '${String(p.Nama_Project).replace(/'/g, "\\'")}')"><i class="bi bi-camera me-1"></i>+ Realisasi</button>` : ''}
            ${(!isDone && canEdit) ? `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptTutupProject('${p.ID_Project}', '${String(p.Nama_Project).replace(/'/g, "\\'")}', ${est}, ${real})"><i class="bi bi-check2-circle me-1"></i>Selesai</button>` : ''}
          </div>
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada project.</div>');
};

// 5. Modal Input Realisasi Project + Upload Foto Nota/Lapangan
async function promptRealisasiProject(id_project, nama) {
  const ccOpts = (DASH?.saldoCC || []).map(c => `<option value="${c.id_cc}" ${c.id_cc === 'CC-P' ? 'selected' : ''}>${c.id_cc} - ${c.nama}</option>`).join('');
  const { value: form } = await Swal.fire({
    title: 'Catat Realisasi Project',
    html: `
      <div class="text-start small mb-2 fw-semibold text-primary">${nama} (${id_project})</div>
      <div class="text-start mb-2">
        <label class="form-label small mb-1">Sumber Dana (Cost Center)</label>
        <select id="swPrjCC" class="form-select form-select-sm">${ccOpts}</select>
      </div>
      <div class="row g-2 mb-2 text-start">
        <div class="col-6">
          <label class="form-label small mb-1">Nominal (Rp)</label>
          <input type="number" id="swPrjNom" class="form-control form-control-sm" min="1" placeholder="Nominal" />
        </div>
        <div class="col-6">
          <label class="form-label small mb-1">Metode</label>
          <select id="swPrjMet" class="form-select form-select-sm"><option value="CASH">CASH</option><option value="TRANSFER">TRANSFER</option></select>
        </div>
      </div>
      <div class="text-start mb-2">
        <label class="form-label small mb-1">Keterangan Belanja</label>
        <input type="text" id="swPrjKet" class="form-control form-control-sm" placeholder="Contoh: Beli semen 5 sak" />
      </div>
      <div class="text-start">
        <label class="form-label small mb-1">Foto Nota / Bukti Lapangan</label>
        <input type="file" id="swPrjFoto" class="form-control form-control-sm" accept="image/*" />
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Simpan Realisasi',
    preConfirm: async () => {
      const nom = Number(document.getElementById('swPrjNom').value || 0);
      if (nom <= 0) { Swal.showValidationMessage('Nominal wajib lebih dari 0'); return false; }
      const file = document.getElementById('swPrjFoto').files[0];
      const foto_base64 = file ? await fileToBase64(file) : '';
      return {
        id_cc: document.getElementById('swPrjCC').value,
        nominal: nom,
        metode: document.getElementById('swPrjMet').value,
        keterangan: document.getElementById('swPrjKet').value,
        foto_base64
      };
    }
  });
  if (!form) return;

  const r = await api(
    { action: 'submitRealisasiProject', id_admin: SESSION.id_admin, id_project, ...form },
    'Menyimpan Realisasi Project...',
    'Mengompres foto & mencatat kas keluar.',
    true
  );
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error');
  if (r.ok) loadDashboard();
}

// 6. Modal Detail Project (Info + Dokumen + Galeri Realisasi + Tombol Generate Dokumen)
function openDetailProject(id_project) {
  const p = (DASH?.projectList || []).find(x => x.ID_Project === id_project);
  if (!p) return;
  const docs = String(p.Dokumen_Wajib || '').split(',').map(s => s.trim()).filter(Boolean);
  const realList = (DASH?.trxHistory || []).filter(t => String(t.ID_Rumah_Ref || '').toUpperCase() === id_project.toUpperCase() && t.Tipe === 'KELUAR');
  const lkbList = (DASH?.lkbList || []).filter(x => String(x.ID_Project || '').toUpperCase() === id_project.toUpperCase());

  const html = `
    <div class="row g-2 mb-3 small">
      <div class="col-6"><strong>ID Project:</strong><br/>${p.ID_Project}</div>
      <div class="col-6"><strong>Scope / PIC:</strong><br/>${p.RT_Scope} • ${p.PIC || '-'}</div>
      <div class="col-6"><strong>Jadwal:</strong><br/>${p.Tgl_Mulai ? fmtTgl(p.Tgl_Mulai) : '-'} s/d ${p.Tgl_Selesai ? fmtTgl(p.Tgl_Selesai) : '-'}</div>
      <div class="col-6"><strong>Anggaran:</strong><br/>Est: ${rp(p.Est_Anggaran_Rp)} • <strong class="text-success">Real: ${rp(p.Realisasi_Rp)}</strong></div>
    </div>
    <div class="p-3 bg-light rounded-3 mb-3 small"><strong>Detail / Latar Belakang:</strong><br/>${p.Keterangan || '-'}</div>
    <div class="mb-3">
      <strong class="small d-block mb-1">Dokumen Persetujuan Dibutuhkan:</strong>
      ${docs.length ? docs.map(d => `<span class="badge bg-primary-subtle text-primary border rounded-pill me-1 mb-1">${DOC_LABELS_V177[d] || d}</span>`).join('') : '<span class="small text-muted">Tidak ada dokumen wajib dipilih.</span>'}
    </div>
    <div class="mb-3">
      <strong class="small d-block mb-1">Kebutuhan / RAB (LKB): ${lkbList.length} item</strong>
      ${lkbList.length ? `<ul class="small mb-0 ps-3">${lkbList.map(x => `<li>${x.Nama_Barang} (${x.Qty_Rencana} ${x.Satuan}) — ${rp(x.Est_Total)}</li>`).join('')}</ul>` : '<span class="small text-muted">Belum ada item LKB.</span>'}
    </div>
    <div>
      <strong class="small d-block mb-2">Riwayat & Foto Realisasi (${realList.length}):</strong>
      ${realList.length ? realList.map(r => `
        <div class="border rounded-3 p-2 mb-2 small d-flex justify-content-between align-items-center gap-2">
          <div>
            <div class="fw-semibold">${r.Keterangan || '-'}</div>
            <div class="text-muted">${fmtTgl(r.Tanggal)} • ${r.ID_CC} • ${r.Metode}</div>
          </div>
          <div class="text-end">
            <div class="fw-bold text-danger">${rp(r.Nominal_Rp)}</div>
            ${r.Link_Bukti ? `<a href="${r.Link_Bukti}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill py-0 px-2 mt-1"><i class="bi bi-image me-1"></i>Foto</a>` : ''}
          </div>
        </div>
      `).join('') : '<span class="small text-muted">Belum ada realisasi tercatat.</span>'}
    </div>
  `;

  const footer = `
    <button class="btn btn-primary rounded-pill px-3" onclick="generateDokumenProject('${p.ID_Project}', 'PROPOSAL')"><i class="bi bi-file-earmark-richtext me-1"></i>Proposal Sponsorship</button>
    <button class="btn btn-outline-dark rounded-pill px-3" onclick="generateDokumenProject('${p.ID_Project}', 'SURAT_IZIN')"><i class="bi bi-file-earmark-text me-1"></i>Surat Izin</button>
    <button type="button" class="btn btn-secondary rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>
  `;
  showModalPreview(`<i class="bi bi-kanban me-2"></i>${p.Nama_Project}`, html, footer);
}

// 7. Generator Proposal Sponsorship & Surat Izin (Siap Print / PDF)
// 7. Generator Proposal Sponsorship & Surat Izin (Anti Pop-up Blocker via Modal + Hidden Iframe Print)
function generateDokumenProject(id_project, mode) {
  const p = (DASH?.projectList || []).find(x => x.ID_Project === id_project);
  if (!p) return;
  const lkbList = (DASH?.lkbList || []).filter(x => String(x.ID_Project || '').toUpperCase() === id_project.toUpperCase());
  const kontakPIC = getSponsorContactsText();
  const rek = REKENING_TUJUAN.DEFAULT || { bank: 'BCA', no_rek: '-', atas_nama: 'Kas RW 28' };

  const rabRows = lkbList.length
    ? lkbList.map((x, i) => `<tr><td style="text-align:center;">${i + 1}</td><td>${x.Nama_Barang}</td><td style="text-align:center;">${x.Qty_Rencana} ${x.Satuan}</td><td style="text-align:right;">${rp(x.Est_Harga_Satuan)}</td><td style="text-align:right;">${rp(x.Est_Total)}</td></tr>`).join('')
    : `<tr><td colspan="4">Estimasi Anggaran Global Project</td><td style="text-align:right;">${rp(p.Est_Anggaran_Rp)}</td></tr>`;

  const isProposal = mode === 'PROPOSAL';
  const docTitle = `${isProposal ? 'Proposal Sponsorship' : 'Surat Izin Project'} — ${p.Nama_Project}`;

  const docBody = `
    <div class="kop" style="border-bottom:3px double #0f172a;padding-bottom:10px;margin-bottom:20px;text-align:center;">
      <h2 style="margin:0;font-size:20px;letter-spacing:0.5px;">PENGURUS RW 28 — GRAND KENCANA T1</h2>
      <p style="margin:2px 0 0;font-size:12px;color:#475569;">Purwosari, Kabupaten Pasuruan, Jawa Timur</p>
    </div>
    ${isProposal ? `
      <div style="text-align:center;margin-bottom:18px;">
        <h1 style="font-size:20px;margin:0;">PROPOSAL SPONSORSHIP & DUKUNGAN KEGIATAN</h1>
        <div style="font-size:14px;font-weight:600;color:#0d9488;">${p.Nama_Project} (${p.RT_Scope})</div>
      </div>
      <h3 style="font-size:15px;margin:18px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">1. Latar Belakang & Detail Kegiatan</h3>
      <p style="font-size:13px;white-space:pre-wrap;">${p.Keterangan || 'Kegiatan pembangunan / perawatan fasilitas lingkungan warga RW 28 Grand Kencana T1.'}</p>
      <h3 style="font-size:15px;margin:18px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">2. Jadwal Pelaksanaan</h3>
      <p style="font-size:13px;">Tanggal: <strong>${p.Tgl_Mulai ? fmtTgl(p.Tgl_Mulai) : '-'}</strong> s/d <strong>${p.Tgl_Selesai ? fmtTgl(p.Tgl_Selesai) : '-'}</strong> • Penanggung Jawab (PIC): <strong>${p.PIC || '-'}</strong></p>
      <h3 style="font-size:15px;margin:18px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">3. Rencana Anggaran Biaya (RAB)</h3>
      <table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:13px;">
        <thead><tr><th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;">No</th><th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;">Uraian</th><th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;">Qty</th><th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;">Harga Satuan</th><th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;">Total</th></tr></thead>
        <tbody>${rabRows}</tbody>
        <tfoot><tr><th colspan="4" style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;text-align:left;">Total Estimasi Anggaran</th><th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;text-align:right;">${rp(p.Est_Anggaran_Rp)}</th></tr></tfoot>
      </table>
      <h3 style="font-size:15px;margin:18px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">4. Rekening Dukungan / Sponsorship</h3>
      <p style="font-size:13px;">Bank <strong>${rek.bank}</strong> • No. Rekening: <strong>${rek.no_rek}</strong> a.n. <strong>${rek.atas_nama}</strong></p>
      <h3 style="font-size:15px;margin:18px 0 6px;border-bottom:1px solid #cbd5e1;padding-bottom:4px;">5. Narahubung Resmi (RW, Sekretaris & Bendahara)</h3>
      <ul style="font-size:13px;">${kontakPIC.map(k => `<li><strong>${k.nama}</strong> (${k.role}) — WhatsApp: ${k.wa}</li>`).join('')}</ul>
    ` : `
      <p style="font-size:13px;text-align:right;">Purwosari, ${fmtTgl(new Date())}</p>
      <p style="font-size:13px;"><strong>Perihal:</strong> Permohonan Izin / Pemberitahuan Pelaksanaan Kegiatan<br/><strong>Kepada Yth:</strong> Pengurus Terkait (RT / RW / Kelurahan / Kecamatan)</p>
      <p style="font-size:13px;">Dengan hormat, kami pengurus lingkungan RW 28 Grand Kencana T1 bermaksud melaksanakan kegiatan:</p>
      <table style="width:100%;border-collapse:collapse;margin:10px 0;font-size:13px;"><tbody>
        <tr><td style="border:1px solid #94a3b8;padding:6px 8px;width:32%;"><strong>Nama Kegiatan</strong></td><td style="border:1px solid #94a3b8;padding:6px 8px;">${p.Nama_Project}</td></tr>
        <tr><td style="border:1px solid #94a3b8;padding:6px 8px;"><strong>Lokasi / Scope</strong></td><td style="border:1px solid #94a3b8;padding:6px 8px;">${p.RT_Scope} — Grand Kencana T1</td></tr>
        <tr><td style="border:1px solid #94a3b8;padding:6px 8px;"><strong>Pelaksanaan</strong></td><td style="border:1px solid #94a3b8;padding:6px 8px;">${p.Tgl_Mulai ? fmtTgl(p.Tgl_Mulai) : '-'} s/d ${p.Tgl_Selesai ? fmtTgl(p.Tgl_Selesai) : '-'}</td></tr>
        <tr><td style="border:1px solid #94a3b8;padding:6px 8px;"><strong>Detail Kegiatan</strong></td><td style="border:1px solid #94a3b8;padding:6px 8px;">${p.Keterangan || '-'}</td></tr>
        <tr><td style="border:1px solid #94a3b8;padding:6px 8px;"><strong>PIC Kegiatan</strong></td><td style="border:1px solid #94a3b8;padding:6px 8px;">${p.PIC || '-'}</td></tr>
      </tbody></table>
      <p style="font-size:13px;">Demikian surat permohonan / pemberitahuan ini kami sampaikan. Atas perhatian dan dukungannya kami ucapkan terima kasih.</p>
    `}
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;text-align:center;margin-top:36px;font-size:13px;">
      <div>Mengetahui,<br/><strong>Ketua RW 28</strong><div style="height:64px;"></div>( ________________ )</div>
      <div>Hormat kami,<br/><strong>Sekretaris</strong><div style="height:64px;"></div>( ________________ )</div>
      <div>Pelaksana,<br/><strong>Bendahara / PIC</strong><div style="height:64px;"></div>( ${p.PIC || '________________'} )</div>
    </div>
  `;

  window._lastGeneratedDocHtml = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/><title>${docTitle}</title><style>body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;padding:28px;line-height:1.5;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #94a3b8;padding:6px 8px;}th{background:#f1f5f9;}@media print{body{padding:10px;}}</style></head><body>${docBody}</body></html>`;

  const footer = `
    <button class="btn btn-primary rounded-pill px-4" onclick="printLastGeneratedDoc()"><i class="bi bi-printer me-1"></i>Cetak / Simpan PDF</button>
    <button type="button" class="btn btn-secondary rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>
  `;
  showModalPreview(`<i class="bi bi-file-earmark-text me-2"></i>${docTitle}`, `<div class="p-3 bg-white border rounded-3">${docBody}</div>`, footer);
}

function printLastGeneratedDoc() {
  const html = window._lastGeneratedDocHtml || '';
  if (!html) return;
  let iframe = document.getElementById('hiddenPrintFrame');
  if (iframe) iframe.remove();
  iframe = document.createElement('iframe');
  iframe.id = 'hiddenPrintFrame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }, 250);
}

// 8. Hook ke renderAdminDashboard
const _origRenderAdminDashboard_v177 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  upgradeFormProjectUI();
  if (_origRenderAdminDashboard_v177) _origRenderAdminDashboard_v177();
};
// =========================================================================
// FIX BACKDROP NYANGKUT (.modal-backdrop.fade.show) SAAT MODAL DITUTUP
// =========================================================================
const _origShowModalPreview_fixBackdrop = typeof showModalPreview === 'function' ? showModalPreview : null;
showModalPreview = function(title, bodyHtml, footerHtml) {
  const modalEl = document.getElementById('modalPreview') || document.querySelector('.modal');
  if (modalEl) {
    // Bersihkan backdrop ganda jika ada sebelum update isi
    const backdrops = document.querySelectorAll('.modal-backdrop');
    if (backdrops.length > 1) {
      backdrops.forEach((b, i) => { if (i > 0) b.remove(); });
    }

    // Daftarkan event cleanup 1x saja setiap kali modal ditutup
    if (!modalEl.dataset.backdropCleanBound) {
      modalEl.dataset.backdropCleanBound = '1';
      modalEl.addEventListener('hidden.bs.modal', () => {
        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
        document.body.classList.remove('modal-open');
        document.body.style.removeProperty('overflow');
        document.body.style.removeProperty('padding-right');
      });
    }

    // Jika modal sudah sedang terbuka, cukup ganti isinya (jangan panggil new bootstrap.Modal().show() lagi)
    if (modalEl.classList.contains('show')) {
      const tEl = modalEl.querySelector('.modal-title');
      const bEl = modalEl.querySelector('.modal-body');
      const fEl = modalEl.querySelector('.modal-footer');
      if (tEl) tEl.innerHTML = title;
      if (bEl) bEl.innerHTML = bodyHtml;
      if (fEl) fEl.innerHTML = footerHtml;
      return;
    }
  }
  if (_origShowModalPreview_fixBackdrop) {
    _origShowModalPreview_fixBackdrop(title, bodyHtml, footerHtml);
  }
};
// =========================================================================
// PATCH v17.8 — TOGGLE SPONSORSHIP, 2-LEVEL APPROVAL (RT/RW) & GENERATE DRIVE
// =========================================================================

// 1. Upgrade Form Project + Toggle Paket Sponsorship
function upgradeFormProjectSponsorUI() {
  const form = document.querySelector('#tabAProject form[onsubmit="handleSubmitProject(event)"]');
  if (!form || form.dataset.upgradedV178) return;
  form.dataset.upgradedV178 = '1';

  const submitBtnCol = form.querySelector('button[type="submit"]')?.closest('.col-12');
  const sponsorBox = document.createElement('div');
  sponsorBox.className = 'col-12';
  sponsorBox.innerHTML = `
    <div class="p-3 bg-light rounded-3 border">
      <div class="form-check form-switch mb-0">
        <input class="form-check-input" type="checkbox" id="prSponsorToggle" onchange="toggleSponsorConfigBox()" />
        <label class="form-check-label fw-semibold text-primary" for="prSponsorToggle">
          Aktifkan Proposal Sponsorship & Paket Dukungan
        </label>
      </div>
      <div id="prSponsorConfigWrap" class="mt-3 d-none">
        <div class="small text-muted mb-2">Atur maksimal 4 paket sponsorship (kosongkan jika tidak dipakai):</div>
        <div class="row g-2">
          ${[1, 2, 3, 4].map(i => `
            <div class="col-12 col-md-3">
              <input type="text" class="form-control form-control-sm" id="pkt${i}Nama" placeholder="Nama Paket ${i}" value="${i === 1 ? 'Platinum' : i === 2 ? 'Gold' : i === 3 ? 'Silver' : 'Donatur Bebas'}" />
            </div>
            <div class="col-12 col-md-3">
              <input type="text" class="form-control form-control-sm" id="pkt${i}Nom" placeholder="Nominal / Bentuk" value="${i === 1 ? '≥ Rp 2.500.000' : i === 2 ? 'Rp 1.000.000 – 2.499.000' : i === 3 ? 'Rp 500.000 – 999.000' : 'Sukarela / In-Kind'}" />
            </div>
            <div class="col-12 col-md-6">
              <input type="text" class="form-control form-control-sm" id="pkt${i}Ben" placeholder="Benefit & Publikasi" value="${i === 1 ? 'Logo utama di spanduk, publikasi grup & Portal Warga RW 28' : i === 2 ? 'Logo sedang di spanduk & publikasi Portal Warga RW 28' : i === 3 ? 'Pencantuman nama/logo di banner acara' : 'Ucapan terima kasih di LPJ & Portal Warga'}" />
            </div>
          `).join('')}
          <div class="col-12 mt-2">
            <input type="text" class="form-control form-control-sm" id="pktCatatan" placeholder="Catatan tambahan sponsorship (opsional)" />
          </div>
        </div>
      </div>
    </div>
  `;
  if (submitBtnCol) form.insertBefore(sponsorBox, submitBtnCol);
  else form.appendChild(sponsorBox);
}

function toggleSponsorConfigBox() {
  const on = document.getElementById('prSponsorToggle')?.checked;
  const wrap = document.getElementById('prSponsorConfigWrap');
  if (wrap) wrap.classList.toggle('d-none', !on);
}

// 2. Override handleSubmitProject untuk menyimpan Sponsor_Config JSON
handleSubmitProject = async function(e) {
  e.preventDefault();
  const docs = Array.from(document.querySelectorAll('.pr-doc-chk:checked')).map(c => c.value);
  const spOn = Boolean(document.getElementById('prSponsorToggle')?.checked);
  if (spOn && !docs.includes('PROPOSAL_SPONSOR')) docs.push('PROPOSAL_SPONSOR');

  const packages = [];
  if (spOn) {
    for (let i = 1; i <= 4; i++) {
      const nama = (document.getElementById(`pkt${i}Nama`)?.value || '').trim();
      const nominal = (document.getElementById(`pkt${i}Nom`)?.value || '').trim();
      const benefit = (document.getElementById(`pkt${i}Ben`)?.value || '').trim();
      if (nama) packages.push({ nama, nominal, benefit });
    }
  }
  const sponsorConfig = JSON.stringify({
    enabled: spOn,
    packages,
    catatan: (document.getElementById('pktCatatan')?.value || '').trim()
  });

  const res = await api(
    {
      action: 'submitProject',
      id_admin: SESSION.id_admin,
      nama: document.getElementById('prNama').value,
      rt_scope: document.getElementById('prScope').value,
      est_anggaran: document.getElementById('prEst').value,
      pic: document.getElementById('prPic').value,
      tgl_mulai: document.getElementById('prMulai')?.value || '',
      tgl_selesai: document.getElementById('prSelesai')?.value || '',
      keterangan: document.getElementById('prKet')?.value || '',
      dokumen_wajib: docs.join(','),
      sponsor_config: sponsorConfig
    },
    'Menyimpan Project...',
    'Menyimpan detail, dokumen wajib & konfigurasi sponsorship.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) {
    e.target.reset();
    toggleSponsorConfigBox();
    loadDashboard();
  }
};

// 3. Approval 2 Tingkat (RT -> RW)
async function handleApproveProject(id_project, stage, decision) {
  const conf = await Swal.fire({
    title: `${decision === 'APPROVED' ? 'Setujui' : 'Tolak'} Project (${stage})?`,
    text: `Project ${id_project} akan di-${decision} pada tahap ${stage}.`,
    icon: decision === 'APPROVED' ? 'question' : 'warning',
    showCancelButton: true,
    confirmButtonText: decision === 'APPROVED' ? 'Ya, Setujui' : 'Ya, Tolak',
    confirmButtonColor: decision === 'APPROVED' ? '#198754' : '#dc3545'
  });
  if (!conf.isConfirmed) return;

  const res = await api(
    { action: 'approveProject', id_admin: SESSION.id_admin, id_project, stage, decision },
    `Memproses Approval ${stage}...`,
    'Menyimpan status persetujuan ke database.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) loadDashboard();
}

// 4. Override renderProjects dengan badge 2-level approval & tombol Approve RT/RW
renderProjects = function() {
  const list = DASH.projectList || [];
  const f = getAdminRoleFlags();
  const canEdit = f.isSuper || f.isBend || f.isRT;

  setHtml('listProjects', list.length ? list.map(p => {
    const st = String(p.Status || 'AKTIF').toUpperCase();
    const isClosed = isFinalClosedStatus(st);
    const isDone = st === 'SELESAI';
    const est = Number(p.Est_Anggaran_Rp || 0);
    const real = Number(p.Realisasi_Rp || 0);
    const pct = est > 0 ? Math.min(100, Math.round((real / est) * 100)) : 0;

    const badgeSt = `<span class="badge ${getStatusBadgeClass(st)} rounded-pill ms-1">${st}</span>`;
    let approvalBtns = '';
    if (st === 'PENDING_RT' && (f.isRT || f.isSuper)) {
      approvalBtns = `
        <button class="btn btn-sm btn-success rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RT','APPROVED')"><i class="bi bi-check2 me-1"></i>Approve RT</button>
        <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RT','REJECTED')">Tolak</button>`;
    } else if (st === 'PENDING_RW' && (f.isRW || f.isSuper)) {
      approvalBtns = `
        <button class="btn btn-sm btn-success rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RW','APPROVED')"><i class="bi bi-check2-all me-1"></i>Approve RW</button>
        <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="handleApproveProject('${p.ID_Project}','RW','REJECTED')">Tolak</button>`;
    }

    return `<div class="list-item-card">
      <div class="d-flex flex-column flex-md-row justify-content-between gap-2">
        <div class="flex-grow-1">
          <div class="fw-bold">${p.Nama_Project} (${p.RT_Scope}) ${badgeSt}</div>
          <div class="small text-muted">${p.ID_Project} • PIC: ${p.PIC || '-'} ${p.Tgl_Mulai ? `• ${fmtTgl(p.Tgl_Mulai)}` : ''}</div>
          ${p.Keterangan ? `<div class="small text-muted mt-1">${p.Keterangan}</div>` : ''}
          <div class="progress mt-2" style="height:6px;max-width:340px;border-radius:99px;">
            <div class="progress-bar bg-${pct >= 100 ? 'success' : 'primary'}" style="width:${pct}%"></div>
          </div>
          <div class="small text-muted mt-1">Realisasi: <strong>${rp(real)}</strong> / ${rp(est)} (${pct}%)</div>
        </div>
        <div class="d-flex flex-column align-items-start align-items-md-end justify-content-between gap-2">
          <div class="d-flex gap-2 flex-wrap">
            <button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openDetailProject('${p.ID_Project}')"><i class="bi bi-eye me-1"></i>Detail</button>
            ${approvalBtns}
            ${(!isClosed && !isDone && st === 'AKTIF' && canEdit) ? `<button class="btn btn-sm btn-success rounded-pill" onclick="promptRealisasiProject('${p.ID_Project}', '${String(p.Nama_Project).replace(/'/g, "\\'")}')"><i class="bi bi-camera me-1"></i>+ Realisasi</button>` : ''}
            ${(!isClosed && !isDone && st === 'AKTIF' && canEdit) ? `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptTutupProject('${p.ID_Project}', '${String(p.Nama_Project).replace(/'/g, "\\'")}', ${est}, ${real})"><i class="bi bi-check2-circle me-1"></i>Selesai</button>` : ''}
          </div>
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada project.</div>');
};

// 5. Generate Dokumen ke Google Drive langsung (Template A & Template B)
async function generateDocProjectToDrive(id_project, mode) {
  const rek = REKENING_TUJUAN.DEFAULT || { bank: 'BCA', no_rek: '-', atas_nama: 'Kas RW 28 Grand Kencana' };
  const res = await api(
    {
      action: 'generateDocProjectDrive',
      id_admin: SESSION.id_admin,
      id_project,
      mode,
      bank: rek.bank,
      no_rek: rek.no_rek,
      atas_nama: rek.atas_nama
    },
    'Membuat Google Docs di Drive...',
    'Mengisi template, RAB dinamis, TTD & stempel resmi.',
    true
  );
  if (res.ok && res.url) {
    Swal.fire({
      icon: 'success',
      title: 'Dokumen Berhasil Dibuat!',
      html: `<div class="small mb-2">${res.msg}</div><a href="${res.url}" target="_blank" rel="noopener" class="btn btn-primary rounded-pill px-4"><i class="bi bi-google me-1"></i>Buka di Google Docs</a>`,
      showConfirmButton: false,
      showCloseButton: true
    });
  } else {
    Swal.fire('Gagal', res.msg || 'Gagal membuat dokumen.', 'error');
  }
}

// 6. Sambungkan tombol di openDetailProject ke Google Drive generator
const _origOpenDetailProject_v178 = typeof openDetailProject === 'function' ? openDetailProject : null;
openDetailProject = function(id_project) {
  if (_origOpenDetailProject_v178) _origOpenDetailProject_v178(id_project);
  const modalEl = document.getElementById('modalPreview') || document.querySelector('.modal');
  const fEl = modalEl ? modalEl.querySelector('.modal-footer') : null;
  if (fEl) {
    fEl.innerHTML = `
      <button class="btn btn-primary rounded-pill px-3" onclick="generateDocProjectToDrive('${id_project}', 'PROPOSAL')"><i class="bi bi-file-earmark-richtext me-1"></i>Proposal (Drive)</button>
      <button class="btn btn-outline-dark rounded-pill px-3" onclick="generateDocProjectToDrive('${id_project}', 'SURAT_IZIN')"><i class="bi bi-file-earmark-text me-1"></i>Surat Izin (Drive)</button>
      <button type="button" class="btn btn-secondary rounded-pill px-3" data-bs-dismiss="modal">Tutup</button>
    `;
  }
};

// 7. Hook renderAdminDashboard
const _origRenderAdminDashboard_v178 = typeof renderAdminDashboard === 'function' ? renderAdminDashboard : null;
renderAdminDashboard = function() {
  if (_origRenderAdminDashboard_v178) _origRenderAdminDashboard_v178();
  upgradeFormProjectSponsorUI();
};