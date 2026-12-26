/**
 * FRONTEND APP — GRAND KENCANA T1 (RW 28)
 * Versi: v16.0 (Hero Bottom Nav Warga + Bayar Highlight Tengah + 4 Riwayat + 14 Jenis Surat + Profil Read-Only/Edit + Tutup Project CC-P)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';

const urlParams = new URLSearchParams(window.location.search);
const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
const hashParams = new URLSearchParams(hashQuery);
const reweToken = (urlParams.get('rewe') || hashParams.get('rewe') || '').trim();
const IS_ADMIN_URL = reweToken === ADMIN_TOKEN;
const SESSION_KEY = IS_ADMIN_URL ? 'gk_session_admin_v16' : 'gk_session_warga_v16';

let SESSION = null;
let BLOK_LIST = [];
let DASH = null;

function getStoredSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function saveSession(obj) { SESSION = obj; localStorage.setItem(SESSION_KEY, JSON.stringify(obj)); }
function clearSession() { SESSION = null; localStorage.removeItem(SESSION_KEY); }
function rp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }
function showEl(id, show) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); }
function toast(icon, title) { Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false }); }

// Helper konversi Google Drive URL ke embed image preview
function driveEmbedImg(url) {
  if (!url) return '';
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return `https://drive.google.com/uc?export=view&id=${m[1]}`;
  return url;
}

// ==================== GLOBAL LOADER ====================
let _loaderTimer = null, _loaderProgress = 0, _loaderActiveCount = 0;
function showLoader(title = 'Memproses Data...', sub = 'Mohon tunggu...') {
  _loaderActiveCount++;
  const el = document.getElementById('globalLoader');
  if (!el) return;
  document.getElementById('loaderTitle').textContent = title;
  document.getElementById('loaderSub').textContent = sub;
  el.classList.remove('hidden');
  if (_loaderActiveCount === 1) {
    _loaderProgress = 10;
    document.getElementById('loaderBar').style.width = _loaderProgress + '%';
    document.getElementById('loaderPercent').textContent = _loaderProgress + '%';
    clearInterval(_loaderTimer);
    _loaderTimer = setInterval(() => {
      if (_loaderProgress < 92) {
        _loaderProgress = Math.min(92, _loaderProgress + 6);
        document.getElementById('loaderBar').style.width = _loaderProgress + '%';
        document.getElementById('loaderPercent').textContent = _loaderProgress + '%';
      }
    }, 220);
  }
}
function hideLoader() {
  _loaderActiveCount = Math.max(0, _loaderActiveCount - 1);
  if (_loaderActiveCount > 0) return;
  clearInterval(_loaderTimer);
  document.getElementById('loaderBar').style.width = '100%';
  document.getElementById('loaderPercent').textContent = '100%';
  setTimeout(() => { document.getElementById('globalLoader')?.classList.add('hidden'); }, 180);
}

// ==================== MASKING INPUT ====================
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
function getSplitBlok(lId, nId) {
  const l = (document.getElementById(lId)?.value || '').trim().toUpperCase();
  const n = (document.getElementById(nId)?.value || '').trim();
  return (/^[A-I]$/.test(l) && /^\d{2}$/.test(n)) ? `${l}-${n}` : '';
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
  const isPwd = inp.type === 'password';
  inp.type = isPwd ? 'text' : 'password';
  ico.className = isPwd ? 'bi bi-eye-slash' : 'bi bi-eye';
}

async function api(payload, loaderTitle = 'Memproses Data...', loaderSub = 'Mohon tunggu...', useLoader = true) {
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
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d'); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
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
  if (pgSampai) { const d = new Date(); d.setDate(d.getDate() + 7); pgSampai.value = d.toISOString().slice(0, 10); }
  document.body.classList.toggle('mode-admin', IS_ADMIN_URL);
  document.getElementById('topbarSubtitle').textContent = IS_ADMIN_URL ? 'Panel Pengurus & Admin RW 28' : 'Portal Digital Warga RW 28 • Purwosari';
  try { const res = await api({ action: 'getBlokList' }, '', '', false); if (res.ok) BLOK_LIST = res.list || []; } catch (e) {}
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
    switchWargaTab('home');
  } else {
    applyAdminRBAC();
  }
  loadDashboard();
}

function switchWargaTab(tab) {
  const map = { home: 'secWHome', bayar: 'secWBayar', riwayat: 'secWRiwayat', lapor: 'secWLapor', profil: 'secWProfil' };
  Object.values(map).forEach(id => showEl(id, false));
  showEl(map[tab], true);
  document.querySelectorAll('#heroBottomNavWarga .hero-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  if (tab === 'profil') loadMyProfile();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getAdminRoleFlags() {
  const role = String(SESSION?.role || '').toUpperCase();
  const div  = String(SESSION?.divisi || '').toUpperCase();
  return { isSuper: role === 'SUPERADMIN', isRW: role === 'RW' || role === 'ADMIN_RW', isHipam: div === 'HIPAM' || role === 'ADMIN_HIPAM', isBend: div === 'BENDAHARA', isSek: div === 'SEKRETARIS', isRT: role.startsWith('ADMIN_RT') };
}

function applyAdminRBAC() {
  const f = getAdminRoleFlags();
  showEl('navAApproval', f.isSuper || f.isRW || f.isHipam || f.isBend || f.isRT);
  showEl('boxBayarTunai', f.isSuper || f.isBend);
  showEl('navAKas', f.isSuper || f.isBend);
  showEl('navAHipam', f.isSuper || f.isHipam);
  showEl('navATiket', f.isSuper || f.isRW || f.isSek || f.isRT || f.isHipam);
  showEl('navAProject', f.isSuper || f.isRW || f.isBend || f.isRT);
  showEl('navARekap', f.isSuper || f.isRW || f.isBend || f.isRT);
  showEl('boxTarifRT', f.isSuper || f.isBend);
  showEl('boxTarifHipam', f.isSuper || f.isHipam);
  showEl('boxPengumuman', f.isSuper || f.isRW || f.isSek || f.isRT);
}

function logout() { clearSession(); showLoginScreen(); }

async function handleLoginWarga(e) {
  e.preventDefault();
  const blok = (document.getElementById('wBlok')?.value || '').trim().toUpperCase();
  if (!/^[A-I]-\d{2}$/.test(blok)) return Swal.fire('Format Salah', 'Ketik blok A–I dan 2 digit angka (contoh: A-01).', 'warning');
  const rawDob = (document.getElementById('wDob').value || '').trim();
  const m = rawDob.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return Swal.fire('Format Salah', 'Masukkan tanggal lahir 8 digit (DD-MM-YYYY), contoh: 01012027.', 'warning');
  const res = await api({ action: 'loginWarga', id_rumah: blok, tgl_lahir: `${m[3]}-${m[2]}-${m[1]}`, no_hp: document.getElementById('wHp').value }, 'Memverifikasi Warga...', 'Mengecek data blok & tanggal lahir.', true);
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function handleLoginAdmin(e) {
  e.preventDefault();
  const res = await api({ action: 'loginAdmin', username: document.getElementById('aUser').value, pin: document.getElementById('aPin').value, token: ADMIN_TOKEN }, 'Memverifikasi Pengurus...', 'Mengecek username & PIN akses.', true);
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function loadDashboard() {
  const res = await api({ action: 'getDashboard', ...SESSION }, '', '', false);
  if (!res.ok) return toast('error', res.msg || 'Gagal memuat');
  DASH = res;
  SESSION.role === 'Warga' ? renderWargaDashboard() : renderAdminDashboard();
}

// ==================== PENGUMUMAN (CLICKABLE + EMBED IMAGE) ====================
function renderPengumumanBoard(pList) {
  showEl('boxPengumumanWarga', pList.length > 0);
  if (!pList.length) return;
  const meta = { INFO: { icon: 'bi-info-circle-fill', label: 'INFO' }, PENTING: { icon: 'bi-exclamation-triangle-fill', label: 'PENTING' }, KERJA_BAKTI: { icon: 'bi-tools', label: 'KERJA BAKTI' } };
  document.getElementById('listPengumumanWarga').innerHTML = pList.map((p, idx) => {
    const k = String(p.Kategori || 'INFO').toUpperCase();
    const m = meta[k] || meta.INFO;
    return `<div class="col-12 col-md-4">
      <div class="ann-card ann-${k}" onclick="openDetailPengumuman(${idx})">
        <i class="bi ${m.icon} ann-icon-bg"></i>
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="badge bg-light text-dark rounded-pill"><i class="bi ${m.icon} me-1"></i>${m.label}</span>
          <span class="small opacity-75">${p.Tanggal || ''}</span>
        </div>
        <div class="fw-bold fs-6 mb-1">${p.Judul}</div>
        <div class="small opacity-90 text-truncate">${p.Isi}</div>
        ${p.Link_Gambar ? `<div class="small mt-2 opacity-75"><i class="bi bi-image me-1"></i>Ada lampiran gambar</div>` : ''}
      </div>
    </div>`;
  }).join('');
}

function openDetailPengumuman(idx) {
  const p = (DASH.pengumuman || [])[idx];
  if (!p) return;
  const imgUrl = p.Link_Gambar ? driveEmbedImg(p.Link_Gambar) : '';
  const html = `
    <div class="mb-2"><span class="badge bg-primary rounded-pill">${p.Kategori || 'INFO'}</span> <span class="small text-muted ms-2">${p.Tanggal || ''} • Oleh ${p.Dibuat_Oleh || 'Pengurus RW'}</span></div>
    <h5 class="fw-bold mb-2">${p.Judul}</h5>
    <p class="mb-3">${p.Isi}</p>
    ${imgUrl ? `<div class="text-center mb-2"><img src="${imgUrl}" class="img-fluid rounded-4 shadow-sm" style="max-height:420px" alt="Gambar Pengumuman" /><br/><a href="${p.Link_Gambar}" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary rounded-pill mt-2">Buka Gambar Asli</a></div>` : ''}
    ${p.Berlaku_Sampai ? `<div class="small text-muted"><i class="bi bi-clock me-1"></i>Tampil s/d ${p.Berlaku_Sampai}</div>` : ''}
  `;
  showModalPreview('<i class="bi bi-megaphone-fill me-2"></i>Detail Pengumuman', html);
}

// ==================== DASHBOARD WARGA ====================
function renderWargaDashboard() {
  renderPengumumanBoard(DASH.pengumuman || []);
  const info = DASH.tagihanInfo || {};

  // HOME
  document.getElementById('wHomeTagihan').textContent = rp(info.totalAkumulasi);
  document.getElementById('wHomeTagihanInfo').textContent = info.totalAkumulasi > 0 ? 'Segera selesaikan pembayaran bulan ini' : 'Semua tagihan lunas!';
  document.getElementById('wHomeSaldoRW').textContent = rp(DASH.totalSaldoRW || 0);

  // CHECKLIST KELENGKAPAN DATA (HILANG OTOMATIS JIKA 100%)
  const cl = DASH.checklist || [];
  const doneCount = cl.filter(x => x.done).length;
  const pct = cl.length ? Math.round((doneCount / cl.length) * 100) : 100;
  const wrapTag = document.getElementById('wrapCardTagihanHome');
  const wrapCl = document.getElementById('wrapCardChecklistHome');
  if (pct < 100) {
    wrapTag.className = 'col-12 col-md-6';
    wrapCl.classList.remove('hidden');
    document.getElementById('wChecklistPct').textContent = `${pct}%`;
    document.getElementById('wChecklistBar').style.width = `${pct}%`;
    document.getElementById('wChecklistItems').innerHTML = cl.map(x => `<div class="d-flex align-items-center gap-2 mb-1"><i class="bi ${x.done ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted'}"></i><span class="${x.done ? 'text-decoration-line-through text-muted' : 'fw-semibold'}">${x.label}</span></div>`).join('');
  } else {
    wrapTag.className = 'col-12';
    wrapCl.classList.add('hidden');
  }

  // BAYAR
  document.getElementById('wKpiTotal').textContent = rp(info.totalAkumulasi);
  document.getElementById('wKpiIuran').textContent = rp(info.iuranTotal);
  document.getElementById('wKpiHipam').textContent = rp(info.hipamTotal);
  syncNominalWarga();

  // RIWAYAT 1: PEMBAYARAN
  const trx = DASH.myTrx || [];
  document.getElementById('listWTrx').innerHTML = trx.length ? trx.slice().reverse().map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div><div class="small text-muted">${t.Tanggal} • ${t.Keterangan || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-${t.Status_Verif === 'APPROVED' ? 'success' : t.Status_Verif === 'PENDING' ? 'warning text-dark' : 'secondary'} rounded-pill">${t.Status_Verif}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${t.Status_Verif === 'PENDING' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Cancel</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat pembayaran.</div>';

  // RIWAYAT 2: METERAN HIPAM
  const mtr = DASH.myMeter || [];
  document.getElementById('listWMeter').innerHTML = mtr.length ? mtr.slice().reverse().map(m => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir}</div></div><div class="d-flex gap-2 align-items-center"><div class="text-end me-1"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')"><i class="bi bi-eye me-1"></i>Preview</button></div></div>`).join('') : '<div class="text-muted small">Belum ada data meter air.</div>';

  // RIWAYAT 3: LAPORAN & SURAT
  const allTkt = DASH.myTiket || [];
  const tktLapor = allTkt.filter(k => k.Jenis !== 'UPDATE_DATA');
  document.getElementById('listWTiket').innerHTML = tktLapor.length ? tktLapor.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-info-subtle text-info rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${k.Status === 'BARU' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Cancel</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada pengajuan laporan/surat.</div>';

  // RIWAYAT 4: EDIT DATA PEMILIK & PENGHUNI
  const tktUpd = allTkt.filter(k => k.Jenis === 'UPDATE_DATA');
  document.getElementById('listWUpdateData').innerHTML = tktUpd.length ? tktUpd.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 align-items-center flex-wrap"><span class="badge bg-warning text-dark rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', false)"><i class="bi bi-eye me-1"></i>Preview</button>${k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Cancel</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat perubahan data.</div>';
}

function openDetailTagihan(tipe) {
  const info = DASH.tagihanInfo || {};
  let html = '';
  if (tipe === 'ALL' || tipe === 'IURAN') {
    html += `<h6 class="fw-bold text-primary mb-2">Rincian Iuran RT Belum Dibayar</h6>`;
    html += (info.detailIuran || []).length ? info.detailIuran.map(d => `<div class="d-flex justify-content-between border-bottom py-2"><span>Iuran RT Periode <strong>${d.periode}</strong></span><strong class="text-danger">${rp(d.nominal)}</strong></div>`).join('') : '<div class="text-muted small mb-3">Tidak ada tunggakan Iuran RT.</div>';
  }
  if (tipe === 'ALL' || tipe === 'HIPAM') {
    html += `<h6 class="fw-bold text-info mt-3 mb-2">Rincian Tagihan Air HIPAM Belum Dibayar</h6>`;
    html += (info.detailHipam || []).length ? info.detailHipam.map(d => `<div class="d-flex justify-content-between border-bottom py-2"><span>HIPAM <strong>${d.periode}</strong> (${d.pemakaian} m³)</span><strong class="text-danger">${rp(d.nominal)}</strong></div>`).join('') : '<div class="text-muted small">Tidak ada tunggakan air HIPAM.</div>';
  }
  showModalPreview('<i class="bi bi-receipt me-2"></i>Detail Tagihan & Tunggakan', html);
}

function openModalUploadBayar() {
  syncNominalWarga();
  new bootstrap.Modal(document.getElementById('modalUploadBayar')).show();
}

function syncNominalWarga() {
  if (!DASH) return;
  const j = document.getElementById('bJenis')?.value || 'IURAN_RT';
  const el = document.getElementById('bNominal');
  if (el) el.value = j === 'IURAN_RT' ? (DASH.activeTarif?.iuran_rt || 40000) : (j === 'HIPAM' ? (DASH.tagihanInfo?.hipamTotal || 0) : '');
}

function toggleJenisSurat() {
  const isSurat = document.getElementById('tJenis').value === 'SURAT';
  showEl('wrapJenisSurat', isSurat);
  if (isSurat) syncJudulSurat();
}
function syncJudulSurat() {
  const val = document.getElementById('tSubSurat').value;
  const judul = document.getElementById('tJudul');
  judul.value = val === 'LAINNYA' ? '' : val;
}

// ==================== PROFIL RUMAH READ-ONLY / EDIT ====================
function setProfilEditMode(isEdit) {
  document.querySelectorAll('.profil-field').forEach(el => { el.disabled = !isEdit; });
  showEl('wrapBtnEditProfil', isEdit);
  showEl('wrapUploadKtp', isEdit);
  showEl('wrapUploadKk', isEdit);
  showEl('btnToggleEditProfil', !isEdit);
  if (!isEdit) loadMyProfile();
}

async function loadMyProfile() {
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah }, '', '', false);
  if (!res.ok) return;
  const p = res.profile;
  document.getElementById('pNama').value = p.nama || '';
  document.getElementById('pHp').value = p.no_hp || '';
  document.getElementById('pDob').value = p.tgl_lahir || '';
  document.getElementById('pStatus').value = p.status_hunian || 'PEMILIK';
  document.getElementById('pTglKeluar').value = p.tgl_keluar || '';
  document.getElementById('pDocStatus').textContent = `KTP: ${p.has_ktp ? '✓' : '✗'} • KK: ${p.has_kk ? '✓' : '✗'}`;

  const isKontrak = String(p.status_hunian).toUpperCase() === 'KONTRAK';
  showEl('cardDataPemilikMasked', isKontrak && Boolean(p.pemilik_info));
  document.getElementById('lblHeaderProfilUtama').textContent = isKontrak ? 'Data Penghuni Kontrak' : 'Data Pemilik & Penghuni';
  if (isKontrak && p.pemilik_info) {
    document.getElementById('infoPemilikMasked').innerHTML = `
      <div><strong>Nama Pemilik:</strong> ${p.pemilik_info.nama}</div>
      <div><strong>No. HP Pemilik:</strong> ${p.pemilik_info.no_hp_masked}</div>
      <div class="text-muted mt-1"><i class="bi bi-shield-check me-1"></i>${p.pemilik_info.status}</div>
    `;
  }
  toggleTglKeluar();
}
function toggleTglKeluar() { showEl('wrapTglKeluar', document.getElementById('pStatus').value === 'KONTRAK'); }

// ==================== ADMIN DASHBOARD ====================
function renderAdminDashboard() {
  document.getElementById('aKpiCash').textContent = rp(DASH.posisiKas?.cash?.saldo || 0);
  document.getElementById('aKpiTransfer').textContent = rp(DASH.posisiKas?.transfer?.saldo || 0);
  document.getElementById('aKpiPending').textContent = (DASH.pendingTrx || []).length;
  document.getElementById('aKpiTarif').textContent = rp(DASH.activeTarif?.iuran_rt || 40000);
  const ccList = DASH.saldoCC || [];
  document.getElementById('exCC').innerHTML = ccList.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');
  document.getElementById('listSaldoCC').innerHTML = ccList.map(c => `<div class="col-6 col-md-4"><div class="list-item-card mb-0"><div class="small text-muted fw-semibold">${c.id_cc} • ${c.nama}</div><div class="fs-5 fw-bold mt-1">${rp(c.saldo)}</div></div></div>`).join('');
  renderPendingTrxList(); renderAdminTrxHistory(); renderAdminMeter(); renderAdminTiket(); renderProjects(); renderRekapWarga();
}

function renderPendingTrxList() {
  const q = (document.getElementById('fPendingCari')?.value || '').toLowerCase();
  const list = (DASH.pendingTrx || []).filter(t => !q || String(t.ID_Rumah_Ref).toLowerCase().includes(q) || String(t.ID_Transaksi).toLowerCase().includes(q));
  document.getElementById('listPendingTrx').innerHTML = list.length ? list.map(t => `<div class="list-item-card"><div class="d-flex flex-column flex-md-row justify-content-between gap-2"><div><div class="fw-bold">${t.ID_Rumah_Ref} (${t.RT}) • ${t.Mode_Ref}</div><div class="small text-muted">${t.ID_Transaksi} • ${t.Tanggal} • ${t.Metode}</div><div class="small mt-1">${t.Keterangan || '-'}</div></div><div class="text-md-end"><div class="fs-5 fw-bold mb-2">${rp(t.Nominal_Rp)}</div><div class="d-flex gap-2 justify-content-md-end"><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)">Preview</button><button class="btn btn-sm btn-success rounded-pill" onclick="verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button></div></div></div></div>`).join('') : '<div class="text-muted small">Tidak ada antrean sesuai role Anda.</div>';
}

function renderAdminTrxHistory() {
  const list = (DASH.trxHistory || []).slice(0, 20);
  document.getElementById('listTrxHistory').innerHTML = list.length ? list.map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</div><div class="small text-muted">${t.Tanggal} • ${t.ID_Rumah_Ref || '-'} • ${t.ID_Transaksi}</div></div><div class="d-flex align-items-center gap-2"><span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', true)">Preview</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button></div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat.</div>';
}

function renderAdminMeter() {
  const list = (DASH.meterList || []).slice().reverse().slice(0, 25);
  document.getElementById('listAMeter').innerHTML = list.length ? list.map(m => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div></div><div class="d-flex align-items-center gap-2"><span class="fw-bold">${rp(m.Tagihan_Rp)}</span><button class="btn btn-sm btn-outline-info rounded-pill" onclick="openPreviewMeter('${m.ID_Meter}')">Preview</button></div></div>`).join('') : '<div class="text-muted small">Belum ada data meteran.</div>';
}

function renderAdminTiket() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const list = (DASH.tiketList || []).filter(k => f === 'ALL' || k.Status === f).slice().reverse();
  document.getElementById('listATiket').innerHTML = list.length ? list.map(k => `<div class="list-item-card"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 flex-wrap"><span class="badge bg-secondary rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}', true)">Preview</button>${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` : `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update</button>`}</div></div></div>`).join('') : '<div class="text-muted small">Tidak ada data.</div>';
}

// ==================== PROJECT & KONFIRMASI SELESAI (CC-P) ====================
function renderProjects() {
  const list = DASH.projectList || [];
  const f = getAdminRoleFlags();
  const canClose = f.isSuper || f.isBend || f.isRT;
  document.getElementById('listProjects').innerHTML = list.length ? list.map(p => {
    const isDone = String(p.Status || '').toUpperCase() === 'SELESAI';
    const est = Number(p.Est_Anggaran_Rp || 0), real = Number(p.Realisasi_Rp || 0);
    const safeNama = String(p.Nama_Project || '').replace(/'/g, "\\'");
    return `<div class="list-item-card"><div class="d-flex flex-column flex-sm-row justify-content-between gap-2"><div><div class="fw-bold">${p.Nama_Project} (${p.RT_Scope}) ${isDone ? '<span class="badge bg-secondary rounded-pill ms-1">SELESAI</span>' : '<span class="badge bg-success-subtle text-success rounded-pill ms-1">AKTIF</span>'}</div><div class="small text-muted">${p.ID_Project} • PIC: ${p.PIC}</div>${p.Keterangan ? `<div class="small text-muted mt-1">${p.Keterangan}</div>` : ''}</div><div class="text-sm-end"><div class="small text-muted">Est: ${rp(est)}</div><div class="fw-bold text-success">Real: ${rp(real)}</div>${(!isDone && canClose) ? `<button class="btn btn-sm btn-outline-primary rounded-pill mt-2" onclick="promptTutupProject('${p.ID_Project}', '${safeNama}', ${est}, ${real})"><i class="bi bi-check2-circle me-1"></i>Project Selesai</button>` : ''}</div></div></div>`;
  }).join('') : '<div class="text-muted small">Belum ada project.</div>';
}

async function promptTutupProject(id_project, nama, est, real) {
  const { value: form } = await Swal.fire({
    title: 'Konfirmasi Project Selesai',
    html: `<div class="text-start small mb-2"><strong>${nama}</strong> (${id_project})<br/>Realisasi: <strong>${rp(real)}</strong></div><div class="text-start mb-2"><label class="form-label small fw-semibold">Dana Aktual Cair (Rp)</label><input type="number" id="swDanaAktual" class="form-control" value="${est}" min="0" /></div><div class="text-start mb-3"><label class="form-label small fw-semibold">Metode Penampungan Sisa</label><select id="swMetodeSisa" class="form-select"><option value="TRANSFER">TRANSFER</option><option value="CASH">CASH</option></select></div><div class="form-check text-start small bg-light p-2 rounded border"><input class="form-check-input ms-1 me-2" type="checkbox" id="swKonfirmSelesai" /><label class="form-check-label fw-semibold" for="swKonfirmSelesai">Saya konfirmasi project ini sudah <strong>SELESAI</strong> & sisa dana diparkir ke <strong>CC-P</strong>.</label></div>`,
    showCancelButton: true, confirmButtonText: 'Project Selesai & Parkir Sisa',
    preConfirm: () => {
      if (!document.getElementById('swKonfirmSelesai').checked) { Swal.showValidationMessage('Centang konfirmasi terlebih dahulu.'); return false; }
      return { dana_aktual: Number(document.getElementById('swDanaAktual').value || 0), metode: document.getElementById('swMetodeSisa').value };
    }
  });
  if (!form) return;
  const r = await api({ action: 'tutupProjectSisa', id_admin: SESSION.id_admin, id_project, dana_aktual: form.dana_aktual, metode: form.metode, konfirmasi_selesai: true }, 'Menutup Project...', 'Memarkir sisa dana ke CC-P.', true);
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error');
  if (r.ok) loadDashboard();
}

function renderRekapWarga() {
  document.getElementById('tblRekapWarga').innerHTML = (DASH.rekapWarga || []).map(r => `<tr><td class="fw-bold">${r.id_rumah}</td><td>${r.rt}</td><td>${r.periode}</td><td>${rp(r.nominal_iuran)}</td><td><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span></td></tr>`).join('');
}
function exportRekapCSV() {
  const csv = ['ID_Rumah,RT,No_HP,Periode,Nominal,Status'].concat((DASH.rekapWarga || []).map(r => [r.id_rumah, r.rt, r.no_hp, r.periode, r.nominal_iuran, r.status_iuran].join(','))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `Rekap_Iuran_RW28.csv`; a.click();
}

// ==================== UNIVERSAL PREVIEW MODAL ====================
function showModalPreview(title, bodyHtml, footerHtml) {
  document.getElementById('modalPreviewTitle').innerHTML = title;
  document.getElementById('modalPreviewBody').innerHTML = bodyHtml;
  document.getElementById('modalPreviewFooter').innerHTML = footerHtml || '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  new bootstrap.Modal(document.getElementById('modalPreview')).show();
}
function openPreviewTrx(id, isAdmin) {
  const t = [...(DASH.pendingTrx || []), ...(DASH.trxHistory || []), ...(DASH.myTrx || [])].find(x => x.ID_Transaksi === id);
  if (!t) return;
  const imgUrl = t.Link_Bukti ? driveEmbedImg(t.Link_Bukti) : '';
  const html = `<div class="row g-2 mb-3"><div class="col-6"><strong>ID:</strong> ${t.ID_Transaksi}</div><div class="col-6"><strong>Status:</strong> <span class="badge bg-primary">${t.Status_Verif}</span></div><div class="col-6"><strong>Blok:</strong> ${t.ID_Rumah_Ref || '-'} (${t.RT || '-'})</div><div class="col-6"><strong>Nominal:</strong> <span class="fw-bold text-success">${rp(t.Nominal_Rp)}</span></div></div><div class="p-3 bg-light rounded-3 mb-3">${t.Keterangan || '-'}</div>${imgUrl ? `<div class="text-center"><img src="${imgUrl}" class="img-fluid rounded-4 shadow-sm mb-2" style="max-height:360px" /><br/><a href="${t.Link_Bukti}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill">Buka Bukti Asli</a></div>` : ''}`;
  let footer = '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  if (isAdmin && t.Status_Verif === 'PENDING') footer = `<button class="btn btn-success rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-danger rounded-pill px-3" onclick="bootstrap.Modal.getInstance(document.getElementById('modalPreview')).hide(); verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button>` + footer;
  showModalPreview('<i class="bi bi-receipt me-2"></i>Preview Transaksi', html, footer);
}
function openPreviewMeter(id) {
  const m = [...(DASH.meterList || []), ...(DASH.myMeter || [])].find(x => x.ID_Meter === id);
  if (!m) return;
  const imgUrl = m.Link_Foto ? driveEmbedImg(m.Link_Foto) : '';
  const html = `<div class="row g-2 mb-3"><div class="col-6"><strong>Blok:</strong> ${m.ID_Rumah} (${m.RT})</div><div class="col-6"><strong>Periode:</strong> ${m.Periode}</div><div class="col-6"><strong>Meter:</strong> ${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div><div class="col-6"><strong>Tagihan:</strong> <span class="fw-bold text-info">${rp(m.Tagihan_Rp)}</span></div></div>${imgUrl ? `<div class="text-center"><img src="${imgUrl}" class="img-fluid rounded-4 shadow-sm mb-2" style="max-height:360px" /><br/><a href="${m.Link_Foto}" target="_blank" class="btn btn-sm btn-outline-info rounded-pill">Buka Foto Asli</a></div>` : ''}`;
  showModalPreview('<i class="bi bi-droplet-fill me-2"></i>Preview Meter Air HIPAM', html);
}
function openPreviewTiket(id, isAdmin) {
  const k = [...(DASH.tiketList || []), ...(DASH.myTiket || [])].find(x => x.ID_Tiket === id);
  if (!k) return;
  let html = `<div class="mb-2"><strong>ID:</strong> ${k.ID_Tiket} | <strong>Status:</strong> <span class="badge bg-primary">${k.Status}</span></div>`;
  if (k.Jenis === 'UPDATE_DATA') {
    const baru = JSON.parse(k.Deskripsi || '{}');
    html += `<div class="p-3 bg-light rounded-3 small"><strong>Nama:</strong> ${baru.nama || '-'}<br/><strong>No. HP:</strong> ${baru.no_hp || '-'}<br/><strong>Status:</strong> ${baru.status_hunian || '-'}<br/><strong>Tgl Lahir:</strong> ${baru.tgl_lahir || '-'}</div>`;
  } else {
    html += `<div class="p-3 bg-light rounded-3 mb-2">${k.Deskripsi || '-'}</div>`;
    if (k.No_Surat) html += `<div class="mb-2"><strong>No. Surat:</strong> ${k.No_Surat}</div>`;
    if (k.Catatan_Pengurus) html += `<div class="small text-muted mb-2"><strong>Catatan Pengurus:</strong> ${k.Catatan_Pengurus}</div>`;
    if (k.Link_PDF_Surat) html += `<a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-primary rounded-pill">Buka Lampiran</a>`;
  }
  showModalPreview('<i class="bi bi-file-earmark-text me-2"></i>Preview Pengajuan', html);
}

// ==================== HANDLERS ====================
async function handleSubmitBayar(e) {
  e.preventDefault();
  const res = await api({ action: 'submitBayar', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('bJenis').value, periode_tagihan: document.getElementById('bPeriode').value, metode: document.getElementById('bMetode').value, nominal: document.getElementById('bNominal').value, keterangan: document.getElementById('bKet').value, foto_base64: await fileToBase64(document.getElementById('bFoto').files[0]) }, 'Mengirim Bukti Bayar...', 'Mengompres foto & menyimpan.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { e.target.reset(); bootstrap.Modal.getInstance(document.getElementById('modalUploadBayar'))?.hide(); loadDashboard(); }
}
async function cancelTrx(id) { const r = await api({ action: 'cancelTransaksi', id_transaksi: id, id_rumah: SESSION.id_rumah }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function cancelTiket(id) { const r = await api({ action: 'cancelTiket', id_tiket: id, id_rumah: SESSION.id_rumah }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function handleSubmitTiket(e) {
  e.preventDefault();
  const res = await api({ action: 'submitTiket', id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('tJenis').value, judul: document.getElementById('tJudul').value, deskripsi: document.getElementById('tDesc').value, foto_base64: await fileToBase64(document.getElementById('tFoto').files[0]) }, 'Mengirim Pengajuan...', 'Mengompres lampiran.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); toggleJenisSurat(); loadDashboard(); }
}
async function handleUpdateWarga(e) {
  e.preventDefault();
  const res = await api({ action: 'submitUpdateWarga', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, nama: document.getElementById('pNama').value, no_hp: document.getElementById('pHp').value, tgl_lahir: document.getElementById('pDob').value, status_hunian: document.getElementById('pStatus').value, tgl_keluar: document.getElementById('pTglKeluar').value, ktp_base64: await fileToBase64(document.getElementById('pKtp').files[0]), kk_base64: await fileToBase64(document.getElementById('pKk').files[0]) }, 'Mengajukan Perubahan...', 'Mengompres dokumen.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { setProfilEditMode(false); loadDashboard(); }
}
async function verifTrx(id, status) {
  let catatan = ''; if (status === 'REJECTED') { const { value } = await Swal.fire({ title: 'Alasan Penolakan', input: 'text', showCancelButton: true }); if (value === undefined) return; catatan = value; }
  const r = await api({ action: 'verifTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, status, catatan }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function voidTrx(id) {
  const { value: alasan } = await Swal.fire({ title: 'Alasan Void', input: 'text', showCancelButton: true }); if (!alasan) return;
  const r = await api({ action: 'voidTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, alasan }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function handleBayarTunai(e) {
  e.preventDefault();
  const blok = getSplitBlok('tnBlokL', 'tnBlokN'); if (!blok) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const res = await api({ action: 'submitBayarTunai', id_admin: SESSION.id_admin, id_rumah: blok, jenis: document.getElementById('tnJenis').value, periode_tagihan: document.getElementById('tnPeriode').value, nominal: document.getElementById('tnNominal').value, keterangan: document.getElementById('tnKet').value, foto_base64: await fileToBase64(document.getElementById('tnFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handlePengeluaran(e) {
  e.preventDefault();
  const res = await api({ action: 'submitPengeluaran', id_admin: SESSION.id_admin, id_cc: document.getElementById('exCC').value, rt: document.getElementById('exRT').value, metode: document.getElementById('exMetode').value, nominal: document.getElementById('exNominal').value, keterangan: document.getElementById('exKet').value, foto_base64: await fileToBase64(document.getElementById('exFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
function syncMeterAwal() { const id = getSplitBlok('mBlokL', 'mBlokN'); const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id); if (b) document.getElementById('mAwal').value = b.meter_akhir || 0; }
async function handleInputMeter(e) {
  e.preventDefault();
  const id = getSplitBlok('mBlokL', 'mBlokN'); if (!id) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  const res = await api({ action: 'inputMeteran', id_admin: SESSION.id_admin, id_rumah: id, rt: b ? b.rt : 'RW 28', meter_awal: document.getElementById('mAwal').value, meter_akhir: document.getElementById('mAkhir').value, kondisi: document.getElementById('mKondisi').value, foto_base64: await fileToBase64(document.getElementById('mFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleStatusHipam(e) {
  e.preventDefault();
  const id = getSplitBlok('shBlokL', 'shBlokN'); if (!id) return Swal.fire('Format Salah', 'Pilih/ketik blok A–I dan 2 digit angka.', 'warning');
  const res = await api({ action: 'updateStatusHipam', id_admin: SESSION.id_admin, id_rumah: id, status_hipam: document.getElementById('shStatus').value });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function approveWarga(id_tiket, status) { const r = await api({ action: 'approveUpdateWarga', id_admin: SESSION.id_admin, id_tiket, status }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function promptUpdateTiket(id_tiket) {
  const { value: form } = await Swal.fire({ title: 'Update Status Tiket', html: `<select id="swSt" class="form-select mb-2"><option>PROSES</option><option>SELESAI</option><option>DITOLAK</option></select><input id="swNo" class="form-control mb-2" placeholder="No. Surat (opsional)"/><input id="swCat" class="form-control" placeholder="Catatan pengurus"/>`, preConfirm: () => ({ status: document.getElementById('swSt').value, no_surat: document.getElementById('swNo').value, catatan: document.getElementById('swCat').value }) });
  if (!form) return;
  const r = await api({ action: 'updateTiket', id_admin: SESSION.id_admin, id_tiket, ...form }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function handleSubmitProject(e) {
  e.preventDefault();
  const res = await api({ action: 'submitProject', nama: document.getElementById('prNama').value, rt_scope: document.getElementById('prScope').value, est_anggaran: document.getElementById('prEst').value, pic: document.getElementById('prPic').value });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleUpdateTarif(e) {
  e.preventDefault();
  const res = await api({ action: 'updateMasterTarif', id_admin: SESSION.id_admin, nominal_rp: document.getElementById('trNominal').value, berlaku_mulai: document.getElementById('trMulai').value, keterangan: document.getElementById('trKet').value });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleUpdateTarifHipam(e) {
  e.preventDefault();
  const res = await api({ action: 'updateMasterTarifHipam', id_admin: SESSION.id_admin, biaya_beban_rp: document.getElementById('thBeban').value, tarif_per_m3_rp: document.getElementById('thPerM3').value, berlaku_mulai: document.getElementById('thMulai').value, keterangan: document.getElementById('thKet').value });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleSubmitPengumuman(e) {
  e.preventDefault();
  const res = await api({
    action: 'submitPengumuman',
    id_admin: SESSION.id_admin,
    judul: document.getElementById('pgJudul').value,
    kategori: document.getElementById('pgKat').value,
    berlaku_sampai: document.getElementById('pgSampai').value,
    isi: document.getElementById('pgIsi').value,
    gambar_base64: await fileToBase64(document.getElementById('pgGambar').files[0])
  }, 'Mempublikasikan Pengumuman...', 'Mengompres poster & menyimpan.', true);
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}