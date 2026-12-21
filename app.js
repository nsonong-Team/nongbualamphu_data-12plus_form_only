/* เว็บแจ้งยอดขายแบบง่าย: ถามทีละข้อ แล้วบันทึกลงชีต reports ของระบบ 12Plus+ ตัวเดิม
 * ลิงก์จาก QR ประจำกลุ่ม: index.html?g=<รหัสกลุ่ม เช่น E0001>
 */
(function () {
  'use strict';

  var GAS_URL = 'https://script.google.com/macros/s/AKfycbxjRr8tBoEA1FoNot--w6RJvjOyU5ZKQdW0nRDQP8EnX6He7s7EkZg2m90udo8ArDeO/exec';
  var CACHE_KEY = 'nbl-easy-cache-v1';
  var ME_KEY = 'nbl-easy-me-v1';         // กลุ่มและชื่อผู้แจ้งที่ใช้ล่าสุดในเครื่องนี้
  var MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var MONTHS_S = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var DISTRICTS = ['เมืองหนองบัวลำภู', 'นากลาง', 'นาวัง', 'โนนสัง', 'ศรีบุญเรือง', 'สุวรรณคูหา'];
  var UNITS_BY_PRODUCT = {
    P01: ['กิโลกรัม', 'ถุง', 'ตัน'], P02: ['กิโลกรัม', 'ตัน', 'ขวด', 'ลิตร'], P03: ['ตัว', 'โด๊ส'], P04: ['ตัว', 'กิโลกรัม', 'แพ็ค'],
    P05: ['ตัว', 'กิโลกรัม', 'ฟอง'], P06: ['กิโลกรัม', 'แพ็ค', 'ตัว'], P07: ['กิโลกรัม', 'ก้อน', 'แพ็ค'], P08: ['กิโลกรัม', 'กล่อง', 'ต้น'],
    P09: ['กิโลกรัม', 'หวี', 'แพ็ค', 'หน่อ'], P10: ['ผืน', 'ชิ้น', 'ตัว'], P11: ['ต้น', 'กระถาง', 'ชิ้น'], P12: ['กิโลกรัม', 'ถุง', 'แก้ว'],
    P13: ['ชิ้น', 'ใบ', 'ผืน'], P14: ['ผืน', 'ชิ้น', 'ตัว'],
  };
  var MORE_UNITS = ['กิโลกรัม', 'ตัน', 'ถุง', 'ชิ้น', 'ตัว', 'ผืน', 'ขวด', 'กล่อง', 'แพ็ค', 'ต้น', 'ลิตร', 'ใบ'];

  // ตัวเลือกช่องทางขาย ต้องตรงกับระบบหลัก (src/lib/enterprise.js) และ EASY_CHANNELS ใน apps-script/Code.gs
  var ONLINE = ['Facebook', 'LINE / LINE OA', 'TikTok / TikTok Shop', 'Shopee', 'Lazada', 'เว็บไซต์ของกลุ่ม'];
  var OFFLINE = ['หน้าร้านของกลุ่ม/ผู้ประกอบการ', 'ตลาดชุมชน / ตลาดท้องถิ่น', 'ร้านค้าปลีก / ร้านค้าส่ง', 'ศูนย์จำหน่ายสินค้า OTOP',
    'งานแสดงสินค้า / งานประจำจังหวัด', 'ห้างสรรพสินค้า / ซูเปอร์มาร์เก็ต', 'จำหน่ายผ่านตัวแทน'];

  var app = document.getElementById('app');
  var now = new Date();
  var THIS_YEAR = now.getFullYear() + 543, THIS_MONTH = now.getMonth() + 1;

  var D = null;          // ข้อมูลจากชีต {products, enterprises, items, reports}
  var S = blankState();  // คำตอบของผู้ใช้
  var stack = [];        // ขั้นตอนที่ผ่านมา (สำหรับปุ่มย้อนกลับ)
  var screen = 'loading';
  var sending = false;
  var mine = [], mineGroups = [];   // รายการที่ส่งจากหน้านี้

  function blankState() {
    var me = readMe();
    var prev = THIS_MONTH === 1 ? { y: THIS_YEAR - 1, m: 12 } : { y: THIS_YEAR, m: THIS_MONTH - 1 };
    return {
      gid: '', fromQR: false, pid: '', newGroup: null,
      year: prev.y, month: prev.m, monthChosen: false, item: '', itemOther: false,
      qty: '', unit: '', money: '', forecast: '', noteTags: [], noteText: '', phone: '', channels: [], needPhone: false, needChannels: false, askedFor: '', reporter: me.reporter || '', back: '', error: '',
    };
  }

  /* ---------- เครื่องมือเล็ก ๆ ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return n === '' || n == null || isNaN(+n) ? '' : (+n).toLocaleString('th-TH', { maximumFractionDigits: 2 }); }
  function cleanNum(v) { return String(v).replace(/[,\s]/g, '').replace(/[๐-๙]/g, function (d) { return '๐๑๒๓๔๕๖๗๘๙'.indexOf(d); }); }
  function readMe() { try { return JSON.parse(localStorage.getItem(ME_KEY)) || {}; } catch (e) { return {}; } }
  function saveMe(o) { try { localStorage.setItem(ME_KEY, JSON.stringify(o)); } catch (e) { /* ignore */ } }
  function imgOf(pid) { var n = String(pid || '').replace(/\D/g, ''); return n ? 'img/p' + ('0' + +n).slice(-2) + '.webp' : ''; }
  function product(pid) { return (D.products || []).filter(function (p) { return p.id === pid; })[0]; }
  function group(gid) { return (D.enterprises || []).filter(function (e) { return e.id === gid; })[0]; }
  function groupName() { return S.newGroup ? S.newGroup.name : (group(S.gid) || {}).name || ''; }
  function groupDistrict() { return S.newGroup ? S.newGroup.district : (group(S.gid) || {}).district || ''; }
  function monthLabel() { return 'เดือน' + MONTHS[S.month - 1] + ' ' + S.year; }

  // แยกรายการด้วยจุลภาค แต่ไม่ตัดข้อความในวงเล็บ
  function splitItems(s) {
    var out = [], cur = '', depth = 0;
    String(s || '').split('').forEach(function (ch) {
      if (ch === '(') depth++;
      if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
    });
    out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function uniq(a) { var seen = {}; return a.filter(function (x) { var k = x.trim(); if (!k || seen[k]) return false; seen[k] = 1; return true; }); }

  function itemOptions() {
    var g = group(S.gid) || {};
    var own = (D.items || []).filter(function (it) { return it.enterprise_id === S.gid; }).map(function (it) { return it.name; });
    var past = (D.reports || []).filter(function (r) { return r.enterprise_id === S.gid; }).map(function (r) { return r.item; });
    return uniq([].concat(past, own, splitItems(g.processed_products), splitItems((product(S.pid) || {}).items)));
  }
  function unitOptions() {
    var past = (D.reports || []).filter(function (r) { return r.enterprise_id === S.gid && r.unit; }).map(function (r) { return r.unit; }).reverse();
    return uniq([].concat(past, UNITS_BY_PRODUCT[S.pid] || [], MORE_UNITS)).slice(0, 8);
  }
  function existingReport() {
    if (!S.gid) return null;
    return (D.reports || []).filter(function (r) {
      return r.enterprise_id === S.gid && r.period === 'monthly' && String(r.year) === String(S.year)
        && String(r.month) === String(S.month) && (r.item || '').trim() === S.item.trim();
    })[0] || null;
  }

  /* ---------- ข้อมูลกลุ่มที่ยังว่าง (ถามเฉพาะกลุ่มที่ยังไม่มี) ---------- */
  // ตัดสินครั้งเดียวตอนเลือกกลุ่ม ข้อมูลที่โหลดใหม่ระหว่างกรอกจะไม่ทำให้จำนวนข้อเปลี่ยนกลางทาง
  function askGroupInfo() {
    var key = S.gid || 'new';
    if (S.askedFor === key) return;
    var g = group(S.gid) || {};
    var filled = function (k) { return String(g[k] || '').trim() !== ''; };
    S.askedFor = key;
    S.needPhone = !filled('phone');
    S.needChannels = !['online_channels', 'offline_channels', 'online_channel', 'online_link', 'sales_place'].some(filled);
    S.phone = ''; S.channels = [];
  }
  function pickedChannels(list) { return list.filter(function (c) { return S.channels.indexOf(c) >= 0; }).join(' | '); }
  function groupInfo() {
    var o = {};
    if (S.needPhone && S.phone) o.phone = S.phone;
    if (S.needChannels && pickedChannels(ONLINE)) o.online_channels = pickedChannels(ONLINE);
    if (S.needChannels && pickedChannels(OFFLINE)) o.offline_channels = pickedChannels(OFFLINE);
    return o;
  }

  /* ---------- ข้อมูล ---------- */
  function loadCache() { try { var c = JSON.parse(localStorage.getItem(CACHE_KEY)); return c && c.data; } catch (e) { return null; } }
  function storeCache(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: { products: data.products, enterprises: data.enterprises, items: data.items, reports: data.reports } })); } catch (e) { /* ignore */ }
  }
  function fetchAll() {
    return fetch(GAS_URL).then(function (r) { return r.json(); }).then(function (b) {
      if (!b.ok) throw new Error(b.error || 'โหลดข้อมูลไม่สำเร็จ');
      storeCache(b.data);
      return b.data;
    });
  }
  function post(payload) {
    // text/plain ไม่ต้องผ่าน CORS preflight ซึ่ง Apps Script ตอบไม่ได้
    return fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ via: 'easy' }, payload)) })
      .then(function (r) { return r.json(); })
      .then(function (b) { if (!b.ok) throw new Error(b.error || 'บันทึกไม่สำเร็จ'); return b; });
  }

  /* ---------- การเดินหน้า/ย้อนกลับ ---------- */
  function go(next, replace) {
    S.error = '';
    if (!replace && screen !== 'loading') stack.push(screen);
    screen = next;
    try { history[replace ? 'replaceState' : 'pushState']({ s: next, d: stack.length }, ''); } catch (e) { /* ignore */ }
    draw(true);
  }
  function back() { if (stack.length) history.back(); }
  window.addEventListener('popstate', function () {
    if (!stack.length) return;
    S.error = '';
    screen = stack.pop();
    draw(true);
  });
  // หลังแก้ข้อมูลจากหน้าตรวจทาน กลับไปหน้าตรวจทานเลย
  function nextFrom(cur) {
    if (S.back === 'review' && cur !== 'review') { S.back = ''; return 'review'; }
    var on = steps();
    return STEPS.slice(STEPS.indexOf(cur) + 1).filter(function (s) { return on.indexOf(s) >= 0; })[0];
  }

  /* ---------- หน้าจอ ---------- */
  var STEPS = ['month', 'item', 'qty', 'money', 'forecast', 'note', 'channels', 'name', 'phone', 'review'];
  function steps() { return STEPS.filter(function (s) { return (s !== 'channels' || S.needChannels) && (s !== 'phone' || S.needPhone); }); }
  var NOTE_TAGS = ['ผลผลิตน้อยลง (ฝน แล้ง โรค)', 'ขายไม่ออก / ขาดช่องทางการจำหน่าย', 'ราคาตก', 'ต้นทุนการผลิตสูง', 'อยากให้เจ้าหน้าที่ติดต่อกลับ'];
  /** คำอธิบายสั้น ๆ ว่าข้อนี้ตอบอย่างไร */
  function tip(t) { return '<p class="tip"><b>วิธีตอบ</b>' + t + '</p>'; }
  function nextMonthLabel() { var m = S.month % 12 + 1, y = S.month === 12 ? S.year + 1 : S.year; return 'เดือน' + MONTHS[m - 1] + ' ' + y; }
  function noteValue() { return S.noteTags.concat(S.noteText.trim() ? [S.noteText.trim()] : []).join(' · '); }
  function progress() {
    var on = steps(), i = on.indexOf(screen);
    if (i < 0) return '';
    return '<div class="progress"><span>ข้อ ' + (i + 1) + ' จาก ' + on.length + '</span><span class="bar"><i style="width:' + Math.round((i + 1) / on.length * 100) + '%"></i></span></div>';
  }
  function whoCard() {
    if (!S.gid && !S.newGroup) return '';
    return '<div class="who"><img src="' + imgOf(S.pid) + '" alt=""><div><b>' + esc(groupName()) + '</b><span>' + esc((product(S.pid) || {}).name || '') + (groupDistrict() ? ' · อ.' + esc(groupDistrict()) : '') + '</span></div></div>';
  }
  function bar(mainLabel, opts) {
    opts = opts || {};
    return '<div class="actions"><div class="actions-in">'
      + (stack.length && !opts.noBack ? '<button type="button" class="btn back" data-act="back">‹ กลับ</button>' : '')
      + '<button type="' + (opts.submit ? 'submit' : 'button') + '" class="btn btn-main" data-act="next"' + (opts.disabled ? ' disabled' : '') + '>' + mainLabel + '</button>'
      + '</div></div>';
  }
  function errBox() { return S.error ? '<p class="err" role="alert">' + esc(S.error) + '</p>' : ''; }

  var V = {};

  V.hello = function () {
    var g = group(S.gid), p = product(S.pid) || {};
    return '<section class="hello"><img src="' + imgOf(S.pid) + '" alt="' + esc(p.name) + '">'
      + '<h1>' + esc(g.name) + '</h1><p>' + esc(p.name || '') + (g.district ? ' · อำเภอ' + esc(g.district) : '') + '</p>'
      + '<button type="button" class="btn btn-main" data-act="start">ใช่ เริ่มแจ้งยอดขาย</button>'
      + '<button type="button" class="btn btn-quiet" data-act="notme">ไม่ใช่กลุ่มนี้</button></section>';
  };

  V.home = function () {
    var me = readMe(), g = me.gid && group(me.gid);
    var resume = g ? '<h1 class="q">แจ้งยอดขาย</h1><p class="lead">ครั้งก่อนท่านแจ้งให้กลุ่มนี้</p><button type="button" class="btn btn-main" data-act="resume">' + esc(g.name) + '</button>'
      + '<h2 class="q2">ถ้าเป็นกลุ่มอื่น แตะที่รูปสินค้า</h2>' : '<h1 class="q">กลุ่มของท่านผลิตสินค้าอะไร</h1><p class="lead">แตะที่รูปสินค้า</p>';
    var tiles = (D.products || []).map(function (p) {
      var n = (D.enterprises || []).filter(function (e) { return e.product_id === p.id; }).length;
      return '<button type="button" class="tile" data-pid="' + esc(p.id) + '"><img src="' + imgOf(p.id) + '" alt="" loading="lazy">' + esc(p.name) + (n ? '<span class="n">' + n + ' กลุ่ม</span>' : '') + '</button>';
    }).join('');
    return resume + '<div class="tiles">' + tiles + '</div>';
  };

  V.group = function () {
    var p = product(S.pid) || {};
    var list = (D.enterprises || []).filter(function (e) { return e.product_id === S.pid; })
      .sort(function (a, b) { return (a.district || '').localeCompare(b.district || '', 'th') || a.name.localeCompare(b.name, 'th'); });
    var opts = list.map(function (e) {
      return '<button type="button" class="opt" data-gid="' + esc(e.id) + '"><span>' + esc(e.name) + (e.district ? '<small>อำเภอ' + esc(e.district) + '</small>' : '') + '</span></button>';
    }).join('');
    return '<div class="who"><img src="' + imgOf(S.pid) + '" alt=""><div><b>' + esc(p.name) + '</b><span>เลือกชื่อกลุ่มของท่าน</span></div></div>'
      + '<h1 class="q">ท่านอยู่กลุ่มไหน</h1><p class="lead">' + (list.length ? 'แตะที่ชื่อกลุ่ม' : 'ยังไม่มีรายชื่อกลุ่มของสินค้านี้') + '</p>'
      + '<div class="list">' + opts + '<button type="button" class="opt add" data-act="newgroup">+ ไม่มีชื่อกลุ่มของฉัน</button></div>'
      + '<div class="actions"><div class="actions-in"><button type="button" class="btn" data-act="back">‹ เปลี่ยนสินค้า</button></div></div>';
  };

  V.newgroup = function () {
    var ng = S.newGroup || { name: '', district: '' };
    var chips = DISTRICTS.map(function (d) { return '<button type="button" class="chip" data-district="' + esc(d) + '" aria-pressed="' + (ng.district === d) + '">' + esc(d) + '</button>'; }).join('');
    return '<form data-form="newgroup"><h1 class="q">ชื่อกลุ่มของท่าน</h1><p class="lead">พิมพ์ชื่อกลุ่มหรือชื่อร้าน แล้วเลือกอำเภอ</p>'
      + '<label class="lbl" for="ng">ชื่อกลุ่ม / ชื่อร้าน</label><input id="ng" class="field" name="name" value="' + esc(ng.name) + '" autocomplete="organization" placeholder="เช่น วิสาหกิจชุมชนบ้าน…">'
      + '<label class="lbl">อำเภอ</label><div class="chips">' + chips + '</div>' + errBox() + bar('ถัดไป', { submit: true }) + '</form>';
  };

  V.month = function () {
    var last = THIS_MONTH === 1 ? { y: THIS_YEAR - 1, m: 12 } : { y: THIS_YEAR, m: THIS_MONTH - 1 };
    function opt(y, m, top) {
      var on = S.monthChosen && S.year === y && S.month === m;
      return '<button type="button" class="opt" data-ym="' + y + '-' + m + '" aria-pressed="' + on + '"><span class="dot"></span><span>' + top + '<small>' + MONTHS[m - 1] + ' ' + y + '</small></span></button>';
    }
    var grid = '';
    if (S.showAllMonths) {
      var ys = [THIS_YEAR, THIS_YEAR - 1];
      grid = '<div class="chips years">' + ys.map(function (y) { return '<button type="button" class="chip" data-year="' + y + '" aria-pressed="' + (S.pickYear === y) + '">ปี ' + y + '</button>'; }).join('') + '</div>'
        + '<div class="months">' + MONTHS.map(function (m, i) {
          var future = S.pickYear === THIS_YEAR && i + 1 > THIS_MONTH;
          var on = S.monthChosen && S.year === S.pickYear && S.month === i + 1;
          return '<button type="button" class="chip" data-ym="' + S.pickYear + '-' + (i + 1) + '" aria-pressed="' + on + '"' + (future ? ' disabled style="opacity:.35"' : '') + '>' + MONTHS_S[i] + '</button>';
        }).join('') + '</div>';
    }
    return progress() + whoCard() + '<h1 class="q">แจ้งยอดขายของเดือนไหน</h1>' + tip('แตะเลือกเดือนที่จะแจ้ง ปกติแจ้งต้นเดือน เป็นยอดขายทั้งเดือนของ "เดือนที่แล้ว" ถ้าจะแจ้งเดือนเก่ากว่านั้น แตะ "เดือนอื่น"') + '<div class="list">'
      + opt(last.y, last.m, 'เดือนที่แล้ว') + opt(THIS_YEAR, THIS_MONTH, 'เดือนนี้')
      + (S.showAllMonths ? '' : '<button type="button" class="opt add" data-act="allmonths">เดือนอื่น</button>') + '</div>' + grid
      + errBox() + bar('ถัดไป');
  };

  V.item = function () {
    var opts = itemOptions();
    var chosenInList = opts.indexOf(S.item) >= 0;
    var html = opts.map(function (it) {
      return '<button type="button" class="opt" data-item="' + esc(it) + '" aria-pressed="' + (S.item === it && !S.itemOther) + '"><span class="dot"></span><span>' + esc(it) + '</span></button>';
    }).join('');
    var other = S.itemOther || (S.item && !chosenInList);
    return progress() + whoCard() + '<h1 class="q">ขายสินค้าอะไร</h1>' + tip('แตะเลือกสินค้า 1 อย่าง ถ้าขายหลายอย่าง ให้แจ้งทีละอย่าง ส่งเสร็จแล้วกด "แจ้งสินค้าอื่น" ได้เลย ถ้าไม่มีในรายการ แตะ "อย่างอื่น" แล้วพิมพ์ชื่อ')
      + '<div class="list">' + html + '<button type="button" class="opt add" data-act="itemother" aria-pressed="' + !!other + '"><span class="dot"></span><span>อย่างอื่น (พิมพ์เอง)</span></button></div>'
      + (other ? '<label class="lbl" for="itx">ชื่อสินค้า</label><input id="itx" class="field" value="' + esc(chosenInList ? '' : S.item) + '" data-bind="item" placeholder="พิมพ์ชื่อสินค้า">' : '')
      + errBox() + bar('ถัดไป');
  };

  V.qty = function () {
    var units = unitOptions();
    if (!S.unit) S.unit = units[0];
    if (units.indexOf(S.unit) < 0) units.push(S.unit);
    return progress() + whoCard() + '<h1 class="q">' + esc(monthLabel()) + '<br>ขาย' + esc(S.item || 'สินค้า') + 'ได้เท่าไร</h1>' + tip('พิมพ์ตัวเลขจำนวนที่ขายได้ทั้งเดือน แล้วแตะเลือกหน่วยด้านล่าง เช่น 120 แล้วแตะ "กิโลกรัม" ถ้าจำไม่ได้ แตะ "ไม่ทราบจำนวน"')
      + '<label class="lbl" for="qty">จำนวนที่ขายได้</label><input id="qty" class="field num" inputmode="decimal" autocomplete="off" value="' + esc(S.qty) + '" data-bind="qty" placeholder="0">'
      + '<p class="echo" data-echo="qty">' + echoQty() + '</p>'
      + '<label class="lbl unitlbl">หน่วย</label><div class="chips">' + units.map(function (u) { return '<button type="button" class="chip" data-unit="' + esc(u) + '" aria-pressed="' + (S.unit === u) + '">' + esc(u) + '</button>'; }).join('') + '</div>'
      + '<button type="button" class="btn btn-quiet" data-act="skipqty">ไม่ทราบจำนวน ข้ามข้อนี้</button>'
      + errBox() + bar('ถัดไป');
  };
  function echoQty() { return S.qty !== '' && !isNaN(+S.qty) ? '<b>' + fmt(S.qty) + '</b> ' + esc(S.unit) : ''; }

  V.money = function () {
    return progress() + whoCard() + '<h1 class="q">' + esc(monthLabel()) + '<br>ขายได้เงินรวมกี่บาท</h1>' + tip('พิมพ์เงินที่ได้จากการขายทั้งเดือน เป็นบาท ไม่ต้องใส่จุลภาค เช่น 25000 ถ้าไม่ทราบ แตะ "ไม่ทราบ" (ต้องตอบข้อจำนวน หรือข้อเงิน อย่างน้อย 1 ข้อ)')
      + '<label class="lbl" for="money">เงินที่ได้ทั้งหมด (บาท)</label><input id="money" class="field num" inputmode="decimal" autocomplete="off" value="' + esc(S.money) + '" data-bind="money" placeholder="0">'
      + '<p class="echo" data-echo="money">' + echoMoney() + '</p>'
      + '<button type="button" class="btn btn-quiet" data-act="skipmoney">ไม่ทราบ ข้ามข้อนี้</button>'
      + errBox() + bar('ถัดไป');
  };
  function echoMoney() { return S.money !== '' && !isNaN(+S.money) ? '<b>' + fmt(S.money) + '</b> บาท' : ''; }

  V.forecast = function () {
    var called = 'เดือนถัดไป (' + MONTHS[S.month % 12] + ')'; // บอกชื่อเดือนคู่กัน เผื่อจำไม่ได้ว่าถัดไปคือเดือนอะไร
    return progress() + whoCard() + '<h1 class="q">คาดการณ์เดือนถัดไป<br>' + esc(nextMonthLabel()) + ' จะขาย' + esc(S.item || 'สินค้า') + 'ได้เท่าไร</h1>'
      + tip('ข้อนี้<strong>ไม่ใช่ยอดที่ขายไปแล้ว</strong> ให้ลองคาดว่า' + called + ' จะขายได้ประมาณเท่าไร ตอบคร่าว ๆ ได้ ถ้าไม่ทราบ กด "ไม่ทราบ ข้ามข้อนี้" ได้เลย')
      + '<label class="lbl" for="fc">จำนวนที่คาดว่า' + called + ' จะขายได้ (' + esc(S.unit || 'หน่วย') + ')</label><input id="fc" class="field num" inputmode="decimal" autocomplete="off" value="' + esc(S.forecast) + '" data-bind="forecast" placeholder="0">'
      + '<p class="echo" data-echo="forecast">' + echoForecast() + '</p>'
      + '<button type="button" class="btn btn-quiet" data-act="skipforecast">ไม่ทราบ ข้ามข้อนี้</button>'
      + errBox() + bar('ถัดไป');
  };
  function echoForecast() { return S.forecast !== '' && !isNaN(+S.forecast) ? '<b>' + fmt(S.forecast) + '</b> ' + esc(S.unit) : ''; }

  V.note = function () {
    return progress() + whoCard() + '<h1 class="q">มีอะไรอยากบอกเจ้าหน้าที่ไหม</h1>'
      + tip('ข้อนี้ไว้แจ้งปัญหาหรือเรื่องที่อยากให้เจ้าหน้าที่ช่วย ไม่บังคับตอบ แตะช่องสี่เหลี่ยมหน้าเรื่องที่ตรงกับกลุ่มของท่าน หรือพิมพ์เพิ่มเองด้านล่าง ถ้าไม่มี แตะ "ไม่มี ข้ามข้อนี้"')
      + '<p class="lead"><strong>เลือกได้หลายข้อ</strong></p>'
      + '<div class="list">' + NOTE_TAGS.map(function (t) {
        return '<button type="button" class="opt multi" data-tag="' + esc(t) + '" aria-pressed="' + (S.noteTags.indexOf(t) >= 0) + '"><span class="dot"></span><span>' + esc(t) + '</span></button>';
      }).join('') + '</div>'
      + '<label class="lbl" for="nt">เรื่องอื่น ๆ (พิมพ์เอง ไม่บังคับ)</label><textarea id="nt" class="field area" data-bind="noteText" rows="3" placeholder="เช่น เดือนนี้มีออเดอร์จากร้านในเมือง">' + esc(S.noteText) + '</textarea>'
      + '<button type="button" class="btn btn-quiet" data-act="skipnote">ไม่มี ข้ามข้อนี้</button>'
      + errBox() + bar('ถัดไป');
  };

  V.channels = function () {
    function list(title, options) {
      return '<h2 class="q2">' + title + '</h2><div class="list">' + options.map(function (c) {
        return '<button type="button" class="opt multi" data-channel="' + esc(c) + '" aria-pressed="' + (S.channels.indexOf(c) >= 0) + '"><span class="dot"></span><span>' + esc(c) + '</span></button>';
      }).join('') + '</div>';
    }
    return progress() + whoCard() + '<h1 class="q">กลุ่มของท่านขายสินค้าที่ไหนบ้าง</h1>'
      + tip('แตะช่องสี่เหลี่ยมหน้าร้าน ตลาด หรือช่องทางออนไลน์ที่กลุ่มของท่านใช้ขายสินค้า ถ้าไม่ทราบ แตะ "ไม่ทราบ ข้ามข้อนี้"')
      + '<p class="lead"><strong>เลือกได้หลายข้อ</strong></p>'
      + list('ขายที่ร้านหรือตลาด', OFFLINE) + list('ขายทางออนไลน์', ONLINE)
      + '<button type="button" class="btn btn-quiet" data-act="skipchannels">ไม่ทราบ ข้ามข้อนี้</button>'
      + errBox() + bar('ถัดไป');
  };

  V.phone = function () {
    return progress() + whoCard() + '<h1 class="q">เบอร์โทรติดต่อของกลุ่ม</h1>'
      + tip('พิมพ์เบอร์ที่เจ้าหน้าที่ติดต่อกลับได้ เบอร์นี้จะอยู่ในระบบข้อมูลของจังหวัด ซึ่งคนอื่นเปิดดูได้ ถ้าไม่ต้องการให้ แตะ "ไม่ให้เบอร์ ข้ามข้อนี้"')
      + '<label class="lbl" for="ph">เบอร์โทรศัพท์</label><input id="ph" class="field num" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(S.phone) + '" data-bind="phone" placeholder="08xxxxxxxx">'
      + '<button type="button" class="btn btn-quiet" data-act="skipphone">ไม่ให้เบอร์ ข้ามข้อนี้</button>'
      + errBox() + bar('ถัดไป');
  };

  V.name = function () {
    return progress() + '<form data-form="name"><h1 class="q">ชื่อผู้แจ้งข้อมูล</h1>' + tip('พิมพ์ชื่อ-นามสกุลของคนที่แจ้ง เจ้าหน้าที่จะได้ติดต่อกลับถูกคน มือถือเครื่องนี้จะจำชื่อไว้ ครั้งหน้าไม่ต้องพิมพ์ใหม่')
      + '<label class="lbl" for="nm">ชื่อ - นามสกุล</label><input id="nm" class="field" value="' + esc(S.reporter) + '" data-bind="reporter" autocomplete="name" placeholder="เช่น สมศรี ใจดี">'
      + errBox() + bar('ถัดไป', { submit: true }) + '</form>';
  };

  // เว็บนี้ทับได้เฉพาะรายงานที่ส่งจากเว็บนี้เอง รายงานที่เจ้าหน้าที่บันทึก/แก้แล้วจะถูกล็อก (ตรวจซ้ำที่ Apps Script)
  function staffLocked(old) { return !!old && old.source !== 'easy'; }
  var LOCKED_MSG = 'เจ้าหน้าที่บันทึกยอดขายเดือนนี้ไว้แล้ว แก้ผ่านเว็บนี้ไม่ได้ ถ้าตัวเลขไม่ถูกต้อง กรุณาติดต่อเจ้าหน้าที่';

  V.review = function () {
    var old = existingReport();
    var lockedOld = staffLocked(old);
    var price = S.qty !== '' && S.money !== '' && +S.qty > 0 ? +S.money / +S.qty : null;
    function row(k, v, step) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd><button type="button" class="fix" data-fix="' + step + '">แก้</button></div>'; }
    return progress() + '<h1 class="q">ตรวจดูอีกครั้ง</h1><p class="lead">ถูกต้องแล้วกด "ส่งข้อมูล"</p><dl class="review">'
      + '<div><dt>กลุ่ม</dt><dd>' + esc(groupName()) + '</dd></div>'
      + row('เดือน', esc(MONTHS[S.month - 1] + ' ' + S.year), 'month')
      + row('สินค้า', esc(S.item || '-'), 'item')
      + row('ขายได้', S.qty === '' ? 'ไม่ทราบ' : fmt(S.qty) + ' ' + esc(S.unit), 'qty')
      + row('ได้เงิน', S.money === '' ? 'ไม่ทราบ' : fmt(S.money) + ' บาท', 'money')
      + row('คาดการณ์ ' + MONTHS_S[S.month % 12], S.forecast === '' ? 'ไม่ทราบ' : fmt(S.forecast) + ' ' + esc(S.unit), 'forecast')
      + row('ถึงเจ้าหน้าที่', noteValue() ? esc(noteValue()) : 'ไม่มี', 'note')
      + (S.needChannels ? row('ช่องทางขาย', S.channels.length ? esc(S.channels.join(', ')) : 'ไม่ได้เลือก', 'channels') : '')
      + row('ผู้แจ้ง', esc(S.reporter), 'name')
      + (S.needPhone ? row('เบอร์โทร', S.phone ? esc(S.phone) : 'ไม่ให้', 'phone') : '')
      + '</dl>'
      + (price != null ? '<p class="note">เฉลี่ยราคา <b>' + fmt(Math.round(price * 100) / 100) + ' บาท</b> ต่อ' + esc(S.unit) + '</p>' : '')
      + (lockedOld ? '<p class="err">' + esc(monthLabel()) + ' · ' + esc(S.item) + '<br>' + LOCKED_MSG + '<br>หรือกด "แก้" ที่เดือนหรือสินค้าเพื่อแจ้งรายการอื่น</p>' : '')
      + (old && !lockedOld ? '<p class="note">' + esc(monthLabel()) + ' เคยแจ้ง' + esc(S.item) + 'ไว้แล้ว (' + (old.quantity ? fmt(old.quantity) + ' ' + esc(old.unit) : '') + (old.revenue ? ' ' + fmt(old.revenue) + ' บาท' : '') + ') ส่งครั้งนี้จะ<b>แทนที่ของเดิม</b></p>' : '')
      + errBox() + bar(lockedOld ? 'ส่งไม่ได้' : sending ? 'กำลังส่ง…' : 'ส่งข้อมูล', { disabled: sending || lockedOld });
  };

  V.done = function () {
    return '<section class="done"><div class="tick" aria-hidden="true"></div><h1>ส่งเรียบร้อยแล้ว</h1>'
      + '<p>ขอบคุณครับ<br>ยอดขาย' + esc(S.item) + ' ' + esc(monthLabel()) + '<br>ของ' + esc(groupName()) + '</p>'
      + '<button type="button" class="btn btn-main" data-act="another">แจ้งสินค้าอื่น ของเดือนเดียวกัน</button>'
      + '<button type="button" class="btn" data-act="finish">เสร็จแล้ว</button></section>';
  };

  V.fail = function () {
    return '<section class="done"><h1 style="color:var(--bad)">เปิดไม่สำเร็จ</h1><p>อินเทอร์เน็ตอาจไม่เสถียร<br>ลองใหม่อีกครั้ง</p><button type="button" class="btn btn-main" data-act="reload">ลองอีกครั้ง</button></section>';
  };

  function draw(focus) {
    app.innerHTML = (V[screen] || V.home)();
    window.scrollTo(0, 0);
    if (focus) {
      var f = app.querySelector('input.num') || app.querySelector('h1');
      if (f && f.tagName === 'INPUT' && !f.value) f.focus();
      else if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    }
  }

  /* ---------- ตรวจคำตอบแต่ละข้อ ---------- */
  function validNum(v) { return v === '' || (!isNaN(+v) && +v >= 0); }
  function check(cur) {
    if (cur === 'month' && !S.monthChosen) return 'เลือกเดือนก่อน';
    if (cur === 'item' && !S.item.trim()) return 'เลือกหรือพิมพ์ชื่อสินค้าก่อน';
    if (cur === 'qty') { if (!validNum(S.qty)) return 'กรอกเป็นตัวเลขเท่านั้น'; if (S.qty !== '' && !S.unit) return 'เลือกหน่วยก่อน'; }
    if (cur === 'money') { if (!validNum(S.money)) return 'กรอกเป็นตัวเลขเท่านั้น'; if (S.money === '' && S.qty === '') return 'ต้องตอบอย่างน้อย 1 ข้อ: จำนวนที่ขาย หรือ เงินที่ได้'; }
    if (cur === 'forecast' && !validNum(S.forecast)) return 'กรอกเป็นตัวเลขเท่านั้น';
    if (cur === 'name' && !S.reporter.trim()) return 'พิมพ์ชื่อผู้แจ้งก่อน';
    if (cur === 'phone' && S.phone !== '' && !/^0\d{8,9}$/.test(S.phone)) return 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมีตัวเลข 9 หรือ 10 ตัว';
    return '';
  }
  function advance() {
    var e = check(screen);
    if (e) { S.error = e; draw(); var er = app.querySelector('.err'); if (er) er.scrollIntoView({ block: 'center' }); return; }
    if (screen === 'review') return send();
    go(nextFrom(screen));
  }

  function send() {
    if (sending) return;
    if (staffLocked(existingReport())) { S.error = LOCKED_MSG; draw(); return; }
    sending = true; S.error = ''; draw();
    var job = Promise.resolve(S.gid);
    var info = groupInfo(), unsaved = [];   // unsaved = ข้อมูลกลุ่มที่บันทึกลงกลุ่มไม่สำเร็จ
    if (!S.gid && S.newGroup) {
      job = post({ action: 'upsert', table: 'enterprises', record: { product_id: S.pid, name: S.newGroup.name.trim(), district: S.newGroup.district, updated_by: 'เว็บแจ้งยอดขาย (ผู้ประกอบการเพิ่มเอง)', reporter_name: S.reporter.trim(), phone: info.phone || '', online_channels: info.online_channels || '', offline_channels: info.offline_channels || '' } })
        .then(function (b) { D.enterprises.push(b.record); mineGroups.push(b.record); S.gid = b.record.id; S.askedFor = S.gid; S.newGroup = null; return S.gid; });
    } else if (Object.keys(info).length) {
      // เติมเฉพาะช่องที่ยังว่างของกลุ่มเดิม ถ้าไม่สำเร็จ (เช่น Apps Script ยังไม่ได้ Deploy ใหม่) ยอดขายต้องส่งได้ตามปกติ
      job = post({ action: 'easyFillGroup', record: Object.assign({ id: S.gid }, info) })
        .then(function () { var g = group(S.gid); if (g) Object.assign(g, info); })
        .catch(function () {
          if (info.phone) unsaved.push('เบอร์ติดต่อ: ' + info.phone);
          var ch = [info.offline_channels, info.online_channels].filter(Boolean).join(' | ');
          if (ch) unsaved.push('ช่องทางขาย: ' + ch.split(' | ').join(', '));
        })
        .then(function () { return S.gid; });
    }
    job.then(function (gid) {
      var old = existingReport();
      var rec = {
        enterprise_id: gid, product_id: S.pid, period: 'monthly', year: String(S.year), month: String(S.month), item: S.item.trim(),
        quantity: S.qty, unit: S.qty === '' && S.forecast === '' ? '' : S.unit, revenue: S.money, forecast_next: S.forecast, note: [noteValue()].concat(unsaved).filter(Boolean).join(' · '), reporter: S.reporter.trim(),
      };
      if (old) rec.id = old.id;
      return post({ action: 'upsert', table: 'reports', record: rec });
    }).then(function (b) {
      mine.push(b.record);
      D.reports = (D.reports || []).filter(function (r) { return r.id !== b.record.id; }).concat([b.record]);
      storeCache(D);
      saveMe({ gid: S.gid, reporter: S.reporter.trim() });
      sending = false; stack = [];
      go('done', true);
    }).catch(function (err) {
      sending = false;
      S.error = err && err.message === 'PIN_REQUIRED' ? LOCKED_MSG
        : 'ส่งไม่สำเร็จ (' + (err && err.message || 'อินเทอร์เน็ตขัดข้อง') + ') ข้อมูลยังอยู่ กด "ส่งข้อมูล" อีกครั้ง';
      draw();
    });
  }

  /* ---------- รับการแตะและการพิมพ์ ---------- */
  app.addEventListener('click', function (ev) {
    var t = ev.target.closest('button');
    if (!t || t.disabled) return;
    var a = t.getAttribute('data-act');
    if (t.type === 'submit') return; // ให้ฟอร์มจัดการ
    if (a === 'next') return advance();
    if (a === 'back') return back();
    if (a === 'start') { askGroupInfo(); return go('month'); }
    if (a === 'notme') { S.gid = ''; S.pid = ''; S.fromQR = false; return go('home'); }
    if (a === 'resume') { var me = readMe(), g = group(me.gid); S.gid = g.id; S.pid = g.product_id; askGroupInfo(); return go('month'); }
    if (a === 'newgroup') { S.newGroup = S.newGroup || { name: '', district: '' }; return go('newgroup'); }
    if (a === 'allmonths') { S.showAllMonths = true; S.pickYear = S.year; return draw(); }
    if (a === 'itemother') { S.itemOther = true; if (itemOptions().indexOf(S.item) >= 0) S.item = ''; draw(); var i = document.getElementById('itx'); if (i) i.focus(); return; }
    if (a === 'skipqty') { S.qty = ''; return go(nextFrom('qty')); }
    if (a === 'skipforecast') { S.forecast = ''; return go(nextFrom('forecast')); }
    if (a === 'skipnote') { S.noteTags = []; S.noteText = ''; return go(nextFrom('note')); }
    if (a === 'skipchannels') { S.channels = []; return go(nextFrom('channels')); }
    if (a === 'skipphone') { S.phone = ''; return go(nextFrom('phone')); }
    if (t.dataset.channel) { var i3 = S.channels.indexOf(t.dataset.channel); if (i3 >= 0) S.channels.splice(i3, 1); else S.channels.push(t.dataset.channel); t.setAttribute('aria-pressed', i3 < 0); return; }
    if (t.dataset.tag) { var i2 = S.noteTags.indexOf(t.dataset.tag); if (i2 >= 0) S.noteTags.splice(i2, 1); else S.noteTags.push(t.dataset.tag); t.setAttribute('aria-pressed', i2 < 0); return; }
    if (a === 'skipmoney') { S.money = ''; var e = check('money'); if (e) { S.error = e; return draw(); } return go(nextFrom('money')); }
    if (a === 'another') { var keep = { gid: S.gid, pid: S.pid, year: S.year, month: S.month, reporter: S.reporter }; S = blankState(); Object.assign(S, keep, { monthChosen: true, askedFor: keep.gid }); stack = []; return go('item', true); }
    if (a === 'finish') { S = blankState(); stack = []; return go('home', true); }
    if (a === 'reload') return location.reload();
    if (t.dataset.pid) { S.pid = t.dataset.pid; S.gid = ''; S.newGroup = null; return go('group'); }
    if (t.dataset.gid) { S.gid = t.dataset.gid; S.newGroup = null; askGroupInfo(); return go('month'); }
    if (t.dataset.ym) { var p = t.dataset.ym.split('-'); S.year = +p[0]; S.month = +p[1]; S.monthChosen = true; S.error = ''; draw(); return; }
    if (t.dataset.year) { S.pickYear = +t.dataset.year; return draw(); }
    if (t.dataset.item != null) { S.item = t.dataset.item; S.itemOther = false; S.error = ''; return draw(); }
    if (t.dataset.unit) { S.unit = t.dataset.unit; var q = app.querySelector('[data-echo="qty"]'); app.querySelectorAll('[data-unit]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.unit === S.unit); }); if (q) q.innerHTML = echoQty(); return; }
    if (t.dataset.district) { S.newGroup.district = t.dataset.district; app.querySelectorAll('[data-district]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.district === S.newGroup.district); }); return; }
    if (t.dataset.fix) { S.back = 'review'; return go(t.dataset.fix); }
  });

  app.addEventListener('input', function (ev) {
    var el = ev.target, k = el.getAttribute('data-bind');
    if (el.name === 'name' && S.newGroup) { S.newGroup.name = el.value; return; }
    if (!k) return;
    if (k === 'phone') {
      var tel = cleanNum(el.value).replace(/\D/g, '').slice(0, 10);
      if (tel !== el.value) el.value = tel;
      S.phone = tel;
      return;
    }
    if (k === 'qty' || k === 'money' || k === 'forecast') {
      var v = cleanNum(el.value);
      if (v !== el.value) el.value = v;
      S[k] = v;
      var echo = app.querySelector('[data-echo="' + k + '"]');
      if (echo) echo.innerHTML = k === 'qty' ? echoQty() : k === 'forecast' ? echoForecast() : echoMoney();
    } else S[k] = el.value;
  });

  app.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target.getAttribute('data-form');
    if (f === 'newgroup') {
      var ng = S.newGroup;
      if (!ng.name.trim()) { S.error = 'พิมพ์ชื่อกลุ่มก่อน'; return draw(); }
      if (!ng.district) { S.error = 'เลือกอำเภอก่อน'; return draw(); }
      var same = (D.enterprises || []).filter(function (e) { return e.product_id === S.pid && e.name.trim() === ng.name.trim(); })[0];
      if (same) { S.gid = same.id; S.newGroup = null; }
      askGroupInfo();
      return go('month');
    }
    advance();
  });
  // กด Enter ในช่องตัวเลขให้ไปข้อถัดไป
  app.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.matches('input[data-bind]') && !ev.target.form) { ev.preventDefault(); advance(); }
  });

  /* ---------- เริ่มต้น ---------- */
  function start(data) {
    D = data;
    var gid = new URLSearchParams(location.search).get('g');
    var g = gid && group(gid.trim().toUpperCase());
    if (g) { S.gid = g.id; S.pid = g.product_id; S.fromQR = true; go('hello', true); }
    else go('home', true);
  }
  var cached = loadCache();
  var fresh = fetchAll();
  if (cached) {
    start(cached);
    // ได้ข้อมูลล่าสุดแล้วอัปเดตเงียบ ๆ (เช่นกลุ่มใหม่ หรือรายงานที่เคยส่ง)
    fresh.then(function (d) {
      // เก็บรายการที่เพิ่งส่งจากเครื่องนี้ไว้ เผื่อข้อมูลจากชีตมาถึงก่อนที่รายการนั้นจะบันทึกเสร็จ
      var keep = function (list, extra) { var ids = {}; list.forEach(function (r) { ids[r.id] = 1; }); return list.concat(extra.filter(function (r) { return !ids[r.id]; })); };
      D.products = d.products; D.items = d.items;
      D.enterprises = keep(d.enterprises, mineGroups); D.reports = keep(d.reports, mine);
      if (screen === 'home' || screen === 'group') draw();
    }).catch(function () { /* ใช้ข้อมูลในเครื่องต่อ */ });
  } else {
    fresh.then(start).catch(function () { screen = 'fail'; draw(); });
  }
})();
