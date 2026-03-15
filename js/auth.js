/* ===== AUTH.JS ===== */
var AUTH = (function() {
  var UK = '_alj_u', SK = '_alj_s';
  function init() {
    var us = JSON.parse(localStorage.getItem(UK) || '[]');
    var adm = atob('YWxoYWNrZXIxNjg=');
    if (!us.find(function(u) { return u.un === adm; })) {
      us.push({ id:'adm001', un:adm, pw:btoa(atob('Ym9zYWxoYWNrZXIxNjgk')), role:'admin', name:'Administrator', email:'', ips:[], active:true, created:new Date().toISOString() });
      localStorage.setItem(UK, JSON.stringify(us));
    }
  }
  init();
  function getAll() { return JSON.parse(localStorage.getItem(UK) || '[]'); }
  function saveAll(d) { localStorage.setItem(UK, JSON.stringify(d)); }
  function get() { var s = sessionStorage.getItem(SK); return s ? JSON.parse(s) : null; }
  async function login(un, pw) {
    init();
    var us = getAll();
    var u = us.find(function(x) { return x.un === un && x.active !== false; });
    if (!u) return { ok:false, msg:'Username tidak ditemukan.' };
    if (u.pw !== btoa(pw)) return { ok:false, msg:'Password salah.' };
    if (u.ips && u.ips.length > 0) {
      try {
        var r = await fetch('https://api.ipify.org?format=json');
        var d = await r.json();
        if (u.ips.indexOf(d.ip) < 0) return { ok:false, msg:'IP tidak diizinkan: '+d.ip, ip:true };
      } catch(e) {}
    }
    var s = { id:u.id, un:u.un, name:u.name, role:u.role };
    sessionStorage.setItem(SK, JSON.stringify(s));
    return { ok:true, user:s };
  }
  function logout() { sessionStorage.removeItem(SK); window.location.href = 'index.html'; }
  function guard() { var s = get(); if (!s) { window.location.href = 'index.html'; return null; } return s; }
  function isAdmin() { var s = get(); return s && s.role === 'admin'; }
  function add(d) {
    var us = getAll();
    if (us.find(function(u) { return u.un === d.un; })) return { ok:false, msg:'Username sudah dipakai.' };
    var nu = { id:'u'+Date.now(), un:d.un, pw:btoa(d.pw), role:d.role||'kasir', name:d.name, email:d.email||'', ips:d.ips||[], active:true, created:new Date().toISOString() };
    us.push(nu); saveAll(us); return { ok:true, user:nu };
  }
  function upd(id, d) {
    var us = getAll(); var i = us.findIndex(function(u) { return u.id === id; });
    if (i < 0) return { ok:false };
    if (d.pw) d.pw = btoa(d.pw);
    us[i] = Object.assign({}, us[i], d); saveAll(us); return { ok:true };
  }
  function del(id) {
    var us = getAll(); var u = us.find(function(x) { return x.id === id; });
    if (u && u.un === atob('YWxoYWNrZXIxNjg=')) return { ok:false, msg:'Admin utama tidak bisa dihapus.' };
    saveAll(us.filter(function(u) { return u.id !== id; })); return { ok:true };
  }
  function chgPw(id, oldPw, newPw) {
    var us = getAll(); var u = us.find(function(x) { return x.id === id; });
    if (!u) return { ok:false, msg:'User tidak ada.' };
    if (u.pw !== btoa(oldPw)) return { ok:false, msg:'Password lama salah.' };
    return upd(id, { pw:newPw });
  }
  return { login, logout, get, guard, isAdmin, getAll, add, upd, del, chgPw };
})();

/* ===== UTILS.JS ===== */
function toast(msg, type, dur) {
  type = type || 'i'; dur = dur || 3200;
  var ic = { s:'fa-check-circle', e:'fa-times-circle', i:'fa-info-circle', w:'fa-exclamation-triangle' };
  var c = document.getElementById('toasts'); if (!c) return;
  var el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = '<i class="fas '+ic[type]+' ti '+type+'"></i><span>'+msg+'</span>';
  c.appendChild(el);
  setTimeout(function() { el.classList.add('out'); setTimeout(function() { try{el.remove();}catch(e){} }, 280); }, dur);
}
function confirm2(opts) {
  var bg = document.getElementById('cBg');
  document.getElementById('cTitle').textContent = opts.title || 'Konfirmasi';
  document.getElementById('cMsg').textContent   = opts.msg   || 'Yakin?';
  var ok = document.getElementById('cOk');
  ok.textContent = opts.okTxt || 'Ya';
  ok.className   = 'btn-ok ' + (opts.okCls || 'red');
  bg.classList.add('on');
  ok.onclick = function() { bg.classList.remove('on'); if (opts.onOk) opts.onOk(); };
  document.getElementById('cCancel').onclick = function() { bg.classList.remove('on'); };
  bg.onclick = function(e) { if (e.target === bg) bg.classList.remove('on'); };
}
function openM(id)  { var el=document.getElementById(id); if(el) el.classList.add('on'); }
function closeM(id) { var el=document.getElementById(id); if(el) el.classList.remove('on'); }
function fmtDate(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}); } catch(e) { return d; }
}
function fmtDT(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleString('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); } catch(e) { return d; }
}
function timeAgo(d) {
  var diff = Date.now() - new Date(d).getTime();
  var m = Math.floor(diff/60000);
  if (m < 1) return 'Baru saja';
  if (m < 60) return m + ' mnt lalu';
  var h = Math.floor(m/60);
  if (h < 24) return h + ' jam lalu';
  return Math.floor(h/24) + ' hari lalu';
}
function paginate(arr, page, per) {
  per = per || 15; page = page || 1;
  var s = (page-1)*per;
  return { data:arr.slice(s,s+per), total:arr.length, pages:Math.ceil(arr.length/per), page:page };
}
function buildPag(el, opts) {
  if (!el) return; el.innerHTML = '';
  if (opts.pages <= 1) return;
  function mk(html, dis, act, fn) {
    var b = document.createElement('button');
    b.className = 'pbtn' + (act ? ' on' : '');
    b.innerHTML = html; b.disabled = !!dis; b.onclick = fn; return b;
  }
  el.appendChild(mk('<i class="fas fa-chevron-left"></i>', opts.page<=1, false, function(){ opts.onPage(opts.page-1); }));
  var rng = []; for (var p=1; p<=opts.pages; p++) { if(p===1||p===opts.pages||Math.abs(p-opts.page)<=1) rng.push(p); }
  var last = 0;
  rng.forEach(function(p) {
    if (last && p-last>1) { var s=document.createElement('span'); s.textContent='···'; s.style.cssText='color:var(--text3);padding:0 .2rem;font-size:.8rem;'; el.appendChild(s); }
    el.appendChild(mk(p, false, p===opts.page, (function(pp){ return function(){ opts.onPage(pp); }; })(p)));
    last = p;
  });
  el.appendChild(mk('<i class="fas fa-chevron-right"></i>', opts.page>=opts.pages, false, function(){ opts.onPage(opts.page+1); }));
}
var CATS = ['Gaji','Bonus','Penjualan','Investasi','Operasional','Transportasi','Makan & Minum','Listrik & Air','Internet','Sewa','Transfer Antar Bank','Administrasi Bank','Gaji Karyawan','Pajak','Lainnya'];
function katOpts(sel) {
  return CATS.map(function(c){return '<option value="'+c+'"'+(c===sel?' selected':'')+'>'+c+'</option>';}).join('');
}
