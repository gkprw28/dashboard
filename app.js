/**
 * FRONTEND APP — GRAND KENCANA T1 (RW 28)
 * Versi: v13.0
 * Fix Utama:
 * 1. Multi-tab Independent Session (menggunakan sessionStorage + scope key per mode)
 *    -> Tab 1 (Warga) dan Tab 2 (Admin) tidak akan saling menimpa saat reload!
 * 2. Pemisahan Card UI/UX yang lebih rapi & lega (Warga: Emerald/Teal, Admin: Slate/Navy)
 */

// GANTI dengan URL Web App Google Apps Script kamu
const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';

// Deteksi apakah tab ini dibuka sebagai mode Admin (via query ?rewe=28)
const urlParams = new URLSearchParams(window.location.search);
const IS_ADMIN_URL = urlParams.get('rewe') === ADMIN_TOKEN;

// Gunakan sessionStorage agar SETIAP TAB punya sesi sendiri-sendiri!
const SESSION_KEY = IS_ADMIN_URL ? 'gk_session_admin_v13' : 'gk_session_warga_v13';

let SESSION = null;
let BLOK_LIST = [];
let DASH = null;

function getStoredSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(obj) {
  SESSION = obj;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(obj));
}

function clearSession() {
  SESSION = null;
  sessionStorage.removeItem(SESSION_KEY);
}

function rp(num) {
  return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
}

async function api(payload) {
  const body = { ...payload };
  if (SESSION) {
    body._session_role = SESSION.role;
    body._session_user = SESSION.id_admin || SESSION.id_user || '';
  }
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body)
  });
  return res.json();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showEl(id, show) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('hidden', !show);
}

function toast(icon, title) {
  Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false });
}

// ==========================================
// INIT APP
// ==========================================
window.addEventListener('DOMContentLoaded', async () => {
  // Set default month input
  const ym = new Date().toISOString().slice(0, 7);
  ['bPeriode', 'tnPeriode'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = ym;
  });

  if (IS_ADMIN_URL) {
    document.body.classList.add('mode-admin');
    document.getElementById('topbarSubtitle').textContent = 'Panel Pengurus & Admin RW 28';
  } else {
    document.body.classList.remove('mode-admin');
    document.getElementById('topbarSubtitle').textContent = 'Portal Digital Warga RW 28 • Purwosari';
  }

  // Load daftar blok
  try {
    const res = await api({ action: 'getBlokList' });
    if (res.ok) {
      BLOK_LIST = res.list || [];
      populateBlokSelects();
    }
  } catch (e) {
    console.error('Gagal load blok list', e);
  }

  // Pulihkan sesi khusus TAB INI saja
  SESSION = getStoredSession();
  if (SESSION) {
    enterApp();
  } else {
    showLoginScreen();
  }
});

function populateBlokSelects() {
  const opts = '<option value="">-- Pilih Blok --</option>' +
    BLOK_LIST.map(b => `<option value="${b.id}">${b.id} (${b.rt})</option>`).join('');
  ['wBlok', 'tnBlok', 'mBlok'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = opts;
  });
}

function showLoginScreen() {
  showEl('viewWarga', false);
  showEl('viewAdmin', false);
  showEl('badgeUserRole', false);
  showEl('btnLogout', false);

  if (IS_ADMIN_URL) {
    showEl('viewLoginWarga', false);
    showEl('viewLoginAdmin', true);
  } else {
    showEl('viewLoginAdmin', false);
    showEl('viewLoginWarga', true);
  }
}

function enterApp() {
  showEl('viewLoginWarga', false);
  showEl('viewLoginAdmin', false);
  showEl('badgeUserRole', true);
  showEl('btnLogout', true);

  const isWarga = SESSION.role === 'Warga';
  document.body.classList.toggle('mode-admin', !isWarga);

  document.getElementById('badgeUserRole').textContent = isWarga
    ? `${SESSION.id_rumah} • ${SESSION.nama}`
    : `${SESSION.role} • ${SESSION.nama}`;

  if (isWarga) {
    showEl('viewAdmin', false);
    showEl('viewWarga', true);
  } else {
    showEl('viewWarga', false);
    showEl('viewAdmin', true);
  }

  loadDashboard();
}

function logout() {
  clearSession();
  showLoginScreen();
}

// ==========================================
// LOGIN HANDLERS
// ==========================================
async function handleLoginWarga(e) {
  e.preventDefault();
  const payload = {
    action: 'loginWarga',
    id_rumah: document.getElementById('wBlok').value,
    tgl_lahir: document.getElementById('wDob').value,
    no_hp: document.getElementById('wHp').value
  };
  Swal.fire({ title: 'Memverifikasi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  const res = await api(payload);
  Swal.close();
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session);
  enterApp();
}

async function handleLoginAdmin(e) {
  e.preventDefault();
  const payload = {
    action: 'loginAdmin',
    username: document.getElementById('aUser').value,
    pin: document.getElementById('aPin').value,
    token: ADMIN_TOKEN
  };
  Swal.fire({ title: 'Memverifikasi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  const res = await api(payload);
  Swal.close();
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session);
  enterApp();
}

// ==========================================
// LOAD & RENDER DASHBOARD
// ==========================================
async function loadDashboard() {
  const payload = { action: 'getDashboard', ...SESSION };
  const res = await api(payload);
  if (!res.ok) return toast('error', res.msg || 'Gagal memuat dashboard');
  DASH = res;

  if (SESSION.role === 'Warga') {
    renderWargaDashboard();
  } else {
    renderAdminDashboard();
  }
}

function renderWargaDashboard() {
  // Pengumuman
  const pList = DASH.pengumuman || [];
  if (pList.length) {
    showEl('boxPengumumanWarga', true);
    document.getElementById('listPengumumanWarga').innerHTML = pList.slice(0, 3).map(p => `
      <div class="list-item-card">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <strong class="text-dark">${p.Judul}</strong>
          <span class="badge bg-success-subtle text-success rounded-pill">${p.Kategori || 'INFO'}</span>
        </div>
        <div class="small text-muted">${p.Isi}</div>
      </div>
    `).join('');
  } else {
    showEl('boxPengumumanWarga', false);
  }

  // KPI
  const info = DASH.tagihanInfo || {};
  document.getElementById('wKpiTotal').textContent = rp(info.totalAkumulasi);
  document.getElementById('wKpiInfo').textContent = info.totalAkumulasi > 0 ? 'Segera lunasi sebelum jatuh tempo' : 'Semua tagihan lunas';
  document.getElementById('wKpiIuran').textContent = rp(info.iuranTotal);
  document.getElementById('wKpiIuranStatus').textContent = info.iuranTotal > 0 ? 'Belum Lunas' : 'Lunas';
  document.getElementById('wKpiHipam').textContent = rp(info.hipamTotal);
  document.getElementById('wKpiHipamStatus').textContent = info.hipamTotal > 0 ? 'Belum Lunas' : 'Lunas';

  const tarif = DASH.activeTarif || {};
  document.getElementById('wTarifBadge').textContent = `Tarif RT: ${rp(tarif.iuran_rt || 40000)}`;
  syncNominalWarga();

  // Riwayat Transaksi
  const trx = DASH.myTrx || [];
  document.getElementById('listWTrx').innerHTML = trx.length ? trx.slice().reverse().map(t => `
    <div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div>
        <div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div>
        <div class="small text-muted">${t.Tanggal} • ${t.Keterangan || '-'}</div>
      </div>
      <div class="d-flex align-items-center gap-2">
        <span class="badge bg-${t.Status_Verif === 'APPROVED' ? 'success' : t.Status_Verif === 'PENDING' ? 'warning text-dark' : 'secondary'} rounded-pill">${t.Status_Verif}</span>
        ${t.Status_Verif === 'PENDING' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Batalkan</button>` : ''}
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada riwayat pembayaran.</div>';

  // Riwayat Meter
  const mtr = DASH.myMeter || [];
  document.getElementById('listWMeter').innerHTML = mtr.length ? mtr.slice().reverse().map(m => `
    <div class="list-item-card d-flex justify-content-between align-items-center">
      <div>
        <div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div>
        <div class="small text-muted">Awal: ${m.Meter_Awal} → Akhir: ${m.Meter_Akhir}</div>
      </div>
      <div class="text-end">
        <div class="fw-bold">${rp(m.Tagihan_Rp)}</div>
        <span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span>
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada data meter air.</div>';

  // Riwayat Tiket
  const tkt = DASH.myTiket || [];
  document.getElementById('listWTiket').innerHTML = tkt.length ? tkt.slice().reverse().map(k => `
    <div class="list-item-card">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="fw-bold">${k.Judul_Keperluan}</span>
        <span class="badge bg-info-subtle text-info rounded-pill">${k.Status}</span>
      </div>
      <div class="small text-muted">${k.Tanggal} • ${k.Jenis}</div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada laporan atau pengajuan surat.</div>';
}

function syncNominalWarga() {
  if (!DASH) return;
  const jenis = document.getElementById('bJenis').value;
  const el = document.getElementById('bNominal');
  if (jenis === 'IURAN_RT') el.value = DASH.activeTarif?.iuran_rt || 40000;
  else if (jenis === 'HIPAM') el.value = DASH.tagihanInfo?.hipamTotal || 0;
  else el.value = '';
}

// ==========================================
// RENDER ADMIN DASHBOARD
// ==========================================
function renderAdminDashboard() {
  document.getElementById('aKpiCash').textContent = rp(DASH.posisiKas?.cash?.saldo || 0);
  document.getElementById('aKpiTransfer').textContent = rp(DASH.posisiKas?.transfer?.saldo || 0);
  document.getElementById('aKpiPending').textContent = (DASH.pendingTrx || []).length;
  document.getElementById('aKpiTarif').textContent = rp(DASH.activeTarif?.iuran_rt || 40000);

  // Dropdown Cost Center
  const ccList = DASH.saldoCC || [];
  document.getElementById('exCC').innerHTML = ccList.map(c => `<option value="${c.id_cc}">${c.id_cc} - ${c.nama}</option>`).join('');

  // Saldo CC Cards
  document.getElementById('listSaldoCC').innerHTML = ccList.map(c => `
    <div class="col-6 col-md-4">
      <div class="list-item-card mb-0">
        <div class="small text-muted fw-semibold">${c.id_cc} • ${c.nama}</div>
        <div class="fs-5 fw-bold mt-1">${rp(c.saldo)}</div>
      </div>
    </div>
  `).join('');

  renderPendingTrxList();
  renderAdminTrxHistory();
  renderAdminMeter();
  renderAdminTiket();
  renderRekapWarga();
}

function renderPendingTrxList() {
  const q = (document.getElementById('fPendingCari')?.value || '').toLowerCase();
  const list = (DASH.pendingTrx || []).filter(t =>
    !q ||
    String(t.ID_Rumah_Ref).toLowerCase().includes(q) ||
    String(t.ID_Transaksi).toLowerCase().includes(q) ||
    String(t.Mode_Ref).toLowerCase().includes(q)
  );
  document.getElementById('listPendingTrx').innerHTML = list.length ? list.map(t => `
    <div class="list-item-card">
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div>
          <div class="fw-bold">${t.ID_Rumah_Ref} (${t.RT}) • ${t.Mode_Ref}</div>
          <div class="small text-muted">${t.ID_Transaksi} • ${t.Tanggal} • ${t.Metode}</div>
          <div class="small mt-1">${t.Keterangan || '-'}</div>
          ${t.Link_Bukti ? `<a href="${t.Link_Bukti}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill mt-2"><i class="bi bi-image me-1"></i>Lihat Bukti</a>` : ''}
        </div>
        <div class="text-end">
          <div class="fs-5 fw-bold text-dark mb-2">${rp(t.Nominal_Rp)}</div>
          <div class="d-flex gap-2 justify-content-end">
            <button class="btn btn-sm btn-success rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}', 'APPROVED')">Approve</button>
            <button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}', 'REJECTED')">Reject</button>
          </div>
        </div>
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Tidak ada transaksi pending.</div>';
}

function renderAdminTrxHistory() {
  const list = (DASH.trxHistory || []).slice(0, 20);
  document.getElementById('listTrxHistory').innerHTML = list.length ? list.map(t => `
    <div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2">
      <div>
        <div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</div>
        <div class="small text-muted">${t.Tanggal} • ${t.ID_Rumah_Ref || '-'} • ${t.Metode}</div>
      </div>
      <div class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">
        ${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada riwayat transaksi.</div>';
}

function renderAdminMeter() {
  const list = (DASH.meterList || []).slice().reverse().slice(0, 25);
  document.getElementById('listAMeter').innerHTML = list.length ? list.map(m => `
    <div class="list-item-card d-flex justify-content-between align-items-center">
      <div>
        <div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div>
        <div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div>
      </div>
      <div class="text-end">
        <div class="fw-bold">${rp(m.Tagihan_Rp)}</div>
        <span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span>
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Belum ada data meteran.</div>';
}

function renderAdminTiket() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const list = (DASH.tiketList || []).filter(k => f === 'ALL' || k.Status === f).slice().reverse();
  document.getElementById('listATiket').innerHTML = list.length ? list.map(k => `
    <div class="list-item-card">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div>
          <div class="small text-muted">${k.Tanggal} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-secondary rounded-pill">${k.Status}</span>
          ${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `
            <button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}', 'APPROVED')">Setujui</button>
            <button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}', 'REJECTED')">Tolak</button>
          ` : ''}
        </div>
      </div>
    </div>
  `).join('') : '<div class="text-muted small">Tidak ada data.</div>';
}

function renderRekapWarga() {
  const list = DASH.rekapWarga || [];
  document.getElementById('tblRekapWarga').innerHTML = list.map(r => `
    <tr>
      <td class="fw-bold">${r.id_rumah}</td>
      <td>${r.rt}</td>
      <td>${r.periode}</td>
      <td>${rp(r.nominal_iuran)}</td>
      <td><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span></td>
    </tr>
  `).join('');
}

function exportRekapCSV() {
  const rows = DASH.rekapWarga || [];
  const header = ['ID_Rumah', 'RT', 'No_HP', 'Periode', 'Nominal', 'Status'];
  const csv = [header.join(',')].concat(rows.map(r => [r.id_rumah, r.rt, r.no_hp, r.periode, r.nominal_iuran, r.status_iuran].join(','))).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Rekap_Iuran_RW28_${new Date().toISOString().slice(0,7)}.csv`;
  a.click();
}

// ==========================================
// ACTION HANDLERS
// ==========================================
async function handleSubmitBayar(e) {
  e.preventDefault();
  const foto = await fileToBase64(document.getElementById('bFoto').files[0]);
  const res = await api({
    action: 'submitBayar',
    id_user: SESSION.id_user,
    id_rumah: SESSION.id_rumah,
    rt: SESSION.rt,
    jenis: document.getElementById('bJenis').value,
    periode_tagihan: document.getElementById('bPeriode').value,
    metode: document.getElementById('bMetode').value,
    nominal: document.getElementById('bNominal').value,
    keterangan: document.getElementById('bKet').value,
    foto_base64: foto
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}

async function cancelTrx(id) {
  const res = await api({ action: 'cancelTransaksi', id_transaksi: id, id_rumah: SESSION.id_rumah });
  toast(res.ok ? 'success' : 'error', res.msg);
  if (res.ok) loadDashboard();
}

async function handleSubmitTiket(e) {
  e.preventDefault();
  const foto = await fileToBase64(document.getElementById('tFoto').files[0]);
  const res = await api({
    action: 'submitTiket',
    id_rumah: SESSION.id_rumah,
    rt: SESSION.rt,
    jenis: document.getElementById('tJenis').value,
    judul: document.getElementById('tJudul').value,
    deskripsi: document.getElementById('tDesc').value,
    foto_base64: foto
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}

async function loadMyProfile() {
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah });
  if (!res.ok) return;
  const p = res.profile;
  document.getElementById('pNama').value = p.nama || '';
  document.getElementById('pHp').value = p.no_hp || '';
  document.getElementById('pDob').value = p.tgl_lahir || '';
  document.getElementById('pStatus').value = p.status_hunian || 'PEMILIK';
  document.getElementById('pTglKeluar').value = p.tgl_keluar || '';
  document.getElementById('pDocStatus').textContent = `KTP: ${p.has_ktp ? '✓' : '✗'} • KK: ${p.has_kk ? '✓' : '✗'}`;
  toggleTglKeluar();
}

function toggleTglKeluar() {
  showEl('wrapTglKeluar', document.getElementById('pStatus').value === 'KONTRAK');
}

async function handleUpdateWarga(e) {
  e.preventDefault();
  const ktp = await fileToBase64(document.getElementById('pKtp').files[0]);
  const kk = await fileToBase64(document.getElementById('pKk').files[0]);
  const res = await api({
    action: 'submitUpdateWarga',
    id_user: SESSION.id_user,
    id_rumah: SESSION.id_rumah,
    nama: document.getElementById('pNama').value,
    no_hp: document.getElementById('pHp').value,
    tgl_lahir: document.getElementById('pDob').value,
    status_hunian: document.getElementById('pStatus').value,
    tgl_keluar: document.getElementById('pTglKeluar').value,
    ktp_base64: ktp,
    kk_base64: kk
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
}

async function verifTrx(id, status) {
  let catatan = '';
  if (status === 'REJECTED') {
    const { value } = await Swal.fire({ title: 'Alasan Penolakan', input: 'text', showCancelButton: true });
    if (value === undefined) return;
    catatan = value;
  }
  const res = await api({ action: 'verifTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, status, catatan });
  toast(res.ok ? 'success' : 'error', res.msg);
  if (res.ok) loadDashboard();
}

async function handleBayarTunai(e) {
  e.preventDefault();
  const foto = await fileToBase64(document.getElementById('tnFoto').files[0]);
  const res = await api({
    action: 'submitBayarTunai',
    id_admin: SESSION.id_admin,
    id_rumah: document.getElementById('tnBlok').value,
    jenis: document.getElementById('tnJenis').value,
    periode_tagihan: document.getElementById('tnPeriode').value,
    nominal: document.getElementById('tnNominal').value,
    keterangan: document.getElementById('tnKet').value,
    foto_base64: foto
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}

async function handlePengeluaran(e) {
  e.preventDefault();
  const foto = await fileToBase64(document.getElementById('exFoto').files[0]);
  const res = await api({
    action: 'submitPengeluaran',
    id_admin: SESSION.id_admin,
    id_cc: document.getElementById('exCC').value,
    rt: document.getElementById('exRT').value,
    metode: document.getElementById('exMetode').value,
    nominal: document.getElementById('exNominal').value,
    keterangan: document.getElementById('exKet').value,
    foto_base64: foto
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}

function syncMeterAwal() {
  const id = document.getElementById('mBlok').value;
  const b = BLOK_LIST.find(x => x.id === id);
  if (b) document.getElementById('mAwal').value = b.meter_akhir || 0;
}

async function handleInputMeter(e) {
  e.preventDefault();
  const id = document.getElementById('mBlok').value;
  const b = BLOK_LIST.find(x => x.id === id);
  const foto = await fileToBase64(document.getElementById('mFoto').files[0]);
  const res = await api({
    action: 'inputMeteran',
    id_admin: SESSION.id_admin,
    id_rumah: id,
    rt: b ? b.rt : 'RW 28',
    meter_awal: document.getElementById('mAwal').value,
    meter_akhir: document.getElementById('mAkhir').value,
    kondisi: document.getElementById('mKondisi').value,
    foto_base64: foto
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}

async function approveWarga(id_tiket, status) {
  const res = await api({ action: 'approveUpdateWarga', id_admin: SESSION.id_admin, id_tiket, status });
  toast(res.ok ? 'success' : 'error', res.msg);
  if (res.ok) loadDashboard();
}

async function handleUpdateTarif(e) {
  e.preventDefault();
  const res = await api({
    action: 'updateMasterTarif',
    id_admin: SESSION.id_admin,
    nominal_rp: document.getElementById('trNominal').value,
    berlaku_mulai: document.getElementById('trMulai').value,
    keterangan: document.getElementById('trKet').value
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}

async function handleSubmitPengumuman(e) {
  e.preventDefault();
  const res = await api({
    action: 'submitPengumuman',
    id_admin: SESSION.id_admin,
    judul: document.getElementById('pgJudul').value,
    kategori: document.getElementById('pgKat').value,
    isi: document.getElementById('pgIsi').value
  });
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  Swal.fire('Berhasil', res.msg, 'success');
  e.target.reset();
  loadDashboard();
}