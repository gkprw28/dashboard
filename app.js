const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = 'Port-Admin';

let session = JSON.parse(localStorage.getItem('gkt1_session') || 'null');

// Inisialisasi Halaman
window.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const k = params.get('k');

  if (session) {
    showDashboard();
    return;
  }

  if (k === ADMIN_TOKEN) {
    document.getElementById('viewLoginWarga').classList.add('hidden');
    document.getElementById('viewLoginAdmin').classList.remove('hidden');
  } else {
    loadBlokList();
  }
});

// Helper API (text/plain untuk bypass CORS Apps Script)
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

function showLoader(show) {
  document.getElementById('loader').classList.toggle('hidden', !show);
}

function showAlert(msg, type = 'success') {
  const box = document.getElementById('alertBox');
  box.className = `alert alert-${type} alert-dismissible fade show`;
  document.getElementById('alertMsg').textContent = msg;
  box.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideAlert() {
  document.getElementById('alertBox').classList.add('hidden');
}

function rupiah(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}

// Kompresi Gambar di Browser sebelum dikirim ke Apps Script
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
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Load Daftar Blok ke Datalist
async function loadBlokList() {
  const res = await callApi({ action: 'getBlokList' });
  if (res.ok && res.list) {
    const dl = document.getElementById('blokOptions');
    dl.innerHTML = res.list.map(b => `<option value="${b.id}">${b.id} (${b.rt})</option>`).join('');
  }
}

// Login Warga + Log No HP
async function handleLoginWarga(e) {
  e.preventDefault();
  const id_rumah = document.getElementById('wBlok').value.trim().toUpperCase();
  const tgl_lahir = document.getElementById('wDob').value;
  const no_hp = document.getElementById('wHp').value.trim();

  const res = await callApi({ action: 'loginWarga', id_rumah, tgl_lahir, no_hp });
  if (!res.ok) return showAlert(res.msg, 'danger');

  session = res.session;
  localStorage.setItem('gkt1_session', JSON.stringify(session));
  showDashboard();
}

// Login Admin / Pengurus
async function handleLoginAdmin(e) {
  e.preventDefault();
  const username = document.getElementById('aUser').value.trim();
  const pin = document.getElementById('aPin').value.trim();

  const res = await callApi({ action: 'loginAdmin', username, pin, token: ADMIN_TOKEN });
  if (!res.ok) return showAlert(res.msg, 'danger');

  session = res.session;
  localStorage.setItem('gkt1_session', JSON.stringify(session));
  showDashboard();
}

function logout() {
  localStorage.removeItem('gkt1_session');
  session = null;
  location.reload();
}

// Tampilkan Dashboard
async function showDashboard() {
  document.getElementById('viewLoginWarga').classList.add('hidden');
  document.getElementById('viewLoginAdmin').classList.add('hidden');
  document.getElementById('viewDashboard').classList.remove('hidden');
  document.getElementById('btnLogout').classList.remove('hidden');

  document.getElementById('userLabel').textContent = session.nama || '-';
  document.getElementById('userSub').textContent =
    session.role === 'Warga' ? `Blok ${session.id_rumah} • ${session.rt}` : `Divisi: ${session.divisi} • Akses: ${session.rt_akses}`;
  document.getElementById('userBadge').textContent = session.role;

  if (session.role !== 'Warga') {
    document.getElementById('navAdmin').classList.remove('hidden');
  }
  const cardHipam = document.getElementById('cardInputHipam');
if (cardHipam) {
  const bolehHipam = (String(session.divisi || '').toUpperCase() === 'HIPAM' || session.role === 'SuperAdmin');
  cardHipam.classList.toggle('hidden', !bolehHipam);
}

  const res = await callApi({
    action: 'getDashboard',
    role: session.role,
    rt_akses: session.rt_akses || session.rt,
    id_rumah: session.id_rumah || ''
  });
  if (!res.ok) return showAlert(res.msg, 'danger');

  // Render Posisi Kas
  document.getElementById('kasCash').textContent = rupiah(res.posisiKas?.cash?.saldo || 0);
  document.getElementById('kasBank').textContent = rupiah(res.posisiKas?.transfer?.saldo || 0);

  // Render Cost Center
  const ccEl = document.getElementById('ccList');
  ccEl.innerHTML = (res.saldoCC || []).map(c => `
    <div class="col-6 col-md-4">
      <div class="border rounded-3 p-2 bg-light">
        <div class="small fw-semibold text-secondary">${c.id_cc} • ${c.nama}</div>
        <div class="cc-val mt-1">${rupiah(c.saldo)}</div>
      </div>
    </div>
  `).join('');

  // Render Admin Lists
  if (session.role !== 'Warga') {
    const pEl = document.getElementById('pendingList');
    if (res.pendingTrx && res.pendingTrx.length) {
      pEl.innerHTML = res.pendingTrx.map(t => `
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
      `).join('');
    } else {
      pEl.innerHTML = '<div class="text-muted">Tidak ada transaksi pending.</div>';
    }

    const tEl = document.getElementById('tiketAdminList');
    if (res.tiketList && res.tiketList.length) {
      tEl.innerHTML = res.tiketList.map(k => `
        <div class="border rounded p-2 mb-2">
          <div class="d-flex justify-content-between">
            <span class="fw-bold text-dark">${k.ID_Tiket} (${k.Jenis})</span>
            <span class="badge bg-info text-dark">${k.Status}</span>
          </div>
          <div>${k.ID_Rumah} (${k.RT}) — ${k.Judul_Keperluan}</div>
        </div>
      `).join('');
    } else {
      tEl.innerHTML = '<div class="text-muted">Belum ada tiket masuk.</div>';
    }
  }
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-pane-custom').forEach(el => el.classList.add('hidden'));
  document.getElementById(tabId).classList.remove('hidden');
  document.querySelectorAll('#mainTabs .nav-link').forEach(el => el.classList.remove('active'));
  btn.classList.add('active');
}

// Submit Pembayaran
async function handleSubmitBayar(e) {
  e.preventDefault();
  const file = document.getElementById('bFoto').files[0];
  const foto_base64 = file ? await fileToCompressedBase64(file) : '';
  const res = await callApi({
    action: 'submitBayar',
    id_user: session.id_user || session.id_admin,
    id_rumah: session.id_rumah || 'RW28',
    rt: session.rt || 'RW 28',
    jenis: document.getElementById('bJenis').value,
    metode: document.getElementById('bMetode').value,
    nominal: document.getElementById('bNominal').value,
    keterangan: document.getElementById('bKet').value,
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) e.target.reset();
}

// Upload KTP / KK Permanen
async function handleUploadDok() {
  const file = document.getElementById('dFoto').files[0];
  if (!file) return showAlert('Pilih file gambar KTP atau KK terlebih dahulu.', 'warning');
  const foto_base64 = await fileToCompressedBase64(file, 1280, 0.8);
  const res = await callApi({
    action: 'uploadDokumen',
    jenis: document.getElementById('dJenis').value,
    id_rumah: session.id_rumah,
    id_user: session.id_user,
    foto_base64
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
}

// Submit Tiket Laporan / Surat
async function handleSubmitTiket(e) {
  e.preventDefault();
  const res = await callApi({
    action: 'submitTiket',
    id_rumah: session.id_rumah || 'RW28',
    rt: session.rt || 'RW 28',
    jenis: document.getElementById('tJenis').value,
    judul: document.getElementById('tJudul').value,
    deskripsi: document.getElementById('tDesk').value
  });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) e.target.reset();
}

// Verifikasi Admin
async function verif(id_transaksi, status) {
  const res = await callApi({ action: 'verifTransaksi', id_transaksi, status });
  showAlert(res.msg, res.ok ? 'success' : 'danger');
  if (res.ok) showDashboard();
}

// Hitung live estimasi pemakaian & tagihan HIPAM (Beban 5.000 + 1.500/m3)
function hitungEstimasiHipam() {
  const awal = Number(document.getElementById('mAwal')?.value || 0);
  const akhir = Number(document.getElementById('mAkhir')?.value || 0);
  const pakai = Math.max(0, akhir - awal);
  const tagihan = 5000 + (pakai * 1500);
  const elPakai = document.getElementById('mEstPakai');
  const elTag = document.getElementById('mEstTagihan');
  if (elPakai) elPakai.textContent = `${pakai} m³`;
  if (elTag) elTag.textContent = rupiah(tagihan);
}

// Submit Input Meteran HIPAM ke Code.gs
async function handleInputMeteran(e) {
  e.preventDefault();
  if (!hipamFotoBase64) {
    return showAlert('Wajib ambil foto meteran langsung menggunakan kamera!', 'warning');
  }

  const blok = document.getElementById('mBlok').value.trim().toUpperCase();
  const res = await callApi({
    action: 'inputMeteran',
    id_rumah: blok,
    rt: session.rt_akses === 'SEMUA' ? 'RW 28' : session.rt_akses,
    meter_awal: document.getElementById('mAwal').value,
    meter_akhir: document.getElementById('mAkhir').value,
    kondisi: document.getElementById('mKondisi').value,
    foto_base64: hipamFotoBase64,
    id_admin: session.id_admin || 'HPM-01'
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

let hipamStream = null;
let hipamFotoBase64 = '';

async function bukaKameraHipam() {
  const video = document.getElementById('mVideo');
  const canvas = document.getElementById('mCanvas');
  const placeholder = document.getElementById('mCamPlaceholder');
  const btnBuka = document.getElementById('btnBukaKamera');
  const btnJepret = document.getElementById('btnJepret');
  const btnUlang = document.getElementById('btnUlangFoto');

  hipamFotoBase64 = '';
  if (hipamStream) hipamStream.getTracks().forEach(t => t.stop());

  try {
    // Memaksa kamera belakang HP
    hipamStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    video.srcObject = hipamStream;
    video.classList.remove('hidden');
    canvas.classList.add('hidden');
    placeholder.classList.add('hidden');
    btnBuka.classList.add('hidden');
    btnJepret.classList.remove('hidden');
    btnUlang.classList.add('hidden');
  } catch (err) {
    showAlert('Gagal membuka kamera. Pastikan izin kamera di browser sudah diizinkan.', 'danger');
  }
}

function jepretFotoHipam() {
  const video = document.getElementById('mVideo');
  const canvas = document.getElementById('mCanvas');
  const btnJepret = document.getElementById('btnJepret');
  const btnUlang = document.getElementById('btnUlangFoto');

  const maxWidth = 1000;
  const scale = Math.min(1, maxWidth / (video.videoWidth || 1000));
  canvas.width = (video.videoWidth || 640) * scale;
  canvas.height = (video.videoHeight || 480) * scale;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  hipamFotoBase64 = canvas.toDataURL('image/jpeg', 0.72);

  // Matikan kamera setelah jepret biar hemat baterai
  if (hipamStream) {
    hipamStream.getTracks().forEach(t => t.stop());
    hipamStream = null;
  }

  video.classList.add('hidden');
  canvas.classList.remove('hidden');
  btnJepret.classList.add('hidden');
  btnUlang.classList.remove('hidden');
}
