const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = 'Port-Admin';

let session = JSON.parse(localStorage.getItem('gkt1_session') || 'null');
let myProfileCache = { has_ktp: false, has_kk: false };
let expectedNominalBayar = 55000;
let hipamStream = null;
let hipamFotoBase64 = '';
window.tiketAdminCache = [];
window.myTiketCache = [];

window.addEventListener('DOMContentLoaded', () => {
  const k = new URLSearchParams(window.location.search).get('k');
  if (k === ADMIN_TOKEN) {
    document.getElementById('viewLoginWarga').classList.add('hidden');
    document.getElementById('viewLoginAdmin').classList.remove('hidden');
    return;
  }
  if (session) return showDashboard();
  loadBlokList();
});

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
    return { ok: false, msg: 'Koneksi gagal: ' + err.message };
  } finally {
    showLoader(false);
  }
}

function showLoader(s) { document.getElementById('loader').classList.toggle('hidden', !s); }
function hideAlert() { document.getElementById('alertBox').classList.add('hidden'); }
function rupiah(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function showAlert(msg, type = 'success') {
  const box = document.getElementById('alertBox');
  box.className = `alert alert-${type} alert-dismissible fade show`;
  document.getElementById('alertMsg').textContent = msg;
  box.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setBadge(id, count, hideIfZero = true) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = count;
  if (hideIfZero) el.classList.toggle('hidden', count <= 0);
}

function fileToCompressedBase64(file, maxWidth = 1000, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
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

async function loadBlokList() {
  const res = await callApi({ action: 'getBlokList' });
  if (res.ok && res.list) {
    document.getElementById('blokOptions').innerHTML =
      res.list.map(b => `<option value="${b.id}">${b.id} (${b.rt})</option>`).join('');
  }
}

async function handleLoginWarga(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'loginWarga',
    id_rumah: document.getElementById('wBlok').value.trim().toUpperCase(),
    tgl_lahir: document.getElementById('wDob').value,
    no_hp: document.getElementById('wHp').value.trim()
  });
  if (!res.ok) return showAlert(res.msg, 'danger');
  session = res.session;
  localStorage.setItem('gkt1_session', JSON.stringify(session));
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
  localStorage.setItem('gkt1_session', JSON.stringify(session));
  showDashboard();
}

function logout() { localStorage.removeItem('gkt1_session'); session = null; location.reload(); }

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-pane-custom').forEach(el => el.classList.add('hidden'));
  document.getElementById(tabId).classList.remove('hidden');
  document.querySelectorAll('#mainTabs .nav-link').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

// ==========================================
// HELPER TAGIHAN & KONTRAK
// ==========================================
function updateTagihanBayar() {
  const jenis = document.getElementById('bJenis').value;
  if (jenis === 'IURAN_RT') {
    expectedNominalBayar = 55000;
  } else {
    expectedNominalBayar = 0; // HIPAM/DONASI fleksibel sesuai tagihan meteran/nominal
  }
  const hi = document.getElementById('bHighlightTagihan');
  if (hi) hi.textContent = expectedNominalBayar > 0 ? rupiah(expectedNominalBayar) : 'Sesuai Tagihan / Sukarela';
  if (expectedNominalBayar > 0) document.getElementById('bNominal').value = expectedNominalBayar;
  cekSelisihBayar();
}

function cekSelisihBayar() {
  const nominal = Number(document.getElementById('bNominal').value || 0);
  const info = document.getElementById('bSelisihInfo');
  const wajib = document.getElementById('bKetWajib');
  if (!info || !wajib) return;

  if (expectedNominalBayar > 0 && nominal !== expectedNominalBayar) {
    const selisih = nominal - expectedNominalBayar;
    info.textContent = selisih < 0
      ? `Pembayaran KURANG ${rupiah(Math.abs(selisih))}. Keterangan wajib diisi!`
      : `Pembayaran LEBIH ${rupiah(selisih)}. Keterangan wajib diisi!`;
    info.classList.remove('hidden');
    wajib.classList.remove('hidden');
  } else {
    info.classList.add('hidden');
    wajib.classList.add('hidden');
  }
}

function toggleTglKeluar() {
  const status = document.getElementById('pStatus').value;
  const wrap = document.getElementById('wrapTglKeluar');
  const input = document.getElementById('pTglKeluar');
  const isKontrak = status === 'KONTRAK';
  wrap.classList.toggle('hidden', !isKontrak);
  input.required = isKontrak;
}

function toggleModePenghuni() {
  const mode = document.getElementById('pModePenghuni').value;
  if (mode === 'BARU') {
    document.getElementById('pNama').value = '';
    document.getElementById('pHp').value = '';
    document.getElementById('pDob').value = '';
    document.getElementById('pTglKeluar').value = '';
    document.getElementById('pStatus').value = 'KONTRAK';
  } else if (myProfileCache) {
    document.getElementById('pNama').value = myProfileCache.nama || '';
    document.getElementById('pHp').value = myProfileCache.no_hp || '';
    document.getElementById('pDob').value = myProfileCache.tgl_lahir || '';
    document.getElementById('pStatus').value = myProfileCache.status_hunian || 'KONTRAK';
    document.getElementById('pTglKeluar').value = myProfileCache.tgl_keluar || '';
  }
  toggleTglKeluar();
}

// ==========================================
// DASHBOARD
// ==========================================
async function showDashboard() {
  document.getElementById('viewLoginWarga').classList.add('hidden');
  document.getElementById('viewLoginAdmin').classList.add('hidden');
  document.getElementById('viewDashboard').classList.remove('hidden');
  document.getElementById('btnLogout').classList.remove('hidden');

  const ym = currentYearMonth();
  const bPer = document.getElementById('bPeriode');
  const btPer = document.getElementById('btPeriode');
  if (bPer && !bPer.value) bPer.value = ym;
  if (btPer && !btPer.value) btPer.value = ym;

  const isWarga = session.role === 'Warga';
  const div = String(session.divisi || '').toUpperCase();
  const isSuper = session.role === 'SuperAdmin';

  document.getElementById('userLabel').textContent = session.nama || '-';
  document.getElementById('userSub').textContent = isWarga
    ? `Blok ${session.id_rumah} • ${session.rt}`
    : `Divisi: ${div} • Akses: ${session.rt_akses}`;
  document.getElementById('userBadge').textContent = session.role;

  const tBadge = document.getElementById('tBlokBadge');
  if (tBadge) tBadge.textContent = isWarga ? `${session.id_rumah} • ${session.rt}` : `Admin: ${session.nama}`;

  document.getElementById('navProfil').classList.toggle('hidden', !isWarga);
  document.getElementById('navAdmin').classList.toggle('hidden', isWarga);

  if (!isWarga) {
    document.getElementById('cardAdminKeuangan').classList.toggle('hidden', !(div === 'BENDAHARA' || isSuper));
    document.getElementById('cardAdminSekretaris').classList.toggle('hidden', !(div === 'SEKRETARIS' || isSuper));
    document.getElementById('cardInputHipam').classList.toggle('hidden', !(div === 'HIPAM' || isSuper));
  }

  const res = await callApi({
    action: 'getDashboard',
    role: session.role,
    rt_akses: session.rt_akses || session.rt,
    id_rumah: session.id_rumah || ''
  });
  if (!res.ok) return showAlert(res.msg, 'danger');

  document.getElementById('kasCash').textContent = rupiah(res.posisiKas?.cash?.saldo || 0);
  document.getElementById('kasBank').textContent = rupiah(res.posisiKas?.transfer?.saldo || 0);

  document.getElementById('ccList').innerHTML = (res.saldoCC || []).map(c => `
    <div class="col-6 col-md-4">
      <div class="border rounded-3 p-2 bg-light">
        <div class="small fw-semibold text-secondary">${c.id_cc} • ${c.nama}</div>
        <div class="cc-val mt-1">${rupiah(c.saldo)}</div>
      </div>
    </div>
  `).join('');

  if (isWarga) {
    updateTagihanBayar();
    const pr = await callApi({ action: 'getMyProfile', id_user: session.id_user, id_rumah: session.id_rumah });
    if (pr.ok && pr.profile) {
      myProfileCache = pr.profile;
      document.getElementById('pBlokBadge').textContent = pr.profile.id_rumah;
      document.getElementById('pNama').value = pr.profile.nama || '';
      document.getElementById('pHp').value = pr.profile.no_hp || '';
      document.getElementById('pDob').value = pr.profile.tgl_lahir || '';
      document.getElementById('pStatus').value = pr.profile.status_hunian || 'PEMILIK';
      document.getElementById('pTglKeluar').value = pr.profile.tgl_keluar || '';
      document.getElementById('pPenanggungRT').value = pr.profile.penanggung_rt || 'PEMILIK';
      document.getElementById('pPenanggungHipam').value = pr.profile.penanggung_hipam || 'PEMILIK';
      toggleTglKeluar();

      const sKtp = document.getElementById('statusKtp');
      const sKk = document.getElementById('statusKk');
      sKtp.textContent = pr.profile.has_ktp ? 'Sudah Ada' : 'Wajib Upload';
      sKtp.className = `badge ms-1 ${pr.profile.has_ktp ? 'bg-success' : 'bg-danger'}`;
      sKk.textContent = pr.profile.has_kk ? 'Sudah Ada' : 'Wajib Upload';
      sKk.className = `badge ms-1 ${pr.profile.has_kk ? 'bg-success' : 'bg-danger'}`;
    }

    // Jika kontrak expired, paksa tampilkan banner + arahkan ke tab Data
    const isExp = Boolean(session.forceUpdatePenghuni);
    document.getElementById('bannerKontrakExpired').classList.toggle('hidden', !isExp);
    document.getElementById('boxModePenghuni').classList.toggle('hidden', !isExp);
    if (isExp) {
      switchTab('tabProfil', document.getElementById('navProfil'));
    }

    const myTrxList = res.myTrx || [];
    const myUpd = (res.myTiket || []).filter(k => k.Jenis === 'UPDATE_DATA');
    const myLap = (res.myTiket || []).filter(k => k.Jenis !== 'UPDATE_DATA');
    window.myTiketCache = myLap.slice().reverse();

    setBadge('cntMyTrx', myTrxList.length, false);
    setBadge('cntMyUpd', myUpd.length, false);
    setBadge('cntMyTiket', myLap.length, false);

    setBadge('badgeNavBayar', myTrxList.filter(t => t.Status_Verif === 'PENDING').length, true);
    setBadge('badgeNavData', myUpd.filter(k => k.Status === 'PENDING_SEKRETARIS').length, true);
    setBadge('badgeNavLapor', myLap.filter(k => !['SELESAI', 'DIBATALKAN', 'REJECTED'].includes(k.Status)).length, true);

    const trxEl = document.getElementById('myTrxList');
    if (trxEl) {
      trxEl.innerHTML = myTrxList.length ? myTrxList.slice().reverse().map(t => `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
          <div>
            <div class="fw-bold text-dark">${t.Mode_Ref} — ${rupiah(t.Nominal_Rp)}</div>
            <div class="text-muted">${t.Tanggal} • ${t.Keterangan}</div>
          </div>
          <div class="text-end">
            <span class="badge ${t.Status_Verif === 'APPROVED' ? 'bg-success' : (t.Status_Verif === 'REJECTED' ? 'bg-danger' : 'bg-warning text-dark')}">${t.Status_Verif}</span>
            ${t.Link_Bukti ? `<div><a href="${t.Link_Bukti}" target="_blank" class="small">Bukti</a></div>` : ''}
          </div>
        </div>
      `).join('') : '<div class="text-muted">Belum ada riwayat pembayaran.</div>';
    }

    const updEl = document.getElementById('myUpdateList');
    if (updEl) {
      updEl.innerHTML = myUpd.length ? myUpd.slice().reverse().map(k => `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
          <div>
            <div class="fw-bold text-dark">${k.ID_Tiket}</div>
            <div class="text-muted">${k.Tanggal} • ${k.Catatan_Pengurus || '-'}</div>
          </div>
          <span class="badge ${k.Status === 'APPROVED' ? 'bg-success' : (k.Status === 'REJECTED' ? 'bg-danger' : 'bg-warning text-dark')}">${k.Status}</span>
        </div>
      `).join('') : '<div class="text-muted">Belum ada pengajuan perubahan data.</div>';
    }

    const lapEl = document.getElementById('myTiketList');
    if (lapEl) {
      lapEl.innerHTML = window.myTiketCache.length ? window.myTiketCache.map((k, idx) => `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center gap-2">
          <div>
            <div class="fw-bold text-dark">${k.ID_Tiket} • ${k.Jenis} <span class="badge bg-info text-dark ms-1">${k.Status}</span></div>
            <div>${k.Judul_Keperluan}</div>
            ${k.Catatan_Pengurus ? `<div class="text-muted small mt-1">Catatan: ${k.Catatan_Pengurus}</div>` : ''}
          </div>
          <button class="btn btn-sm btn-outline-success" onclick="bukaTiketWarga(${idx})">
            <i class="bi bi-eye"></i> Buka
          </button>
        </div>
      `).join('') : '<div class="text-muted">Belum ada tiket yang diajukan.</div>';
    }
  }

  const mListEl = document.getElementById('meterHistoryList');
  const meters = isWarga ? (res.myMeter || []) : (res.meterList || []);
  mListEl.innerHTML = meters.length ? meters.slice(-10).reverse().map(m => `
    <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
      <div>
        <div class="fw-bold text-dark">${m.ID_Rumah} • Periode ${m.Periode}</div>
        <div class="text-muted">${m.Meter_Awal} → ${m.Meter_Akhir} (${m.Pemakaian_M3} m³)</div>
      </div>
      <div class="text-end">
        <div class="fw-bold text-primary">${rupiah(m.Tagihan_Rp)}</div>
        <span class="badge ${m.Status_Bayar === 'LUNAS' ? 'bg-success' : 'bg-warning text-dark'}">${m.Status_Bayar}</span>
      </div>
    </div>
  `).join('') : '<div class="text-muted">Belum ada data pencatatan meter.</div>';

  if (!isWarga) {
    const pendingTrx = res.pendingTrx || [];
    const uList = (res.tiketList || []).filter(k => k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS');
    const lapList = (res.tiketList || []).filter(k => k.Jenis !== 'UPDATE_DATA');
    const projectList = res.projectList || [];

    const cntTrx = pendingTrx.length;
    const cntUpd = uList.length;
    const cntTiket = lapList.filter(k => !['SELESAI', 'DIBATALKAN', 'REJECTED'].includes(k.Status)).length;
    const cntProj = projectList.length;

    setBadge('cntAdminTrx', cntTrx, false);
    setBadge('cntAdminUpd', cntUpd, false);
    setBadge('cntAdminTiket', cntTiket, false);
    setBadge('cntAdminProject', cntProj, false);

    let totalNotifAdmin = cntTiket;
    if (div === 'BENDAHARA' || isSuper) totalNotifAdmin += cntTrx;
    if (div === 'SEKRETARIS' || isSuper) totalNotifAdmin += cntUpd;
    setBadge('badgeNavAdmin', totalNotifAdmin, true);

    const pEl = document.getElementById('pendingList');
    pEl.innerHTML = pendingTrx.length ? pendingTrx.map(t => `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <div class="fw-bold text-dark">${t.ID_Rumah_Ref} — ${rupiah(t.Nominal_Rp)}</div>
          <div class="text-muted">${t.Mode_Ref} • ${t.Metode} • ${t.Keterangan}</div>
        </div>
        <div class="d-flex gap-1">
          ${t.Link_Bukti ? `<a href="${t.Link_Bukti}" target="_blank" class="btn btn-sm btn-outline-secondary">Bukti</a>` : ''}
          <button class="btn btn-sm btn-success" onclick="verif('${t.ID_Transaksi}','APPROVED')">Approve</button>
          <button class="btn btn-sm btn-danger" onclick="verif('${t.ID_Transaksi}','REJECTED')">Tolak</button>
        </div>
      </div>
    `).join('') : '<div class="text-muted">Tidak ada transaksi pending.</div>';

    const uEl = document.getElementById('updateWargaList');
    uEl.innerHTML = uList.length ? uList.map(k => {
      let d = {};
      try { d = JSON.parse(k.Deskripsi || '{}'); } catch (e) {}
      return `
        <div class="border rounded p-2 mb-2">
          <div class="fw-bold text-dark">${k.ID_Tiket} • Blok ${k.ID_Rumah} (${k.RT})</div>
          <div class="text-muted mb-1">${d.nama || '-'} • ${d.no_hp || '-'} • ${d.status_hunian || '-'}${d.tgl_keluar ? ` (s/d ${d.tgl_keluar})` : ''}</div>
          <div class="text-muted small mb-1">Penanggung RT: <strong>${d.penanggung_rt || 'PEMILIK'}</strong> • HIPAM: <strong>${d.penanggung_hipam || 'PEMILIK'}</strong></div>
          <div class="d-flex gap-1 mb-2">
            ${d.link_ktp ? `<a href="${d.link_ktp}" target="_blank" class="btn btn-sm btn-outline-primary py-0">Cek KTP</a>` : ''}
            ${d.link_kk ? `<a href="${d.link_kk}" target="_blank" class="btn btn-sm btn-outline-primary py-0">Cek KK</a>` : ''}
          </div>
          <div class="d-flex gap-1">
            <button class="btn btn-sm btn-success" onclick="approveUpdate('${k.ID_Tiket}','APPROVED')">Approve Data</button>
            <button class="btn btn-sm btn-danger" onclick="approveUpdate('${k.ID_Tiket}','REJECTED')">Tolak</button>
          </div>
        </div>
      `;
    }).join('') : '<div class="text-muted">Tidak ada pengajuan perubahan data.</div>';

    window.tiketAdminCache = lapList;
    document.getElementById('tiketAdminList').innerHTML = lapList.length ? lapList.map((k, idx) => `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center gap-2">
        <div>
          <div class="fw-bold text-dark">${k.ID_Tiket} (${k.Jenis}) <span class="badge bg-info text-dark ms-1">${k.Status}</span></div>
          <div>${k.ID_Rumah} (${k.RT}) — ${k.Judul_Keperluan}</div>
        </div>
        <button class="btn btn-sm btn-outline-success" onclick="bukaTiket(${idx})">
          <i class="bi bi-eye"></i> Buka
        </button>
      </div>
    `).join('') : '<div class="text-muted">Belum ada tiket laporan/surat.</div>';

    document.getElementById('projectAdminList').innerHTML = projectList.length ? projectList.map(pr => `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between">
        <div>
          <div class="fw-bold text-dark">${pr.Nama_Project}</div>
          <div class="text-muted">${pr.ID_Project} • Scope: ${pr.RT_Scope}</div>
        </div>
        <span class="badge bg-success">${pr.Status}</span>
      </div>
    `).join('') : '<div class="text-muted">Belum ada project aktif.</div>';

    document.querySelectorAll('.project-select').forEach(sel => {
      sel.innerHTML = '<option value="">-- Pilih Project --</option>' +
        projectList.map(pr => `<option value="${pr.ID_Project}">${pr.ID_Project} — ${pr.Nama_Project}</option>`).join('');
    });

    const dlAdmin = document.getElementById('blokOptionsAdmin');
    if (dlAdmin && !dlAdmin.innerHTML) {
      callApi({ action: 'getBlokList' }).then(r => {
        if (r.ok && r.list) dlAdmin.innerHTML = r.list.map(b => `<option value="${b.id}">${b.id} (${b.rt}) — HIPAM: ${b.status_hipam}</option>`).join('');
      });
    }
  }
}

// ==========================================
// SUBMIT HANDLERS
// ==========================================
async function handleSubmitBayar(e) {
  e.preventDefault();
  const nominal = Number(document.getElementById('bNominal').value || 0);
  const ket = document.getElementById('bKet').value.trim();
  if (expectedNominalBayar > 0 && nominal !== expectedNominalBayar && !ket) {
    return showAlert('Nominal kurang/lebih dari tagihan. Keterangan wajib diisi!', 'warning');
  }
  const file = document.getElementById('bFoto').files[0];
  const foto_base64 = file ? await fileToCompressedBase64(file) : '';
  const res = await callApi({
    action: 'submitBayar',
    id_user: session.id_user || session.id_admin,
    id_rumah: session.id_rumah || 'RW28',
    rt: session.rt || 'RW 28',
    jenis: document.getElementById('bJenis').value,
    periode_tagihan: document.getElementById('bPeriode').value,
    metode: document.getElementById('bMetode').value,
    nominal,
    expected_nominal: expectedNominalBayar,
    keterangan: ket,
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitBayarTunai(e) {
  e.preventDefault();
  const file = document.getElementById('btFoto').files[0];
  if (!file) return showAlert('Foto bukti pembayaran tunai wajib di-upload!', 'warning');
  const foto_base64 = await fileToCompressedBase64(file, 1000, 0.72);
  const jenis = document.getElementById('btJenis').value;
  const expected = jenis === 'IURAN_RT' ? 55000 : 0;
  const nominal = Number(document.getElementById('btNominal').value || 0);
  const ket = document.getElementById('btKet').value.trim();
  if (expected > 0 && nominal !== expected && !ket) {
    return showAlert('Nominal kurang/lebih dari tagihan. Keterangan wajib diisi!', 'warning');
  }

  const res = await callApi({
    action: 'submitBayarTunai',
    id_rumah: document.getElementById('btBlok').value.trim().toUpperCase(),
    periode_tagihan: document.getElementById('btPeriode').value,
    jenis,
    nominal,
    expected_nominal: expected,
    keterangan: ket,
    id_admin: session.id_admin,
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitPengeluaran(e) {
  e.preventDefault();
  const file = document.getElementById('pkFoto').files[0];
  const foto_base64 = file ? await fileToCompressedBase64(file, 1000, 0.72) : '';
  const res = await callApi({
    action: 'submitPengeluaran',
    id_cc: document.getElementById('pkCC').value,
    metode: document.getElementById('pkMetode').value,
    nominal: document.getElementById('pkNominal').value,
    id_ref: document.getElementById('pkRef').value.trim() || '-',
    keterangan: document.getElementById('pkKet').value.trim(),
    rt: session.rt_akses === 'SEMUA' ? 'RW 28' : session.rt_akses,
    id_admin: session.id_admin,
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleUpdateStatusHipam(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'updateStatusHipam',
    id_rumah: document.getElementById('shBlok').value.trim().toUpperCase(),
    status_hipam: document.getElementById('shStatus').value,
    id_admin: session.id_admin
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); }
}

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
    id_project: document.getElementById('spsProject').value,
    donatur: document.getElementById('spsDonatur').value.trim(),
    barang: document.getElementById('spsBarang').value.trim(),
    qty: document.getElementById('spsQty').value,
    satuan: document.getElementById('spsSatuan').value.trim(),
    nilai: document.getElementById('spsNilai').value || 0,
    id_admin: session.id_admin
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitUpdateWarga(e) {
  e.preventDefault();
  const ktpFile = document.getElementById('pKtp').files[0];
  const kkFile = document.getElementById('pKk').files[0];

  if (!myProfileCache.has_ktp && !ktpFile) {
    return showAlert('Foto KTP belum ada, wajib di-upload untuk menyimpan perubahan data.', 'warning');
  }
  if (!myProfileCache.has_kk && !kkFile) {
    return showAlert('Foto KK belum ada, wajib di-upload untuk menyimpan perubahan data.', 'warning');
  }

  const status_hunian = document.getElementById('pStatus').value;
  const tgl_keluar = document.getElementById('pTglKeluar').value;
  if (status_hunian === 'KONTRAK' && !tgl_keluar) {
    return showAlert('Estimasi tanggal selesai kontrak wajib diisi!', 'warning');
  }

  const ktp_base64 = ktpFile ? await fileToCompressedBase64(ktpFile, 1280, 0.8) : '';
  const kk_base64  = kkFile ? await fileToCompressedBase64(kkFile, 1280, 0.8) : '';

  const res = await callApi({
    action: 'submitUpdateWarga',
    id_user: session.id_user,
    id_rumah: session.id_rumah,
    mode_penghuni: document.getElementById('pModePenghuni')?.value || 'SAMA',
    nama: document.getElementById('pNama').value.trim(),
    no_hp: document.getElementById('pHp').value.trim(),
    tgl_lahir: document.getElementById('pDob').value,
    status_hunian,
    tgl_keluar,
    penanggung_rt: document.getElementById('pPenanggungRT').value,
    penanggung_hipam: document.getElementById('pPenanggungHipam').value,
    ktp_base64,
    kk_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    if (session.forceUpdatePenghuni) {
      session.forceUpdatePenghuni = false;
      localStorage.setItem('gkt1_session', JSON.stringify(session));
    }
    showDashboard();
  }
}

async function handleSubmitTiket(e) {
  e.preventDefault();
  const file = document.getElementById('tFoto').files[0];
  const foto_base64 = file ? await fileToCompressedBase64(file, 1000, 0.72) : '';
  const res = await callApi({
    action: 'submitTiket',
    id_rumah: session.id_rumah || 'RW28',
    rt: session.rt || 'RW 28',
    jenis: document.getElementById('tJenis').value,
    judul: document.getElementById('tJudul').value,
    deskripsi: document.getElementById('tDesk').value,
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function verif(id_transaksi, status) {
  let catatan = '';
  if (status === 'REJECTED') {
    catatan = prompt('Masukkan alasan penolakan pembayaran:');
    if (!catatan || !catatan.trim()) return showAlert('Alasan penolakan wajib diisi.', 'warning');
  }
  const res = await callApi({ action: 'verifTransaksi', id_transaksi, status, catatan });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

async function approveUpdate(id_tiket, status) {
  let catatan = '';
  if (status === 'REJECTED') {
    catatan = prompt('Masukkan alasan penolakan perubahan data:');
    if (!catatan || !catatan.trim()) return showAlert('Alasan penolakan wajib diisi.', 'warning');
  }
  const res = await callApi({ action: 'approveUpdateWarga', id_tiket, status, catatan, id_admin: session.id_admin });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

// Helper Preview Responsif (HP = Full Page, Laptop = Modal Pop-up)
function renderModalOrPage(title, html) {
  if (window.innerWidth < 768) {
    document.getElementById('mobileTiketTitle').textContent = title;
    document.getElementById('mobileTiketBody').innerHTML = html;
    document.getElementById('mobileTiketPage').classList.remove('hidden');
  } else {
    document.getElementById('modalTiketTitle').textContent = title;
    document.getElementById('modalTiketBody').innerHTML = html;
    new bootstrap.Modal(document.getElementById('tiketModal')).show();
  }
}

function closeMobileTiket() {
  document.getElementById('mobileTiketPage').classList.add('hidden');
}

function bukaTiketWarga(idx) {
  const k = (window.myTiketCache || [])[idx];
  if (!k) return;
  const bisaBatal = !['SELESAI', 'DIBATALKAN', 'REJECTED'].includes(k.Status);
  const html = `
    <div class="mb-2 d-flex justify-content-between align-items-center">
      <span class="badge bg-secondary">${k.ID_Tiket}</span>
      <span class="badge bg-info text-dark">${k.Status}</span>
    </div>
    <h6 class="fw-bold mb-1">${k.Judul_Keperluan}</h6>
    <div class="small text-muted mb-3">Blok ${k.ID_Rumah} (${k.RT}) • ${k.Tanggal}</div>
    <div class="p-3 bg-light rounded-3 mb-3 small" style="white-space:pre-wrap;">${k.Deskripsi}</div>
    ${k.Link_PDF_Surat ? `<div class="mb-3"><a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-outline-primary"><i class="bi bi-image me-1"></i>Lihat Foto Lampiran</a></div>` : ''}
    ${k.Catatan_Pengurus ? `<div class="alert alert-warning py-2 small"><strong>Catatan:</strong> ${k.Catatan_Pengurus}</div>` : ''}
    ${bisaBatal ? `<button class="btn btn-sm btn-outline-danger w-100" onclick="batalTiketWarga('${k.ID_Tiket}')"><i class="bi bi-x-circle me-1"></i>Batalkan Tiket Ini</button>` : ''}
  `;
  renderModalOrPage(k.ID_Tiket + ' • ' + k.Jenis, html);
}

async function batalTiketWarga(id_tiket) {
  const alasan = prompt('Masukkan alasan pembatalan tiket:');
  if (!alasan || !alasan.trim()) return showAlert('Alasan pembatalan wajib diisi.', 'warning');
  const res = await callApi({ action: 'updateTiket', id_tiket, status: 'DIBATALKAN', catatan: `Dibatalkan warga: ${alasan.trim()}` });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  closeMobileTiket();
  const modalEl = document.getElementById('tiketModal');
  if (modalEl) {
    const modal = bootstrap.Modal.getInstance(modalEl);
    if (modal) modal.hide();
  }
  if (res.ok) showDashboard();
}

function bukaTiket(idx) {
  const k = (window.tiketAdminCache || [])[idx];
  if (!k) return;
  const html = `
    <div class="mb-2 d-flex justify-content-between align-items-center">
      <span class="badge bg-secondary">${k.ID_Tiket}</span>
      <span class="badge bg-info text-dark">${k.Status}</span>
    </div>
    <h6 class="fw-bold mb-1">${k.Judul_Keperluan}</h6>
    <div class="small text-muted mb-3">Pelapor: <strong>Blok ${k.ID_Rumah} (${k.RT})</strong> • ${k.Tanggal}</div>
    <div class="p-3 bg-light rounded-3 mb-3 small" style="white-space:pre-wrap;">${k.Deskripsi}</div>
    ${k.Link_PDF_Surat ? `<div class="mb-3"><a href="${k.Link_PDF_Surat}" target="_blank" class="btn btn-sm btn-outline-primary"><i class="bi bi-image me-1"></i>Lihat Foto Lampiran</a></div>` : ''}
    ${k.Catatan_Pengurus ? `<div class="alert alert-warning py-2 small"><strong>Catatan:</strong> ${k.Catatan_Pengurus}</div>` : ''}
    <div class="d-flex gap-2">
      <button class="btn btn-sm btn-warning flex-fill" onclick="ubahStatusTiket('${k.ID_Tiket}','PROSES')">Proses</button>
      <button class="btn btn-sm btn-success flex-fill" onclick="ubahStatusTiket('${k.ID_Tiket}','SELESAI')">Selesai</button>
      <button class="btn btn-sm btn-danger flex-fill" onclick="ubahStatusTiket('${k.ID_Tiket}','REJECTED')">Reject</button>
    </div>
  `;
  renderModalOrPage(k.ID_Tiket + ' • ' + k.Jenis, html);
}

async function ubahStatusTiket(id_tiket, status) {
  let catatan = '';
  if (status === 'REJECTED') {
    catatan = prompt('Masukkan alasan penolakan tiket:');
    if (!catatan || !catatan.trim()) return showAlert('Alasan penolakan wajib diisi.', 'warning');
    catatan = `Ditolak ${session.nama}: ${catatan.trim()}`;
  }
  const res = await callApi({ action: 'updateTiket', id_tiket, status, catatan });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  closeMobileTiket();
  const modalEl = document.getElementById('tiketModal');
  if (modalEl) {
    const modal = bootstrap.Modal.getInstance(modalEl);
    if (modal) modal.hide();
  }
  if (res.ok) showDashboard();
}

// HIPAM Kamera Langsung
function hitungEstimasiHipam() {
  const awal = Number(document.getElementById('mAwal')?.value || 0);
  const akhir = Number(document.getElementById('mAkhir')?.value || 0);
  const pakai = Math.max(0, akhir - awal);
  document.getElementById('mEstPakai').textContent = `${pakai} m³`;
  document.getElementById('mEstTagihan').textContent = rupiah(5000 + pakai * 1500);
}

async function bukaKameraHipam() {
  const video = document.getElementById('mVideo');
  const canvas = document.getElementById('mCanvas');
  hipamFotoBase64 = '';
  if (hipamStream) hipamStream.getTracks().forEach(t => t.stop());
  try {
    hipamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    video.srcObject = hipamStream;
    video.classList.remove('hidden');
    canvas.classList.add('hidden');
    document.getElementById('mCamPlaceholder').classList.add('hidden');
    document.getElementById('btnBukaKamera').classList.add('hidden');
    document.getElementById('btnJepret').classList.remove('hidden');
    document.getElementById('btnUlangFoto').classList.add('hidden');
  } catch (err) {
    showAlert('Gagal membuka kamera. Pastikan izin kamera di browser sudah diizinkan.', 'danger');
  }
}

function jepretFotoHipam() {
  const video = document.getElementById('mVideo');
  const canvas = document.getElementById('mCanvas');
  const scale = Math.min(1, 1000 / (video.videoWidth || 1000));
  canvas.width = (video.videoWidth || 640) * scale;
  canvas.height = (video.videoHeight || 480) * scale;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  hipamFotoBase64 = canvas.toDataURL('image/jpeg', 0.72);
  if (hipamStream) { hipamStream.getTracks().forEach(t => t.stop()); hipamStream = null; }
  video.classList.add('hidden');
  canvas.classList.remove('hidden');
  document.getElementById('btnJepret').classList.add('hidden');
  document.getElementById('btnUlangFoto').classList.remove('hidden');
}

async function handleInputMeteran(e) {
  e.preventDefault();
  if (!hipamFotoBase64) return showAlert('Wajib ambil foto meteran langsung menggunakan kamera!', 'warning');
  const res = await callApi({
    action: 'inputMeteran',
    id_rumah: document.getElementById('mBlok').value.trim().toUpperCase(),
    rt: session.rt_akses === 'SEMUA' ? 'RW 28' : session.rt_akses,
    meter_awal: document.getElementById('mAwal').value,
    meter_akhir: document.getElementById('mAkhir').value,
    kondisi: document.getElementById('mKondisi').value,
    foto_base64: hipamFotoBase64,
    id_admin: session.id_admin
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    e.target.reset();
    hipamFotoBase64 = '';
    document.getElementById('mCanvas').classList.add('hidden');
    document.getElementById('mCamPlaceholder').classList.remove('hidden');
    document.getElementById('btnBukaKamera').classList.remove('hidden');
    document.getElementById('btnUlangFoto').classList.add('hidden');
    hitungEstimasiHipam();
    showDashboard();
  }
}
