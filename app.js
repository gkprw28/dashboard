/**
 * FRONTEND APP.JS — PORTAL GRAND KENCANA PURWOSARI T1 (RW 28)
 * Updated: Dynamic Tariff, Admin Kas Nav, Safe Image, UTF-8 CSV, Kwitansi Print, Validation
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = 'Port-Admin';

let cachedLkbList = [];
let cachedSpsList = [];
let cachedRekapList = [];
let cachedPhoneMap = {};
renderRekapAdmin();
let session = JSON.parse(localStorage.getItem('gk_session') || 'null');
let blokListCache = [];
let allTrxHistoryCache = [];
let myTrxCache = [];
let pendingTrxCache = [];
let activeTarif = { iuran_rt: 55000, hipam_beban: 5000, hipam_per_m3: 1500 };
let tagihanCache = { iuranTotal: 55000, iuranBulan: [], hipamTotal: 0, hipamBulan: [], totalAkumulasi: 55000 };
let expectedNominalBayar = 55000;
let hipamStream = null;
let hipamPhotoBase64 = '';
let cachedTiketList = [];
let cachedProjectList = [];

const ADMIN_CARDS = [
  'cardAdminKeuangan',
  'cardAdminTarif',
  'cardAdminSekretaris',
  'cardInputHipam',
  'cardAdminLaporan',
  'cardAdminProject',
  'cardAdminRekap'
];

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
    // Sisipkan token/identitas sesi bila tersedia untuk validasi sisi server
    const enriched = session
      ? { ...payload, _session_role: session.role, _session_user: session.id_admin || session.id_user || '' }
      : payload;

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(enriched)
    });
    return await res.json();
  } catch (err) {
    return { ok: false, msg: 'Gagal terhubung ke server (cek koneksi internet): ' + err.message };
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
      img.onerror = () => reject(new Error('Format gambar tidak didukung atau file rusak. Gunakan JPG/PNG.'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

async function safeCompressImage(file, maxWidth = 1024, quality = 0.72) {
  if (!file) return '';
  try {
    return await compressImage(file, maxWidth, quality);
  } catch (err) {
    showAlert(err.message || 'Gagal memproses gambar.', 'warning');
    return null;
  }
}

function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-pane-custom').forEach(p => p.classList.add('hidden'));
  document.getElementById(tabId)?.classList.remove('hidden');
  document.querySelectorAll('#mainTabs .nav-link').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

// ==========================================
// PREVIEW IN-APP UNIVERSAL (TANPA BUKA TAB BARU)
// ==========================================
function toDrivePreviewUrl(url) {
  if (!url) return '';
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/id=([a-zA-Z0-9_-]+)/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : url;
}

function renderDriveEmbed(url, label = 'Lampiran') {
  if (!url) return `<div class="text-muted small mb-2">Tidak ada ${label}.</div>`;
  const embed = toDrivePreviewUrl(url);
  return `
    <div class="mb-2">
      <div class="small fw-semibold mb-1">${label}</div>
      <div class="ratio ratio-4x3 border rounded overflow-hidden bg-light">
        <iframe src="${embed}" allow="autoplay" style="border:0;"></iframe>
      </div>
    </div>
  `;
}

function showPreviewModal(title, bodyHtml, footerHtml = '') {
  document.getElementById('previewModalTitle').textContent = title;
  document.getElementById('previewModalBody').innerHTML = bodyHtml;
  document.getElementById('previewModalFooter').innerHTML = footerHtml;
  new bootstrap.Modal(document.getElementById('previewModal')).show();
}

function closePreviewModal() {
  const el = document.getElementById('previewModal');
  if (!el) return;
  bootstrap.Modal.getInstance(el)?.hide();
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

  // Auto-fill Meter Awal saat officer memilih blok HIPAM
  const mBlokEl = document.getElementById('mBlok');
  if (mBlokEl) {
    mBlokEl.addEventListener('change', autoFillMeterAwal);
  }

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

function autoFillMeterAwal() {
  const blok = (document.getElementById('mBlok')?.value || '').trim().toUpperCase();
  const rObj = blokListCache.find(b => String(b.id || '').toUpperCase() === blok);
  const mAwal = document.getElementById('mAwal');
  if (rObj && rObj.meter_akhir !== undefined && mAwal && mAwal.value === '') {
    mAwal.value = rObj.meter_akhir;
    hitungEstimasiHipam();
  }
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
// DYNAMIC HERO NAVBAR PENGURUS + BADGE + KAS + 1 CARD AKTIF
// ==========================================
function buildAdminHeroNavbar(counts = {}) {
  const nav = document.getElementById('mainTabs');
  if (!nav || !session || session.role === 'Warga') return;

  const r = String(session.role || '').toUpperCase();
  const d = String(session.divisi || '').toUpperCase();

  const isSuper      = r === 'SUPERADMIN';
  const isBendahara  = d === 'BENDAHARA';
  const isSekretaris = d === 'SEKRETARIS';
  const isHipam      = d === 'HIPAM' || r === 'ADMIN_HIPAM';
  const isKetuaRT    = r.startsWith('ADMIN_RT');
  const isPengurusRT = r.startsWith('PENGURUS_RT');

  const items = [
    { icon: 'bi-pie-chart-fill', label: 'Kas', target: 'tabTransparansi', isTab: true, badge: 0 }
  ];
  if (isSuper || isBendahara || isKetuaRT) {
    items.push({ icon: 'bi-table', label: 'Rekap', target: 'cardAdminRekap', badge: 0 });
  }
  if (isSuper || isBendahara || isHipam)    items.push({ icon: 'bi-check2-square', label: 'Approval', target: 'cardAdminKeuangan', badge: counts.trx || 0 });
  if (isSuper || isSekretaris || isKetuaRT) items.push({ icon: 'bi-person-check', label: 'Data', target: 'cardAdminSekretaris', badge: counts.upd || 0 });
  if (isSuper || isHipam)                   items.push({ icon: 'bi-droplet-half', label: 'Meter', target: 'cardInputHipam', badge: 0 });
  if (isSuper || isBendahara)               items.push({ icon: 'bi-tags', label: 'Tarif', target: 'cardAdminTarif', badge: 0 });
  if (isSuper || isBendahara || isSekretaris || isKetuaRT || isPengurusRT) {
    items.push({ icon: 'bi-ticket-detailed', label: 'Lapor', target: 'cardAdminLaporan', badge: counts.tiket || 0 });
    items.push({ icon: 'bi-kanban', label: 'Project', target: 'cardAdminProject', badge: counts.project || 0 });
  }

  nav.innerHTML = items.map((it, i) => `
    <button class="nav-link ${i === 1 || (items.length === 1 && i === 0) ? 'active' : ''}"
      onclick="${it.isTab ? `switchTab('${it.target}', this)` : `focusAdminCard('${it.target}', this)`}">
      <i class="bi ${it.icon}"></i><span>${it.label}</span>
      ${it.badge > 0 ? `<span class="nav-badge">${it.badge}</span>` : ''}
    </button>
  `).join('');
  nav.style.maxWidth = items.length > 5 ? '640px' : '480px';

  // Default buka card admin pertama (setelah tab Kas)
  const firstAdminItem = items.find(it => !it.isTab);
  if (firstAdminItem) {
    const btns = nav.querySelectorAll('.nav-link');
    focusAdminCard(firstAdminItem.target, btns[1] || btns[0]);
  }
}

function focusAdminCard(cardId, btnEl) {
  document.querySelectorAll('.tab-pane-custom').forEach(p => p.classList.add('hidden'));
  document.getElementById('tabAdmin')?.classList.remove('hidden');
  document.querySelectorAll('#mainTabs .nav-link').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  ADMIN_CARDS.forEach(id => document.getElementById(id)?.classList.add('hidden'));
  document.getElementById(cardId)?.classList.remove('hidden');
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
  const isBendahara  = divUpper === 'BENDAHARA';
  const isHipam      = divUpper === 'HIPAM' || roleUpper === 'ADMIN_HIPAM';

  document.getElementById('userLabel').textContent = session.nama;
  document.getElementById('userSub').textContent = isWarga
    ? `Blok ${session.id_rumah} • ${session.rt}`
    : `${session.divisi} • Akses: ${session.rt_akses}`;
  document.getElementById('userBadge').textContent = session.role;

  const res = await callApi({
    action: 'getDashboard',
    role: session.role,
    divisi: session.divisi || '',
    rt_akses: session.rt_akses || session.rt || '',
    id_rumah: session.id_rumah || ''
  });
  if (!res.ok) return showAlert(res.msg, 'danger');

  // Update activeTarif dari backend jika tersedia
  if (res.activeTarif) {
    activeTarif = { ...activeTarif, ...res.activeTarif };
  }

  // 1. Posisi Kas
  const cashVal = Number(res.posisiKas?.cash?.saldo || 0);
  const bankVal = Number(res.posisiKas?.transfer?.saldo || 0);
  document.getElementById('kasCash').textContent = rupiah(cashVal);
  document.getElementById('kasBank').textContent = rupiah(bankVal);
  const totalEl = document.getElementById('kasTotal');
  if (totalEl) totalEl.textContent = rupiah(cashVal + bankVal);

  allTrxHistoryCache = res.trxHistory || [];

  // 2. Saldo CC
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
    document.getElementById('navProfil').classList.remove('hidden');
    document.getElementById('navBayar').classList.remove('hidden');
    document.getElementById('navLapor').classList.remove('hidden');
    document.getElementById('navAdmin').classList.add('hidden');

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

    myTrxCache = (res.myTrx || []).slice().reverse();
    document.getElementById('cntMyTrx').textContent = myTrxCache.length;
    setBadge('badgeNavBayar', myTrxCache.filter(t => t.Status_Verif === 'PENDING').length, true);
    document.getElementById('myTrxList').innerHTML = myTrxCache.length ? myTrxCache.map((t, i) => {
      const badgeCls = t.Status_Verif === 'APPROVED' ? 'bg-success' : (t.Status_Verif === 'REJECTED' || t.Status_Verif === 'DIBATALKAN' ? 'bg-danger' : 'bg-warning text-dark');
      return `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="cursor:pointer;" onclick="previewTransaksiByIdx(${i}, false)">
          <div>
            <div class="fw-bold text-dark">${t.Mode_Ref} • ${rupiah(t.Nominal_Rp)}</div>
            <div class="text-muted">${t.Tanggal} • ${t.Keterangan}</div>
          </div>
          <span class="badge ${badgeCls}">${t.Status_Verif}</span>
        </div>`;
    }).join('') : 'Belum ada riwayat pembayaran.';

    const allMyTiket = (res.myTiket || []).slice().reverse();
    const myUpd = allMyTiket.filter(k => k.Jenis === 'UPDATE_DATA');
    const myLap = allMyTiket.filter(k => k.Jenis !== 'UPDATE_DATA');
    cachedTiketList = allMyTiket;

    document.getElementById('cntMyUpd').textContent = myUpd.length;
    setBadge('badgeNavData', myUpd.filter(k => k.Status === 'PENDING_SEKRETARIS').length, true);
    document.getElementById('myUpdateList').innerHTML = myUpd.length ? myUpd.map(k => `
      <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="cursor:pointer;" onclick="previewUpdateDataById('${k.ID_Tiket}', false)">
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

  // 4. TAMPILAN KHUSUS ADMIN / PENGURUS
  pendingTrxCache = res.pendingTrx || [];
  const tiketList = (res.tiketList || []).slice().reverse();
  const projectList = res.projectList || [];
  cachedTiketList = tiketList;
  cachedProjectList = projectList;

  const updList = tiketList.filter(k => k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS');
  const lapList = tiketList.filter(k => k.Jenis !== 'UPDATE_DATA');

  const cntTrx = pendingTrxCache.length;
  const cntUpd = updList.length;
  const cntTiket = lapList.filter(k => k.Status === 'BARU').length;
  const cntPrj = projectList.length;

  document.getElementById('cntAdminTrx').textContent = cntTrx;
  document.getElementById('cntAdminUpd').textContent = cntUpd;
  document.getElementById('cntAdminTiket').textContent = cntTiket;
  document.getElementById('cntAdminProject').textContent = cntPrj;

  buildAdminHeroNavbar({ trx: cntTrx, upd: cntUpd, tiket: cntTiket, project: cntPrj });

  const alokasiOptions = [
    '<option value="">-- Pilih Alokasi Donasi (Opsional) --</option>',
    ...projectList.map(pr => `<option value="PRJ:${pr.ID_Project}">[Project] ${pr.ID_Project} — ${pr.Nama_Project}</option>`),
    ...lapList.map(k => `<option value="TKT:${k.ID_Tiket}">[Tiket] ${k.ID_Tiket} — ${k.Judul_Keperluan}</option>`)
  ].join('');

  const pEl = document.getElementById('pendingList');
  pEl.innerHTML = pendingTrxCache.length ? pendingTrxCache.map((t, i) => {
    const isDonasi = String(t.Mode_Ref || '').toUpperCase() === 'DONASI';
    return `
      <div class="border rounded p-2 mb-2">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <div class="fw-bold text-dark">${t.ID_Rumah_Ref} (${t.RT}) — ${rupiah(t.Nominal_Rp)}</div>
            <div class="text-muted">${t.Mode_Ref} • ${t.Metode} • ${t.Keterangan}</div>
          </div>
          <div class="d-flex gap-1">
            <button class="btn btn-sm btn-outline-secondary" onclick="previewTransaksiByIdx(${i}, true)">Preview</button>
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
          <button class="btn btn-sm btn-outline-secondary" onclick="previewUpdateDataById('${k.ID_Tiket}', true)">Preview KTP/KK</button>
          <button class="btn btn-sm btn-success" onclick="approveUpdate('${k.ID_Tiket}','APPROVED')">Approve</button>
          <button class="btn btn-sm btn-danger" onclick="approveUpdate('${k.ID_Tiket}','REJECTED')">Tolak</button>
        </div>
      </div>
    `;
  }).join('') : 'Tidak ada pengajuan perubahan data.';

  document.getElementById('tiketAdminList').innerHTML = lapList.length ? lapList.map(k => `
    <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="cursor:pointer;" onclick="openTiketDetail('${k.ID_Tiket}', true)">
      <div>
        <div class="fw-bold text-dark">${k.Judul_Keperluan}</div>
        <div class="text-muted">${k.ID_Rumah} (${k.RT}) • ${k.ID_Tiket} • ${k.Tanggal}</div>
      </div>
      <span class="badge bg-info text-dark">${k.Status}</span>
    </div>
  `).join('') : 'Belum ada tiket masuk.';

  document.getElementById('projectAdminList').innerHTML = projectList.length ? projectList.map(pr => `
    <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center" style="cursor:pointer;" onclick="previewProject('${pr.ID_Project}')">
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

  if (isSuper || isBendahara) loadMasterTarifUI();
  if (isSuper || isHipam) loadMasterTarifHipamUI();
}

// ==========================================
// PREVIEW HANDLERS & CETAK KWITANSI
// ==========================================
function previewTransaksiByIdx(idx, isAdmin) {
  const trxObj = isAdmin ? pendingTrxCache[idx] : myTrxCache[idx];
  if (!trxObj) return;
  const canCancel = !isAdmin && trxObj.Status_Verif === 'PENDING';
  const canPrint = trxObj.Status_Verif === 'APPROVED';
  const body = `
    <div class="small mb-2">
      <div><strong>ID:</strong> ${trxObj.ID_Transaksi}</div>
      <div><strong>Blok / RT:</strong> ${trxObj.ID_Rumah_Ref} (${trxObj.RT})</div>
      <div><strong>Jenis:</strong> ${trxObj.Mode_Ref} • <strong>Metode:</strong> ${trxObj.Metode}</div>
      <div><strong>Nominal:</strong> ${rupiah(trxObj.Nominal_Rp)}</div>
      <div><strong>Status:</strong> <span class="badge bg-secondary">${trxObj.Status_Verif}</span></div>
      <div><strong>Keterangan:</strong> ${trxObj.Keterangan || '-'}</div>
    </div>
    ${renderDriveEmbed(trxObj.Link_Bukti, 'Bukti Pembayaran')}
  `;
  let footer = '';
  if (canCancel) footer += `<button class="btn btn-danger btn-sm" onclick="batalkanTransaksi('${trxObj.ID_Transaksi}')">Batalkan Pengajuan</button>`;
  if (canPrint) footer += `<button class="btn btn-outline-success btn-sm" onclick="cetakKwitansi('${trxObj.ID_Transaksi}')"><i class="bi bi-printer me-1"></i>Cetak Kwitansi</button>`;
  showPreviewModal(`Preview Transaksi ${trxObj.ID_Transaksi}`, body, footer);
}

function cetakKwitansi(id_transaksi) {
  const t = [...myTrxCache, ...allTrxHistoryCache].find(x => x.ID_Transaksi === id_transaksi);
  if (!t) return;
  const win = window.open('', '_blank', 'width=600,height=420');
  if (!win) return showAlert('Popup diblokir browser. Izinkan popup untuk mencetak kwitansi.', 'warning');
  win.document.write(`
    <html><head><title>Kwitansi ${t.ID_Transaksi}</title>
    <style>body{font-family:system-ui,sans-serif;padding:24px;color:#143d2b} .box{border:2px solid #143d2b;border-radius:12px;padding:20px} h2{margin:0 0 8px} table{width:100%;margin-top:12px;font-size:14px} td{padding:4px 0}</style>
    </head><body>
    <div class="box">
      <h2>KWITANSI PEMBAYARAN</h2>
      <div>Grand Kencana Purwosari T1 — RW 28</div><hr/>
      <table>
        <tr><td>No. Transaksi</td><td>: <strong>${t.ID_Transaksi}</strong></td></tr>
        <tr><td>Tanggal</td><td>: ${t.Tanggal}</td></tr>
        <tr><td>Blok / RT</td><td>: ${t.ID_Rumah_Ref} (${t.RT})</td></tr>
        <tr><td>Kategori</td><td>: ${t.Mode_Ref} (${t.Metode})</td></tr>
        <tr><td>Nominal</td><td>: <strong>${rupiah(t.Nominal_Rp)}</strong></td></tr>
        <tr><td>Keterangan</td><td>: ${t.Keterangan || '-'}</td></tr>
        <tr><td>Status</td><td>: <strong>LUNAS (APPROVED)</strong></td></tr>
      </table>
    </div>
    <script>window.print();</script></body></html>
  `);
  win.document.close();
}

async function batalkanTransaksi(id_transaksi) {
  if (!confirm(`Yakin ingin membatalkan transaksi ${id_transaksi}?`)) return;
  const res = await callApi({ action: 'cancelTransaksi', id_transaksi, id_rumah: session.id_rumah });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { closePreviewModal(); showDashboard(); }
}

function previewUpdateDataById(id_tiket, isAdmin) {
  const tiketObj = cachedTiketList.find(k => k.ID_Tiket === id_tiket);
  if (!tiketObj) return;
  let d = {};
  try { d = JSON.parse(tiketObj.Deskripsi || '{}'); } catch (_) {}
  const canCancel = !isAdmin && tiketObj.Status === 'PENDING_SEKRETARIS';
  const body = `
    <div class="small mb-2">
      <div><strong>ID:</strong> ${tiketObj.ID_Tiket} • <strong>Blok:</strong> ${tiketObj.ID_Rumah} (${tiketObj.RT})</div>
      <div><strong>Nama:</strong> ${d.nama || '-'} • <strong>Status:</strong> ${d.status_hunian || '-'}</div>
      <div><strong>HP:</strong> ${d.no_hp || '-'} • <strong>Tgl Keluar:</strong> ${d.tgl_keluar || '-'}</div>
      <div><strong>Penanggung RT / HIPAM:</strong> ${d.penanggung_rt || '-'} / ${d.penanggung_hipam || '-'}</div>
    </div>
    ${renderDriveEmbed(d.link_ktp, 'Foto KTP')}
    ${renderDriveEmbed(d.link_kk, 'Foto KK')}
  `;
  const footer = canCancel
    ? `<button class="btn btn-danger btn-sm" onclick="batalkanTiket('${tiketObj.ID_Tiket}')">Batalkan Pengajuan</button>`
    : (isAdmin && tiketObj.Status === 'PENDING_SEKRETARIS'
      ? `<button class="btn btn-success btn-sm" onclick="approveUpdate('${tiketObj.ID_Tiket}','APPROVED');closePreviewModal();">Approve</button>
         <button class="btn btn-danger btn-sm" onclick="approveUpdate('${tiketObj.ID_Tiket}','REJECTED');closePreviewModal();">Tolak</button>`
      : '');
  showPreviewModal(`Preview Data Warga ${tiketObj.ID_Rumah}`, body, footer);
}

function openTiketDetail(id_tiket, isAdmin) {
  const k = cachedTiketList.find(t => t.ID_Tiket === id_tiket);
  if (!k) return;
  const canCancel = !isAdmin && k.Status === 'BARU';
  const body = `
    <div class="mb-2"><span class="badge bg-info text-dark">${k.Status}</span> <span class="badge bg-light text-dark border">${k.ID_Tiket}</span></div>
    <h6 class="fw-bold">${k.Judul_Keperluan}</h6>
    <div class="small text-muted mb-2">${k.ID_Rumah} (${k.RT}) • ${k.Tanggal}</div>
    <p class="small bg-light p-2 rounded">${k.Deskripsi}</p>
    ${k.Link_PDF_Surat ? renderDriveEmbed(k.Link_PDF_Surat, 'Lampiran Laporan') : ''}
    <div class="small text-muted">Catatan Pengurus: <strong>${k.Catatan_Pengurus || '-'}</strong></div>
  `;
  const footer = canCancel
    ? `<button class="btn btn-danger btn-sm" onclick="batalkanTiket('${k.ID_Tiket}')">Batalkan Tiket</button>`
    : (isAdmin
      ? `<button class="btn btn-sm btn-warning" onclick="prosesTiket('${k.ID_Tiket}','DIPROSES')">Diproses</button>
         <button class="btn btn-sm btn-success" onclick="prosesTiket('${k.ID_Tiket}','SELESAI')">Selesai</button>`
      : '');
  showPreviewModal(`${k.ID_Tiket} — ${k.Judul_Keperluan}`, body, footer);
}

async function batalkanTiket(id_tiket) {
  if (!confirm(`Yakin ingin membatalkan pengajuan ${id_tiket}?`)) return;
  const res = await callApi({ action: 'cancelTiket', id_tiket, id_rumah: session.id_rumah });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { closePreviewModal(); showDashboard(); }
}

  function makeWaUrl(hp, pesan) {
    let clean = String(hp || '').replace(/\D/g, '');
    if (!clean) return '';
    if (clean.startsWith('0')) clean = '62' + clean.slice(1);
    return `https://wa.me/${clean}?text=${encodeURIComponent(pesan)}`;
  }
  
  function renderRekapAdmin() {
    const el = document.getElementById('rekapAdminList');
    if (!el) return;
    const rt = document.getElementById('fRekapRT')?.value || 'ALL';
    const st = document.getElementById('fRekapStatus')?.value || 'ALL';
    const q  = (document.getElementById('fRekapCari')?.value || '').trim().toUpperCase();
  
    const filtered = cachedRekapList.filter(r =>
      (rt === 'ALL' || r.rt === rt) &&
      (st === 'ALL' || r.status_iuran === st) &&
      (!q || String(r.id_rumah).toUpperCase().includes(q))
    );
  
    el.innerHTML = filtered.length ? filtered.map(r => {
      const waUrl = r.no_hp
        ? makeWaUrl(r.no_hp, `Halo Bapak/Ibu Blok ${r.id_rumah}, mengingatkan iuran RT bulan ${r.periode} sebesar ${rupiah(r.nominal_iuran)}. Terima kasih.`)
        : '';
      return `
        <div class="border rounded p-2 mb-2 d-flex justify-content-between align-items-center">
          <div>
            <div class="fw-bold text-dark">${r.id_rumah} (${r.rt})</div>
            <div class="text-muted">${r.periode} • ${rupiah(r.nominal_iuran)}</div>
          </div>
          <div class="d-flex align-items-center gap-1">
            <span class="badge ${r.status_iuran === 'LUNAS' ? 'bg-success' : 'bg-danger'}">${r.status_iuran}</span>
            ${r.status_iuran === 'BELUM' && waUrl ? `<a href="${waUrl}" target="_blank" class="btn btn-sm btn-outline-success py-0 px-2"><i class="bi bi-whatsapp"></i></a>` : ''}
          </div>
        </div>`;
    }).join('') : '<div class="text-muted text-center py-2">Data tidak ditemukan.</div>';
  }
  
  function previewProject(id_project) {
    const pr = cachedProjectList.find(p => p.ID_Project === id_project);
    if (!pr) return;
    const lkb = cachedLkbList.filter(x => x.ID_Project === id_project);
    const sps = cachedSpsList.filter(x => x.ID_Project === id_project);
  
    const lkbHtml = lkb.length
      ? lkb.map(i => `<div class="d-flex justify-content-between border-bottom py-1"><span>${i.Nama_Barang} (${i.Qty_Rencana} ${i.Satuan})</span><strong>${rupiah(i.Est_Total)}</strong></div>`).join('')
      : '<div class="text-muted">Belum ada item LKB.</div>';
    const spsHtml = sps.length
      ? sps.map(s => `<div class="d-flex justify-content-between border-bottom py-1"><span>${s.Nama_Donatur}: ${s.Nama_Barang_Jasa} (${s.Qty} ${s.Satuan})</span><strong>${rupiah(s.Est_Nilai_Rp)}</strong></div>`).join('')
      : '<div class="text-muted">Belum ada sumbangan barang (SPS).</div>';
  
    const body = `
      <div class="small mb-3">
        <div><strong>ID Project:</strong> ${pr.ID_Project}</div>
        <div><strong>Scope:</strong> ${pr.RT_Scope} • <strong>PIC:</strong> ${pr.PIC || '-'}</div>
        <div><strong>Jadwal:</strong> ${pr.Tgl_Mulai || '-'} s/d ${pr.Tgl_Selesai || '-'}</div>
        <div><strong>Est. Anggaran:</strong> ${rupiah(pr.Est_Anggaran_Rp)} • <strong>Realisasi:</strong> <span class="text-success fw-bold">${rupiah(pr.Realisasi_Rp || 0)}</span></div>
        <div><strong>Status:</strong> <span class="badge bg-success">${pr.Status}</span></div>
      </div>
      <div class="small mb-2"><div class="fw-bold mb-1">Kebutuhan Project (LKB)</div>${lkbHtml}</div>
      <div class="small"><div class="fw-bold mb-1">Sumbangan Masuk (SPS)</div>${spsHtml}</div>
    `;
    showPreviewModal(`Detail Project — ${pr.Nama_Project}`, body, '');
  }
  
  // Update getFilteredTrx() agar support filter CC
  function getFilteredTrx() {
    const tipe  = document.getElementById('fTrxTipe')?.value || 'ALL';
    const cc    = document.getElementById('fTrxCC')?.value || 'ALL';
    const bulan = document.getElementById('fTrxBulan')?.value || '';
    return allTrxHistoryCache.filter(t => {
      const matchTipe  = tipe === 'ALL' || t.Tipe === tipe;
      const matchCC    = cc === 'ALL' || t.ID_CC === cc;
      const matchBulan = !bulan || String(t.Tanggal || '').startsWith(bulan);
      return matchTipe && matchCC && matchBulan;
    });
  }

// ==========================================
// MASTER TARIF RT & HIPAM (RIWAYAT + EFEKTIF + SYNC activeTarif)
// ==========================================
async function loadMasterTarifUI() {
  const res = await callApi({ action: 'getMasterTarif' });
  const el = document.getElementById('masterTarifList');
  if (!res.ok || !el) return;
  const list = (res.list || []).slice().reverse();

  // Sinkronisasi tarif aktif Iuran RT
  const aktif = list.find(t => !t.Efektif_Sampai);
  if (aktif && Number(aktif.Nominal_Rp) > 0) {
    activeTarif.iuran_rt = Number(aktif.Nominal_Rp);
  }

  el.innerHTML = list.length ? list.map(t => `
    <div class="d-flex justify-content-between align-items-center border rounded p-2 mb-2">
      <div>
        <div class="fw-bold text-dark">${t.Nama_Iuran || t.Jenis || 'Iuran RT'} — ${rupiah(t.Nominal_Rp)}</div>
        <div class="text-muted">Efektif: ${t.Efektif_Mulai || '-'} s/d ${t.Efektif_Sampai || 'Sekarang'}</div>
      </div>
      <span class="badge ${t.Efektif_Sampai ? 'bg-secondary' : 'bg-success'}">${t.Efektif_Sampai ? 'Arsip' : 'Aktif'}</span>
    </div>
  `).join('') : 'Belum ada data Master_Tarif.';
}

async function simpanMasterTarifBaru(e) {
  e.preventDefault();
  const mulai = document.getElementById('trfMulai').value;
  const sampai = document.getElementById('trfSampai').value;
  if (sampai && sampai < mulai) {
    return showAlert('Tanggal Efektif Sampai tidak boleh lebih awal dari Efektif Mulai.', 'warning');
  }
  const res = await callApi({
    action: 'updateMasterTarif',
    id_admin: session.id_admin,
    nama_iuran: document.getElementById('trfNama').value.trim(),
    nominal_rp: document.getElementById('trfNominal').value,
    efektif_mulai: mulai,
    efektif_sampai: sampai
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    document.getElementById('trfNominal').value = '';
    document.getElementById('trfMulai').value = '';
    document.getElementById('trfSampai').value = '';
    loadMasterTarifUI();
  }
}

async function loadMasterTarifHipamUI() {
  const res = await callApi({ action: 'getMasterTarifHipam' });
  const el = document.getElementById('masterTarifHipamList');
  if (!res.ok || !el) return;
  const list = (res.list || []).slice().reverse();

  // Sinkronisasi tarif aktif HIPAM
  list.filter(t => !t.Efektif_Sampai).forEach(t => {
    const nama = String(t.Nama_Tarif || t.Komponen || '').toLowerCase();
    if (nama.includes('beban') || nama.includes('abodemen')) activeTarif.hipam_beban = Number(t.Nominal_Rp || 0);
    if (nama.includes('m3') || nama.includes('kubik') || nama.includes('pakai')) activeTarif.hipam_per_m3 = Number(t.Nominal_Rp || 0);
  });

  el.innerHTML = list.length ? list.map(t => `
    <div class="d-flex justify-content-between align-items-center border rounded p-2 mb-2">
      <div>
        <div class="fw-bold text-dark">${t.Nama_Tarif || t.Komponen || 'HIPAM'} — ${rupiah(t.Nominal_Rp)}</div>
        <div class="text-muted">Efektif: ${t.Efektif_Mulai || '-'} s/d ${t.Efektif_Sampai || 'Sekarang'}</div>
      </div>
      <span class="badge ${t.Efektif_Sampai ? 'bg-secondary' : 'bg-info text-dark'}">${t.Efektif_Sampai ? 'Arsip' : 'Aktif'}</span>
    </div>
  `).join('') : 'Belum ada data Master_Tarif_HIPAM.';
}

async function simpanMasterTarifHipamBaru(e) {
  e.preventDefault();
  const mulai = document.getElementById('trfhMulai').value;
  const sampai = document.getElementById('trfhSampai').value;
  if (sampai && sampai < mulai) {
    return showAlert('Tanggal Efektif Sampai tidak boleh lebih awal dari Efektif Mulai.', 'warning');
  }
  const res = await callApi({
    action: 'updateMasterTarifHipam',
    id_admin: session.id_admin,
    nama_tarif: document.getElementById('trfhNama').value.trim(),
    nominal_rp: document.getElementById('trfhNominal').value,
    efektif_mulai: mulai,
    efektif_sampai: sampai
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    document.getElementById('trfhNominal').value = '';
    document.getElementById('trfhMulai').value = '';
    document.getElementById('trfhSampai').value = '';
    loadMasterTarifHipamUI();
  }
}

// ==========================================
// WARGA: 3 MENU BAYAR + MODAL TRANSAKSI EXCEL (UTF-8 BOM)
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
  const nomEl = document.getElementById('bNominal');

  if (jenis === 'IURAN_RT') {
    expectedNominalBayar = tagihanCache.iuranTotal || activeTarif.iuran_rt;
    label.textContent = 'Sisa Tagihan Iuran Bulanan:';
    val.textContent = rupiah(tagihanCache.iuranTotal);
    if (tagihanCache.iuranTotal > 0) {
      box.className = 'alert alert-warning py-2 px-3 mb-3';
      sub.textContent = `Tunggakan bulan: ${tagihanCache.iuranBulan.join(', ')}`;
      nomEl.value = tagihanCache.iuranTotal;
    } else {
      box.className = 'alert alert-success py-2 px-3 mb-3';
      sub.textContent = 'Tidak ada tagihan bulan ini. Pembayaran akan dialokasikan ke bulan selanjutnya.';
      nomEl.value = activeTarif.iuran_rt;
    }
  } else if (jenis === 'HIPAM') {
    expectedNominalBayar = tagihanCache.hipamTotal || 0;
    label.textContent = 'Sisa Tagihan HIPAM:';
    val.textContent = rupiah(tagihanCache.hipamTotal);
    if (tagihanCache.hipamTotal > 0) {
      box.className = 'alert alert-warning py-2 px-3 mb-3';
      sub.textContent = `Tunggakan periode: ${tagihanCache.hipamBulan.join(', ')}`;
      nomEl.value = tagihanCache.hipamTotal;
    } else {
      box.className = 'alert alert-success py-2 px-3 mb-3';
      sub.textContent = 'Tidak ada tagihan HIPAM bulan ini. Pembayaran akan dialokasikan ke bulan selanjutnya.';
      nomEl.value = '';
    }
  } else {
    expectedNominalBayar = 0;
    box.className = 'alert alert-info py-2 px-3 mb-3';
    label.textContent = 'Donasi / Sumbangan Sukarela';
    val.textContent = 'Bebas';
    sub.textContent = 'Admin dapat mengalokasikan donasi ini ke Project atau Laporan Warga.';
    nomEl.value = '';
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
  const foto_base64 = await safeCompressImage(file);
  if (!foto_base64) return;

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
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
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

  const ktp_base64 = ktpFile ? await safeCompressImage(ktpFile, 1280, 0.78) : '';
  if (ktpFile && ktp_base64 === null) return;
  const kk_base64 = kkFile ? await safeCompressImage(kkFile, 1280, 0.78) : '';
  if (kkFile && kk_base64 === null) return;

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
    ktp_base64,
    kk_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

async function handleSubmitTiket(e) {
  e.preventDefault();
  const file = document.getElementById('tFoto').files[0];
  const foto_base64 = file ? await safeCompressImage(file) : '';
  if (file && foto_base64 === null) return;

  const res = await callApi({
    action: 'submitTiket',
    id_rumah: session.id_rumah,
    rt: session.rt,
    jenis: document.getElementById('tJenis').value,
    judul: document.getElementById('tJudul').value.trim(),
    deskripsi: document.getElementById('tDesk').value.trim(),
    foto_base64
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
  const foto_base64 = await safeCompressImage(file);
  if (!foto_base64) return;

  const res = await callApi({
    action: 'submitBayarTunai',
    id_admin: session.id_admin,
    id_rumah: document.getElementById('btBlok').value.trim().toUpperCase(),
    periode_tagihan: document.getElementById('btPeriode').value,
    jenis: document.getElementById('btJenis').value,
    nominal: document.getElementById('btNominal').value,
    keterangan: document.getElementById('btKet').value.trim(),
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

async function handleSubmitPengeluaran(e) {
  e.preventDefault();
  const file = document.getElementById('pkFoto').files[0];
  const foto_base64 = file ? await safeCompressImage(file) : '';
  if (file && foto_base64 === null) return;

  const res = await callApi({
    action: 'submitPengeluaran',
    id_admin: session.id_admin,
    rt: session.rt_akses === 'SEMUA' ? 'RW 28' : session.rt_akses,
    id_cc: document.getElementById('pkCC').value,
    metode: document.getElementById('pkMetode').value,
    nominal: document.getElementById('pkNominal').value,
    id_ref: document.getElementById('pkRef').value.trim(),
    keterangan: document.getElementById('pkKet').value.trim(),
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) { e.target.reset(); showDashboard(); }
}

function hitungEstimasiHipam() {
  const awal = Number(document.getElementById('mAwal').value || 0);
  const akhir = Number(document.getElementById('mAkhir').value || 0);
  const pakai = Math.max(0, akhir - awal);
  document.getElementById('mEstPakai').textContent = `${pakai} m³`;
  document.getElementById('mEstTagihan').textContent = rupiah(activeTarif.hipam_beban + (pakai * activeTarif.hipam_per_m3));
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

async function prosesTiket(id_tiket, status) {
  const catatan = prompt(`Catatan untuk status ${status}:`) || '';
  const res = await callApi({ action: 'updateTiket', id_tiket, status, catatan });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) {
    closePreviewModal();
    showDashboard();
  }
}
