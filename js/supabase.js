/* ===== SUPABASE.JS - Database Cloud Realtime ===== */
var SUPA_URL = 'https://sapnluvukptvkukfvmwg.supabase.co';
var SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhcG5sdXZ1a3B0dmt1a2Z2bXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM1NjYxMzMsImV4cCI6MjA4OTE0MjEzM30.juMoLD2cHo5IZ0pBmsKJ7oibqHndhycs1iAU-KcDrIA';
var SHEET_URL = 'https://script.google.com/macros/s/AKfycbzrmONwm8GOHqYMQ0pz7OZ8A5SvJGGas8meZxGEIspI8vZnbK4PHkSjff_DYYavdDmZVQ/exec';

var SB = (function() {
  function headers() {
    return {
      'Content-Type': 'application/json',
      'apikey': SUPA_KEY,
      'Authorization': 'Bearer ' + SUPA_KEY,
      'Prefer': 'return=representation'
    };
  }

  async function query(table, params) {
    params = params || '';
    try {
      var res = await fetch(SUPA_URL + '/rest/v1/' + table + params, { headers: headers() });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch(e) { console.error('SB query error:', e); return null; }
  }

  async function insert(table, data) {
    try {
      var res = await fetch(SUPA_URL + '/rest/v1/' + table, {
        method: 'POST', headers: headers(), body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch(e) { console.error('SB insert error:', e); return null; }
  }

  async function update(table, id, data) {
    try {
      var res = await fetch(SUPA_URL + '/rest/v1/' + table + '?id=eq.' + id, {
        method: 'PATCH', headers: headers(), body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch(e) { console.error('SB update error:', e); return null; }
  }

  async function remove(table, id) {
    try {
      var res = await fetch(SUPA_URL + '/rest/v1/' + table + '?id=eq.' + id, {
        method: 'DELETE', headers: headers()
      });
      return res.ok;
    } catch(e) { console.error('SB delete error:', e); return false; }
  }

  // ---- TRANSAKSI ----
  async function getTx(filters) {
    filters = filters || {};
    var q = '?order=created_at.desc&limit=500';
    if (filters.type)  q += '&type=eq.'  + filters.type;
    if (filters.cur)   q += '&cur=eq.'   + filters.cur;
    if (filters.start) q += '&date=gte.' + filters.start;
    if (filters.end)   q += '&date=lte.' + filters.end;
    var data = await query('transaksi', q);
    if (!data) return [];
    if (filters.q) {
      var s = filters.q.toLowerCase();
      data = data.filter(function(t) {
        return (t.ket||'').toLowerCase().includes(s) || (t.kat||'').toLowerCase().includes(s);
      });
    }
    return data;
  }

  async function addTx(tx) {
    var id = 'tx' + Date.now() + '_' + Math.random().toString(36).substr(2,4);
    var row = {
      id: id, type: tx.type, date: tx.date,
      amt: parseFloat(tx.amt) || 0,
      kat: tx.kat || 'Umum', ket: tx.ket || '',
      note: tx.note || '', rekid: tx.rekId || '',
      cur: tx.cur || 'IDR', src: tx.src || 'manual',
      synced: false,
      created_at: new Date().toISOString()
    };
    var result = await insert('transaksi', row);
    // Kirim ke Google Sheets juga
    try {
      var reks = await getRek();
      var rek = reks.find(function(r) { return r.id === tx.rekId; });
      await fetch(SHEET_URL, {
        method: 'POST',
        body: JSON.stringify({
          tanggal: tx.date, tipe: tx.type, jumlah: tx.amt,
          keterangan: tx.ket || '', kategori: tx.kat || '',
          rekening: rek ? rek.nama : '',
          mata_uang: tx.cur || 'IDR'
        })
      });
      if (result && result[0]) await update('transaksi', id, { synced: true });
    } catch(e) {}
    // Tambah notif
    await addNotif({ type: tx.type, ket: tx.ket, amt: tx.amt, cur: tx.cur });
    return result ? result[0] : row;
  }

  async function updTx(id, data) {
    data.updated_at = new Date().toISOString();
    return await update('transaksi', id, data);
  }

  async function delTx(id) {
    return await remove('transaksi', id);
  }

  async function getSummary(cur) {
    cur = cur || 'IDR';
    var all = await getTx({ cur: cur });
    var today = new Date().toISOString().split('T')[0];
    var mo = today.substring(0,7), yr = today.substring(0,4);
    function sm(list, type) {
      return list.filter(function(t) { return t.type === type; })
                 .reduce(function(s,t) { return s + (parseFloat(t.amt)||0); }, 0);
    }
    var td = all.filter(function(t) { return t.date === today; });
    var ml = all.filter(function(t) { return t.date && t.date.startsWith(mo); });
    var yl = all.filter(function(t) { return t.date && t.date.startsWith(yr); });
    return {
      today: { inc: sm(td,'income'), exp: sm(td,'expense'), bia: sm(td,'biaya') },
      month: { inc: sm(ml,'income'), exp: sm(ml,'expense'), bia: sm(ml,'biaya') },
      year:  { inc: sm(yl,'income'), exp: sm(yl,'expense'), bia: sm(yl,'biaya') },
      all:   { inc: sm(all,'income'), exp: sm(all,'expense'), bia: sm(all,'biaya') },
      raw:   all
    };
  }

  async function getChart(cur) {
    cur = cur || 'IDR';
    var all = await getTx({ cur: cur });
    var result = [];
    var now = new Date();
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var m = d.toISOString().substring(0,7);
      var l = all.filter(function(t) { return t.date && t.date.startsWith(m); });
      function sm2(list, type) { return list.filter(function(t){return t.type===type;}).reduce(function(s,t){return s+(parseFloat(t.amt)||0);},0); }
      result.push({ label: m, inc: sm2(l,'income'), exp: sm2(l,'expense'), bia: sm2(l,'biaya') });
    }
    return result;
  }

  // ---- REKENING ----
  async function getRek() {
    var data = await query('rekening', '?order=created_at.asc');
    if (!data) return [];
    // Hitung saldo masing-masing rekening
    var allTx = await getTx();
    return data.map(function(r) {
      var txs = allTx.filter(function(t) { return t.rekid === r.id; });
      var inc = txs.filter(function(t){return t.type==='income';}).reduce(function(s,t){return s+(parseFloat(t.amt)||0);},0);
      var exp = txs.filter(function(t){return t.type==='expense';}).reduce(function(s,t){return s+(parseFloat(t.amt)||0);},0);
      var bia = txs.filter(function(t){return t.type==='biaya';}).reduce(function(s,t){return s+(parseFloat(t.amt)||0);},0);
      r._saldo = (parseFloat(r.saldo_awal)||0) + inc - exp - bia;
      return r;
    });
  }

  async function addRek(d) {
    var row = {
      id: 'r' + Date.now(), nama: d.nama, no: d.no||'',
      cur: d.cur||'IDR', saldo_awal: parseFloat(d.saldoAwal)||0,
      owner: d.owner||'', created_at: new Date().toISOString()
    };
    var res = await insert('rekening', row);
    return res ? res[0] : row;
  }

  async function updRek(id, d) {
    var data = {};
    if (d.nama !== undefined) data.nama = d.nama;
    if (d.no !== undefined) data.no = d.no;
    if (d.cur !== undefined) data.cur = d.cur;
    if (d.saldoAwal !== undefined) data.saldo_awal = parseFloat(d.saldoAwal)||0;
    if (d.owner !== undefined) data.owner = d.owner;
    return await update('rekening', id, data);
  }

  async function delRek(id) { return await remove('rekening', id); }

  // ---- NOTIFIKASI ----
  async function getNotif() {
    var data = await query('notifikasi', '?order=time.desc&limit=50');
    return data || [];
  }

  async function addNotif(tx) {
    var row = {
      id: 'n' + Date.now(),
      type: tx.type,
      title: tx.type==='income'?'Pemasukan Baru':tx.type==='expense'?'Pengeluaran Baru':'Biaya Baru',
      msg: (tx.ket||'Transaksi') + ' — ' + fmt(tx.amt, tx.cur),
      time: new Date().toISOString(), read: false
    };
    await insert('notifikasi', row);
  }

  async function delNotif(id) { return await remove('notifikasi', id); }
  async function clearNotif() {
    try {
      await fetch(SUPA_URL + '/rest/v1/notifikasi', { method: 'DELETE', headers: headers() });
    } catch(e) {}
  }
  async function markRead() {
    try {
      await fetch(SUPA_URL + '/rest/v1/notifikasi?read=eq.false', {
        method: 'PATCH', headers: headers(), body: JSON.stringify({ read: true })
      });
    } catch(e) {}
  }

  // ---- FORMAT ----
  function fmt(v, cur) {
    var n = parseFloat(v) || 0;
    cur = cur || 'IDR';
    if (cur === 'IDR') return 'Rp ' + n.toLocaleString('id-ID');
    if (cur === 'THB') return '฿ ' + n.toLocaleString('th-TH');
    if (cur === 'KHR') return '៛ ' + n.toLocaleString('km-KH');
    return n.toLocaleString();
  }

  // ---- EXPORT ----
  function toExcel(data, name) {
    name = name || 'transaksi';
    var ws = XLSX.utils.json_to_sheet(data.map(function(t) {
      return { Tanggal: t.date, Tipe: t.type, Jumlah: t.amt, Keterangan: t.ket, Kategori: t.kat, Mata_Uang: t.cur };
    }));
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.writeFile(wb, name + '.xlsx');
  }

  function toPDF(data) {
    var w = window.open('', '_blank');
    var inc = data.filter(function(t){return t.type==='income';}).reduce(function(s,t){return s+parseFloat(t.amt||0);},0);
    var exp = data.filter(function(t){return t.type==='expense';}).reduce(function(s,t){return s+parseFloat(t.amt||0);},0);
    var bia = data.filter(function(t){return t.type==='biaya';}).reduce(function(s,t){return s+parseFloat(t.amt||0);},0);
    var rows = data.map(function(t) {
      return '<tr><td>'+t.date+'</td><td class="'+t.type+'">'+t.type+'</td><td>'+(t.ket||'—')+'</td><td>'+(t.kat||'—')+'</td><td style="text-align:right">'+fmt(t.amt,t.cur)+'</td><td>'+t.cur+'</td></tr>';
    }).join('');
    w.document.write('<!DOCTYPE html><html><head><title>Laporan AL JUNIOR</title><style>body{font-family:Arial,sans-serif;font-size:12px;padding:20px}h1{color:#4f8ef7}table{width:100%;border-collapse:collapse;margin-top:12px}th{background:#1e2f4d;color:#fff;padding:7px 9px;text-align:left}td{padding:6px 9px;border-bottom:1px solid #ddd}tr:nth-child(even){background:#f8f9fa}.income{color:green;font-weight:700}.expense{color:red;font-weight:700}.biaya{color:orange;font-weight:700}.sum{display:flex;gap:10px;margin:10px 0}.sb{flex:1;padding:10px;border-radius:6px;text-align:center}@media print{button{display:none}}</style></head><body>');
    w.document.write('<h1>DATA KEUANGAN AL JUNIOR</h1><p style="color:#888">Dicetak: '+new Date().toLocaleString('id-ID')+'</p>');
    w.document.write('<div class="sum"><div class="sb" style="background:#e8fff5;border:1px solid #10d98a"><b style="color:green">'+fmt(inc)+'</b><br><small>Pemasukan</small></div><div class="sb" style="background:#fff0f2;border:1px solid #f2445a"><b style="color:red">'+fmt(exp)+'</b><br><small>Pengeluaran</small></div><div class="sb" style="background:#fffbeb;border:1px solid #fbbf24"><b style="color:orange">'+fmt(bia)+'</b><br><small>Biaya</small></div><div class="sb" style="background:#eef2ff;border:1px solid #4f8ef7"><b style="color:#4f8ef7">'+fmt(inc-exp-bia)+'</b><br><small>Saldo Bersih</small></div></div>');
    w.document.write('<table><thead><tr><th>Tanggal</th><th>Tipe</th><th>Keterangan</th><th>Kategori</th><th>Jumlah</th><th>Mata Uang</th></tr></thead><tbody>'+rows+'</tbody></table>');
    w.document.write('<button onclick="window.print()" style="margin-top:14px;padding:8px 18px;background:#4f8ef7;color:#fff;border:none;border-radius:8px;cursor:pointer">🖨️ Cetak / Simpan PDF</button></body></html>');
    w.document.close();
  }

  // ---- GENERATE RANDOM ----
  async function genRandom(n, cur) {
    n = n || 30; cur = cur || 'IDR';
    var cats = ['Gaji','Bonus','Penjualan','Operasional','Transportasi','Makan','Listrik','Internet','Transfer','Pajak'];
    var types = ['income','income','expense','expense','biaya'];
    var reks = await getRek();
    for (var i = 0; i < n; i++) {
      var type = types[Math.floor(Math.random()*types.length)];
      var d = new Date(); d.setDate(d.getDate() - Math.floor(Math.random()*90));
      var rek = reks[Math.floor(Math.random()*Math.max(reks.length,1))];
      await addTx({
        type: type, date: d.toISOString().split('T')[0],
        amt: Math.round(Math.random()*(cur==='IDR'?5000000:30000)/1000)*1000,
        ket: cats[Math.floor(Math.random()*cats.length)]+' '+(i+1),
        kat: cats[Math.floor(Math.random()*cats.length)],
        rekId: rek ? rek.id : '', cur: cur, src: 'gen'
      });
    }
  }

  // Test koneksi
  async function testConn() {
    try {
      var res = await fetch(SUPA_URL + '/rest/v1/transaksi?limit=1', { headers: headers() });
      return res.ok;
    } catch(e) { return false; }
  }

  return { getTx, addTx, updTx, delTx, getSummary, getChart, getRek, addRek, updRek, delRek, getNotif, delNotif, clearNotif, markRead, fmt, toExcel, toPDF, genRandom, testConn };
})();
