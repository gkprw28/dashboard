/**
 * FRONTEND APP — GRAND KENCANA T1 (RW 28)
 * Versi: v16.1 (Rainbow Saldo RW + Modal per CC + 2 Card Profil Pemilik/Kontrak + Penanggung RT/HIPAM)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJmhbUi3qHbppB1MORJXS1PCxrlVxjLMvOVc5FbDR_VWubh2TLKsU4GP1bFPHe9PniOg/exec';
const ADMIN_TOKEN = '28';
const urlParams = new URLSearchParams(window.location.search);
const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
const reweToken = (urlParams.get('rewe') || new URLSearchParams(hashQuery).get('rewe') || '').trim();
const IS_ADMIN_URL = reweToken === ADMIN_TOKEN;
const SESSION_KEY = IS_ADMIN_URL ? 'gk_session_admin_v15' : 'gk_session_warga_v15';

let SESSION = null, BLOK_LIST = [], DASH = null, LAST_PROFILE = null;
function getStoredSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function saveSession(obj) { SESSION = obj; localStorage.setItem(SESSION_KEY, JSON.stringify(obj)); }
function clearSession() { SESSION = null; localStorage.removeItem(SESSION_KEY); }
function rp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }
function showEl(id, show) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); }
function toast(icon, title) { Swal.fire({ icon, title, toast: true, position: 'top-end', timer: 2800, showConfirmButton: false }); }
function toDriveEmbedImg(url) {
  if (!url) return '';
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1000` : url;
}

let _loaderTimer = null, _loaderProgress = 0, _loaderActiveCount = 0;
function showLoader(t = 'Memproses Data...', s = 'Mohon tunggu.') {
  _loaderActiveCount++; const el = document.getElementById('globalLoader'); if (!el) return;
  document.getElementById('loaderTitle').textContent = t; document.getElementById('loaderSub').textContent = s; el.classList.remove('hidden');
  if (_loaderActiveCount === 1) {
    _loaderProgress = 10; document.getElementById('loaderBar').style.width = '10%'; document.getElementById('loaderPercent').textContent = '10%';
    clearInterval(_loaderTimer);
    _loaderTimer = setInterval(() => { if (_loaderProgress < 92) { _loaderProgress += 5; document.getElementById('loaderBar').style.width = _loaderProgress + '%'; document.getElementById('loaderPercent').textContent = _loaderProgress + '%'; } }, 220);
  }
}
function hideLoader() {
  _loaderActiveCount = Math.max(0, _loaderActiveCount - 1); if (_loaderActiveCount > 0) return;
  clearInterval(_loaderTimer); document.getElementById('loaderBar').style.width = '100%'; document.getElementById('loaderPercent').textContent = '100%';
  setTimeout(() => { if (_loaderActiveCount === 0) document.getElementById('globalLoader')?.classList.add('hidden'); }, 180);
}

function maskBlokInput(el, nextId) {
  let raw = el.value.toUpperCase(), l = raw.replace(/[^A-I]/g, '').slice(0, 1), n = raw.replace(/[^0-9]/g, '').slice(0, 2);
  el.value = (l && n.length > 0) ? `${l}-${n}` : l; if (l && n.length === 2 && nextId) document.getElementById(nextId)?.focus();
}
function maskDobPassword(el) {
  let d = el.value.replace(/\D/g, '').slice(0, 8);
  el.value = d.length > 4 ? `${d.slice(0,2)}-${d.slice(2,4)}-${d.slice(4)}` : d.length > 2 ? `${d.slice(0,2)}-${d.slice(2)}` : d;
}
function toggleDobVisibility() {
  const inp = document.getElementById('wDob'), ico = document.getElementById('iconToggleDob');
  if (!inp) return; const isPwd = inp.type === 'password'; inp.type = isPwd ? 'text' : 'password'; if (ico) ico.className = isPwd ? 'bi bi-eye-slash' : 'bi bi-eye';
}

async function api(payload, lt = 'Memproses...', ls = 'Mohon tunggu.', useLoader = true) {
  if (useLoader) showLoader(lt, ls);
  try {
    const body = { ...payload };
    if (SESSION) { body._session_role = SESSION.role; body._session_user = SESSION.id_admin || SESSION.id_user || ''; }
    const res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return await res.json();
  } finally { if (useLoader) hideLoader(); }
}

function fileToBase64(file, maxW = 1280, maxH = 1280, q = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type?.startsWith('image/')) { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; return r.readAsDataURL(file); }
    const reader = new FileReader(); reader.onerror = reject;
    reader.onload = (ev) => {
      const img = new Image(); img.onerror = () => resolve(ev.target.result);
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxW || h > maxH) { const r = Math.min(maxW / w, maxH / h); w = Math.round(w * r); h = Math.round(h * r); }
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        const out = c.toDataURL('image/jpeg', q); resolve(out.length < ev.target.result.length ? out : ev.target.result);
      }; img.src = ev.target.result;
    }; reader.readAsDataURL(file);
  });
}

window.addEventListener('DOMContentLoaded', async () => {
  const ym = new Date().toISOString().slice(0, 7);
  if (document.getElementById('bPeriode')) document.getElementById('bPeriode').value = ym;
  const pgS = document.getElementById('pgSampai'); if (pgS) { const d = new Date(); d.setDate(d.getDate() + 7); pgS.value = d.toISOString().slice(0, 10); }
  document.body.classList.toggle('mode-admin', IS_ADMIN_URL);
  document.getElementById('topbarSubtitle').textContent = IS_ADMIN_URL ? 'Panel Pengurus & Admin RW 28' : 'Portal Digital Warga RW 28 • Purwosari';
  try { const r = await api({ action: 'getBlokList' }, '', '', false); if (r.ok) BLOK_LIST = r.list || []; } catch (e) {}
  SESSION = getStoredSession(); SESSION ? enterApp() : showLoginScreen();
});

function showLoginScreen() {
  showEl('viewWarga', false); showEl('viewAdmin', false); showEl('badgeUserRole', false); showEl('btnLogout', false);
  showEl('viewLoginWarga', !IS_ADMIN_URL); showEl('viewLoginAdmin', IS_ADMIN_URL);
}
function enterApp() {
  showEl('viewLoginWarga', false); showEl('viewLoginAdmin', false); showEl('badgeUserRole', true); showEl('btnLogout', true);
  const isWarga = SESSION.role === 'Warga';
  document.body.classList.toggle('mode-admin', !isWarga);
  document.getElementById('badgeUserRole').textContent = isWarga ? `${SESSION.id_rumah} • ${SESSION.login_as || 'PEMILIK'}` : `${SESSION.role} • ${SESSION.nama}`;
  showEl('viewWarga', isWarga); showEl('viewAdmin', !isWarga);
  if (isWarga) {
    document.getElementById('wHeroGreeting').textContent = `Halo, ${SESSION.nama}!`;
    document.getElementById('wHeroRoleBadge').textContent = `Login sebagai: ${SESSION.login_as || 'PEMILIK'}`;
    document.getElementById('wHeroBlok').textContent = `Blok ${SESSION.id_rumah} • ${SESSION.rt}`;
    switchWargaPage('home');
  }
  loadDashboard();
}
function switchWargaPage(page) {
  const map = { home: 'wPageHome', bayar: 'wPageBayar', riwayat: 'wPageRiwayat', tiket: 'wPageTiket', profil: 'wPageProfil' };
  Object.values(map).forEach(id => showEl(id, false)); showEl(map[page] || 'wPageHome', true);
  document.querySelectorAll('.hero-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  if (page === 'profil') loadMyProfile();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function logout() { clearSession(); showLoginScreen(); }

async function handleLoginWarga(e) {
  e.preventDefault();
  const blok = (document.getElementById('wBlok').value || '').trim().toUpperCase();
  const m = (document.getElementById('wDob').value || '').match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!/^[A-I]-\d{2}$/.test(blok) || !m) return Swal.fire('Format Salah', 'Cek format Blok (A-01) dan Tanggal Lahir (01012027).', 'warning');
  const res = await api({ action: 'loginWarga', id_rumah: blok, tgl_lahir: `${m[3]}-${m[2]}-${m[1]}`, no_hp: document.getElementById('wHp').value }, 'Memverifikasi Warga...');
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}
async function handleLoginAdmin(e) {
  e.preventDefault();
  const res = await api({ action: 'loginAdmin', username: document.getElementById('aUser').value, pin: document.getElementById('aPin').value, token: ADMIN_TOKEN }, 'Memverifikasi Pengurus...');
  if (!res.ok) return Swal.fire('Gagal', res.msg, 'error');
  saveSession(res.session); enterApp();
}
async function loadDashboard() {
  const res = await api({ action: 'getDashboard', ...SESSION }, '', '', false);
  if (!res.ok) return toast('error', res.msg || 'Gagal memuat');
  DASH = res; SESSION.role === 'Warga' ? renderWargaDashboard() : renderAdminDashboard();
}

function openDetailSaldoCC() {
  const list = DASH?.saldoCC || [];
  const html = list.length
    ? list.map(c => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">${c.id_cc} • ${c.nama}</div><div class="small text-muted">Masuk: ${rp(c.masuk)} • Keluar: ${rp(c.keluar)}</div></div><div class="fs-6 fw-bold text-success">${rp(c.saldo)}</div></div>`).join('')
    : '<div class="text-muted small">Belum ada data saldo Cost Center.</div>';
  showModalPreview('<i class="bi bi-pie-chart-fill me-2 text-primary"></i>Rincian Saldo per Cost Center (CC)', html);
}

function renderWargaDashboard() {
  const info = DASH.tagihanInfo || {}, kel = DASH.kelengkapanData || { isComplete: true, percent: 100, items: [] };
  document.getElementById('wHomeTotal').textContent = rp(info.totalAkumulasi);
  document.getElementById('wHomeTagihanInfo').textContent = info.totalAkumulasi > 0 ? 'Segera selesaikan tagihan Anda' : 'Semua tagihan bulan ini lunas!';
  document.getElementById('colHomeTagihan').className = kel.isComplete ? 'col-12' : 'col-12 col-md-6';
  showEl('colHomeChecklist', !kel.isComplete);
  if (!kel.isComplete) {
    document.getElementById('wCheckPct').textContent = `${kel.percent}%`;
    document.getElementById('wCheckBar').style.width = `${kel.percent}%`;
    document.getElementById('wCheckList').innerHTML = kel.items.map(i => `<div class="check-item"><i class="bi ${i.done ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted'}"></i><span>${i.label}</span></div>`).join('');
  }
  document.getElementById('wSaldoTotalRW').textContent = rp(DASH.totalSaldoRW || 0);
  document.getElementById('wSaldoBreakdown').textContent = `Tunai: ${rp(DASH.posisiKas?.cash?.saldo || 0)} • Bank: ${rp(DASH.posisiKas?.transfer?.saldo || 0)}`;
  document.getElementById('wKpiTotal').textContent = rp(info.totalAkumulasi);
  document.getElementById('wKpiIuran').textContent = rp(info.iuranTotal);
  document.getElementById('wKpiHipam').textContent = rp(info.hipamTotal);
  renderPengumumanBoard(DASH.pengumuman || []);

  const trx = DASH.myTrx || [];
  document.getElementById('listWTrx').innerHTML = trx.length ? trx.slice().reverse().map(t => `<div class="list-item-card d-flex justify-content-between align-items-center flex-wrap gap-2"><div><div class="fw-bold">${t.Mode_Ref} • ${rp(t.Nominal_Rp)}</div><div class="small text-muted">${t.Tanggal}</div></div><div class="d-flex gap-2 align-items-center"><span class="badge bg-${t.Status_Verif === 'APPROVED' ? 'success' : 'warning text-dark'} rounded-pill">${t.Status_Verif}</span><button class="btn btn-sm btn-outline-primary rounded-pill" onclick="openPreviewTrx('${t.ID_Transaksi}', false)">Preview</button>${t.Status_Verif === 'PENDING' ? `<button class="btn btn-sm btn-outline-danger rounded-pill" onclick="cancelTrx('${t.ID_Transaksi}')">Cancel</button>` : ''}</div></div>`).join('') : '<div class="text-muted small">Belum ada pembayaran.</div>';
  const mtr = DASH.myMeter || [];
  document.getElementById('listWMeter').innerHTML = mtr.length ? mtr.slice().reverse().map(m => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">Periode ${m.Periode} • ${m.Pemakaian_M3} m³</div><div class="small text-muted">${m.Meter_Awal} → ${m.Meter_Akhir}</div></div><div class="fw-bold">${rp(m.Tagihan_Rp)}</div></div>`).join('') : '<div class="text-muted small">Belum ada meter air.</div>';
  const tkt = DASH.myTiket || [];
  document.getElementById('listWTiket').innerHTML = tkt.length ? tkt.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Jenis}</div></div><span class="badge bg-info-subtle text-info rounded-pill">${k.Status}</span></div>`).join('') : '<div class="text-muted small">Belum ada laporan/surat.</div>';
  const upd = DASH.myUpdateData || [];
  document.getElementById('listWUpdateData').innerHTML = upd.length ? upd.slice().reverse().map(k => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">${k.Judul_Keperluan}</div><div class="small text-muted">${k.Tanggal} • ${k.Catatan_Pengurus || '-'}</div></div><span class="badge bg-${k.Status === 'APPROVED' ? 'success' : 'warning text-dark'} rounded-pill">${k.Status}</span></div>`).join('') : '<div class="text-muted small">Belum ada perubahan data.</div>';
}

function renderPengumumanBoard(pList) {
  showEl('boxPengumumanWarga', pList.length > 0); if (!pList.length) return;
  document.getElementById('listPengumumanWarga').innerHTML = pList.map((p, idx) => `<div class="col-12 col-md-4"><div class="ann-card ann-${String(p.Kategori || 'INFO').toUpperCase()}" onclick="openDetailPengumuman(${idx})"><div class="fw-bold mb-1">${p.Judul}</div><div class="small opacity-90">${String(p.Isi || '').slice(0, 80)}...</div></div></div>`).join('');
}
function openDetailPengumuman(idx) {
  const p = (DASH.pengumuman || [])[idx]; if (!p) return;
  const img = p.Link_Gambar ? `<div class="mb-3"><img src="${toDriveEmbedImg(p.Link_Gambar)}" class="embed-img-preview" onerror="this.style.display='none'"/></div>` : '';
  showModalPreview('<i class="bi bi-megaphone-fill me-2"></i>Detail Pengumuman', `${img}<h5>${p.Judul}</h5><p style="white-space:pre-line;">${p.Isi}</p>`);
}
function openDetailTagihan(tipe) {
  const info = DASH?.tagihanInfo || {};
  let html = '';
  if (tipe === 'ALL' || tipe === 'IURAN_RT') html += `<h6 class="fw-bold">Iuran RT</h6>` + ((info.detailIuranBelum || []).map(x => `<div class="list-item-card d-flex justify-content-between"><span>${x.label}</span><strong>${rp(x.nominal)}</strong></div>`).join('') || '<div class="alert alert-success py-2 small">Lunas</div>');
  if (tipe === 'ALL' || tipe === 'HIPAM') html += `<h6 class="fw-bold mt-3">HIPAM</h6>` + ((info.detailHipamBelum || []).map(x => `<div class="list-item-card d-flex justify-content-between"><span>${x.periode} (${x.pemakaian} m³)</span><strong>${rp(x.nominal)}</strong></div>`).join('') || '<div class="alert alert-success py-2 small">Lunas</div>');
  showModalPreview('Rincian Tagihan', html);
}
function openModalUploadBayar() { syncNominalWarga(); new bootstrap.Modal(document.getElementById('modalUploadBayar')).show(); }
function syncNominalWarga() {
  if (!DASH) return; const j = document.getElementById('bJenis')?.value || 'IURAN_RT';
  document.getElementById('bNominal').value = j === 'IURAN_RT' ? (DASH.activeTarif?.iuran_rt || 40000) : (j === 'HIPAM' ? (DASH.tagihanInfo?.hipamTotal || 0) : '');
}
function toggleJenisSurat() { showEl('wrapJenisSurat', document.getElementById('tJenis').value === 'SURAT'); }
function syncJudulSurat() { const v = document.getElementById('tJenisSurat').value; if (v && v !== 'Lainnya') document.getElementById('tJudul').value = v; }

// ==================== PROFIL RUMAH (2 CARDBOARD + HAK AKSES) ====================
async function loadMyProfile() {
  const res = await api({ action: 'getMyProfile', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, login_as: SESSION.login_as || 'PEMILIK' }, '', '', false);
  if (!res.ok) return;
  LAST_PROFILE = res.profile;
  const isPemilik = LAST_PROFILE.login_as === 'PEMILIK';

  // Cardboard 1: Data Pemilik
  document.getElementById('pmNama').value = LAST_PROFILE.pemilik.nama || '';
  document.getElementById('pmHp').value = LAST_PROFILE.pemilik.no_hp || '';
  document.getElementById('pmDob').value = LAST_PROFILE.pemilik.tgl_lahir || '';
  showEl('badgePemilikMasked', !isPemilik);
  showEl('btnEditPemilik', isPemilik);
  showEl('wrapPmDocKtp', isPemilik);
  showEl('wrapPmDocKk', isPemilik);
  document.getElementById('prevPmKtp').innerHTML = (isPemilik && LAST_PROFILE.pemilik.link_ktp) ? `<img src="${toDriveEmbedImg(LAST_PROFILE.pemilik.link_ktp)}" class="doc-thumb"/>` : '';
  document.getElementById('prevPmKk').innerHTML = (isPemilik && LAST_PROFILE.pemilik.link_kk) ? `<img src="${toDriveEmbedImg(LAST_PROFILE.pemilik.link_kk)}" class="doc-thumb"/>` : '';

  // Cardboard 2: Status Kontrak & Penghuni
  document.getElementById('chkKontrak').checked = LAST_PROFILE.status_hunian === 'KONTRAK';
  document.getElementById('pPenanggungRT').value = LAST_PROFILE.penanggung_rt || 'PEMILIK';
  document.getElementById('pPenanggungHIPAM').value = LAST_PROFILE.penanggung_hipam || 'PEMILIK';
  document.getElementById('pgNama').value = LAST_PROFILE.penghuni.nama || '';
  document.getElementById('pgHp').value = LAST_PROFILE.penghuni.no_hp || '';
  document.getElementById('pgDob').value = LAST_PROFILE.penghuni.tgl_lahir || '';
  document.getElementById('pgMasuk').value = LAST_PROFILE.penghuni.tgl_masuk || '';
  document.getElementById('pgKeluar').value = LAST_PROFILE.penghuni.tgl_keluar || '';
  document.getElementById('prevPgKtp').innerHTML = LAST_PROFILE.penghuni.link_ktp ? `<img src="${toDriveEmbedImg(LAST_PROFILE.penghuni.link_ktp)}" class="doc-thumb"/>` : '';
  document.getElementById('prevPgKk').innerHTML = LAST_PROFILE.penghuni.link_kk ? `<img src="${toDriveEmbedImg(LAST_PROFILE.penghuni.link_kk)}" class="doc-thumb"/>` : '';

  setCardEdit('pemilik', false);
  setCardEdit('penghuni', false);
  toggleFormKontrak();
}

function setCardEdit(card, isEdit) {
  const isPemilik = (LAST_PROFILE?.login_as || 'PEMILIK') === 'PEMILIK';
  if (card === 'pemilik') {
    document.querySelectorAll('.pm-input').forEach(el => el.disabled = !(isEdit && isPemilik));
    showEl('wrapPmActions', isEdit && isPemilik);
    showEl('btnEditPemilik', !isEdit && isPemilik);
  } else {
    document.querySelectorAll('.pg-input').forEach(el => el.disabled = !isEdit);
    document.getElementById('chkKontrak').disabled = !(isEdit && isPemilik);
    document.querySelectorAll('.owner-only-input').forEach(el => el.disabled = !(isEdit && isPemilik));
    showEl('wrapPgActions', isEdit);
    showEl('btnEditPenghuni', !isEdit);
  }
}

function toggleFormKontrak() {
  const isKontrak = document.getElementById('chkKontrak').checked;
  showEl('wrapPenanggung', isKontrak);
  showEl('wrapFormPenghuni', isKontrak);
}

async function handleSubmitProfilPemilik(e) {
  e.preventDefault();
  const res = await api({
    action: 'submitUpdateWarga', target_type: 'PEMILIK', login_as: SESSION.login_as,
    id_user: SESSION.id_user, id_rumah: SESSION.id_rumah,
    nama: document.getElementById('pmNama').value, no_hp: document.getElementById('pmHp').value, tgl_lahir: document.getElementById('pmDob').value,
    ktp_base64: await fileToBase64(document.getElementById('pmKtp').files[0]), kk_base64: await fileToBase64(document.getElementById('pmKk').files[0])
  }, 'Mengajukan Update Pemilik...');
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { setCardEdit('pemilik', false); loadDashboard(); }
}

async function handleSubmitProfilPenghuni(e) {
  e.preventDefault();
  const isKontrak = document.getElementById('chkKontrak').checked;
  const res = await api({
    action: 'submitUpdateWarga', target_type: 'PENGHUNI', login_as: SESSION.login_as,
    id_user: SESSION.id_user, id_rumah: SESSION.id_rumah,
    status_hunian: isKontrak ? 'KONTRAK' : 'PEMILIK',
    penanggung_rt: document.getElementById('pPenanggungRT').value,
    penanggung_hipam: document.getElementById('pPenanggungHIPAM').value,
    nama: document.getElementById('pgNama').value, no_hp: document.getElementById('pgHp').value, tgl_lahir: document.getElementById('pgDob').value,
    tgl_masuk: document.getElementById('pgMasuk').value, tgl_keluar: document.getElementById('pgKeluar').value,
    ktp_base64: await fileToBase64(document.getElementById('pgKtp').files[0]), kk_base64: await fileToBase64(document.getElementById('pgKk').files[0])
  }, 'Mengajukan Update Penghuni...');
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
  if (res.ok) { setCardEdit('penghuni', false); loadDashboard(); }
}

function showModalPreview(title, bodyHtml, footerHtml) {
  document.getElementById('modalPreviewTitle').innerHTML = title;
  document.getElementById('modalPreviewBody').innerHTML = bodyHtml;
  document.getElementById('modalPreviewFooter').innerHTML = footerHtml || '<button type="button" class="btn btn-secondary rounded-pill px-4" data-bs-dismiss="modal">Tutup</button>';
  new bootstrap.Modal(document.getElementById('modalPreview')).show();
}
function openPreviewTrx(id) {
  const t = [...(DASH.pendingTrx || []), ...(DASH.trxHistory || []), ...(DASH.myTrx || [])].find(x => x.ID_Transaksi === id); if (!t) return;
  const img = t.Link_Bukti ? `<img src="${toDriveEmbedImg(t.Link_Bukti)}" class="embed-img-preview mb-3"/>` : '';
  showModalPreview('Preview Transaksi', `${img}<div><strong>${t.ID_Transaksi}</strong> • ${rp(t.Nominal_Rp)}<br/>${t.Keterangan || '-'}</div>`);
}
async function handleSubmitBayar(e) {
  e.preventDefault();
  const res = await api({ action: 'submitBayar', id_user: SESSION.id_user, id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('bJenis').value, periode_tagihan: document.getElementById('bPeriode').value, metode: document.getElementById('bMetode').value, nominal: document.getElementById('bNominal').value, keterangan: document.getElementById('bKet').value, foto_base64: await fileToBase64(document.getElementById('bFoto').files[0]) }, 'Mengirim Bukti Bayar...');
  if (res.ok) { bootstrap.Modal.getInstance(document.getElementById('modalUploadBayar'))?.hide(); e.target.reset(); loadDashboard(); }
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error');
}
async function cancelTrx(id) { const r = await api({ action: 'cancelTransaksi', id_transaksi: id, id_rumah: SESSION.id_rumah }, 'Membatalkan...'); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function handleSubmitTiket(e) {
  e.preventDefault();
  const res = await api({ action: 'submitTiket', id_rumah: SESSION.id_rumah, rt: SESSION.rt, jenis: document.getElementById('tJenis').value, judul: document.getElementById('tJudul').value, deskripsi: document.getElementById('tDesc').value, foto_base64: await fileToBase64(document.getElementById('tFoto').files[0]) }, 'Mengirim Pengajuan...');
  Swal.fire(res.ok ? 'Berhasil' : 'Gagal', res.msg, res.ok ? 'success' : 'error'); if (res.ok) { e.target.reset(); loadDashboard(); }
}

// ==================== ADMIN RENDER & HANDLERS ====================
function renderAdminDashboard() {
  document.getElementById('aKpiCash').textContent = rp(DASH.posisiKas?.cash?.saldo || 0);
  document.getElementById('aKpiTransfer').textContent = rp(DASH.posisiKas?.transfer?.saldo || 0);
  document.getElementById('aKpiPending').textContent = (DASH.pendingTrx || []).length;
  document.getElementById('aKpiTarif').textContent = rp(DASH.activeTarif?.iuran_rt || 40000);
  document.getElementById('listSaldoCC').innerHTML = (DASH.saldoCC || []).map(c => `<div class="col-6 col-md-4"><div class="list-item-card mb-0"><div class="small text-muted">${c.id_cc} • ${c.nama}</div><div class="fs-5 fw-bold">${rp(c.saldo)}</div></div></div>`).join('');
  document.getElementById('listPendingTrx').innerHTML = (DASH.pendingTrx || []).map(t => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">${t.ID_Rumah_Ref} • ${t.Mode_Ref}</div><div class="small text-muted">${rp(t.Nominal_Rp)}</div></div><div class="d-flex gap-2"><button class="btn btn-sm btn-success rounded-pill" onclick="verifTrx('${t.ID_Transaksi}','APPROVED')">Approve</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="verifTrx('${t.ID_Transaksi}','REJECTED')">Reject</button></div></div>`).join('') || '<div class="text-muted small">Tidak ada antrean.</div>';
  document.getElementById('listTrxHistory').innerHTML = (DASH.trxHistory || []).slice(0, 20).map(t => `<div class="list-item-card d-flex justify-content-between"><span>${t.ID_CC} • ${t.Keterangan || t.Mode_Ref}</span><strong>${rp(t.Nominal_Rp)}</strong></div>`).join('');
  document.getElementById('listATiket').innerHTML = (DASH.tiketList || []).map(k => `<div class="list-item-card d-flex justify-content-between align-items-center"><div><div class="fw-bold">${k.ID_Rumah} (${k.RT}) • ${k.Judul_Keperluan}</div><div class="small text-muted">${k.Jenis} • ${k.Status}</div></div><div class="d-flex gap-2">${k.Jenis === 'UPDATE_DATA' && k.Status === 'PENDING_SEKRETARIS' ? `<button class="btn btn-sm btn-success rounded-pill" onclick="approveWarga('${k.ID_Tiket}','APPROVED')">Setujui</button><button class="btn btn-sm btn-outline-danger rounded-pill" onclick="approveWarga('${k.ID_Tiket}','REJECTED')">Tolak</button>` : ''}</div></div>`).join('') || '<div class="text-muted small">Tidak ada tiket.</div>';
  document.getElementById('listProjects').innerHTML = (DASH.projectList || []).map(p => `<div class="list-item-card d-flex justify-content-between"><div><div class="fw-bold">${p.Nama_Project}</div><div class="small text-muted">Status: ${p.Status}</div></div><div>Est: ${rp(p.Est_Anggaran_Rp)} • Real: ${rp(p.Realisasi_Rp)}</div></div>`).join('');
}
async function verifTrx(id, status) { const r = await api({ action: 'verifTransaksi', id_admin: SESSION.id_admin, id_transaksi: id, status }, 'Memproses...'); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function approveWarga(id_tiket, status) { const r = await api({ action: 'approveUpdateWarga', id_admin: SESSION.id_admin, id_tiket, status }, 'Memproses Approval...'); toast(r.ok ? 'success' : 'error', r.msg); if (r.ok) loadDashboard(); }
async function handleSubmitPengumuman(e) {
  e.preventDefault();
  const f = document.getElementById('pgFoto')?.files?.[0];
  const r = await api({ action: 'submitPengumuman', id_admin: SESSION.id_admin, judul: document.getElementById('pgJudul').value, kategori: document.getElementById('pgKat').value, berlaku_sampai: document.getElementById('pgSampai').value, isi: document.getElementById('pgIsi').value, foto_base64: f ? await fileToBase64(f) : '' }, 'Mempublikasikan...');
  Swal.fire(r.ok ? 'Berhasil' : 'Gagal', r.msg, r.ok ? 'success' : 'error'); if (r.ok) { e.target.reset(); loadDashboard(); }
}