/**
 * FRONTEND APP.JS — PORTAL GRAND KENCANA PURWOSARI T1 (RW 28)
 */

// TODO: Pastikan URL ini sesuai URL Web App Apps Script terbaru milikmu
const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = 'Port-Admin';

let session = JSON.parse(localStorage.getItem('gk_session') || 'null');
let blokListCache = [];
let allTrxHistoryCache = [];
let tagihanCache = { iuranTotal: 55000, iuranBulan: [], hipamTotal: 0, hipamBulan: [], totalAkumulasi: 55000 };
let expectedNominalBayar = 55000;
let hipamStream = null;
let hipamPhotoBase64 = '';
let cachedTiketList = [];
let cachedProjectList = [];

// ==========================================
// HELPER UI & API
// ==========================================
const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function showLoader(show) {
  document.getElementById('loader')?.classList.toggle('hidden', !show);
}

function showAlert(msg, type = 'info') {
  const box = document.getElementById('alertBox');
  const txt = document.getElementById('alertMsg');
  if (!box || !txt) return alert(msg);
  box.className = `alert alert-${type} alert-dismissible fade show`;
  txt.textContent = msg;
  box.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  document.getElementById('alertBox')?.classList.add('hidden');
}

function setBadge(id, count, show) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = count;
  el.classList.toggle('hidden', !show || count <= 0);
}

async function callApi(payload) {
  showLoader(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (err) {
    return { ok: false, msg: 'Gagal terhubung ke server: ' + err.message };
  } finally {
    showLoader(false);
  }
}

function compressImage(file, maxWidth = 1024, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-pane-custom').forEach(p => p.classList.add('hidden'));
  document.getElementById(tabId)?.classList.remove('hidden');
  document.querySelectorAll('#mainTabs .nav-link').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

// ==========================================
// INIT & AUTH
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const isAdminLink = params.get('k') === ADMIN_TOKEN;

  const ym = currentYearMonth();
  if (document.getElementById('bPeriode')) document.getElementById('bPeriode').value = ym;
  if (document.getElementById('btPeriode')) document.getElementById('btPeriode').value = ym;

  await loadBlokList();

  if (session) {
    showDashboard();
  } else if (isAdminLink) {
    document.getElementById('viewLoginWarga').classList.add('hidden');
    document.getElementById('viewLoginAdmin').classList.remove('hidden');
  }
});

async function loadBlokList() {
  const res = await callApi({ action: 'getBlokList' });
  if (!res.ok) return;
  blokListCache = res.list || [];
  const opts = blokListCache.map(b => `<option value="${b.id}">${b.rt} • HIPAM: ${b.status_hipam}</option>`).join('');
  if (document.getElementById('blokOptions')) document.getElementById('blokOptions').innerHTML = opts;
  if (document.getElementById('blokOptionsAdmin')) document.getElementById('blokOptionsAdmin').innerHTML = opts;
}

async function handleLoginWarga(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'loginWarga',
    id_rumah: document.getElementById('wBlok').value.trim(),
    tgl_lahir: document.getElementById('wDob').value,
    no_hp: document.getElementById('wHp').value.trim()
  });
  if (!res.ok) return showAlert(res.msg, 'danger');
  session = res.session;
  localStorage.setItem('gk_session', JSON.stringify(session));
  showDashboard();
}

async function handleLoginAdmin(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'loginAdmin',
    username: document.getElementById('aUser').value.trim(),
    pin: document.getElementById('aPin').value.trim(),
    token: ADMIN_TOKEN
  });
  if (!res.ok) return showAlert(res.msg, 'danger');
  session = res.session;
  localStorage.setItem('gk_session', JSON.stringify(session));
  showDashboard();
}

function logout() {
  localStorage.removeItem('gk_session');
  session = null;
  if (hipamStream) {
    hipamStream.getTracks().forEach(t => t.stop());
    hipamStream = null;
  }
  location.href = location.pathname;
}

// ==========================================
// DASHBOARD & RENDERING
// ==========================================
async function showDashboard() {
  if (!session) return;

  document.getElementById('viewLoginWarga').classList.add('hidden');
  document.getElementById('viewLoginAdmin').classList.add('hidden');
  document.getElementById('viewDashboard').classList.remove('hidden');
  document.getElementById('btnLogout').classList.remove('hidden');

  const isWarga = session.role === 'Warga';
  const roleUpper = String(session.role || '').toUpperCase();
  const divUpper = String(session.divisi || '').toUpperCase();

  const isSuper      = roleUpper === 'SUPERADMIN';
  const isKetuaRT    = roleUpper.startsWith('ADMIN_RT');
  const isBendahara  = divUpper === 'BENDAHARA';
  const isSekretaris = divUpper === 'SEKRETARIS';
  const isHipam      = divUpper === 'HIPAM' || roleUpper === 'ADMIN_HIPAM';

  document.getElementById('userLabel').textContent = session.nama;
  document.getElementById('userSub').textContent = isWarga
    ? `Blok ${session.id_rumah} • ${session.rt}`
    : `${session.divisi} • Akses: ${session.rt_akses}`;
  document.getElementById('userBadge').textContent = session.role;

  // Atur navigasi bawah sesuai role
  document.getElementById('navProfil').classList.toggle('hidden', !isWarga);
  document.getElementById('navBayar').classList.toggle('hidden', !isWarga);
  document.getElementById('navLapor').classList.toggle('hidden', !isWarga);
  document.getElementById('navAdmin').classList.toggle('hidden', isWarga);

  const res = await callApi({
    action: 'getDashboard',
    role: session.role,
    divisi: session.divisi || '',
    rt_akses: session.rt_akses || session.rt || '',
    id_rumah: session.id_rumah || ''
  });
  if (!res.ok) return showAlert(res.msg, 'danger');

  // 1. Posisi Kas (Total, CASH, BANK)
  const cashVal = Number(res.posisiKas?.cash?.saldo || 0);
  const bankVal = Number(res.posisiKas?.transfer?.saldo || 0);
  document.getElementById('kasCash').textContent = rupiah(cashVal);
  document.getElementById('kasBank').textContent = rupiah(bankVal);
  const totalEl = document.getElementById('kasTotal');
  if (totalEl) totalEl.textContent = rupiah(cashVal + bankVal);

  allTrxHistoryCache = res.trxHistory || [];

  // 2. Saldo Cost Center
  const ccEl = document.getElementById('ccList');
  ccEl.innerHTML = (res.saldoCC || []).map(c => `
    <div class="col-6 col-md-4">
      <div class="border rounded-3 p-2 bg-white h-100">
        <div class="small text-muted">${c.id_cc} • ${c.nama}</div>
        <div class="cc-val mt-1">${rupiah(c.saldo)}</div>
      </div>
    </div>
  `).join('');

  // 3. TAMPILAN KHUSUS WARGA
  if (isWarga) {
    if (res.tagihanInfo) {
      tagihanCache = res.tagihanInfo;
      const cardTag = document.getElementById('cardTagihanWarga');
      if (cardTag) {
        cardTag.classList.remove('hidden');
        document.getElementById('kasTagihanTotal').textContent = rupiah(tagihanCache.totalAkumulasi);
        document.getElementById('kasTagihanDetail').textContent =
          `Iuran RT: ${rupiah(tagihanCache.iuranTotal)} • HIPAM: ${rupiah(tagihanCache.hipamTotal)}`;
      }
      pilihJenisBayar(document.getElementById('bJenis').value || 'IURAN_RT');
    }

    // Riwayat pembayaran warga
    const myTrx = (res.myTrx || []).slice().reverse();
    document.getElementById('cntMyTrx').textContent = myTrx.length;
    setBadge('badgeNavBayar', myTrx.filter(t => t.Status_Verif === 'PENDING').length, true);
    document.getElementById('myTrxList').innerHTML = myTrx.length ? myTrx.map(t => {
      const badgeCls = t.Status_Verif === 'APPROVED' ? 'bg-success' : (t.Status_Verif === 'REJECTED' ? 'bg-danger' : 'bg-warning text-dark');
      return `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
          <div>
            <div class="fw-bold text-dark">${t.Mode_Ref} • ${rupiah(t.Nominal_Rp)}</div>
            <div class="text-muted">${t.Tanggal} • ${t.Keterangan}</div>
          </div>
          <span class="badge ${badgeCls}">${t.Status_Verif}</span>
        </div>`;
    }).join('') : 'Belum ada riwayat pembayaran.';

    // Riwayat tiket & update data warga
    const allMyTiket = (res.myTiket || []).slice().reverse();
    const myUpd = allMyTiket.filter(k => k.Jenis === 'UPDATE_DATA');
    const myLap = allMyTiket.filter(k => k.Jenis !== 'UPDATE_DATA');
    cachedTiketList = allMyTiket;

    document.getElementById('cntMyUpd').textContent = myUpd.length;
    setBadge('badgeNavData', myUpd.filter(k => k.Status === 'PENDING_SEKRETARIS').length, true);
    document.getElementById('myUpdateList').innerHTML = myUpd.length ? myUpd.map(k => `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
        <div>
          <div class="fw-bold text-dark">${k.ID_Tiket} • ${k.Tanggal}</div>
          <div class="text-muted">${k.Catatan_Pengurus || '-'}</div>
        </div>
        <span class="badge bg-secondary">${k.Status}</span>
      </div>
    `).join('') : 'Belum ada pengajuan perubahan data.';

    document.getElementById('cntMyTiket').textContent = myLap.length;
    setBadge('badgeNavLapor', myLap.filter(k => k.Status === 'BARU').length, true);
    document.getElementById('tBlokBadge').textContent = `${session.id_rumah} • ${session.rt}`;
    document.getElementById('myTiketList').innerHTML = myLap.length ? myLap.map(k => `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="cursor:pointer;" onclick="openTiketDetail('${k.ID_Tiket}', false)">
        <div>
          <div class="fw-bold text-dark">${k.Judul_Keperluan}</div>
          <div class="text-muted">${k.ID_Tiket} • ${k.Tanggal}</div>
        </div>
        <span class="badge bg-info text-dark">${k.Status}</span>
      </div>
    `).join('') : 'Belum ada tiket yang diajukan.';

    // Load profil blok warga
    const pr = await callApi({ action: 'getMyProfile', id_user: session.id_user, id_rumah: session.id_rumah });
    if (pr.ok && pr.profile) {
      document.getElementById('pBlokBadge').textContent = `${pr.profile.id_rumah} • ${pr.profile.rt}`;
      document.getElementById('pNama').value = pr.profile.nama || '';
      document.getElementById('pHp').value = pr.profile.no_hp || '';
      document.getElementById('pDob').value = pr.profile.tgl_lahir || '';
      document.getElementById('pStatus').value = pr.profile.status_hunian || 'PEMILIK';
      document.getElementById('pTglKeluar').value = pr.profile.tgl_keluar || '';
      document.getElementById('pPenanggungRT').value = pr.profile.penanggung_rt || 'PEMILIK';
      document.getElementById('pPenanggungHipam').value = pr.profile.penanggung_hipam || 'PEMILIK';

      const infoSt = document.getElementById('pInfoStatus');
      const infoKl = document.getElementById('pInfoKeluar');
      if (infoSt) infoSt.textContent = `${pr.profile.nama} (${pr.profile.status_hunian || 'PEMILIK'})`;
      if (infoKl) infoKl.textContent = pr.profile.tgl_keluar ? `Est. Selesai: ${pr.profile.tgl_keluar}` : 'Est. Selesai: -';

      document.getElementById('statusKtp').textContent = pr.profile.has_ktp ? 'Sudah Ada' : 'Belum Upload';
      document.getElementById('statusKtp').className = `badge ${pr.profile.has_ktp ? 'bg-success' : 'bg-danger'} ms-1`;
      document.getElementById('statusKk').textContent = pr.profile.has_kk ? 'Sudah Ada' : 'Belum Upload';
      document.getElementById('statusKk').className = `badge ${pr.profile.has_kk ? 'bg-success' : 'bg-danger'} ms-1`;

      toggleTglKeluar();
      if (session.forceUpdatePenghuni) {
        document.getElementById('bannerKontrakExpired').classList.remove('hidden');
        document.getElementById('boxModePenghuni').classList.remove('hidden');
        switchTab('tabProfil', document.getElementById('navProfil'));
      }
    }
    return;
  }

  // 4. TAMPILAN KHUSUS ADMIN / PENGURUS (RBAC sesuai Pengaturan_Admin)
  document.getElementById('cardAdminKeuangan').classList.toggle('hidden', !(isSuper || isBendahara || isKetuaRT || isHipam));
  document.getElementById('cardAdminSekretaris').classList.toggle('hidden', !(isSuper || isSekretaris || isKetuaRT));
  document.getElementById('cardInputHipam').classList.toggle('hidden', !(isSuper || isHipam));

  const pendingTrx = res.pendingTrx || [];
  const tiketList = (res.tiketList || []).slice().reverse();
  const projectList = res.projectList || [];
  cachedTiketList = tiketList;
  cachedProjectList = projectList;

  const updList = tiketList.filter(k => k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS');
  const lapList = tiketList.filter(k => k.Jenis !== 'UPDATE_DATA');

  const cntTrx = pendingTrx.length;
  const cntUpd = updList.length;
  const cntTiket = lapList.filter(k => k.Status === 'BARU').length;

  document.getElementById('cntAdminTrx').textContent = cntTrx;
  document.getElementById('cntAdminUpd').textContent = cntUpd;
  document.getElementById('cntAdminTiket').textContent = cntTiket;
  document.getElementById('cntAdminProject').textContent = projectList.length;

  let totalNotifAdmin = cntTiket;
  if (isSuper || isBendahara || isKetuaRT || isHipam) totalNotifAdmin += cntTrx;
  if (isSuper || isSekretaris || isKetuaRT) totalNotifAdmin += cntUpd;
  setBadge('badgeNavAdmin', totalNotifAdmin, true);

  // Dropdown alokasi donasi (Project / Tiket)
  const alokasiOptions = [
    '<option value="">-- Pilih Alokasi Donasi (Opsional) --</option>',
    ...projectList.map(pr => `<option value="PRJ:${pr.ID_Project}">[Project] ${pr.ID_Project} — ${pr.Nama_Project}</option>`),
    ...lapList.map(k => `<option value="TKT:${k.ID_Tiket}">[Tiket] ${k.ID_Tiket} — ${k.Judul_Keperluan}</option>`)
  ].join('');

  // Render Pending Approval Pembayaran
  const pEl = document.getElementById('pendingList');
  pEl.innerHTML = pendingTrx.length ? pendingTrx.map(t => {
    const isDonasi = String(t.Mode_Ref || '').toUpperCase() === 'DONASI';
    return `
      <div class="border rounded p-2 mb-2">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <div class="fw-bold text-dark">${t.ID_Rumah_Ref} (${t.RT}) — ${rupiah(t.Nominal_Rp)}</div>
            <div class="text-muted">${t.Mode_Ref} • ${t.Metode} • ${t.Keterangan}</div>
          </div>
          <div class="d-flex gap-1">
            ${t.Link_Bukti ? `<a href="${t.Link_Bukti}" target="_blank" class="btn btn-sm btn-outline-secondary">Bukti</a>` : ''}
            <button class="btn btn-sm btn-success" onclick="verif('${t.ID_Transaksi}','APPROVED')">Approve</button>
            <button class="btn btn-sm btn-danger" onclick="verif('${t.ID_Transaksi}','REJECTED')">Tolak</button>
          </div>
        </div>
        ${isDonasi ? `
          <div class="mt-2">
            <select id="alokasi_${t.ID_Transaksi}" class="form-select form-select-sm">
              ${alokasiOptions}
            </select>
          </div>
        ` : ''}
      </div>
    `;
  }).join('') : '<div class="text-muted">Tidak ada transaksi pending.</div>';

  // Render Approval Update Data Warga
  document.getElementById('updateWargaList').innerHTML = updList.length ? updList.map(k => {
    let info = '';
    try {
      const d = JSON.parse(k.Deskripsi || '{}');
      info = `${d.nama} • ${d.status_hunian} ${d.tgl_keluar ? '(s/d ' + d.tgl_keluar + ')' : ''} • HP: ${d.no_hp}`;
    } catch (_) { info = k.Judul_Keperluan; }
    return `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <div class="fw-bold text-dark">${k.ID_Rumah} (${k.RT}) — ${k.ID_Tiket}</div>
          <div class="text-muted">${info}</div>
        </div>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-success" onclick="approveUpdate('${k.ID_Tiket}','APPROVED')">Approve</button>
          <button class="btn btn-sm btn-danger" onclick="approveUpdate('${k.ID_Tiket}','REJECTED')">Tolak</button>
        </div>
      </div>
    `;
  }).join('') : 'Tidak ada pengajuan perubahan data.';

  // Render Laporan Warga
  document.getElementById('tiketAdminList').innerHTML = lapList.length ? lapList.map(k => `
    <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="cursor:pointer;" onclick="openTiketDetail('${k.ID_Tiket}', true)">
      <div>
        <div class="fw-bold text-dark">${k.Judul_Keperluan}</div>
        <div class="text-muted">${k.ID_Rumah} (${k.RT}) • ${k.ID_Tiket} • ${k.Tanggal}</div>
      </div>
      <span class="badge bg-info text-dark">${k.Status}</span>
    </div>
  `).join('') : 'Belum ada tiket masuk.';

  // Render Project + Dropdown LKB/SPS
  document.getElementById('projectAdminList').innerHTML = projectList.length ? projectList.map(pr => `
    <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
      <div>
        <div class="fw-bold text-dark">${pr.Nama_Project}</div>
        <div class="text-muted">${pr.ID_Project} • ${pr.RT_Scope} • Est: ${rupiah(pr.Est_Anggaran_Rp)}</div>
      </div>
      <span class="badge bg-success">${pr.Status}</span>
    </div>
  `).join('') : 'Belum ada project aktif.';

  const prjOpts = '<option value="">-- Pilih Project --</option>' +
    projectList.map(pr => `<option value="${pr.ID_Project}">${pr.ID_Project} — ${pr.Nama_Project}</option>`).join('');
  document.querySelectorAll('.project-select').forEach(sel => sel.innerHTML = prjOpts);
}

// ==========================================
// WARGA: 3 MENU BAYAR + MODAL TRANSAKSI EXCEL
// ==========================================
function pilihJenisBayar(jenis) {
  document.getElementById('bJenis').value = jenis;
  ['RT', 'HIPAM', 'DONASI'].forEach(j => {
    const btn = document.getElementById('btnJenis' + j);
    if (!btn) return;
    const active = (j === 'RT' && jenis === 'IURAN_RT') || j === jenis;
    btn.className = `btn ${active ? 'btn-gk' : 'btn-outline-success'} w-100 py-2 small fw-semibold`;
  });

  const label = document.getElementById('bHighlightLabel');
  const val   = document.getElementById('bHighlightTagihan');
  const sub   = document.getElementById('bHighlightSub');
  const box   = document.getElementById('bHighlightBox');

  if (jenis === 'IURAN_RT') {
    expectedNominalBayar = tagihanCache.iuranTotal || 55000;
    label.textContent = 'Sisa Tagihan Iuran Bulanan:';
    val.textContent = rupiah(tagihanCache.iuranTotal);
    if (tagihanCache.iuranTotal > 0) {
      box.className = 'alert alert-warning py-2 px-3 mb-3';
      sub.textContent = `Tunggakan bulan: ${tagihanCache.iuranBulan.join(', ')}`;
      document.getElementById('bNominal').value = tagihanCache.iuranTotal;
    } else {
      box.className = 'alert alert-success py-2 px-3 mb-3';
      sub.textContent = 'Tidak ada tagihan bulan ini. Pembayaran akan dialokasikan ke bulan selanjutnya.';
      document.getElementById('bNominal').value = 55000;
    }
  } else if (jenis === 'HIPAM') {
    expectedNominalBayar = tagihanCache.hipamTotal || 0;
    label.textContent = 'Sisa Tagihan HIPAM:';
    val.textContent = rupiah(tagihanCache.hipamTotal);
    if (tagihanCache.hipamTotal > 0) {
      box.className = 'alert alert-warning py-2 px-3 mb-3';
      sub.textContent = `Tunggakan periode: ${tagihanCache.hipamBulan.join(', ')}`;
      document.getElementById('bNominal').value = tagihanCache.hipamTotal;
    } else {
      box.className = 'alert alert-success py-2 px-3 mb-3';
      sub.textContent = 'Tidak ada tagihan HIPAM bulan ini. Pembayaran akan dialokasikan ke bulan selanjutnya.';
    }
  } else {
    expectedNominalBayar = 0;
    box.className = 'alert alert-info py-2 px-3 mb-3';
    label.textContent = 'Donasi / Sumbangan Sukarela';
    val.textContent = 'Bebas';
    sub.textContent = 'Admin dapat mengalokasikan donasi ini ke Project atau Laporan Warga.';
  }
  cekSelisihBayar();
}

function cekSelisihBayar() {
  const nominal = Number(document.getElementById('bNominal')?.value || 0);
  const info = document.getElementById('bSelisihInfo');
  const wajib = document.getElementById('bKetWajib');
  if (!info || !wajib) return;

  if (expectedNominalBayar > 0 && nominal !== expectedNominalBayar) {
    const diff = nominal - expectedNominalBayar;
    info.classList.remove('hidden');
    wajib.classList.remove('hidden');
    info.textContent = diff < 0
      ? `Nominal kurang ${rupiah(Math.abs(diff))} dari tagihan. Wajib isi keterangan.`
      : `Nominal lebih ${rupiah(diff)} dari tagihan. Wajib isi keterangan.`;
  } else {
    info.classList.add('hidden');
    wajib.classList.add('hidden');
  }
}

async function handleSubmitBayar(e) {
  e.preventDefault();
  const file = document.getElementById('bFoto').files[0];
  if (!file) return showAlert('Foto bukti pembayaran wajib di-upload.', 'warning');
  const foto_base64 = await compressImage(file);

  const res = await callApi({
    action: 'submitBayar',
    id_user: session.id_user,
    id_rumah: session.id_rumah,
    rt: session.rt,
    jenis: document.getElementById('bJenis').value,
    periode_tagihan: document.getElementById('bPeriode').value,
    metode: document.getElementById('bMetode').value,
    nominal: document.getElementById('bNominal').value,
    expected_nominal: expectedNominalBayar,
    keterangan: document.getElementById('bKet').value.trim(),
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    e.target.reset();
    document.getElementById('bPeriode').value = currentYearMonth();
    showDashboard();
  }
}

function getFilteredTrx() {
  const tipe = document.getElementById('fTrxTipe')?.value || 'ALL';
  const bulan = document.getElementById('fTrxBulan')?.value || '';
  return allTrxHistoryCache.filter(t => {
    const matchTipe = tipe === 'ALL' || t.Tipe === tipe;
    const matchBulan = !bulan || String(t.Tanggal || '').startsWith(bulan);
    return matchTipe && matchBulan;
  });
}

function bukaModalTransaksi() {
  renderTrxModalList();
  new bootstrap.Modal(document.getElementById('trxModal')).show();
}

function renderTrxModalList() {
  const list = getFilteredTrx();
  const el = document.getElementById('trxModalList');
  el.innerHTML = list.length ? list.map(t => `
    <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
      <div>
        <div class="fw-bold ${t.Tipe === 'KELUAR' ? 'text-danger' : 'text-success'}">${t.Tipe} • ${rupiah(t.Nominal_Rp)}</div>
        <div class="text-muted">${t.Tanggal} • ${t.ID_CC} • ${t.Keterangan}</div>
      </div>
      <span class="badge bg-light text-dark border">${t.Metode}</span>
    </div>
  `).join('') : '<div class="text-muted text-center py-3">Tidak ada transaksi sesuai filter.</div>';
}

function downloadTrxExcel() {
  const list = getFilteredTrx();
  if (!list.length) return showAlert('Tidak ada data untuk di-download.', 'warning');
  const headers = ['ID_Transaksi', 'Tanggal', 'RT', 'Tipe', 'ID_CC', 'Kategori', 'Metode', 'Nominal_Rp', 'Keterangan'];
  const rows = list.map(t => headers.map(h => `"${String(t[h === 'Kategori' ? 'Mode_Ref' : h] || '').replace(/"/g, '""')}"`).join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Transaksi_Kas_RW28_${currentYearMonth()}.csv`;
  a.click();
}

// ==========================================
// WARGA: PROFIL & TIKET
// ==========================================
function toggleTglKeluar() {
  const isKontrak = document.getElementById('pStatus').value === 'KONTRAK';
  document.getElementById('wrapTglKeluar').classList.toggle('hidden', !isKontrak);
}

function toggleModePenghuni() {
  if (document.getElementById('pModePenghuni').value === 'BARU') {
    document.getElementById('pNama').value = '';
    document.getElementById('pHp').value = '';
    document.getElementById('pDob').value = '';
  }
}

async function handleSubmitUpdateWarga(e) {
  e.preventDefault();
  const ktpFile = document.getElementById('pKtp').files[0];
  const kkFile  = document.getElementById('pKk').files[0];
  const res = await callApi({
    action: 'submitUpdateWarga',
    id_user: session.id_user,
    id_rumah: session.id_rumah,
    mode_penghuni: document.getElementById('pModePenghuni')?.value || 'SAMA',
    nama: document.getElementById('pNama').value.trim(),
    no_hp: document.getElementById('pHp').value.trim(),
    tgl_lahir: document.getElementById('pDob').value,
    status_hunian: document.getElementById('pStatus').value,
    tgl_keluar: document.getElementById('pTglKeluar').value,
    penanggung_rt: document.getElementById('pPenanggungRT').value,
    penanggung_hipam: document.getElementById('pPenanggungHipam').value,
    ktp_base64: ktpFile ? await compressImage(ktpFile, 1280, 0.78) : '',
    kk_base64: kkFile ? await compressImage(kkFile, 1280, 0.78) : ''
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

async function handleSubmitTiket(e) {
  e.preventDefault();
  const file = document.getElementById('tFoto').files[0];
  const res = await callApi({
    action: 'submitTiket',
    id_rumah: session.id_rumah,
    rt: session.rt,
    jenis: document.getElementById('tJenis').value,
    judul: document.getElementById('tJudul').value.trim(),
    deskripsi: document.getElementById('tDesk').value.trim(),
    foto_base64: file ? await compressImage(file) : ''
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

// ==========================================
// ADMIN: APPROVAL, TUNAI 1-KLIK, PENGELUARAN, HIPAM, PROJECT
// ==========================================
async function verif(id_transaksi, status) {
  let catatan = '';
  let alokasi_ref = '';

  if (status === 'APPROVED') {
    const sel = document.getElementById('alokasi_' + id_transaksi);
    if (sel) alokasi_ref = sel.value || '';
  }
  if (status === 'REJECTED') {
    catatan = prompt('Masukkan alasan penolakan pembayaran:');
    if (!catatan || !catatan.trim()) return showAlert('Alasan penolakan wajib diisi.', 'warning');
  }

  const res = await callApi({ action: 'verifTransaksi', id_transaksi, status, catatan, alokasi_ref });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

async function approveUpdate(id_tiket, status) {
  const catatan = status === 'REJECTED' ? (prompt('Alasan penolakan:') || '') : '';
  const res = await callApi({ action: 'approveUpdateWarga', id_admin: session.id_admin, id_tiket, status, catatan });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

async function handleSubmitBayarTunai(e) {
  e.preventDefault();
  const file = document.getElementById('btFoto').files[0];
  if (!file) return showAlert('Foto bukti tunai wajib di-upload.', 'warning');
  const res = await callApi({
    action: 'submitBayarTunai',
    id_admin: session.id_admin,
    id_rumah: document.getElementById('btBlok').value.trim().toUpperCase(),
    periode_tagihan: document.getElementById('btPeriode').value,
    jenis: document.getElementById('btJenis').value,
    nominal: document.getElementById('btNominal').value,
    keterangan: document.getElementById('btKet').value.trim(),
    foto_base64: await compressImage(file)
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitPengeluaran(e) {
  e.preventDefault();
  const file = document.getElementById('pkFoto').files[0];
  const res = await callApi({
    action: 'submitPengeluaran',
    id_admin: session.id_admin,
    rt: session.rt_akses === 'SEMUA' ? 'RW 28' : session.rt_akses,
    id_cc: document.getElementById('pkCC').value,
    metode: document.getElementById('pkMetode').value,
    nominal: document.getElementById('pkNominal').value,
    id_ref: document.getElementById('pkRef').value.trim(),
    keterangan: document.getElementById('pkKet').value.trim(),
    foto_base64: file ? await compressImage(file) : ''
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

// HIPAM
function hitungEstimasiHipam() {
  const awal = Number(document.getElementById('mAwal').value || 0);
  const akhir = Number(document.getElementById('mAkhir').value || 0);
  const pakai = Math.max(0, akhir - awal);
  document.getElementById('mEstPakai').textContent = `${pakai} m³`;
  document.getElementById('mEstTagihan').textContent = rupiah(5000 + (pakai * 1500));
}

async function bukaKameraHipam() {
  try {
    hipamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = document.getElementById('mVideo');
    v.srcObject = hipamStream;
    v.classList.remove('hidden');
    document.getElementById('mCanvas').classList.add('hidden');
    document.getElementById('mCamPlaceholder').classList.add('hidden');
    document.getElementById('btnJepret').classList.remove('hidden');
    document.getElementById('btnBukaKamera').classList.add('hidden');
    document.getElementById('btnUlangFoto').classList.add('hidden');
  } catch (err) {
    showAlert('Gagal membuka kamera: ' + err.message, 'danger');
  }
}

function jepretFotoHipam() {
  const v = document.getElementById('mVideo');
  const c = document.getElementById('mCanvas');
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  hipamPhotoBase64 = c.toDataURL('image/jpeg', 0.72);
  if (hipamStream) hipamStream.getTracks().forEach(t => t.stop());
  v.classList.add('hidden');
  c.classList.remove('hidden');
  document.getElementById('btnJepret').classList.add('hidden');
  document.getElementById('btnUlangFoto').classList.remove('hidden');
}

async function handleInputMeteran(e) {
  e.preventDefault();
  if (!hipamPhotoBase64) return showAlert('Wajib ambil foto meteran dari kamera.', 'warning');
  const blok = document.getElementById('mBlok').value.trim().toUpperCase();
  const rObj = blokListCache.find(b => b.id.toUpperCase() === blok);
  const res = await callApi({
    action: 'inputMeteran',
    id_admin: session.id_admin,
    id_rumah: blok,
    rt: rObj ? rObj.rt : 'RW 28',
    meter_awal: document.getElementById('mAwal').value,
    meter_akhir: document.getElementById('mAkhir').value,
    kondisi: document.getElementById('mKondisi').value,
    foto_base64: hipamPhotoBase64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { hipamPhotoBase64 = ''; e.target.reset(); showDashboard(); }
}

async function handleUpdateStatusHipam(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'updateStatusHipam',
    id_admin: session.id_admin,
    id_rumah: document.getElementById('shBlok').value.trim().toUpperCase(),
    status_hipam: document.getElementById('shStatus').value
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) loadBlokList();
}

// PROJECT / LKB / SPS
async function handleSubmitProject(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'submitProject',
    nama: document.getElementById('prjNama').value.trim(),
    rt_scope: document.getElementById('prjScope').value,
    est_anggaran: document.getElementById('prjBudget').value,
    tgl_mulai: document.getElementById('prjMulai').value,
    tgl_selesai: document.getElementById('prjSelesai').value,
    pic: document.getElementById('prjPic').value.trim()
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitLKB(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'submitLKB',
    id_project: document.getElementById('lkbProject').value,
    nama_barang: document.getElementById('lkbBarang').value.trim(),
    qty: document.getElementById('lkbQty').value,
    satuan: document.getElementById('lkbSatuan').value.trim(),
    harga: document.getElementById('lkbHarga').value
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitSPS(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'submitSPS',
    id_admin: session.id_admin,
    id_project: document.getElementById('spsProject').value,
    donatur: document.getElementById('spsDonatur').value.trim(),
    barang: document.getElementById('spsBarang').value.trim(),
    qty: document.getElementById('spsQty').value,
    satuan: document.getElementById('spsSatuan').value.trim(),
    nilai: document.getElementById('spsNilai').value || 0
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

// ==========================================
// PREVIEW TIKET (RESPONSIVE MODAL / FULLSCREEN)
// ==========================================
function openTiketDetail(id_tiket, isAdmin) {
  const k = cachedTiketList.find(t => t.ID_Tiket === id_tiket);
  if (!k) return;
  const html = `
    <div class="mb-2"><span class="badge bg-info text-dark">${k.Status}</span> <span class="badge bg-light text-dark border">${k.ID_Tiket}</span></div>
    <h6 class="fw-bold">${k.Judul_Keperluan}</h6>
    <div class="small text-muted mb-2">${k.ID_Rumah} (${k.RT}) • ${k.Tanggal}</div>
    <p class="small bg-light p-2 rounded">${k.Deskripsi}</p>
    ${k.Link_PDF_Surat ? `<a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-outline-primary mb-3">Lihat Lampiran</a>` : ''}
    <div class="small text-muted">Catatan Pengurus: <strong>${k.Catatan_Pengurus || '-'}</strong></div>
    ${isAdmin ? `
      <hr>
      <div class="d-flex gap-2">
        <button class="btn btn-sm btn-warning" onclick="prosesTiket('${k.ID_Tiket}','DIPROSES')">Diproses</button>
        <button class="btn btn-sm btn-success" onclick="prosesTiket('${k.ID_Tiket}','SELESAI')">Selesai</button>
      </div>
    ` : ''}
  `;

  if (window.innerWidth < 768) {
    document.getElementById('mobileTiketTitle').textContent = k.ID_Tiket;
    document.getElementById('mobileTiketBody').innerHTML = html;
    document.getElementById('mobileTiketPage').classList.remove('hidden');
  } else {
    document.getElementById('modalTiketTitle').textContent = k.ID_Tiket + ' — ' + k.Judul_Keperluan;
    document.getElementById('modalTiketBody').innerHTML = html;
    new bootstrap.Modal(document.getElementById('tiketModal')).show();
  }
}

function closeMobileTiket() {
  document.getElementById('mobileTiketPage').classList.add('hidden');
}

async function prosesTiket(id_tiket, status) {
  const catatan = prompt(`Catatan untuk status ${status}:`) || '';
  const res = await callApi({ action: 'updateTiket', id_tiket, status, catatan });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    closeMobileTiket();
    showDashboard();
  }
}
