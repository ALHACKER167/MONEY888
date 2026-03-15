/* APP.JS - Complete App with Supabase Cloud */
var CUR = 'IDR', PAGE = 'dashboard', notifOpen = false;
var _ch1 = null, _ch2 = null, _lapCh = null;
var _lapData = [], _hData = [], _hPg = 1, _hFlt = {};
var _txType = 'income';
var _cfg = JSON.parse(localStorage.getItem('_alj_cfg') || '{"cur":"IDR"}');

window.onload = function() {
  var S = AUTH.guard(); if (!S) return;

  // Loader
  var msgs = ['Menghubungkan ke Supabase...','Memuat data transaksi...','Mempersiapkan dashboard...','Siap!'];
  var p = 0, mi = 0;
  var iv = setInterval(function() {
    p += Math.random()*15+8; if(p>95) p=95;
    var f=document.getElementById('ldF'); if(f) f.style.width=p+'%';
    var t=document.getElementById('ldM'); if(t&&mi<msgs.length-1&&p>(mi+1)*23) t.textContent=msgs[++mi];
  }, 220);

  // Test koneksi Supabase
  SB.testConn().then(function(ok) {
    var badge = document.getElementById('cloudBadge');
    var txt   = document.getElementById('cloudTxt');
    if (ok) {
      if(badge){ badge.className='cloud-badge ok'; badge.title='Terhubung ke Supabase Cloud';}
      if(txt) txt.textContent='Online';
    } else {
      if(badge){ badge.className='cloud-badge err'; badge.title='Gagal konek ke Supabase';}
      if(txt) txt.textContent='Offline';
      toast('Gagal konek ke database cloud. Periksa koneksi internet.','e',5000);
    }
  });

  setTimeout(function() {
    clearInterval(iv);
    var f=document.getElementById('ldF'); if(f) f.style.width='100%';
    setTimeout(function() {
      var l=document.getElementById('loader'); if(l){ l.classList.add('hide'); setTimeout(function(){l.style.display='none';},600); }
      initApp(S);
    }, 350);
  }, 1800);
};

function initApp(S) {
  var ini = (S.name||S.un).charAt(0).toUpperCase();
  ['sbAv','tbAv'].forEach(function(id){ var e=document.getElementById(id); if(e) e.textContent=ini; });
  document.getElementById('sbName').textContent = S.name||S.un;
  document.getElementById('sbRole').textContent = (S.role||'').toUpperCase();
  document.getElementById('tbName').textContent = S.name||S.un;
  if (!AUTH.isAdmin()) document.querySelectorAll('.adm').forEach(function(e){ e.style.display='none'; });

  // Nav
  document.querySelectorAll('.nav-item[data-p]').forEach(function(n) {
    n.addEventListener('click', function() {
      go(n.getAttribute('data-p'));
      if (window.innerWidth <= 768) closeSb();
    });
  });

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', function() {
    confirm2({ title:'Logout', msg:'Yakin ingin keluar?', okTxt:'Logout', okCls:'red', onOk:function(){ AUTH.logout(); } });
  });

  // Currency
  document.querySelectorAll('.cbtn').forEach(function(b) {
    b.addEventListener('click', function() {
      document.querySelectorAll('.cbtn').forEach(function(x){ x.classList.remove('on'); });
      b.classList.add('on'); CUR = b.getAttribute('data-c');
      _cfg.cur = CUR; localStorage.setItem('_alj_cfg', JSON.stringify(_cfg));
      render();
    });
  });

  // Sidebar
  document.getElementById('mBtn').addEventListener('click', openSb);
  document.getElementById('sbX').addEventListener('click', closeSb);
  document.getElementById('ovl').addEventListener('click', closeSb);

  // Notif
  document.getElementById('notifBtn').addEventListener('click', function(e) {
    e.stopPropagation(); toggleNotif();
  });
  document.addEventListener('click', function(e) {
    if (notifOpen && !document.getElementById('notifDd').contains(e.target)) closeNotif();
  });
  document.getElementById('notifDd').addEventListener('click', function(e) { e.stopPropagation(); });

  // Clock
  tick(); setInterval(tick, 1000);

  // Load currency from config
  CUR = _cfg.cur || 'IDR';
  document.querySelectorAll('.cbtn').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-c')===CUR); });

  // Load notif badge
  updNBadge();

  // Go to page
  var hash = location.hash.replace('#','');
  go(hash || 'dashboard');
}

// ROUTING
var TITLES = {
  dashboard:['Dashboard','Home / Dashboard'],
  transaksi:['Input Transaksi','Home / Transaksi'],
  history:['Riwayat Transaksi','Home / Riwayat'],
  rekening:['Rekening Bank','Home / Rekening'],
  laporan:['Generate Laporan','Home / Laporan'],
  notifikasi:['Notifikasi','Home / Notifikasi'],
  users:['Manajemen User','Home / Users'],
  settings:['Pengaturan & IP','Home / Settings'],
  password:['Ganti Password','Home / Password']
};

function go(p) {
  if (!TITLES[p]) p = 'dashboard';
  if (['users','settings'].includes(p) && !AUTH.isAdmin()) { toast('Akses hanya Admin.','e'); return; }
  PAGE = p; location.hash = p;
  document.querySelectorAll('.nav-item[data-p]').forEach(function(n){ n.classList.toggle('on', n.getAttribute('data-p')===p); });
  var tl = TITLES[p];
  document.getElementById('pgT').textContent = tl[0];
  document.getElementById('pgB').textContent = tl[1];
  var c = document.getElementById('content');
  c.style.cssText = 'opacity:0;transform:translateY(8px);transition:none;';
  setTimeout(function() {
    render();
    c.style.cssText = 'opacity:1;transform:translateY(0);transition:opacity .3s,transform .3s;';
  }, 80);
}

function render() {
  var pages = { dashboard:pgDash, transaksi:pgTx, history:pgHist, rekening:pgRek, laporan:pgLap, notifikasi:pgNotif, users:pgUsers, settings:pgSettings, password:pgPass };
  if (pages[PAGE]) pages[PAGE]();
}

function set(html) { document.getElementById('content').innerHTML = html; }
function loading() { set('<div class="empty" style="padding:4rem"><i class="fas fa-circle-notch spin-ico"></i><h3>Memuat data...</h3></div>'); }

function openSb()  { document.getElementById('sb').classList.add('open'); document.getElementById('ovl').classList.add('on'); }
function closeSb() { document.getElementById('sb').classList.remove('open'); document.getElementById('ovl').classList.remove('on'); }

function tick() {
  var n = new Date();
  var c = document.getElementById('sbClock'); var d = document.getElementById('sbDate');
  if(c) c.textContent = n.toLocaleTimeString('id-ID');
  if(d) d.textContent = n.toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
}

// NOTIF
function toggleNotif() {
  notifOpen = !notifOpen;
  document.getElementById('notifDd').classList.toggle('on', notifOpen);
  if (notifOpen) { renderNDd(); SB.markRead().then(function(){ updNBadge(); }); }
}
function closeNotif() { document.getElementById('notifDd').classList.remove('on'); notifOpen = false; }

function updNBadge() {
  SB.getNotif().then(function(n) {
    n = n || [];
    var u = n.filter(function(x){ return !x.read; }).length;
    var b = document.getElementById('navNB'); var d = document.getElementById('ndot');
    if(b) b.textContent = n.length;
    if(d) d.style.display = u > 0 ? 'block' : 'none';
  });
}

function renderNDd() {
  var el = document.getElementById('ndList'); if (!el) return;
  el.innerHTML = '<div style="padding:.8rem;text-align:center;color:var(--text3);font-size:.8rem"><i class="fas fa-circle-notch spin-ico"></i> Memuat...</div>';
  SB.getNotif().then(function(n) {
    n = n || [];
    if (!n.length) { el.innerHTML = '<div class="empty" style="padding:1.5rem"><i class="fas fa-bell-slash"></i><h3>Belum ada notifikasi</h3></div>'; return; }
    el.innerHTML = n.slice(0,25).map(function(x) {
      return '<div class="nd-row"><div class="nd-ico '+(x.type==='income'?'inc':x.type==='expense'?'exp':'bia')+'"><i class="fas '+(x.type==='income'?'fa-arrow-down':x.type==='expense'?'fa-arrow-up':'fa-coins')+'"></i></div><div class="nd-body"><div class="nd-ttl">'+x.title+'</div><div class="nd-msg">'+(x.msg||'')+'</div><div class="nd-time">'+timeAgo(x.time)+'</div></div><i class="fas fa-times nd-del" onclick="delN1(\''+x.id+'\')"></i></div>';
    }).join('');
  });
}

function delN1(id) { SB.delNotif(id).then(function(){ renderNDd(); updNBadge(); }); }
function clearAllN() { SB.clearNotif().then(function(){ renderNDd(); updNBadge(); closeNotif(); toast('Semua notifikasi dihapus.','s'); }); }

// ======================================================
// DASHBOARD
// ======================================================
function pgDash() {
  loading();
  Promise.all([SB.getSummary(CUR), SB.getRek(), SB.getChart(CUR)]).then(function(results) {
    var S = results[0], reks = results[1] || [], cd = results[2] || [];
    var f = function(v){ return SB.fmt(v, CUR); };
    var curReks = reks.filter(function(r){ return r.cur === CUR; });
    var recent = (S.raw||[]).slice(0,8);

    set(
      '<div class="sgrid">'+
        scard('inc','arrow-trend-up','Pemasukan Hari Ini',f(S.today.inc),'Hari Ini')+
        scard('inc','calendar-day','Pemasukan Bulan Ini',f(S.month.inc),'Bulan Ini')+
        scard('inc','calendar','Pemasukan Tahun Ini',f(S.year.inc),'Tahun Ini')+
      '</div>'+
      '<div class="sgrid mb2">'+
        scard('exp','arrow-trend-down','Pengeluaran Hari Ini',f(S.today.exp),'Hari Ini')+
        scard('exp','calendar-day','Pengeluaran Bulan Ini',f(S.month.exp),'Bulan Ini')+
        scard('exp','calendar','Pengeluaran Tahun Ini',f(S.year.exp),'Tahun Ini')+
      '</div>'+
      '<div class="sgrid mb2">'+
        scard('bia','coins','Biaya Hari Ini',f(S.today.bia),'Hari Ini')+
        scard('bia','coins','Biaya Bulan Ini',f(S.month.bia),'Bulan Ini')+
        scard('bia','coins','Biaya Tahun Ini',f(S.year.bia),'Tahun Ini')+
      '</div>'+
      '<div class="sgrid mb2">'+
        (curReks.length ? curReks.map(function(r){ return scard('bal','university',r.nama,f(r._saldo||0),r.cur); }).join('') :
        '<div class="scard bal" style="grid-column:1/-1"><div class="empty" style="padding:1rem"><i class="fas fa-university"></i><h3>Belum ada rekening</h3><p><button class="btn btn-p btn-sm mt1" onclick="go(\'rekening\')"><i class="fas fa-plus"></i> Tambah Rekening</button></p></div></div>')+
      '</div>'+
      '<div style="display:grid;grid-template-columns:2fr 1fr;gap:1rem;margin-bottom:1rem">'+
        '<div class="card"><div class="ct"><i class="fas fa-chart-bar"></i>Grafik 6 Bulan</div><div class="cwrap"><canvas id="ch1"></canvas></div></div>'+
        '<div class="card"><div class="ct"><i class="fas fa-chart-pie"></i>Ringkasan</div>'+
          '<div style="height:165px;display:flex;align-items:center;justify-content:center"><canvas id="ch2"></canvas></div>'+
          '<div style="margin-top:.8rem;display:flex;flex-direction:column;gap:.4rem">'+
            '<div style="display:flex;justify-content:space-between;padding:.4rem .7rem;background:var(--bg3);border-radius:9px"><span style="font-size:.75rem;color:var(--text2)">Pemasukan</span><span class="gc fw8" style="font-size:.82rem">'+f(S.all.inc)+'</span></div>'+
            '<div style="display:flex;justify-content:space-between;padding:.4rem .7rem;background:var(--bg3);border-radius:9px"><span style="font-size:.75rem;color:var(--text2)">Pengeluaran</span><span class="rc fw8" style="font-size:.82rem">'+f(S.all.exp)+'</span></div>'+
            '<div style="display:flex;justify-content:space-between;padding:.4rem .7rem;background:var(--bg3);border-radius:9px"><span style="font-size:.75rem;color:var(--text2)">Biaya</span><span class="oc fw8" style="font-size:.82rem">'+f(S.all.bia)+'</span></div>'+
            '<div style="display:flex;justify-content:space-between;padding:.5rem .7rem;background:rgba(79,142,247,.1);border:1px solid rgba(79,142,247,.2);border-radius:9px"><span style="font-size:.75rem;font-weight:800">Saldo Bersih</span><span class="'+(S.all.inc-S.all.exp-S.all.bia>=0?'gc':'rc')+' fw8" style="font-size:.86rem">'+f(S.all.inc-S.all.exp-S.all.bia)+'</span></div>'+
          '</div>'+
        '</div>'+
      '</div>'+
      '<div class="card">'+
        '<div class="ct" style="justify-content:space-between"><span><i class="fas fa-clock"></i>Transaksi Terbaru</span><button class="btn btn-s btn-sm" onclick="go(\'history\')">Lihat Semua</button></div>'+
        (recent.length ? recent.map(function(t){
          return '<div class="txrow"><div class="txico '+(t.type==='income'?'inc':t.type==='expense'?'exp':'bia')+'"><i class="fas '+(t.type==='income'?'fa-arrow-down':t.type==='expense'?'fa-arrow-up':'fa-coins')+'"></i></div><div class="txinfo"><div class="txname">'+(t.ket||'—')+'</div><div class="txcat">'+(t.kat||'Umum')+' • '+t.cur+'</div></div><div class="txr"><div class="txamt '+(t.type==='income'?'gc':t.type==='expense'?'rc':'oc')+'">'+(t.type==='income'?'+':'−')+SB.fmt(t.amt,t.cur)+'</div><div class="txdate">'+fmtDate(t.date)+'</div></div></div>';
        }).join('') : '<div class="empty"><i class="fas fa-inbox"></i><h3>Belum ada transaksi</h3></div>')+
      '</div>'
    );

    // Charts
    setTimeout(function() {
      var labs = cd.map(function(d){ var p=d.label.split('-'); return new Date(p[0],p[1]-1).toLocaleDateString('id-ID',{month:'short',year:'2-digit'}); });
      if(_ch1) _ch1.destroy();
      var c1 = document.getElementById('ch1');
      if(c1) _ch1 = new Chart(c1,{type:'bar',data:{labels:labs,datasets:[{label:'Pemasukan',data:cd.map(function(d){return d.inc;}),backgroundColor:'rgba(16,217,138,.72)',borderRadius:5},{label:'Pengeluaran',data:cd.map(function(d){return d.exp;}),backgroundColor:'rgba(242,68,90,.72)',borderRadius:5},{label:'Biaya',data:cd.map(function(d){return d.bia;}),backgroundColor:'rgba(251,191,36,.62)',borderRadius:5}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#7a94c1',font:{size:10}}}},scales:{x:{ticks:{color:'#7a94c1',font:{size:10}},grid:{color:'rgba(255,255,255,.04)'}},y:{ticks:{color:'#7a94c1',font:{size:10}},grid:{color:'rgba(255,255,255,.04)'},beginAtZero:true}}}});
      if(_ch2) _ch2.destroy();
      var c2 = document.getElementById('ch2');
      if(c2) _ch2 = new Chart(c2,{type:'doughnut',data:{labels:['Pemasukan','Pengeluaran','Biaya'],datasets:[{data:[S.all.inc,S.all.exp,S.all.bia],backgroundColor:['rgba(16,217,138,.8)','rgba(242,68,90,.8)','rgba(251,191,36,.8)'],borderColor:'transparent'}]},options:{responsive:true,maintainAspectRatio:false,cutout:'70%',plugins:{legend:{display:false}}}});
    }, 60);
  });
}

function scard(type,icon,lbl,val,per) {
  var ic={'inc':'sc-ico inc','exp':'sc-ico exp','bia':'sc-ico bia','bal':'sc-ico bal'};
  var vc={'inc':'gc','exp':'rc','bia':'oc','bal':'bc'};
  return '<div class="scard '+type+'"><div class="sc-top"><div class="'+ic[type]+'"><i class="fas fa-'+icon+'"></i></div><span class="sc-per">'+per+'</span></div><div class="sc-val '+vc[type]+'">'+val+'</div><div class="sc-lbl">'+lbl+'</div></div>';
}

// ======================================================
// INPUT TRANSAKSI
// ======================================================
function pgTx() {
  SB.getRek().then(function(reks) {
    reks = reks || [];
    var rekOps = '<option value="">— Pilih Rekening —</option>' + reks.map(function(r){ return '<option value="'+r.id+'">'+r.nama+' ('+r.cur+')</option>'; }).join('');
    set(
      '<div style="max-width:660px;margin:0 auto">'+
      '<div class="card">'+
        '<div class="ct"><i class="fas fa-plus-circle"></i>Tambah Transaksi Baru</div>'+
        '<div class="al-s mb2"><i class="fas fa-cloud-upload-alt"></i> Data tersimpan di <strong>Supabase Cloud</strong> — bisa diakses dari HP/laptop mana saja!</div>'+
        '<div class="ttog">'+
          '<button class="tbtn ti" data-t="income" onclick="setTT(\'income\')"><i class="fas fa-arrow-down"></i> Pemasukan</button>'+
          '<button class="tbtn" data-t="expense" onclick="setTT(\'expense\')"><i class="fas fa-arrow-up"></i> Pengeluaran</button>'+
          '<button class="tbtn" data-t="biaya" onclick="setTT(\'biaya\')"><i class="fas fa-coins"></i> Biaya</button>'+
        '</div>'+
        '<div class="frow"><div class="fg"><label>Tanggal</label><input type="date" id="txDate" class="fc" value="'+new Date().toISOString().split('T')[0]+'"></div><div class="fg"><label>Mata Uang</label><select id="txCur" class="fc"><option value="IDR"'+(CUR==='IDR'?' selected':'')+'>🇮🇩 IDR - Rupiah</option><option value="THB"'+(CUR==='THB'?' selected':'')+'>🇹🇭 THB - Baht</option><option value="KHR"'+(CUR==='KHR'?' selected':'')+'>🇰🇭 KHR - Riel</option></select></div></div>'+
        '<div class="fg"><label>Jumlah <span class="r">*</span></label><div class="fiw"><i class="fas fa-money-bill-wave ico"></i><input type="number" id="txAmt" class="fc" placeholder="0" min="0"></div></div>'+
        '<div class="frow"><div class="fg"><label>Kategori</label><select id="txKat" class="fc">'+katOpts()+'</select></div><div class="fg"><label>Rekening Bank</label><select id="txRek" class="fc">'+rekOps+'</select></div></div>'+
        '<div class="fg"><label>Keterangan <span class="r">*</span></label><div class="fiw"><i class="fas fa-pen ico"></i><input type="text" id="txKet" class="fc" placeholder="Deskripsi transaksi..."></div></div>'+
        '<div class="fg"><label>Catatan (opsional)</label><textarea id="txNote" class="fc" placeholder="Catatan tambahan..."></textarea></div>'+
        '<div style="display:flex;gap:.8rem;justify-content:flex-end;margin-top:1rem;flex-wrap:wrap">'+
          '<button class="btn btn-s" onclick="resetTx()"><i class="fas fa-undo"></i> Reset</button>'+
          '<button class="btn btn-p" id="saveTxBtn" onclick="submitTx()"><i class="fas fa-cloud-upload-alt"></i> Simpan ke Cloud</button>'+
        '</div>'+
      '</div>'+
      '<div class="card mt2"><div class="ct"><i class="fas fa-info-circle"></i>Hari Ini — '+CUR+'</div>'+
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.8rem" id="todayStats">'+
          '<div style="text-align:center;padding:.9rem;background:var(--bg3);border-radius:12px"><div class="spn"></div></div>'.repeat(3)+
        '</div>'+
      '</div></div>'
    );
    _txType = 'income';
    // Load today stats
    SB.getSummary(CUR).then(function(S) {
      var el = document.getElementById('todayStats');
      if (el) el.innerHTML =
        '<div style="text-align:center;padding:.9rem;background:var(--bg3);border-radius:12px"><div class="gc fw8" style="font-size:1rem">'+SB.fmt(S.today.inc,CUR)+'</div><div class="mu" style="font-size:.73rem;margin-top:.3rem">Pemasukan</div></div>'+
        '<div style="text-align:center;padding:.9rem;background:var(--bg3);border-radius:12px"><div class="rc fw8" style="font-size:1rem">'+SB.fmt(S.today.exp,CUR)+'</div><div class="mu" style="font-size:.73rem;margin-top:.3rem">Pengeluaran</div></div>'+
        '<div style="text-align:center;padding:.9rem;background:var(--bg3);border-radius:12px"><div class="oc fw8" style="font-size:1rem">'+SB.fmt(S.today.bia,CUR)+'</div><div class="mu" style="font-size:.73rem;margin-top:.3rem">Biaya</div></div>';
    });
  });
}

function setTT(t) {
  _txType = t;
  document.querySelectorAll('.tbtn').forEach(function(b) {
    var bt = b.getAttribute('data-t');
    b.className = 'tbtn' + (bt===t ? (' t'+t.charAt(0)) : '');
  });
}

function resetTx() {
  document.getElementById('txDate').value = new Date().toISOString().split('T')[0];
  ['txAmt','txKet','txNote'].forEach(function(id){ var e=document.getElementById(id); if(e) e.value=''; });
  setTT('income');
}

async function submitTx() {
  var date = document.getElementById('txDate').value;
  var amt  = parseFloat(document.getElementById('txAmt').value);
  var kat  = document.getElementById('txKat').value;
  var rek  = document.getElementById('txRek').value;
  var ket  = document.getElementById('txKet').value.trim();
  var note = document.getElementById('txNote').value.trim();
  var cur  = document.getElementById('txCur').value;
  if (!date) { toast('Tanggal wajib diisi.','e'); return; }
  if (!amt || amt <= 0) { toast('Jumlah harus lebih dari 0.','e'); return; }
  if (!ket)  { toast('Keterangan wajib diisi.','e'); return; }
  var btn = document.getElementById('saveTxBtn');
  if(btn){ btn.disabled=true; btn.innerHTML='<div class="spn"></div> Menyimpan...'; }
  try {
    await SB.addTx({ type:_txType, date:date, amt:amt, kat:kat, rekId:rek, ket:ket, note:note, cur:cur });
    toast('✅ Transaksi tersimpan di Cloud & Google Sheets!','s');
    resetTx(); updNBadge();
  } catch(e) {
    toast('Gagal menyimpan. Periksa koneksi.','e');
  }
  if(btn){ btn.disabled=false; btn.innerHTML='<i class="fas fa-cloud-upload-alt"></i> Simpan ke Cloud'; }
}

// ======================================================
// RIWAYAT
// ======================================================
function pgHist() {
  set(
    '<div class="sh"><h2><i class="fas fa-history"></i>Riwayat Transaksi</h2>'+
      '<div style="display:flex;gap:.5rem;flex-wrap:wrap">'+
        '<button class="btn btn-s btn-sm" onclick="showGenM()"><i class="fas fa-magic"></i> Generate Acak</button>'+
        '<button class="btn btn-g btn-sm" onclick="expXL()"><i class="fas fa-file-excel"></i> Excel</button>'+
        '<button class="btn btn-r btn-sm" onclick="expPD()"><i class="fas fa-file-pdf"></i> PDF</button>'+
      '</div>'+
    '</div>'+
    '<div class="card mb2"><div style="display:flex;gap:.7rem;flex-wrap:wrap;align-items:flex-end">'+
      '<div class="fg" style="flex:1;min-width:110px;margin:0"><label>Tipe</label><select id="hType" class="fc" onchange="applyF()"><option value="">Semua</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option><option value="biaya">Biaya</option></select></div>'+
      '<div class="fg" style="flex:1;min-width:90px;margin:0"><label>Mata Uang</label><select id="hCur" class="fc" onchange="applyF()"><option value="">Semua</option><option value="IDR"'+(CUR==='IDR'?' selected':'')+'>IDR</option><option value="THB"'+(CUR==='THB'?' selected':'')+'>THB</option><option value="KHR"'+(CUR==='KHR'?' selected':'')+'>KHR</option></select></div>'+
      '<div class="fg" style="flex:1;min-width:125px;margin:0"><label>Dari</label><input type="date" id="hStart" class="fc" onchange="applyF()"></div>'+
      '<div class="fg" style="flex:1;min-width:125px;margin:0"><label>Sampai</label><input type="date" id="hEnd" class="fc" onchange="applyF()"></div>'+
      '<div class="fg srch" style="flex:2;min-width:150px;margin:0"><label>Cari</label><i class="fas fa-search"></i><input type="text" id="hQ" class="fc" style="padding-left:2.1rem;width:100%" placeholder="Keterangan/Kategori..." oninput="applyF()"></div>'+
    '</div></div>'+
    '<div class="card"><div class="twrap"><table><thead><tr><th>#</th><th>Tanggal</th><th>Tipe</th><th>Keterangan</th><th>Kategori</th><th>Jumlah</th><th>Mata Uang</th><th>Aksi</th></tr></thead><tbody id="hTb"><tr><td colspan="8"><div class="empty" style="padding:2rem"><i class="fas fa-circle-notch spin-ico"></i><h3>Memuat data...</h3></div></td></tr></tbody></table></div>'+
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:.8rem;flex-wrap:wrap;gap:.5rem"><span id="hInfo" style="font-size:.75rem;color:var(--text3)"></span><div id="hPag" class="pag"></div></div></div>'
  );
  _hPg = 1; _hFlt = {};
  loadHist();
}

function applyF() {
  _hPg = 1;
  _hFlt = {
    type:  document.getElementById('hType')  ? document.getElementById('hType').value  : '',
    cur:   document.getElementById('hCur')   ? document.getElementById('hCur').value   : '',
    start: document.getElementById('hStart') ? document.getElementById('hStart').value : '',
    end:   document.getElementById('hEnd')   ? document.getElementById('hEnd').value   : '',
    q:     document.getElementById('hQ')     ? document.getElementById('hQ').value     : ''
  };
  loadHist();
}

function loadHist() {
  SB.getTx(_hFlt).then(function(data) {
    _hData = data || [];
    renderHT();
  });
}

function renderHT() {
  var tb = document.getElementById('hTb'); if (!tb) return;
  var pg = paginate(_hData, _hPg, 15);
  var st = (_hPg-1)*15;
  if (!pg.data.length) {
    tb.innerHTML = '<tr><td colspan="8"><div class="empty" style="padding:2rem"><i class="fas fa-search"></i><h3>Tidak ada data</h3></div></td></tr>';
  } else {
    tb.innerHTML = pg.data.map(function(t,i) {
      return '<tr>'+
        '<td class="mu" style="font-size:.73rem">'+(st+i+1)+'</td>'+
        '<td style="white-space:nowrap;font-size:.8rem">'+fmtDate(t.date)+'</td>'+
        '<td><span class="bdg '+(t.type==='income'?'bdg-g':t.type==='expense'?'bdg-r':'bdg-o')+'"><i class="fas '+(t.type==='income'?'fa-arrow-down':t.type==='expense'?'fa-arrow-up':'fa-coins')+'"></i>'+(t.type==='income'?'Masuk':t.type==='expense'?'Keluar':'Biaya')+'</span></td>'+
        '<td style="max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.82rem">'+(t.ket||'—')+'</td>'+
        '<td><span class="bdg bdg-b" style="font-size:.68rem">'+(t.kat||'Umum')+'</span></td>'+
        '<td class="fw7 '+(t.type==='income'?'gc':t.type==='expense'?'rc':'oc')+'" style="font-size:.82rem;white-space:nowrap">'+(t.type==='income'?'+':'−')+SB.fmt(t.amt,t.cur)+'</td>'+
        '<td><span class="bdg bdg-p">'+t.cur+'</span></td>'+
        '<td><div style="display:flex;gap:.3rem">'+
          '<button class="btn btn-s btn-sm btn-ico" onclick="openEtx(\''+t.id+'\')"><i class="fas fa-edit"></i></button>'+
          '<button class="btn btn-r btn-sm btn-ico" onclick="delTxC(\''+t.id+'\')"><i class="fas fa-trash"></i></button>'+
        '</div></td>'+
      '</tr>';
    }).join('');
  }
  var info = document.getElementById('hInfo');
  if(info) info.textContent = 'Menampilkan '+(Math.min(st+1,pg.total))+'–'+(Math.min(_hPg*15,pg.total))+' dari '+pg.total+' data';
  buildPag(document.getElementById('hPag'), { pages:pg.pages, page:_hPg, onPage:function(p){ _hPg=p; renderHT(); } });
}

function openEtx(id) {
  var t = _hData.find(function(x){ return x.id===id; }); if(!t) return;
  document.getElementById('etxId').value   = id;
  document.getElementById('etxDate').value = t.date;
  document.getElementById('etxType').value = t.type;
  document.getElementById('etxAmt').value  = t.amt;
  document.getElementById('etxCur').value  = t.cur;
  document.getElementById('etxKat').innerHTML = katOpts(t.kat);
  document.getElementById('etxKet').value  = t.ket||'';
  openM('etxBg');
}

function saveEtx() {
  var id = document.getElementById('etxId').value;
  SB.updTx(id, {
    date: document.getElementById('etxDate').value,
    type: document.getElementById('etxType').value,
    amt:  parseFloat(document.getElementById('etxAmt').value)||0,
    cur:  document.getElementById('etxCur').value,
    kat:  document.getElementById('etxKat').value,
    ket:  document.getElementById('etxKet').value
  }).then(function() {
    closeM('etxBg'); toast('Transaksi diperbarui.','s'); loadHist();
  });
}

function delTxC(id) {
  confirm2({ title:'Hapus Transaksi', msg:'Data ini akan dihapus dari cloud. Lanjutkan?', okTxt:'Hapus', okCls:'red', onOk:function() {
    SB.delTx(id).then(function(){ toast('Dihapus.','s'); loadHist(); });
  }});
}

function expXL() { SB.toExcel(_hData,'transaksi-aljunior'); toast('Excel diunduh!','s'); }
function expPD() { SB.toPDF(_hData); }
function showGenM() {
  confirm2({ title:'Generate Data Acak', msg:'Buat 20 transaksi acak ('+CUR+') untuk testing?', okTxt:'Generate', okCls:'blue', onOk:function() {
    toast('Membuat data acak...','i');
    SB.genRandom(20,CUR).then(function(){ toast('Selesai! Data tersimpan di cloud.','s'); loadHist(); updNBadge(); });
  }});
}

// ======================================================
// REKENING
// ======================================================
function pgRek() {
  loading();
  SB.getRek().then(function(reks) {
    reks = reks || [];
    set(
      '<div class="sh"><h2><i class="fas fa-university"></i>Rekening Bank</h2><button class="btn btn-p" onclick="togAddRek()"><i class="fas fa-plus"></i> Tambah Rekening</button></div>'+
      '<div id="addRekF" class="card mb2" style="display:none">'+
        '<div class="ct"><i class="fas fa-plus-circle"></i>Tambah Rekening Baru</div>'+
        '<div class="frow"><div class="fg"><label>Nama Rekening / Bank</label><input type="text" id="rNama" class="fc" placeholder="Contoh: BCA Utama"></div><div class="fg"><label>No. Rekening</label><input type="text" id="rNo" class="fc" placeholder="0123-4567-890"></div></div>'+
        '<div class="frow"><div class="fg"><label>Mata Uang</label><select id="rCur" class="fc"><option value="IDR">🇮🇩 IDR</option><option value="THB">🇹🇭 THB</option><option value="KHR">🇰🇭 KHR</option></select></div><div class="fg"><label>Saldo Awal</label><input type="number" id="rSaldo" class="fc" placeholder="0"></div></div>'+
        '<div class="fg"><label>Nama Pemilik</label><input type="text" id="rOwner" class="fc" placeholder="Nama pemilik"></div>'+
        '<div style="display:flex;gap:.8rem;justify-content:flex-end"><button class="btn btn-s" onclick="togAddRek()">Batal</button><button class="btn btn-p" onclick="saveRekB()"><i class="fas fa-save"></i> Simpan</button></div>'+
      '</div>'+
      '<div class="rgrid">'+
        (reks.length ? reks.map(function(r) {
          return '<div class="rcard">'+
            '<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:.8rem">'+
              '<div><div style="font-size:.96rem;font-weight:800;margin-bottom:.2rem">'+r.nama+'</div><div style="font-size:.76rem;color:var(--text3)">'+( r.no||'—')+'</div><div style="font-size:.7rem;color:var(--text3)">'+(r.owner||'')+'</div></div>'+
              '<span class="bdg bdg-b">'+r.cur+'</span>'+
            '</div>'+
            '<div style="font-size:.72rem;color:var(--text2);margin-bottom:.2rem">Saldo Saat Ini</div>'+
            '<div style="font-size:1.35rem;font-weight:800;color:var(--blue)">'+SB.fmt(r._saldo||0,r.cur)+'</div>'+
            '<div style="font-size:.7rem;color:var(--text3);margin-top:.2rem">Saldo Awal: '+SB.fmt(r.saldo_awal||0,r.cur)+'</div>'+
            '<div style="display:flex;gap:.5rem;margin-top:1rem">'+
              '<button class="btn btn-s btn-sm" onclick="openErk(\''+r.id+'\')"><i class="fas fa-edit"></i> Edit</button>'+
              '<button class="btn btn-r btn-sm" onclick="delRekC(\''+r.id+'\')"><i class="fas fa-trash"></i> Hapus</button>'+
            '</div>'+
          '</div>';
        }).join('') : '<div class="card" style="grid-column:1/-1"><div class="empty"><i class="fas fa-university"></i><h3>Belum ada rekening</h3><p>Klik Tambah Rekening untuk mulai</p></div></div>')+
      '</div>'
    );
  });
}

function togAddRek() { var f=document.getElementById('addRekF'); f.style.display=f.style.display==='none'?'block':'none'; }
function saveRekB() {
  var nama = document.getElementById('rNama').value.trim();
  if(!nama){ toast('Nama rekening wajib diisi.','e'); return; }
  SB.addRek({ nama:nama, no:document.getElementById('rNo').value.trim(), cur:document.getElementById('rCur').value, saldoAwal:parseFloat(document.getElementById('rSaldo').value)||0, owner:document.getElementById('rOwner').value.trim() })
  .then(function(){ toast('Rekening ditambahkan!','s'); pgRek(); });
}
function openErk(id) {
  SB.getRek().then(function(reks){ var r=reks.find(function(x){return x.id===id;}); if(!r)return;
    document.getElementById('erkId').value=id; document.getElementById('erkNama').value=r.nama;
    document.getElementById('erkNo').value=r.no||''; document.getElementById('erkSaldo').value=r.saldo_awal||0;
    document.getElementById('erkCur').value=r.cur; document.getElementById('erkOwner').value=r.owner||'';
    openM('erkBg');
  });
}
function saveErk() {
  var id = document.getElementById('erkId').value;
  SB.updRek(id,{ nama:document.getElementById('erkNama').value, no:document.getElementById('erkNo').value, saldoAwal:parseFloat(document.getElementById('erkSaldo').value)||0, cur:document.getElementById('erkCur').value, owner:document.getElementById('erkOwner').value })
  .then(function(){ closeM('erkBg'); toast('Rekening diperbarui.','s'); pgRek(); });
}
function delRekC(id) {
  confirm2({ title:'Hapus Rekening', msg:'Rekening akan dihapus dari cloud.', okTxt:'Hapus', okCls:'red', onOk:function(){ SB.delRek(id).then(function(){ toast('Dihapus.','s'); pgRek(); }); }});
}

// ======================================================
// LAPORAN
// ======================================================
function pgLap() {
  var now = new Date();
  var y=now.getFullYear(), m=String(now.getMonth()+1).padStart(2,'0'), d=String(now.getDate()).padStart(2,'0');
  set(
    '<div class="sh"><h2><i class="fas fa-chart-bar"></i>Generate Laporan</h2></div>'+
    '<div class="card mb2"><div class="ct"><i class="fas fa-filter"></i>Filter</div>'+
      '<div style="display:flex;gap:.8rem;flex-wrap:wrap;align-items:flex-end">'+
        '<div class="fg" style="flex:1;min-width:130px;margin:0"><label>Dari</label><input type="date" id="lS" class="fc" value="'+y+'-'+m+'-01"></div>'+
        '<div class="fg" style="flex:1;min-width:130px;margin:0"><label>Sampai</label><input type="date" id="lE" class="fc" value="'+y+'-'+m+'-'+d+'"></div>'+
        '<div class="fg" style="flex:1;min-width:90px;margin:0"><label>Mata Uang</label><select id="lC" class="fc"><option value="IDR"'+(CUR==='IDR'?' selected':'')+'>IDR</option><option value="THB"'+(CUR==='THB'?' selected':'')+'>THB</option><option value="KHR"'+(CUR==='KHR'?' selected':'')+'>KHR</option></select></div>'+
        '<div><button class="btn btn-p" onclick="genLap()"><i class="fas fa-search"></i> Tampilkan</button></div>'+
      '</div>'+
    '</div>'+
    '<div id="lapR" style="display:none"></div>'
  );
}

function genLap() {
  var start=document.getElementById('lS').value, end=document.getElementById('lE').value, cur=document.getElementById('lC').value;
  document.getElementById('lapR').innerHTML = '<div class="empty"><i class="fas fa-circle-notch spin-ico"></i><h3>Memuat data...</h3></div>';
  document.getElementById('lapR').style.display = 'block';
  SB.getTx({ start:start, end:end, cur:cur }).then(function(data) {
    _lapData = data || [];
    var inc=_lapData.filter(function(t){return t.type==='income';}).reduce(function(s,t){return s+parseFloat(t.amt||0);},0);
    var exp=_lapData.filter(function(t){return t.type==='expense';}).reduce(function(s,t){return s+parseFloat(t.amt||0);},0);
    var bia=_lapData.filter(function(t){return t.type==='biaya';}).reduce(function(s,t){return s+parseFloat(t.amt||0);},0);
    var f = function(v){ return SB.fmt(v,cur); };
    var byK = {};
    _lapData.filter(function(t){return t.type!=='income';}).forEach(function(t){ byK[t.kat||'Umum']=(byK[t.kat||'Umum']||0)+parseFloat(t.amt||0); });
    var sorted = Object.entries(byK).sort(function(a,b){return b[1]-a[1];});
    var rows = _lapData.map(function(t){
      return '<tr><td style="font-size:.8rem">'+fmtDate(t.date)+'</td><td><span class="bdg '+(t.type==='income'?'bdg-g':t.type==='expense'?'bdg-r':'bdg-o')+'">'+(t.type==='income'?'Masuk':t.type==='expense'?'Keluar':'Biaya')+'</span></td><td style="font-size:.8rem">'+(t.ket||'—')+'</td><td><span class="bdg bdg-b" style="font-size:.68rem">'+(t.kat||'Umum')+'</span></td><td class="'+(t.type==='income'?'gc':t.type==='expense'?'rc':'oc')+' fw7" style="font-size:.82rem">'+f(t.amt)+'</td></tr>';
    }).join('');
    document.getElementById('lapR').innerHTML =
      '<div class="sgrid mb2">'+scard('inc','arrow-down','Total Pemasukan',f(inc),'Periode')+scard('exp','arrow-up','Total Pengeluaran',f(exp),'Periode')+scard('bia','coins','Total Biaya',f(bia),'Periode')+scard('bal','wallet','Saldo Bersih',f(inc-exp-bia),'Bersih')+'</div>'+
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1rem">'+
        '<div class="card"><div class="ct"><i class="fas fa-chart-pie"></i>Pengeluaran per Kategori</div><div class="cwrap"><canvas id="lapCh"></canvas></div></div>'+
        '<div class="card"><div class="ct"><i class="fas fa-list"></i>Top Kategori</div>'+sorted.slice(0,6).map(function(x,i){ return '<div style="display:flex;justify-content:space-between;padding:.45rem .7rem;background:var(--bg3);border-radius:9px;margin-bottom:.4rem"><span style="font-size:.8rem">'+(i+1)+'. '+x[0]+'</span><span class="rc fw7" style="font-size:.8rem">'+f(x[1])+'</span></div>'; }).join('')+'</div>'+
      '</div>'+
      '<div class="card">'+
        '<div class="ct" style="justify-content:space-between"><span><i class="fas fa-table"></i>Detail</span>'+
          '<div style="display:flex;gap:.5rem"><button class="btn btn-g btn-sm" onclick="SB.toExcel(_lapData,\'laporan\');toast(\'Excel diunduh!\',\'s\')"><i class="fas fa-file-excel"></i> Excel</button><button class="btn btn-r btn-sm" onclick="SB.toPDF(_lapData)"><i class="fas fa-file-pdf"></i> PDF</button></div>'+
        '</div>'+
        '<div class="twrap"><table><thead><tr><th>Tanggal</th><th>Tipe</th><th>Keterangan</th><th>Kategori</th><th>Jumlah</th></tr></thead><tbody>'+
          (rows || '<tr><td colspan="5"><div class="empty" style="padding:1.5rem"><i class="fas fa-inbox"></i><h3>Tidak ada data</h3></div></td></tr>')+
        '</tbody></table></div>'+
      '</div>';
    if(_lapCh) _lapCh.destroy();
    var ctx = document.getElementById('lapCh');
    if(ctx && sorted.length) _lapCh = new Chart(ctx,{type:'doughnut',data:{labels:sorted.map(function(x){return x[0];}),datasets:[{data:sorted.map(function(x){return x[1];}),backgroundColor:['#4f8ef7','#10d98a','#f2445a','#fbbf24','#9b72f8','#06c8e8'],borderColor:'transparent'}]},options:{responsive:true,maintainAspectRatio:false,cutout:'58%',plugins:{legend:{position:'right',labels:{color:'#7a94c1',font:{size:10}}}}}});
  });
}

// ======================================================
// NOTIFIKASI
// ======================================================
function pgNotif() {
  loading();
  SB.getNotif().then(function(n) {
    n = n || [];
    set(
      '<div class="sh"><h2><i class="fas fa-bell"></i>Notifikasi ('+n.length+')</h2>'+
        (n.length?'<button class="btn btn-r btn-sm" onclick="clearAllNP()"><i class="fas fa-trash"></i> Hapus Semua</button>':'')+
      '</div>'+
      '<div class="card">'+
        (n.length ? n.map(function(x){
          return '<div style="display:flex;align-items:flex-start;gap:.9rem;padding:.88rem 0;border-bottom:1px solid var(--border)">'+
            '<div class="nd-ico '+(x.type==='income'?'inc':x.type==='expense'?'exp':'bia')+'" style="flex-shrink:0"><i class="fas '+(x.type==='income'?'fa-arrow-down':x.type==='expense'?'fa-arrow-up':'fa-coins')+'"></i></div>'+
            '<div style="flex:1"><div style="font-size:.86rem;font-weight:700">'+x.title+'</div><div style="font-size:.79rem;color:var(--text2);margin:.18rem 0">'+(x.msg||'')+'</div><div style="font-size:.7rem;color:var(--text3)">'+fmtDT(x.time)+'</div></div>'+
            '<button class="btn btn-r btn-sm btn-ico" onclick="delNP(\''+x.id+'\')"><i class="fas fa-times"></i></button>'+
          '</div>';
        }).join('') : '<div class="empty" style="padding:3rem"><i class="fas fa-bell-slash"></i><h3>Tidak ada notifikasi</h3><p>Notifikasi muncul setiap ada transaksi baru</p></div>')+
      '</div>'
    );
  });
}
function delNP(id){ SB.delNotif(id).then(function(){ updNBadge(); pgNotif(); }); }
function clearAllNP(){ SB.clearNotif().then(function(){ updNBadge(); pgNotif(); toast('Semua notifikasi dihapus.','s'); }); }

// ======================================================
// MANAJEMEN USER
// ======================================================
function pgUsers() {
  if(!AUTH.isAdmin()){ toast('Akses hanya Admin.','e'); return; }
  var users = AUTH.getAll();
  set(
    '<div class="sh"><h2><i class="fas fa-users-cog"></i>Manajemen User</h2><button class="btn btn-p" onclick="togAddU()"><i class="fas fa-user-plus"></i> Tambah User</button></div>'+
    '<div id="addUF" class="card mb2" style="display:none">'+
      '<div class="ct"><i class="fas fa-user-plus"></i>Tambah User Baru</div>'+
      '<div class="frow"><div class="fg"><label>Nama Lengkap</label><input type="text" id="uName" class="fc" placeholder="Nama lengkap"></div><div class="fg"><label>Username</label><input type="text" id="uUn" class="fc" placeholder="username_baru"></div></div>'+
      '<div class="frow"><div class="fg"><label>Password <span class="r">*</span></label><input type="password" id="uPw" class="fc" placeholder="Min. 6 karakter"></div>'+
      '<div class="fg"><label>Role & Akses</label><select id="uRole" class="fc"><option value="kasir">Kasir — Input & lihat transaksi</option><option value="admin">Admin — Akses penuh</option><option value="manajer">Manajer — Lihat laporan</option><option value="viewer">Viewer — Hanya lihat</option></select></div></div>'+
      '<div class="fg"><label>Email (opsional)</label><input type="email" id="uEmail" class="fc" placeholder="email@contoh.com"></div>'+
      '<div style="display:flex;gap:.8rem;justify-content:flex-end"><button class="btn btn-s" onclick="togAddU()">Batal</button><button class="btn btn-p" onclick="saveNewU()"><i class="fas fa-save"></i> Simpan</button></div>'+
    '</div>'+
    '<div class="card"><div class="twrap"><table><thead><tr><th>Nama</th><th>Username</th><th>Role</th><th>Status</th><th>Dibuat</th><th>IP</th><th>Aksi</th></tr></thead><tbody>'+
      users.map(function(u){
        return '<tr>'+
          '<td><div style="display:flex;align-items:center;gap:.6rem"><div class="sb-av" style="width:28px;height:28px;font-size:.75rem;border-radius:8px">'+(u.name||u.un).charAt(0).toUpperCase()+'</div><span style="font-size:.83rem;font-weight:600">'+(u.name||'—')+'</span></div></td>'+
          '<td><code style="background:var(--bg3);padding:.18rem .48rem;border-radius:6px;font-size:.78rem">'+u.un+'</code></td>'+
          '<td><span class="bdg '+(u.role==='admin'?'bdg-p':u.role==='manajer'?'bdg-o':u.role==='viewer'?'bdg-c':'bdg-b')+'">'+u.role+'</span></td>'+
          '<td><span class="bdg '+(u.active!==false?'bdg-g':'bdg-r')+'">'+(u.active!==false?'✓ Aktif':'✗ Nonaktif')+'</span></td>'+
          '<td style="font-size:.74rem;color:var(--text3)">'+fmtDate(u.created)+'</td>'+
          '<td style="font-size:.73rem;color:var(--text3)">'+((u.ips||[]).length?(u.ips||[]).join(', '):'Semua IP')+'</td>'+
          '<td><div style="display:flex;gap:.3rem">'+
            '<button class="btn btn-s btn-sm btn-ico" onclick="openEu(\''+u.id+'\')" title="Edit"><i class="fas fa-edit"></i></button>'+
            '<button class="btn btn-s btn-sm btn-ico" onclick="togActive(\''+u.id+'\','+String(u.active!==false)+')" title="Toggle Aktif"><i class="fas fa-power-off" style="color:'+(u.active!==false?'var(--green)':'var(--red)')+'"></i></button>'+
            '<button class="btn btn-r btn-sm btn-ico" onclick="delUC(\''+u.id+'\')" title="Hapus"><i class="fas fa-trash"></i></button>'+
          '</div></td>'+
        '</tr>';
      }).join('')+
    '</tbody></table></div></div>'
  );
}
function togAddU(){ var f=document.getElementById('addUF'); f.style.display=f.style.display==='none'?'block':'none'; }
function saveNewU(){
  var n=document.getElementById('uName').value.trim(), u=document.getElementById('uUn').value.trim(), p=document.getElementById('uPw').value, r=document.getElementById('uRole').value, e=document.getElementById('uEmail').value.trim();
  if(!n||!u||!p){ toast('Nama, username, dan password wajib diisi.','e'); return; }
  if(p.length<6){ toast('Password minimal 6 karakter.','e'); return; }
  var res=AUTH.add({name:n,un:u,pw:p,role:r,email:e});
  if(!res.ok){ toast(res.msg,'e'); return; }
  toast('User ditambahkan!','s'); pgUsers();
}
function openEu(id){
  var u=AUTH.getAll().find(function(x){return x.id===id;}); if(!u)return;
  document.getElementById('euId').value=id; document.getElementById('euName').value=u.name;
  document.getElementById('euUn').value=u.un; document.getElementById('euRole').value=u.role;
  document.getElementById('euEmail').value=u.email||''; document.getElementById('euPw').value='';
  openM('euBg');
}
function saveEu(){
  var id=document.getElementById('euId').value;
  var d={name:document.getElementById('euName').value,un:document.getElementById('euUn').value,role:document.getElementById('euRole').value,email:document.getElementById('euEmail').value};
  var pw=document.getElementById('euPw').value;
  if(pw){ if(pw.length<6){ toast('Password min 6 karakter.','e'); return; } d.pw=pw; }
  AUTH.upd(id,d); closeM('euBg'); toast('User diperbarui.','s'); pgUsers();
}
function togActive(id,isActive){ AUTH.upd(id,{active:!isActive}); toast('User '+(isActive?'dinonaktifkan':'diaktifkan')+'.','i'); pgUsers(); }
function delUC(id){ confirm2({title:'Hapus User',msg:'User akan dihapus permanen.',okTxt:'Hapus',okCls:'red',onOk:function(){var r=AUTH.del(id);if(!r.ok){toast(r.msg,'e');return;}toast('User dihapus.','s');pgUsers();}}); }

// ======================================================
// PENGATURAN & IP
// ======================================================
function pgSettings(){
  if(!AUTH.isAdmin()){ toast('Akses hanya Admin.','e'); return; }
  var users=AUTH.getAll();
  set(
    '<div class="sh"><h2><i class="fas fa-cog"></i>Pengaturan & Pembatasan IP</h2></div>'+
    '<div class="card mb2"><div class="ct"><i class="fas fa-shield-alt"></i>Pembatasan IP per User</div>'+
      '<div class="al-i mb2"><i class="fas fa-info-circle"></i> Kosong = semua IP diizinkan. Klik IP untuk hapus.</div>'+
      '<div class="twrap"><table><thead><tr><th>User</th><th>Role</th><th>IP Diizinkan</th><th>Tambah IP</th></tr></thead><tbody>'+
        users.map(function(u){
          return '<tr><td style="font-size:.84rem;font-weight:600">'+(u.name||u.un)+'</td>'+
            '<td><span class="bdg bdg-b">'+u.role+'</span></td>'+
            '<td id="ipL_'+u.id+'">'+(u.ips&&u.ips.length?u.ips.map(function(ip){return '<span class="bdg bdg-p" style="margin:.1rem;cursor:pointer" onclick="rmIP(\''+u.id+'\',\''+ip+'\')" title="Klik hapus">'+ip+' ×</span>';}).join(''):'<span style="color:var(--text3);font-size:.76rem">Semua IP</span>')+'</td>'+
            '<td><div style="display:flex;gap:.4rem;align-items:center"><input type="text" id="ipI_'+u.id+'" class="fc" style="width:140px;padding:.38rem .65rem;font-size:.78rem" placeholder="192.168.1.1"><button class="btn btn-p btn-sm" onclick="addIP(\''+u.id+'\')"><i class="fas fa-plus"></i></button></div></td>'+
          '</tr>';
        }).join('')+
      '</tbody></table></div></div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">'+
      '<div class="card"><div style="font-size:.86rem;font-weight:800;margin-bottom:.45rem"><i class="fas fa-file-excel gc"></i> Export Data</div><p style="font-size:.76rem;color:var(--text2);margin-bottom:.8rem">Unduh semua transaksi ke Excel.</p><button class="btn btn-g btn-sm" onclick="exportAll()"><i class="fas fa-download"></i> Download Excel</button></div>'+
      '<div class="card"><div style="font-size:.86rem;font-weight:800;margin-bottom:.45rem"><i class="fas fa-trash rc"></i> Hapus Data</div><p style="font-size:.76rem;color:var(--text2);margin-bottom:.8rem">Hapus semua transaksi dari cloud.</p><button class="btn btn-r btn-sm" onclick="clearAllTx()"><i class="fas fa-trash"></i> Hapus Semua</button></div>'+
    '</div>'
  );
}
function addIP(uid){
  var inp=document.getElementById('ipI_'+uid); var ip=inp.value.trim();
  if(!ip){ toast('Masukkan alamat IP.','w'); return; }
  var u=AUTH.getAll().find(function(x){return x.id===uid;}); var ips=u?u.ips||[]:[]; 
  if(ips.indexOf(ip)>=0){ toast('IP sudah ada.','w'); return; }
  AUTH.upd(uid,{ips:ips.concat([ip])}); inp.value=''; toast('IP ditambahkan.','s'); pgSettings();
}
function rmIP(uid,ip){ var u=AUTH.getAll().find(function(x){return x.id===uid;}); AUTH.upd(uid,{ips:(u?u.ips||[]:[]).filter(function(i){return i!==ip;})}); toast('IP dihapus.','i'); pgSettings(); }
function exportAll(){ SB.getTx().then(function(data){ SB.toExcel(data||[],'semua-transaksi'); toast('Data diekspor!','s'); }); }
function clearAllTx(){
  confirm2({title:'Hapus SEMUA Transaksi',msg:'PERINGATAN: Semua transaksi di cloud akan dihapus permanen!',okTxt:'Hapus Semua',okCls:'red',onOk:function(){
    fetch('https://sapnluvukptvkukfvmwg.supabase.co/rest/v1/transaksi',{method:'DELETE',headers:{'Content-Type':'application/json','apikey':'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhcG5sdXZ1a3B0dmt1a2Z2bXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM1NjYxMzMsImV4cCI6MjA4OTE0MjEzM30.juMoLD2cHo5IZ0pBmsKJ7oibqHndhycs1iAU-KcDrIA','Authorization':'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhcG5sdXZ1a3B0dmt1a2Z2bXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM1NjYxMzMsImV4cCI6MjA4OTE0MjEzM30.juMoLD2cHo5IZ0pBmsKJ7oibqHndhycs1iAU-KcDrIA'}})
    .then(function(){ toast('Semua transaksi dihapus dari cloud.','s'); });
  }});
}

// ======================================================
// GANTI PASSWORD
// ======================================================
function pgPass(){
  var S=AUTH.get();
  set(
    '<div style="max-width:480px;margin:0 auto">'+
    '<div class="card mb2"><div class="ct"><i class="fas fa-key"></i>Ganti Password Saya</div>'+
      '<div class="al-i mb2"><i class="fas fa-user"></i> Login sebagai: <strong>'+(S?S.un:'')+'</strong> | Role: <strong>'+(S?S.role:'')+'</strong></div>'+
      '<div class="fg"><label>Password Lama</label><div class="fiw"><i class="fas fa-lock ico"></i><input type="password" id="opw" class="fc" placeholder="Password saat ini"></div></div>'+
      '<div class="fg"><label>Password Baru</label><div class="fiw"><i class="fas fa-lock ico"></i><input type="password" id="npw" class="fc" placeholder="Min. 6 karakter"></div></div>'+
      '<div class="fg"><label>Konfirmasi Password Baru</label><div class="fiw"><i class="fas fa-lock ico"></i><input type="password" id="cpw" class="fc" placeholder="Ulangi password baru"></div></div>'+
      '<button class="btn btn-p wfull mt2" onclick="doChgPw()"><i class="fas fa-save"></i> Simpan Password Baru</button>'+
    '</div>'+
    (AUTH.isAdmin()?
    '<div class="card"><div class="ct"><i class="fas fa-users-cog"></i>Reset Password User Lain (Admin)</div>'+
      '<div class="frow"><div class="fg"><label>Pilih User</label><select id="adTgt" class="fc">'+AUTH.getAll().filter(function(u){return u.id!==S.id;}).map(function(u){return '<option value="'+u.id+'">'+u.un+' ('+u.role+')</option>';}).join('')+'</select></div>'+
      '<div class="fg"><label>Password Baru</label><input type="password" id="adPw" class="fc" placeholder="Password baru"></div></div>'+
      '<button class="btn btn-o" onclick="adminReset()"><i class="fas fa-key"></i> Reset Password User</button>'+
    '</div>':'')
  );
}
function doChgPw(){
  var S=AUTH.get(); var o=document.getElementById('opw').value, n=document.getElementById('npw').value, c=document.getElementById('cpw').value;
  if(!o||!n||!c){ toast('Semua field wajib diisi.','e'); return; }
  if(n.length<6){ toast('Password min 6 karakter.','e'); return; }
  if(n!==c){ toast('Konfirmasi password tidak cocok.','e'); return; }
  var r=AUTH.chgPw(S.id,o,n);
  if(!r.ok){ toast(r.msg,'e'); return; }
  toast('Password berhasil diubah! Login ulang.','s');
  setTimeout(function(){ AUTH.logout(); },2000);
}
function adminReset(){
  var uid=document.getElementById('adTgt').value, pw=document.getElementById('adPw').value;
  if(!pw||pw.length<6){ toast('Password min 6 karakter.','e'); return; }
  AUTH.upd(uid,{pw:pw}); toast('Password user direset.','s'); document.getElementById('adPw').value='';
}
