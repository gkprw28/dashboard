/**
 * FRONTEND APP — GRAND KENCANA T1 (RW 28)
 * Versi: v14.0 (Input Blok X-## + Hero Warga + Strict RBAC + Full Preview Modal + Project/LKB/SPS + Void + Cancel Tiket)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';

const urlParams = new URLSearchParams(window.location.search);
const IS_ADMIN_URL = urlParams.get('rewe') === ADMIN_TOKEN;
const SESSION_KEY = IS_ADMIN_URL ? 'gk_session_admin_v14' : 'gk_session_warga_v14';

let SESSION = null;
let BLOK_LIST = [];
let DASH = null;

function getStoredSession() { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function saveSession(obj) { SESSION = obj; sessionStorage.setItem(SESSION_KEY, JSON.stringify(obj)); }
function clearSession() { SESSION = null; sessionStorage.removeItem(SESSION_KEY); }
function rp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }
function showEl(id, show) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); }
function toast(icon, title) { Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false }); }

function formatBlokInput(el) {
  let v = el.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (v.length >= 2 && /^[A-Z]\d/.test(v)) v = v[0] + '-' + v.slice(1);
  el.value = v.slice(0, 4);
}

async function api(payload) {
  const body = { ...payload };
  if (SESSION) { body._session_role = SESSION.role; body._session_user = SESSION.id_admin || SESSION.id_user || ''; }
  const res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  return res.json();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const r = new FileReader();
    r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file);
  });
}

window.addEventListener('DOMContentLoaded', async () => {
  const ym = new Date().toISOString().slice(0, 7);
  ['bPeriode', 'tnPeriode'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ym; });
  document.body.classList.toggle('mode-admin', IS_ADMIN_URL);
  document.getElementById('topbarSubtitle').textContent = IS_ADMIN_URL ? 'Panel Pengurus & Admin RW 28' : 'Portal Digital Warga RW 28 • Purwosari';

  try {
    const res = await api({ action: 'getBlokList' });
    if (res.ok) BLOK_LIST = res.list || [];
  } catch (e) {}

  SESSION = getStoredSession();
  SESSION ? enterApp() : showLoginScreen();
});

function showLoginScreen() {
  showEl('viewWarga', false); showEl('viewAdmin', false); showEl('badgeUserRole', false); showEl('btnLogout', false);
  showEl('viewLoginWarga', !IS_ADMIN_URL); showEl('viewLoginAdmin', IS_ADMIN_URL);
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

function applyAdminRBAC() {
  const role = String(SESSION.role || '').toUpperCase();
  const div  = String(SESSION.divisi || '').toUpperCase();
  const isSuper = role === 'SUPERADMIN';
  const isHipam = div === 'HIPAM' || role === 'ADMIN_HIPAM';
  const isBend  = div === 'BENDAHARA';
  const isSek   = div === 'SEKRETARIS';
  const isRT    = role.startsWith('ADMIN_RT');

  showEl('navAApproval', isSuper || isHipam || isBend || isRT);
  showEl('boxBayarTunai', isSuper || isBend);
  showEl('navAKas', isSuper || isBend);
  showEl('navAHipam', isSuper || isHipam);
  showEl('navATiket', isSuper || isSek || isRT || isBend);
  showEl('navAProject', isSuper || isBend || isRT);
  showEl('navARekap', isSuper || isBend || isRT);
  showEl('navAPengaturan', isSuper || isBend || isHipam || isSek || isRT);
  showEl('boxTarifRT', isSuper || isBend);
  showEl('boxTarifHipam', isSuper || isHipam);
  showEl('boxPengumuman', isSuper || isSek || isRT);
}

function logout() { clearSession(); showLoginScreen(); }

async function handleLoginWarga(e) {
  e.preventDefault();
  const blok = document.getElementById('wBlok').value.trim().toUpperCase();
  if (!/^[A-Z]-\d{2}$/.test(blok)) return Swal.fire('Format Salah', 'Gunakan format X-## (contoh: A-01).', 'warning');
  Swal.fire({ title: 'Memverifikasi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  const res = await api({ action: 'loginWarga', id_rumah: blok, tgl_lahir: document.getElementById('wDob').value, no_hp: document.getElementById('wHp').value });
  Swal.close();
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function handleLoginAdmin(e) {
  e.preventDefault();
  Swal.fire({ title: 'Memverifikasi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  const res = await api({ action: 'loginAdmin', username: document.getElementById('aUser').value, pin: document.getElementById('aPin').value, token: ADMIN_TOKEN });
  Swal.close();
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}

async function loadDashboard() {
  const res = await api({ action: 'getDashboard', ...SESSION });
  if (!res.ok) return toast('error', res.msg || 'Gagal memuat');
  DASH = res;
  SESSION.role === 'Warga' ? renderWargaDashboard() : renderAdminDashboard();
}

function renderWargaDashboard() {
  const pList = DASH.pengumuman || [];
  showEl('boxPengumumanWarga', pList.length > 0);
  if (pList.length) document.getElementById('listPengumumanWarga').innerHTML = pList.slice(0, 3).map(p => `<div class="list-item-card"><div class="d-flex justify-content-between"><strong>${p.Judul}</strong><span class="badge bg-success-subtle text-success rounded-pill">${p.Kategori}</span></div><div class="small text-muted">${p.Isi}</div></div>`).join('');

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
  document.getElementById('listWTrx').innerHTML = trx.length ? trx.slice().reverse().map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div><div class="small text-muted">${t.Tanggal} • ${t.Keterangan || '-'}</div></div><div class="d-flex gap-2 align-items-center"><span class="badge bg-${t.Status_Verif === 'APPROVED' ? 'success' : t.Status_Verif === 'PENDING' ? 'warning text-dark' : 'secondary'} rounded-pill">${t.Status_Verif}</span>${t.Status_Verif === 'PENDING' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat pembayaran.</div>';

  const mtr = DASH.myMeter || [];
  document.getElementById('listWMeter').innerHTML = mtr.length ? mtr.slice().reverse().map(m => `<div class="list-item-card d-flex justify-content-between"><div><div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir}</div></div><div class="text-end"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div></div>`).join('') : '<div class="text-muted small">Belum ada data meter air.</div>';

  const tkt = DASH.myTiket || [];
  document.getElementById('listWTiket').innerHTML = tkt.length ? tkt.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis}</div></div><div class="d-flex gap-2 align-items-center"><span class="badge bg-info-subtle text-info rounded-pill">${k.Status}</span>${(k.Status === 'BARU' || k.Status === 'PENDING_SEKRETARIS') ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTiket('${k.ID_Tiket}')">Batalkan</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada pengajuan.</div>';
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
}

function renderPendingTrxList() {
  const q = (document.getElementById('fPendingCari')?.value || '').toLowerCase();
  const list = (DASH.pendingTrx || []).filter(t => !q || String(t.ID_Rumah_Ref).toLowerCase().includes(q) || String(t.ID_Transaksi).toLowerCase().includes(q));
  document.getElementById('listPendingTrx').innerHTML = list.length ? list.map(t => `<div class="list-item-card"><div class="d-flex justify-content-between align-items-start flex-wrap gap-2"><div><div class="fw-bold">${t.ID_Rumah_Ref} (${t.RT}) • <span class="badge bg-${t.Mode_Ref === 'HIPAM' ? 'info' : 'primary'} rounded-pill">${t.Mode_Ref}</span></div><div class="small text-muted">${t.ID_Transaksi} • ${t.Tanggal} • ${t.Metode}</div><div class="small mt-1">${t.Keterangan || '-'}</div>${t.Link_Bukti ? `<a href="${t.Link_Bukti}" target="_blank" class="btn btn-sm btn-outline-primary rounded-pill mt-2"><i class="bi bi-image me-1"></i>Lihat Bukti</a>` : ''}</div><div class="text-end"><div class="fs-5 fw-bold mb-2">${rp(t.Nominal_Rp)}</div><div class="d-flex gap-2 justify-content-end"><button class="btn btn-sm btn-success rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-sm btn-outline-danger rounded-pill px-3" onclick="verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button></div></div></div></div>`).join('') : '<div class="text-muted small">Tidak ada antrean sesuai role Anda.</div>';
}

function renderAdminTrxHistory() {
  const list = (DASH.trxHistory || []).slice(0, 20);
  document.getElementById('listTrxHistory').innerHTML = list.length ? list.map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Tipe === 'KELUAR' ? '🔴' : '🟢'} ${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</div><div class="small text-muted">${t.Tanggal} • ${t.ID_Rumah_Ref || '-'} • ${t.ID_Transaksi}</div></div><div class="d-flex align-items-center gap-2"><span class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe === 'KELUAR' ? '-' : '+'}${rp(t.Nominal_Rp)}</span><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="voidTrx('${t.ID_Transaksi}')">Void</button></div></div>`).join('') : '<div class="text-muted small">Belum ada riwayat.</div>';
}

function renderAdminMeter() {
  const list = (DASH.meterList || []).slice().reverse().slice(0, 25);
  document.getElementById('listAMeter').innerHTML = list.length ? list.map(m => `<div class="list-item-card d-flex justify-content-between"><div><div class="fw-bold">${m.ID_Rumah} (${m.RT}) • ${m.Periode}</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div></div><div class="text-end"><div class="fw-bold">${rp(m.Tagihan_Rp)}</div><span class="badge bg-${String(m.Status_Bayar).toUpperCase() === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${m.Status_Bayar}</span></div></div>`).join('') : '<div class="text-muted small">Belum ada data meteran.</div>';
}

function renderAdminTiket() {
  const f = document.getElementById('fUpdStatus')?.value || 'ALL';
  const list = (DASH.tiketList || []).filter(k => f === 'ALL' || k.Status === f).slice().reverse();
  document.getElementById('listATiket').innerHTML = list.length ? list.map(k => `<div class="list-item-card"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis} • ${k.Catatan_Pengurus || '-'}</div></div><div class="d-flex gap-2 flex-wrap"><span class="badge bg-secondary rounded-pill">${k.Status}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTiket('${k.ID_Tiket}')"><i class="bi bi-eye me-1"></i>Preview</button>${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` : `<button class="btn btn-sm btn-outline-dark rounded-pill" onclick="promptUpdateTiket('${k.ID_Tiket}')">Update Status</button>`}</div></div></div>`).join('') : '<div class="text-muted small">Tidak ada data.</div>';
}

function openPreviewTiket(id) {
  const k = (DASH.tiketList || []).find(x => x.ID_Tiket === id);
  if (!k) return;
  let html = `<div class="mb-2"><strong>ID:</strong> ${k.ID_Tiket} | <strong>Blok:</strong> ${k.ID_Rumah} (${k.RT}) | <strong>Status:</strong> <span class="badge bg-primary">${k.Status}</span></div>`;
  if (k.Jenis === 'UPDATE_DATA') {
    const baru = JSON.parse(k.Deskripsi || '{}');
    const lama = (DASH.currentProfileMap || {})[String(k.ID_Rumah).toUpperCase()] || {};
    html += `<table class="table table-bordered table-sm mt-3"><thead class="table-light"><tr><th>Field</th><th>Data Lama (Saat Ini)</th><th>Data Baru (Diajukan)</th></tr></thead><tbody>
      <tr><td>Nama</td><td>${lama.nama || '-'}</td><td class="fw-bold text-success">${baru.nama || '-'}</td></tr>
      <tr><td>No. HP</td><td>${lama.no_hp || '-'}</td><td class="fw-bold text-success">${baru.no_hp || '-'}</td></tr>
      <tr><td>Tgl Lahir</td><td>${lama.tgl_lahir || '-'}</td><td class="fw-bold text-success">${baru.tgl_lahir || '-'}</td></tr>
      <tr><td>Status</td><td>${lama.status_hunian || '-'}</td><td class="fw-bold text-success">${baru.status_hunian || '-'}</td></tr>
      <tr><td>KTP / KK</td><td>${lama.link_ktp ? `<a href="${lama.link_ktp}" target="_blank">KTP</a>` : '-'} / ${lama.link_kk ? `<a href="${lama.link_kk}" target="_blank">KK</a>` : '-'}</td><td>${baru.link_ktp ? `<a href="${baru.link_ktp}" target="_blank">KTP Baru</a>` : '-'} / ${baru.link_kk ? `<a href="${baru.link_kk}" target="_blank">KK Baru</a>` : '-'}</td></tr>
    </tbody></table>`;
  } else {
    html += `<div class="p-3 bg-light rounded-3 mt-2">${k.Deskripsi || '-'}</div>`;
    if (k.No_Surat) html += `<div class="mt-2"><strong>No. Surat:</strong> ${k.No_Surat}</div>`;
    if (k.Link_PDF_Surat) html += `<a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-primary rounded-pill mt-3"><i class="bi bi-file-earmark-image me-1"></i>Buka Lampiran</a>`;
  }
  document.getElementById('modalPreviewBody').innerHTML = html;
  new bootstrap.Modal(document.getElementById('modalPreview')).show();
}

function renderProjects() {
  const list = DASH.projectList || [];
  document.getElementById('listProjects').innerHTML = list.length ? list.map(p => `<div class="list-item-card"><div class="d-flex justify-content-between"><div><div class="fw-bold">${p.Nama_Project} (${p.RT_Scope})</div><div class="small text-muted">${p.ID_Project} • PIC: ${p.PIC}</div></div><div class="text-end"><div class="small text-muted">Est: ${rp(p.Est_Anggaran_Rp)}</div><div class="fw-bold text-success">Real: ${rp(p.Realisasi_Rp)}</div></div></div></div>`).join('') : '<div class="text-muted small">Belum ada project.</div>';
}

function renderRekapWarga() {
  document.getElementById('tblRekapWarga').innerHTML = (DASH.rekapWarga || []).map(r => `<tr><td class="fw-bold">${r.id_rumah}</td><td>${r.rt}</td><td>${r.periode}</td><td>${rp(r.nominal_iuran)}</td><td><span class="badge bg-${r.status_iuran === 'LUNAS' ? 'success' : 'warning text-dark'} rounded-pill">${r.status_iuran}</span></td></tr>`).join('');
}

function exportRekapCSV() {
  const rows = DASH.rekapWarga || [];
  const csv = ['ID_Rumah,RT,No_HP,Periode,Nominal,Status'].concat(rows.map(r => [r.id_rumah, r.rt, r.no_hp, r.periode, r.nominal_iuran, r.status_iuran].join(','))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `Rekap_Iuran_RW28.csv`; a.click();
}

async function handleSubmitBayar(e) {
  e.preventDefault();
  const res = await api({ action: 'submitBayar', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('bJenis').value, periode_tagihan: document.getElementById('bPeriode').value, metode: document.getElementById('bMetode').value, nominal: document.getElementById('bNominal').value, keterangan: document.getElementById('bKet').value, foto_base64: await fileToBase64(document.getElementById('bFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function cancelTrx(id) { const r = await api({ action: 'cancelTransaksi', id_transaksi: id, id_rumah: SESSION.id_rumah }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function cancelTiket(id) { const r = await api({ action: 'cancelTiket', id_tiket: id, id_rumah: SESSION.id_rumah }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }

async function handleSubmitTiket(e) {
  e.preventDefault();
  const res = await api({ action: 'submitTiket', id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('tJenis').value, judul: document.getElementById('tJudul').value, deskripsi: document.getElementById('tDesc').value, foto_base64: await fileToBase64(document.getElementById('tFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function loadMyProfile() {
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah });
  if (!res.ok) return; const p = res.profile;
  document.getElementById('pNama').value = p.nama || ''; document.getElementById('pHp').value = p.no_hp || ''; document.getElementById('pDob').value = p.tgl_lahir || ''; document.getElementById('pStatus').value = p.status_hunian || 'PEMILIK'; document.getElementById('pTglKeluar').value = p.tgl_keluar || '';
  document.getElementById('pDocStatus').textContent = `KTP: ${p.has_ktp ? '✓' : '✗'} • KK: ${p.has_kk ? '✓' : '✗'}`; toggleTglKeluar();
}
function toggleTglKeluar() { showEl('wrapTglKeluar', document.getElementById('pStatus').value === 'KONTRAK'); }
async function handleUpdateWarga(e) {
  e.preventDefault();
  const res = await api({ action: 'submitUpdateWarga', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, nama: document.getElementById('pNama').value, no_hp: document.getElementById('pHp').value, tgl_lahir: document.getElementById('pDob').value, status_hunian: document.getElementById('pStatus').value, tgl_keluar: document.getElementById('pTglKeluar').value, ktp_base64: await fileToBase64(document.getElementById('pKtp').files[0]), kk_base64: await fileToBase64(document.getElementById('pKk').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
}
async function verifTrx(id, status) {
  let catatan = ''; if (status === 'REJECTED') { const { value } = await Swal.fire({ title: 'Alasan Penolakan', input: 'text', showCancelButton: true }); if (value === undefined) return; catatan = value; }
  const r = await api({ action: 'verifTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, status, catatan }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function voidTrx(id) {
  const { value: alasan } = await Swal.fire({ title: 'Alasan Void Transaksi', input: 'text', showCancelButton: true }); if (!alasan) return;
  const r = await api({ action: 'voidTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, alasan }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function handleBayarTunai(e) {
  e.preventDefault();
  const res = await api({ action: 'submitBayarTunai', id_admin: SESSION.id_admin, id_rumah: document.getElementById('tnBlok').value.toUpperCase(), jenis: document.getElementById('tnJenis').value, periode_tagihan: document.getElementById('tnPeriode').value, nominal: document.getElementById('tnNominal').value, keterangan: document.getElementById('tnKet').value, foto_base64: await fileToBase64(document.getElementById('tnFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handlePengeluaran(e) {
  e.preventDefault();
  const res = await api({ action: 'submitPengeluaran', id_admin: SESSION.id_admin, id_cc: document.getElementById('exCC').value, rt: document.getElementById('exRT').value, metode: document.getElementById('exMetode').value, nominal: document.getElementById('exNominal').value, keterangan: document.getElementById('exKet').value, foto_base64: await fileToBase64(document.getElementById('exFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
function syncMeterAwal() {
  const id = document.getElementById('mBlok').value.toUpperCase();
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  if (b) document.getElementById('mAwal').value = b.meter_akhir || 0;
}
async function handleInputMeter(e) {
  e.preventDefault();
  const id = document.getElementById('mBlok').value.toUpperCase();
  const b = BLOK_LIST.find(x => String(x.id).toUpperCase() === id);
  const res = await api({ action: 'inputMeteran', id_admin: SESSION.id_admin, id_rumah: id, rt: b ? b.rt : 'RW 28', meter_awal: document.getElementById('mAwal').value, meter_akhir: document.getElementById('mAkhir').value, kondisi: document.getElementById('mKondisi').value, foto_base64: await fileToBase64(document.getElementById('mFoto').files[0]) });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function handleStatusHipam(e) {
  e.preventDefault();
  const res = await api({ action: 'updateStatusHipam', id_admin: SESSION.id_admin, id_rumah: document.getElementById('shBlok').value.toUpperCase(), status_hipam: document.getElementById('shStatus').value });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}
async function approveWarga(id_tiket, status) {
  const r = await api({ action: 'approveUpdateWarga', id_admin: SESSION.id_admin, id_tiket, status }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
}
async function promptUpdateTiket(id_tiket) {
  const { value: form } = await Swal.fire({
    title: 'Update Status Tiket',
    html: `<select id="swSt" class="form-select mb-2"><option>PROSES</option><option>SELESAI</option><option>DITOLAK</option></select><input id="swNo" class="form-control mb-2" placeholder="No. Surat (opsional)"/><input id="swCat" class="form-control" placeholder="Catatan pengurus"/>`,
    preConfirm: () => ({ status: document.getElementById('swSt').value, no_surat: document.getElementById('swNo').value, catatan: document.getElementById('swCat').value })
  });
  if (!form) return;
  const r = await api({ action: 'updateTiket', id_tiket, ...form }); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard();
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
  const res = await api({ action: 'submitPengumuman', id_admin: SESSION.id_admin, judul: document.getElementById('pgJudul').value, kategori: document.getElementById('pgKat').value, isi: document.getElementById('pgIsi').value });
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}