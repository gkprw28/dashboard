/**
 * FRONTEND APP — GRAND KENCANA T1 (RW 28)
 * Versi: v15.6 (Konfirmasi Project Selesai + Parkir Sisa Dana ke CC-P + Single Input Blok X-## + Password DOB + localStorage)
 * Fitur:
 * - Login Warga: Input tunggal Blok X-## (auto-masking A-I + 2 digit) sebagai username native browser
 * - Login Warga: Password Tanggal Lahir (DD-MM-YYYY) + Show/Hide + Auto Save Password Browser
 * - Split Blok Input A-I + "-" + 2 digit angka tetap dipakai di Form Admin
 * - Persistent Login Session pakai localStorage (tetap login walau browser ditutup)
 * - Fix deteksi ?rewe=28 (support search query & hash fallback)
 * - Preview Total untuk Warga & Admin (semua lampiran gambar/PDF dibuka di tab baru)
 * - Pengumuman Board Full Color (INFO / PENTING / KERJA_BAKTI) + Masa Berlaku / Sisa Hari
 * - Strict RBAC Admin Buttons & Tabs
 * - Global Loading Spinner + Progress Bar HANYA saat aksi submit/approve/void/update (tidak muncul saat load/fetch data)
 * - Auto Form Focus Blur (Spotlight Effect) saat user sedang mengisi form
 * - Notifikasi Badge Otomatis di Tab Admin (Approval & Tiket/Update Warga) sesuai Role Admin
 * - Mobile Responsive Action Bar & Cards di laman Admin
 * - Auto Compress & Resize Gambar via HTML5 Canvas (max 1280px, JPEG 0.72) sebelum upload Base64
 * - Tutup Project dengan tombol "Project Selesai" + konfirmasi admin + parkir sisa (Dana Aktual - Realisasi) ke CC-P
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';

const urlParams = new URLSearchParams(window.location.search);
const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
const hashParams = new URLSearchParams(hashQuery);
const reweToken = (urlParams.get('rewe') || hashParams.get('rewe') || '').trim();
const IS_ADMIN_URL = reweToken === ADMIN_TOKEN;
const SESSION_KEY = IS_ADMIN_URL ? 'gk_session_admin_v15' : 'gk_session_warga_v15';

let SESSION = null;
let BLOK_LIST = [];
let DASH = null;

// Gunakan localStorage agar session tetap awet walau browser/tab ditutup
function getStoredSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function saveSession(obj) { SESSION = obj; localStorage.setItem(SESSION_KEY, JSON.stringify(obj)); }
function clearSession() { SESSION = null; localStorage.removeItem(SESSION_KEY); }
function rp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }
function showEl(id, show) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); }
function toast(icon, title) { Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false }); }

// ==================== GLOBAL LOADER (SPINNER + PROGRESS BAR) ====================
let _loaderTimer = null;
let _loaderProgress = 0;
let _loaderActiveCount = 0;

function showLoader(title = 'Memproses Data...', sub = 'Mohon tunggu, jangan klik menu lain.') {
  _loaderActiveCount++;
  const el = document.getElementById('globalLoader');
  const tEl = document.getElementById('loaderTitle');
  const sEl = document.getElementById('loaderSub');
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPercent');

  if (!el) return;
  if (tEl) tEl.textContent = title;
  if (sEl) sEl.textContent = sub;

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
      if (activeCard && activeCard !== card) {
        activeCard.classList.remove('is-focused-card');
      }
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

  if (letter && nums.length > 0) {
    el.value = `${letter}-${nums}`;
  } else {
    el.value = letter;
  }

  if (letter && nums.length === 2 && nextId) {
    const nxt = document.getElementById(nextId);
    if (nxt) nxt.focus();
  }
}

// ==================== SPLIT BLOK INPUT (A-I + 2 DIGIT - FORM ADMIN) ====================
function handleBlokLetterInput(el, nextId) {
  let v = el.value.toUpperCase().replace(/[^A-I]/g, '');
  el.value = v.slice(0, 1);
  if (el.value.length === 1 && nextId) {
    const nxt = document.getElementById(nextId);
    if (nxt) nxt.focus();
  }
}

function handleBlokNumInput(el, nextId) {
  let v = el.value.replace(/\D/g, '');
  el.value = v.slice(0, 2);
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

// Otomatis bungkus panggilan API dengan Global Loader HANYA jika useLoader = true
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
        let w = img.width;
        let h = img.height;

        if (w > maxWidth || h > maxHeight) {
          const ratio = Math.min(maxWidth / w, maxHeight / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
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

window.addEventListener('DOMContentLoaded', async () => {
  const ym = new Date().toISOString().slice(0, 7);
  ['bPeriode', 'tnPeriode'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ym; });
  const pgSampai = document.getElementById('pgSampai');
  if (pgSampai) {
    const d = new Date(); d.setDate(d.getDate() + 7);
    pgSampai.value = d.toISOString().slice(0, 10);
  }
  document.body.classList.toggle('mode-admin', IS_ADMIN_URL);
  document.getElementById('topbarSubtitle').textContent = IS_ADMIN_URL ? 'Panel Pengurus & Admin RW 28' : 'Portal Digital Warga RW 28 • Purwosari';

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
  document.getElementById('badgeUserRole').textContent = isWarga ? `${SESSION.id_rumah} • ${SESSION.nama}` : `${SESSION.role} • ${SESSION.nama}`;

  showEl('viewWarga', isWarga); showEl('viewAdmin', !isWarga);
  if (isWarga) {
    document.getElementById('wHeroGreeting').textContent = `Halo, ${SESSION.nama}!`;
    document.getElementById('wHeroBlok').textContent = `Blok ${SESSION.id_rumah} • ${SESSION.rt}`;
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
  if (f.isSuper || f.isBend || f.isRT) {
    approvalCount = pendingTrxList.length;
  } else if (f.isHipam) {
    approvalCount = pendingTrxList.filter(t => String(t.Mode_Ref || '').toUpperCase() === 'HIPAM').length;
  }
  setTabBadge('navAApproval', approvalCount, 'bg-danger');

  const tiketList = DASH.tiketList || [];
  const needReviewTiket = tiketList.filter(k => {
    const st = String(k.Status || '').toUpperCase();
    const jn = String(k.Jenis || '').toUpperCase();
    if (f.isSuper || f.isSek) {
      return st === 'BARU' || st === 'PENDING_SEKRETARIS';
    }
    if (f.isRT || f.isBend) {
      return st === 'BARU' && jn !== 'UPDATE_DATA';
    }
    return false;
  }).length;
  setTabBadge('navATiket', needReviewTiket, 'bg-warning text-dark');

  const kpiPending = document.getElementById('aKpiPending');
  if (kpiPending) kpiPending.textContent = approvalCount;
}

function logout() { clearSession(); showLoginScreen(); }

async function handleLoginWarga(e) {
  e.preventDefault();
  const blok = (document.getElementById('wBlok')?.value || '').trim().toUpperCase();
  if (!/^[A-I]-\d{2}$/.test(blok)) {
    return Swal.fire('Format Salah', 'Ketik blok A–I dan 2 digit angka (contoh: A-01).', 'warning');
  }

  const rawDob = (document.getElementById('wDob').value || '').trim();
  const m = rawDob.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return Swal.fire('Format Salah', 'Masukkan tanggal lahir 8 digit (DD-MM-YYYY), contoh: 06081998.', 'warning');
  const dobIso = `${m[3]}-${m[2]}-${m[1]}`;

  const res = await api(
    { action: 'loginWarga', id_rumah: blok, tgl_lahir: dobIso, no_hp: document.getElementById('wHp').value },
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
    { action: 'loginAdmin', username: document.getElementById('aUser').value, pin: document.getElementById('aPin').value, token: ADMIN_TOKEN },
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

// ==================== PENGUMUMAN BOARD FULL COLOR ====================
function renderPengumumanBoard(pList) {
  showEl('boxPengumumanWarga', pList.length > 0);
  if (!pList.length) return;
  const meta = {
    INFO: { icon: 'bi-info-circle-fill', label: 'INFO' },
    PENTING: { icon: 'bi-exclamation-triangle-fill', label: 'PENTING' },
    KERJA_BAKTI: { icon: 'bi-tools', label: 'KERJA BAKTI' }
  };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  document.getElementById('listPengumumanWarga').innerHTML = pList.map(p => {
    const k = String(p.Kategori || 'INFO').toUpperCase();
    const m = meta[k] || meta.INFO;
    let badgeDur = '';
    if (p.Berlaku_Sampai) {
      const exp = new Date(p.Berlaku_Sampai + 'T00:00:00');
      const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
      badgeDur = diffDays <= 0 ? 'Berakhir hari ini' : `Tampil ${diffDays} hari lagi (s/d ${p.Berlaku_Sampai})`;
    }
    return `<div class="col-12 col-md-4">
      <div class="ann-card ann-${k}">
        <i class="bi ${m.icon} ann-icon-bg"></i>
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="badge bg-light text-dark rounded-pill"><i class="bi ${m.icon} me-1"></i>${m.label}</span>
          <span class="small opacity-75">${p.Tanggal || ''}</span>
        </div>
        <div class="fw-bold fs-6 mb-1">${p.Judul}</div>
        <div class="small opacity-90 mb-2">${p.Isi}</div>
        ${badgeDur ? `<div class="small opacity-75"><i class="bi bi-clock me-1"></i>${badgeDur}</div>` : ''}
      </div>
    </div>`;
  }).join('');
}

function renderWargaDashboard() {
  renderPengumumanBoard(DASH.pengumuman || []);

  const info = DASH.tagihanInfo || {};
  document.getElementById('wKpiTotal').textContent = rp(info.totalAkumulasi);
  document.getElementById('wKpiInfo').textContent = info.totalAkumulasi > 0 ? 'Segera lunasi sebelum jatuh tempo' : 'Semua tagihan lunas!';
  document.getElementById('wKpiIuran').textContent = rp(info.iuranTotal);
  document.getElementById('wKpiIuranStatus').textContent = info.iuranTotal > 0 ? 'Belum Lunas' : 'Lunas';
  document.getElementById('wKpiHipam').textContent = rp(info.hipamTotal);
  document.getElementById('wKpiHipamStatus').textContent = info.hipamTotal > 0 ? 'Belum Lunas' : 'Lunas';
  document.getElementById('wTarifBadge').textContent = `Tarif RT: ${rp(DASH.activeTarif?.iuran_rt || 40000)}`;
  syncNominalWarga();

  const trx = DASH.myTrx || [];
  document.getElementById('listWTrx').innerHTML = trx.length ? trx.slice().reverse().map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div><div class="small text-muted">${t.Tanggal} • ${t.Keterangan || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-${t.Status_Verif === 'APPROVED' ? 'success' : t.Status_Verif === 'PENDING' ? 'warning text-dark' : 'secondary'} rounded-pill">${t.Status_Verif}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${t.Status_Verif === 'PENDING' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat pembayaran.</div>';

  const mtr = DASH.myMeter || [];
  document.getElementById('listWMeter').innerHTML = mtr.length ? mtr.slice().reverse().map(m => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir}</div></div><div class="d-flex gap-2 align-items-center"><div class="text-end me-1"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye me-1"></i>Preview</button></div></div>`).join('') : '<div class="text-muted small">Belum ada data meter air.</div>';

  const tkt = DASH.myTiket || [];
  document.getElementById('listWTiket').innerHTML = tkt.length ? tkt.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-info-subtle text-info rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${(k.Status === 'BARU' || k.Status === 'PENDING_SEKRETARIS') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada pengajuan.</div>';
}

function syncNominalWarga() {
  if (!DASH) return;
  const j = document.getElementById('bJenis').value;
  document.getElementById('bNominal').value = j === 'IURAN_RT' ? (DASH.activeTarif?.iuran_rt || 40000) : (j === 'HIPAM' ? (DASH.tagihanInfo?.hipamTotal || 0) : '');
}

function renderAdminDashboard() {
  document.getElementById('aKpiCash').textContent = rp(DASH.posisiKas?.cash?.saldo || 0);
  document.getElementById('aKpiTransfer').textContent = rp(DASH.posisiKas?.transfer?.saldo || 0);
  document.getElementById('aKpiPending').textContent = (DASH.pendingTrx || []).length;
  document.getElementById('aKpiTarif').textContent = rp(DASH.activeTarif?.iuran_rt || 40000);
  const ccList = DASH.saldoCC || [];
  document.getElementById('exCC').innerHTML = ccList.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
  document.getElementById('listSaldoCC').innerHTML = ccList.map(c => `<div class="col-6 col-md-4"><div class="list-item-card mb-0"><div class="small text-muted fw-semibold">${c.id_cc} • ${c.nama}</div><div class="fs-5 fw-bold mt-1">${rp(c.saldo)}</div></div></div>`).join('');
  renderPendingTrxList(); renderAdminTrxHistory(); renderAdminMeter(); renderAdminTiket(); renderProjects(); renderRekapWarga();
  updateAdminBadges();
}

function renderPendingTrxList() {
  const q = (document.getElementById('fPendingCari')?.value || '').toLowerCase();
  const list = (DASH.pendingTrx || []).filter(t => !q || String(t.ID_Rumah_Ref).toLowerCase().includes(q) || String(t.ID_Transaksi).toLowerCase().includes(q));
  document.getElementById('listPendingTrx').innerHTML = list.length ? list.map(t => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-start gap-2"><div><div class="fw-bold">${t.ID_Rumah_Ref} (${t.RT}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref}</span></div><div class="small text-muted">${t.ID_Transaksi} • ${t.Tanggal} • ${t.Metode}</div><div class="small mt-1">${t.Keterangan || '-'}</div></div><div class="text-start text-md-end border-top border-md-0 pt-2 pt-md-0"><div class="fs-5 fw-bold mb-2">${rp(t.Nominal_Rp)}</div><div class="d-flex gap-2 justify-content-start justify-content-md-end flex-wrap"><button class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye me-1"></i>Preview</button><button class="btn btn-sm btn-success rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button></div></div></div></div>`).join('') : '<div class="text-muted small">Tidak ada antrean sesuai role Anda.</div>';
}

function renderAdminTrxHistory() {
  const list = (DASH.trxHistory || []).slice(0, 20);
  document.getElementById('listTrxHistory').innerHTML = list.length ? list.map(t => `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</div><div class="small text-muted">${t.Tanggal} • ${t.ID_Rumah_Ref || '-'} • ${t.ID_Transaksi}</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span><div class="d-flex gap-2"><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)"><i class="bi bi-eye"></i></button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button></div></div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat.</div>';
}

function renderAdminMeter() {
  const list = (DASH.meterList || []).slice().reverse().slice(0, 25);
  document.getElementById('listAMeter').innerHTML = list.length ? list.map(m => `<div class="list-item-card d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"><div><div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div></div><div class="d-flex align-items-center justify-content-between justify-content-sm-end w-100 w-sm-auto gap-2"><div class="text-start text-sm-end"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye"></i></button></div></div>`).join('') : '<div class="text-muted small">Belum ada data meteran.</div>';
}

function renderAdminTiket() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const list = (DASH.tiketList || []).filter(k => f === 'ALL' || k.Status === f).slice().reverse();
  document.getElementById('listATiket').innerHTML = list.length ? list.map(k => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 flex-wrap align-items-center"><span class="badge bg-secondary rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', true)"><i class="bi bi-eye me-1"></i>Preview</button>${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` : `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update</button>`}</div></div></div>`).join('') : '<div class="text-muted small">Tidak ada data.</div>';
}

// ==================== UNIVERSAL PREVIEW MODAL (WARGA & ADMIN) ====================
function showModalPreview(title, bodyHtml, footerHtml) {
  document.getElementById('modalPreviewTitle').innerHTML = title;
  document.getElementById('modalPreviewBody').innerHTML = bodyHtml;
  document.getElementById('modalPreviewFooter').innerHTML = footerHtml || '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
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
      <div class="col-6"><strong>Tanggal:</strong><br/>${t.Tanggal}</div>
      <div class="col-6"><strong>Nominal:</strong><br/><span class="fs-5 fw-bold text-success">${rp(t.Nominal_Rp)}</span></div>
    </div>
    <div class="p-3 bg-light rounded-3 mb-3"><strong>Keterangan:</strong><br/>${t.Keterangan || '-'}</div>
    ${t.Link_Bukti ? `<a href="${t.Link_Bukti}" target="_blank" rel="noopener" class="btn btn-primary rounded-pill"><i class="bi bi-box-arrow-up-right me-1"></i>Buka Bukti / Lampiran di Tab Baru</a>` : '<div class="text-muted small">Tidak ada lampiran bukti.</div>'}
  `;
  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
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
    ${m.Link_Foto ? `<a href="${m.Link_Foto}" target="_blank" rel="noopener" class="btn btn-info text-white rounded-pill"><i class="bi bi-box-arrow-up-right me-1"></i>Buka Foto Meteran di Tab Baru</a>` : '<div class="text-muted small">Tidak ada foto meteran.</div>'}
  `;
  showModalPreview('<i class="bi bi-droplet-fill me-2"></i>Preview Meter Air HIPAM', html);
}

function openPreviewTiket(id, isAdmin) {
  const pool = [...(DASH.tiketList || []), ...(DASH.myTiket || [])];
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
      <tr><td>KTP / KK</td><td>${lama.link_ktp ? `<a href="${lama.link_ktp}" target="_blank" rel="noopener">KTP Lama</a>` : '-'} / ${lama.link_kk ? `<a href="${lama.link_kk}" target="_blank" rel="noopener">KK Lama</a>` : '-'}</td><td>${baru.link_ktp ? `<a href="${baru.link_ktp}" target="_blank" rel="noopener">KTP Baru</a>` : '-'} / ${baru.link_kk ? `<a href="${baru.link_kk}" target="_blank" rel="noopener">KK Baru</a>` : '-'}</td></tr>
    </tbody></table></div>`;
  } else {
    html += `<div class="p-3 bg-light rounded-3 mt-2">${k.Deskripsi || '-'}</div>`;
    if (k.No_Surat) html += `<div class="mt-2"><strong>No. Surat:</strong> ${k.No_Surat}</div>`;
    if (k.Catatan_Pengurus) html += `<div class="mt-1 small text-muted"><strong>Catatan Pengurus:</strong> ${k.Catatan_Pengurus}</div>`;
    if (k.Link_PDF_Surat) html += `<a href="${k.Link_PDF_Surat}" target="_blank" rel="noopener" class="btn btn-sm btn-primary rounded-pill mt-3"><i class="bi bi-box-arrow-up-right me-1"></i>Buka Lampiran / PDF di Tab Baru</a>`;
  }
  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (isAdmin && k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS') {
    footer = `<button class="btn btn-success rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` + footer;
  }
  showModalPreview('<i class="bi bi-file-earmark-text me-2"></i>Preview Tiket / Pengajuan', html, footer);
}

// ==================== PROJECT, KONFIRMASI SELESAI & SISA DANA KE CC-P ====================
function renderProjects() {
  const list = DASH.projectList || [];
  const f = getAdminRoleFlags();
  const canClose = f.isSuper || f.isBend || f.isRT;

  document.getElementById('listProjects').innerHTML = list.length ? list.map(p => {
    const isDone = String(p.Status || '').toUpperCase() === 'SELESAI';
    const est = Number(p.Est_Anggaran_Rp || 0);
    const real = Number(p.Realisasi_Rp || 0);
    const safeNama = String(p.Nama_Project || '').replace(/'/g, "\\'");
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
          ${(!isDone && canClose) ? `<button class="btn btn-sm btn-outline-primary rounded-pill mt-2" onclick="promptTutupProject('${p.ID_Project}', '${safeNama}', ${est}, ${real})"><i class="bi bi-check2-circle me-1"></i>Project Selesai</button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('') : '<div class="text-muted small">Belum ada project.</div>';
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
      <div class="text-start mb-2">
        <label class="form-label small fw-semibold mb-1">Metode / Rekening Parkir Sisa ke CC-P</label>
        <select id="swMetodeSisa" class="form-select">
          <option value="TRANSFER">TRANSFER</option>
          <option value="CASH">CASH</option>
        </select>
      </div>
      <div class="form-check text-start mt-2">
        <input class="form-check-input" type="checkbox" id="swKonfirmSelesai">
        <label class="form-check-label small fw-semibold" for="swKonfirmSelesai">
          Saya konfirmasi project ini sudah SELESAI & sisa dana diparkir ke CC-P.
        </label>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Konfirmasi Selesai',
    preConfirm: () => {
      if (!document.getElementById('swKonfirmSelesai').checked) {
        Swal.showValidationMessage('Centang konfirmasi project selesai terlebih dahulu.');
        return false;
      }
      return {
        dana_aktual: Number(document.getElementById('swDanaAktual').value || 0),
        metode: document.getElementById('swMetodeSisa').value
      };
    }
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
  document.getElementById('tblRekapWarga').innerHTML = (DASH.rekapWarga || []).map(r => `<tr><td class="fw-bold text-nowrap">${r.id_rumah}</td><td class="text-nowrap">${r.rt}</td><td class="text-nowrap">${r.periode}</td><td class="text-nowrap">${rp(r.nominal_iuran)}</td><td><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span></td></tr>`).join('');
}

function exportRekapCSV() {
  const rows = DASH.rekapWarga || [];
  const csv = ['ID_Rumah,RT,No_HP,Periode,Nominal,Status'].concat(rows.map(r => [r.id_rumah, r.rt, r.no_hp, r.periode, r.nominal_iuran, r.status_iuran].join(','))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `Rekap_Iuran_RW28.csv`; a.click();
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
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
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
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function loadMyProfile() {
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah }, '', '', false);
  if (!res.ok) return; const p = res.profile;
  document.getElementById('pNama').value = p.nama || ''; document.getElementById('pHp').value = p.no_hp || ''; document.getElementById('pDob').value = p.tgl_lahir || ''; document.getElementById('pStatus').value = p.status_hunian || 'PEMILIK'; document.getElementById('pTglKeluar').value = p.tgl_keluar || '';
  document.getElementById('pDocStatus').textContent = `KTP: ${p.has_ktp ? '✓' : '✗'} • KK: ${p.has_kk ? '✓' : '✗'}`; toggleTglKeluar();
}
function toggleTglKeluar() { showEl('wrapTglKeluar', document.getElementById('pStatus').value === 'KONTRAK'); }
async function handleUpdateWarga(e) {
  e.preventDefault();
  const res = await api(
    { action: 'submitUpdateWarga', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, nama: document.getElementById('pNama').value, no_hp: document.getElementById('pHp').value, tgl_lahir: document.getElementById('pDob').value, status_hunian: document.getElementById('pStatus').value, tgl_keluar: document.getElementById('pTglKeluar').value, ktp_base64: await fileToBase64(document.getElementById('pKtp').files[0]), kk_base64: await fileToBase64(document.getElementById('pKk').files[0]) },
    'Mengajukan Perubahan...',
    'Mengompres dokumen & menyimpan pengajuan.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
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
  if (b) document.getElementById('mAwal').value = b.meter_akhir || 0;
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
      isi: document.getElementById('pgIsi').value
    },
    'Mempublikasikan Pengumuman...',
    'Menyimpan ke papan pengumuman warga.',
    true
  );
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}