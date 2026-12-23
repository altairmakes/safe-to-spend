(function () {
  'use strict';
  var C = window.SafeToSpend;
  var G = window.gsap || null;
  var K = window.Kit || { roll: function (e, t) { e.textContent = t; }, shake: function () {}, success: function () {}, burst: function () {}, dissolve: function (i) { i.value = ''; }, hold: null, toast: function () {}, smooth: function () {}, pause: function () {}, reveal: function () {}, rise: function () {} };
  var pig = null, pigPrev = null;
  var KEY = 'safe-to-spend:v1';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ICON = {
    food: 'M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 1-3 3-3 6 0 2 1 3 3 3v9',
    groceries: 'M3 4h2l2.2 11h10.6L20 8H6M9 19.5h.01M17 19.5h.01',
    transport: 'M5 16v-5l2-5h10l2 5v5zM5 11h14M7.5 16v2.5M16.5 16v2.5',
    shopping: 'M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2',
    fun: 'M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.5l-5.1 2.8L8 13.5l-4.3-4 5.8-.7z',
    health: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    other: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h.01M12 12h.01M16 12h.01'
  };
  var CATS = [
    { id: 'food', name: 'Eating out' }, { id: 'groceries', name: 'Groceries' }, { id: 'transport', name: 'Transport' },
    { id: 'shopping', name: 'Shopping' }, { id: 'fun', name: 'Fun' }, { id: 'health', name: 'Health' }, { id: 'other', name: 'Other' }
  ];
  var CAT = {};
  CATS.forEach(function (c) { CAT[c.id] = c; });
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function todayIso() { var d = new Date(); return C.iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function blankState() { return { setup: false, income: 0, savings: 0, startDay: 1, bills: [], spends: [], limits: {}, nextId: 1, cat: 'food' }; }
  var state = blankState();
  var selDay = todayIso();
  var shown = { big: null };

  /* ---------- storage ---------- */
  function sane(s) {
    var o = blankState();
    if (!s || typeof s !== 'object') return o;
    o.setup = !!s.setup;
    o.income = Number.isInteger(s.income) && s.income >= 0 ? s.income : 0;
    o.savings = Number.isInteger(s.savings) && s.savings >= 0 ? s.savings : 0;
    o.startDay = Number.isInteger(s.startDay) && s.startDay >= 1 && s.startDay <= 28 ? s.startDay : 1;
    (Array.isArray(s.bills) ? s.bills : []).slice(0, 40).forEach(function (b) {
      if (b && typeof b.name === 'string' && Number.isInteger(b.amount) && b.amount >= 0) o.bills.push({ name: b.name.slice(0, 40), amount: b.amount });
    });
    var maxId = 0;
    (Array.isArray(s.spends) ? s.spends : []).slice(0, 20000).forEach(function (x) {
      if (!x || !C.parse(x.date) || !Number.isInteger(x.amount) || x.amount <= 0 || !CAT[x.cat]) return;
      var id = Number.isInteger(x.id) ? x.id : maxId + 1;
      maxId = Math.max(maxId, id);
      o.spends.push({ id: id, date: x.date, amount: x.amount, cat: x.cat, note: typeof x.note === 'string' ? x.note.slice(0, 40) : '' });
    });
    o.nextId = maxId + 1;
    if (s.limits && typeof s.limits === 'object') Object.keys(s.limits).forEach(function (k) { if (CAT[k] && Number.isInteger(s.limits[k]) && s.limits[k] > 0) o.limits[k] = s.limits[k]; });
    o.cat = CAT[s.cat] ? s.cat : 'food';
    return o;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save in this browser'); } }
  function load() { try { var r = localStorage.getItem(KEY); if (r) state = sane(JSON.parse(r)); } catch (e) { /* ignore */ } }

  /* ---------- helpers ---------- */
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else n.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function icon(id) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICON[id]); s.appendChild(p);
    return s;
  }
  var money = function (c) { return C.fmt(c); };
  var moneyWhole = function (c) { return C.fmt(Math.round(c / 100) * 100, { whole: true }); };
  function nice(d, long) {
    var p = C.parse(d);
    var wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
    return (long ? WDL[wd] + ', ' : '') + MONTHS[p.m - 1] + ' ' + p.d;
  }
  function toast(msg, undo) {
    var t = $('toast');
    t.innerHTML = '';
    t.appendChild(document.createTextNode(msg));
    if (undo) {
      var b = el('button', { type: 'button', text: 'Undo' });
      b.addEventListener('click', function () { undo(); t.classList.remove('show'); });
      t.appendChild(b);
    }
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.classList.remove('show'); }, undo ? 5000 : 2200);
  }
  function download(name, text, type) {
    var a = el('a', { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function summaryWith(extra) {
    if (!extra) return C.summary(state, todayIso());
    return C.summary({ income: state.income, savings: state.savings, startDay: state.startDay, bills: state.bills, spends: state.spends.concat([extra]) }, todayIso());
  }

  /* ---------- pending purchase ---------- */
  function pending() {
    var raw = $('amt').value.trim();
    if (!raw) return null;
    var c = C.toCents(raw);
    if (c === null || c <= 0 || c > 100000000) return { bad: true };
    var date = $('date').value || todayIso();
    if (!C.parse(date)) return { bad: true };
    return { date: date, amount: c, cat: state.cat };
  }

  /* ---------- scope line ---------- */
  function renderScope(S) {
    var box = $('scope');
    box.innerHTML = '';
    var per = S.period;
    box.appendChild(el('span', {}, [nice(per.start) + ' – ' + nice(per.end) + ' · ', el('b', { text: S.daysLeft + (S.daysLeft === 1 ? ' day left' : ' days left') })]));
  }

  /* ---------- detail: number + evidence ---------- */
  function renderDetail(S, P) {
    var box = $('detail');
    box.innerHTML = '';
    if (!state.setup) {
      var b1 = el('button', { class: 'quiet primary', type: 'button', text: 'Set up my month' });
      b1.addEventListener('click', openSetup);
      var b2 = el('button', { class: 'quiet', type: 'button', text: 'Try a sample month', style: 'margin-left:8px' });
      b2.addEventListener('click', sample);
      box.appendChild(el('div', { class: 'empty-d' }, [
        el('p', { class: 'big-lbl', text: 'Left for today' }),
        el('p', { class: 'big' }, [el('span', { class: 'ghost', text: '$—' })]),
        el('h2', { text: 'Tell it your month once' }),
        el('p', { text: 'Take-home pay, fixed bills and savings. It takes 30 seconds, and then this number shows what you can spend today.' }),
        el('div', {}, [b1, b2])
      ]));
      shown.big = null;
      return;
    }
    var over = S.leftToday < 0;
    box.appendChild(el('p', { class: 'big-lbl', text: over ? 'Over today\'s share by' : 'Left for today' }));
    if (!shown.node) shown.node = el('span', { class: 'num roll' });
    box.appendChild(el('p', { class: 'big' + (over ? ' over' : '') }, [over ? el('span', { text: '−' }) : null, shown.node]));
    K.roll(shown.node, money(Math.abs(S.leftToday)));
    shown.big = S.leftToday;

    var share = Math.max(S.dailyStart, 0);
    var meter = el('div', { class: 'meter' + (over ? ' over' : ''), role: 'img', 'aria-label': 'Spent ' + money(S.spentToday) + ' of ' + money(share) + ' today' }, [el('span'), el('i')]);
    var w = share > 0 ? Math.min(1, S.spentToday / share) : (S.spentToday > 0 ? 1 : 0);
    var pw = 0;
    if (P && !P.bad && P.date === todayIso() && share > 0) pw = Math.max(0, Math.min(1 - w, P.amount / share));
    meter.children[0].style.width = (w * 100).toFixed(2) + '%';
    meter.children[1].style.left = (w * 100).toFixed(2) + '%';
    meter.children[1].style.width = (pw * 100).toFixed(2) + '%';
    box.appendChild(meter);
    box.appendChild(el('div', { class: 'meter-cap' }, [el('span', { text: 'Spent today ' + money(S.spentToday) }), el('span', { text: 'Today\'s share ' + money(S.dailyStart) })]));

    var why = el('ul', { class: 'why', 'aria-label': 'How today\'s number is calculated' });
    function row(op, label, small, val, cls) {
      why.appendChild(el('li', { class: cls || '' }, [el('span', { class: 'op', text: op }), el('span', { class: 'lab' }, [label, small ? el('small', { text: small }) : null]), el('span', { class: 'v', text: val })]));
    }
    row('', 'Spendable this month', 'pay ' + moneyWhole(S.income) + ' − bills ' + moneyWhole(S.bills) + ' − savings ' + moneyWhole(S.savings), money(S.budget));
    row('−', 'Spent before today', null, money(S.spentBefore));
    row('÷', 'Days left, including today', null, String(S.daysLeft));
    row('=', 'Today\'s share', null, money(S.dailyStart), 'res');
    row('−', 'Spent today', null, money(S.spentToday));
    row('=', over ? 'Over today\'s share' : 'Left for today', null, money(S.leftToday), 'res sub');
    box.appendChild(why);
    if (S.budget <= 0) box.appendChild(el('p', { class: 'err', text: 'Bills and savings are more than your pay. Lower them in Edit month.' }));
  }

  /* ---------- preview while typing ---------- */
  function renderPreview(S, P) {
    var box = $('preview');
    box.innerHTML = '';
    if (!P) { box.textContent = state.setup ? 'Type an amount to see what it does to today before you log it.' : ''; return; }
    if (P.bad) { box.textContent = 'Use a dollar amount, like 12.50'; return; }
    var after = summaryWith({ date: P.date, amount: P.amount, cat: P.cat });
    if (P.date < S.period.start || P.date > S.period.end) { box.appendChild(document.createTextNode('This goes into another budget month (' + nice(P.date) + '), so today stays the same.')); return; }
    if (!state.setup) { box.textContent = 'Set up your month to see what this does to today.'; return; }
    if (after.leftToday >= 0) {
      box.appendChild(document.createTextNode('After this you\'ll have '));
      box.appendChild(el('b', { text: money(after.leftToday) }));
      box.appendChild(document.createTextNode(' left for today.'));
    } else {
      box.appendChild(document.createTextNode('That puts you '));
      box.appendChild(el('b', { class: 'bad', text: money(-after.leftToday) + ' over' }));
      box.appendChild(document.createTextNode(' today\'s share'));
      if (after.daysLeft > 1) {
        var tomorrow = Math.floor((after.budget - after.spentTotal) / (after.daysLeft - 1));
        box.appendChild(document.createTextNode(' — the next ' + (after.daysLeft - 1) + ' days drop to about '));
        box.appendChild(el('b', { text: money(tomorrow) }));
        box.appendChild(document.createTextNode(' each.'));
      } else box.appendChild(document.createTextNode('.'));
    }
  }

  /* ---------- category chips ---------- */
  function renderChips() {
    var box = $('cats');
    box.innerHTML = '';
    CATS.forEach(function (c) {
      var b = el('button', { class: 'cat', type: 'button', role: 'radio', 'aria-checked': state.cat === c.id ? 'true' : 'false', tabindex: state.cat === c.id ? '0' : '-1' }, [icon(c.id), c.name]);
      b.addEventListener('click', function () { state.cat = c.id; save(); renderChips(); refreshTop(); box.querySelector('[aria-checked=true]').focus(); });
      b.addEventListener('keydown', function (e) {
        var i = CATS.indexOf(c);
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); state.cat = CATS[(i + 1) % CATS.length].id; }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); state.cat = CATS[(i + CATS.length - 1) % CATS.length].id; }
        else return;
        save(); renderChips(); box.querySelector('[aria-checked=true]').focus();
      });
      box.appendChild(b);
    });
  }

  /* ---------- calendar + day ---------- */
  function renderCal(S) {
    var box = $('cal');
    box.setAttribute('role', 'group');
    box.innerHTML = '';
    var per = S.period, today = todayIso();
    $('monthSub').textContent = state.setup
      ? 'The plan is about ' + money(S.plannedDaily) + ' a day. Tap a day to see what you spent. So far you are ' + (S.paceDiff >= 0 ? moneyWhole(S.paceDiff) + ' under' : moneyWhole(-S.paceDiff) + ' over') + ' the plan.'
      : 'Set up your month to color each day against your daily plan.';
    WD.forEach(function (w) { box.appendChild(el('span', { class: 'wd', 'aria-hidden': 'true', text: w.charAt(0) })); });
    var p0 = C.parse(per.start);
    var lead = new Date(Date.UTC(p0.y, p0.m - 1, p0.d)).getUTCDay();
    for (var i = 0; i < lead; i++) box.appendChild(el('span', { class: 'd pad', 'aria-hidden': 'true' }));
    for (var k = 0; k < per.days; k++) {
      (function (d) {
        var p = C.parse(d);
        var spent = S.byDay[d] || 0;
        var cls = 'd', v = '';
        if (d > today) cls += ' future';
        else if (spent === 0) { cls += ' zero'; v = '$0'; }
        else if (!state.setup || spent <= S.plannedDaily) { cls += state.setup ? ' under' : ''; v = moneyWhole(spent); }
        else { cls += ' over'; v = moneyWhole(spent); }
        if (d === today) cls += ' today';
        var lbl = (p.d === 1 || k === 0) ? MONTHS[p.m - 1] + ' ' + p.d : String(p.d);
        var b = el('button', { type: 'button', class: cls, 'aria-selected': d === selDay ? 'true' : 'false', 'data-day': d,
          'aria-label': nice(d, true) + (d > today ? ', upcoming' : ', spent ' + money(spent)) + (d === today ? ', today' : '') }, [el('span', { class: 'n', text: lbl }), el('span', { class: 'v', text: v })]);
        if (d > today) b.disabled = true;
        b.addEventListener('click', function () { selDay = d; renderCal(S); renderDay(S); });
        box.appendChild(b);
      })(C.addDays(per.start, k));
    }
  }
  function renderDay(S) {
    var box = $('day');
    box.innerHTML = '';
    if (selDay < S.period.start || selDay > S.period.end || selDay > todayIso()) selDay = todayIso();
    var items = state.spends.filter(function (x) { return x.date === selDay; }).sort(function (a, b) { return b.id - a.id; });
    var spent = S.byDay[selDay] || 0;
    box.appendChild(el('h3', { text: selDay === todayIso() ? 'Today, ' + nice(selDay) : nice(selDay, true) }));
    var sum = el('p', { class: 'day-sum' }, [el('b', { text: money(spent) }), ' spent']);
    if (state.setup) {
      var diff = S.plannedDaily - spent;
      sum.appendChild(document.createTextNode(' · plan ' + money(S.plannedDaily) + ' · '));
      sum.appendChild(el('span', { class: diff >= 0 ? 'good' : 'bad', text: (diff >= 0 ? money(diff) + ' under' : money(-diff) + ' over') }));
    }
    box.appendChild(sum);
    var ul = el('ul', { class: 'items' });
    if (!items.length) ul.appendChild(el('li', { class: 'none', text: selDay === todayIso() ? 'Nothing logged today yet.' : 'No spending this day.' }));
    items.forEach(function (x) {
      var c = CAT[x.cat];
      var del = el('button', { class: 'del', type: 'button', 'aria-label': 'Delete ' + c.name + ' ' + money(x.amount), title: 'Delete' }, ['×']);
      del.addEventListener('click', function () {
        var i = state.spends.indexOf(x);
        if (i === -1) return;
        state.spends.splice(i, 1); save(); render();
        toast('Deleted ' + money(x.amount) + ' ' + c.name.toLowerCase(), function () { state.spends.push(x); save(); render(); });
        var next = $('day').querySelector('.del'); (next || $('amt')).focus();
      });
      ul.appendChild(el('li', {}, [el('span', { class: 'ic' }, [icon(x.cat)]), el('span', { class: 'tx' }, [el('b', { text: c.name }), x.note ? el('span', { text: x.note }) : null]), el('span', { class: 'am', text: money(x.amount) }), del]));
    });
    box.appendChild(ul);
  }

  /* ---------- categories ---------- */
  function renderCatList(S) {
    var box = $('catList');
    box.innerHTML = '';
    var max = 1;
    CATS.forEach(function (c) { max = Math.max(max, S.byCat[c.id] || 0); });
    CATS.slice().sort(function (a, b) { return (S.byCat[b.id] || 0) - (S.byCat[a.id] || 0); }).forEach(function (c) {
      var spent = S.byCat[c.id] || 0, lim = state.limits[c.id] || 0, over = lim > 0 && spent > lim;
      var bar = el('div', { class: 'bar' }, [el('span')]);
      bar.firstChild.style.width = ((lim ? Math.min(1, spent / lim) : spent / max) * 100).toFixed(1) + '%';
      var inp = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'none', 'aria-label': c.name + ' limit for the month', value: lim ? String(lim % 100 ? (lim / 100).toFixed(2) : lim / 100) : null });
      inp.addEventListener('change', function () {
        var v = inp.value.trim();
        if (v === '') delete state.limits[c.id];
        else {
          var cents = C.toCents(v);
          if (cents === null || cents <= 0) { toast('Enter a dollar amount, like 300'); inp.value = lim ? String(lim / 100) : ''; return; }
          state.limits[c.id] = cents;
        }
        save(); render();
      });
      var note = lim ? (over ? moneyWhole(spent - lim) + ' over the limit' : moneyWhole(lim - spent) + ' left') : '';
      box.appendChild(el('div', { class: 'catrow' + (over ? ' over' : '') }, [
        el('div', { class: 'top-l' }, [el('span', { class: 'nm' }, [icon(c.id), c.name]), el('span', { class: 'val' }, [money(spent), lim ? el('small', { text: ' of ' + moneyWhole(lim) }) : null])]),
        bar,
        el('label', { class: 'lim' }, ['Limit $', inp, el('span', { text: note })])
      ]));
    });
  }

  /* ---------- setup dialog ---------- */
  function dollars(c) { return c ? (c % 100 ? (c / 100).toFixed(2) : String(c / 100)) : ''; }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function billRow(name, amt) {
    var rm = el('button', { class: 'rm', type: 'button', 'aria-label': 'Remove bill' }, ['×']);
    var row = el('div', { class: 'bill' }, [
      el('input', { type: 'text', maxlength: 40, placeholder: 'Rent', 'aria-label': 'Bill name', value: name || null }),
      el('input', { type: 'text', inputmode: 'decimal', placeholder: '$ a month', 'aria-label': 'Bill amount per month', value: amt || null }),
      rm
    ]);
    rm.addEventListener('click', function () { var nx = row.nextElementSibling || row.previousElementSibling; row.remove(); setTotal(); (nx ? nx.querySelector('input') : $('addBill')).focus(); });
    row.addEventListener('input', setTotal);
    return row;
  }
  function readSetup() {
    var inc = C.toCents($('sIncome').value);
    var sv = $('sSavings').value.trim() === '' ? 0 : C.toCents($('sSavings').value);
    var bills = [], badBill = null;
    Array.prototype.forEach.call($('bills').children, function (row) {
      var ins = row.querySelectorAll('input');
      var name = ins[0].value.trim(), a = ins[1].value.trim();
      if (!name && !a) return;
      var c = C.toCents(a);
      if (c === null) { if (!badBill) badBill = ins[1]; return; }
      bills.push({ name: (name || 'Bill').slice(0, 40), amount: c });
    });
    return { inc: inc, sv: sv, bills: bills, badBill: badBill, start: Number($('sStart').value) || 1 };
  }
  function setTotal() {
    var r = readSetup();
    var box = $('setTotal');
    box.innerHTML = '';
    if (r.inc === null || r.inc <= 0 || r.sv === null) { box.textContent = 'Enter your pay to see what\'s left to spend.'; return; }
    var b = r.bills.reduce(function (a, x) { return a + x.amount; }, 0);
    var left = r.inc - b - r.sv;
    box.appendChild(document.createTextNode('Left to spend each month: '));
    box.appendChild(el('b', { text: money(left) }));
    if (left > 0) box.appendChild(document.createTextNode(' — about ' + money(Math.floor(left / 30)) + ' a day.'));
    else box.appendChild(document.createTextNode(' — bills and savings are more than your pay.'));
  }
  var opener = null;
  function openSetup(e) {
    opener = (e && e.currentTarget) || document.activeElement;
    $('sIncome').value = dollars(state.income);
    $('sSavings').value = dollars(state.savings);
    var sel = $('sStart');
    if (!sel.options.length) for (var d = 1; d <= 28; d++) sel.appendChild(el('option', { value: d, text: d === 1 ? 'the 1st (calendar month)' : 'the ' + ordinal(d) }));
    sel.value = String(state.startDay);
    $('bills').innerHTML = '';
    (state.bills.length ? state.bills : [{ name: '', amount: 0 }]).forEach(function (b) { $('bills').appendChild(billRow(b.name, dollars(b.amount))); });
    $('setErr').textContent = '';
    setTotal();
    var dlg = $('setup');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    K.pause(true);
    $('sIncome').focus();
  }
  function closeSetup() {
    var dlg = $('setup');
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  $('setup').addEventListener('close', function () { K.pause(false); if (opener && opener.focus) opener.focus(); });
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeSetup); });
  document.querySelectorAll('[data-open-setup]').forEach(function (b) { b.addEventListener('click', openSetup); });
  ['sIncome', 'sSavings', 'sStart'].forEach(function (id) { $(id).addEventListener('input', setTotal); });
  $('addBill').addEventListener('click', function () {
    if ($('bills').children.length >= 40) return;
    var r = billRow('', ''); $('bills').appendChild(r); r.querySelector('input').focus();
  });
  $('setForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var r = readSetup(), err = $('setErr');
    err.textContent = '';
    if (r.inc === null || r.inc <= 0) { err.textContent = 'Enter your monthly take-home pay, like 3200.'; $('sIncome').focus(); return; }
    if (r.sv === null) { err.textContent = 'Savings must be a dollar amount, or leave it empty.'; $('sSavings').focus(); return; }
    if (r.badBill) { err.textContent = 'Each bill needs a dollar amount, like 1350.'; r.badBill.focus(); return; }
    state.income = r.inc; state.savings = r.sv; state.bills = r.bills; state.startDay = r.start; state.setup = true;
    save(); closeSetup(); render();
    var S = C.summary(state, todayIso());
    var bigEl = document.querySelector('#detail .big'); if (bigEl && S.budget > 0) K.burst(bigEl, { count: 18 });
    toast(S.budget > 0 ? 'Saved. ' + moneyWhole(S.budget) + ' to spend this month.' : 'Saved, but bills and savings are more than your pay.');
  });
  $('exportJson').addEventListener('click', function () { download('safe-to-spend-backup-' + todayIso() + '.json', JSON.stringify(state, null, 1), 'application/json'); });
  $('importJson').addEventListener('change', function () {
    var f = this.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try { var s = sane(JSON.parse(rd.result)); if (!s.setup && !s.spends.length) throw new Error('empty'); state = s; save(); closeSetup(); render(); toast('Backup restored'); }
      catch (e) { toast('That file isn\'t a Safe to Spend backup'); }
    };
    rd.readAsText(f); this.value = '';
  });
  $('exportCsv').addEventListener('click', function () {
    var rows = [['Date', 'Category', 'Amount', 'Note']];
    state.spends.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id; })
      .forEach(function (x) { rows.push([x.date, CAT[x.cat].name, (x.amount / 100).toFixed(2), x.note]); });
    var csv = rows.map(function (r) { return r.map(function (v) { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    download('spending-' + todayIso() + '.csv', '\ufeff' + csv, 'text/csv');
  });
  function wipeAll() {
    state = blankState(); save(); closeSetup(); shown.big = null; render(); toast('Everything erased');
  }
  if (K.hold) K.hold($('wipe'), 1300, wipeAll);
  else $('wipe').addEventListener('click', function () { if (confirm('Erase everything in this browser? This can\'t be undone.')) wipeAll(); });

  /* ---------- sample month ---------- */
  function sample() {
    if (state.spends.length && !confirm('Replace your data with a sample month? Save a backup first if you want to keep it.')) return;
    var t = todayIso(), s = blankState();
    s.setup = true; s.income = 320000; s.savings = 20000; s.startDay = 1;
    s.bills = [{ name: 'Rent', amount: 135000 }, { name: 'Phone', amount: 4500 }, { name: 'Car insurance', amount: 12000 }, { name: 'Streaming', amount: 2300 }];
    s.limits = { food: 25000, shopping: 15000 };
    var per = C.period(t, 1), seed = 7, id = 1;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var plan = [['groceries', 4200, 9800, 'Weekly groceries'], ['food', 900, 2400, 'Lunch'], ['food', 450, 700, 'Coffee'], ['transport', 3500, 5200, 'Gas'], ['fun', 1200, 4500, 'Movies'], ['shopping', 1500, 6500, 'Clothes'], ['health', 800, 2200, 'Pharmacy'], ['other', 500, 2000, 'Gift']];
    for (var d = per.start; d <= t; d = C.addDays(d, 1)) {
      var n = d === t ? 1 : Math.floor(rnd() * 3);
      for (var k = 0; k < n; k++) {
        var p = plan[Math.floor(rnd() * plan.length)];
        s.spends.push({ id: id++, date: d, amount: Math.round((p[1] + rnd() * (p[2] - p[1])) / 5) * 5, cat: p[0], note: p[3] });
      }
    }
    s.nextId = id; state = s; selDay = t; shown.big = null;
    save(); render();
    toast('Sample month loaded. Type an amount to see the preview.');
    $('amt').focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-sample]').forEach(function (b) { b.addEventListener('click', sample); });

  /* ---------- logging ---------- */
  $('date').value = todayIso();
  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('addErr'); err.textContent = '';
    var P = pending();
    if (!P) { err.textContent = 'Type how much you spent first.'; K.shake(document.querySelector('.amt-box')); $('amt').focus(); return; }
    if (P.bad) { err.textContent = 'Use a dollar amount, like 12.50.'; K.shake(document.querySelector('.amt-box')); $('amt').focus(); return; }
    var x = { id: state.nextId++, date: P.date, amount: P.amount, cat: P.cat, note: $('note').value.trim().slice(0, 40) };
    state.spends.push(x);
    save();
    K.dissolve($('amt')); $('note').value = '';
    K.success($('logBtn'), 'Logged', 1300);
    if (pig) pig.out(x.amount >= 5000 ? 3 : x.amount >= 1500 ? 2 : 1);
    var S0 = C.summary(state, todayIso());
    if (x.date >= S0.period.start && x.date <= S0.period.end && x.date <= todayIso()) selDay = x.date;
    render();
    var cell = document.querySelector('#cal [data-day="' + x.date + '"]');
    if (cell && G && !reduce) G.fromTo(cell, { scale: 0.9 }, { scale: 1, duration: 0.5, ease: 'back.out(2.5)' });
    toast('Logged ' + money(x.amount) + ' ' + CAT[x.cat].name.toLowerCase(), function () {
      var i = state.spends.indexOf(x); if (i !== -1) { state.spends.splice(i, 1); save(); render(); }
    });
    $('amt').focus();
  });
  function refreshTop() {
    var S = C.summary(state, todayIso()), P = pending();
    renderDetail(S, P);
    renderPreview(S, P);
  }
  $('amt').addEventListener('input', function () { $('addErr').textContent = ''; refreshTop(); });
  $('date').addEventListener('input', refreshTop);

  /* ---------- render ---------- */
  function render() {
    var S = C.summary(state, todayIso()), P = pending();
    renderScope(S);
    renderDetail(S, P);
    renderPreview(S, P);
    renderCal(S);
    renderDay(S);
    renderCatList(S);
    renderPig(S);
  }
  var lastDay = todayIso();
  setInterval(function () { if (todayIso() !== lastDay) { lastDay = todayIso(); $('date').value = lastDay; selDay = lastDay; render(); } }, 60000);

  /* ---------- piggy bank ---------- */
  function renderPig(S) {
    var big = $('pigBig'), msg = $('pigMsg');
    if (!state.setup) {
      big.textContent = '$0';
      msg.textContent = 'Set up your month and the pig shows how much you are keeping compared with the plan.';
    } else if (S.paceDiff >= 0) {
      big.textContent = moneyWhole(S.paceDiff) + ' kept';
      msg.textContent = 'You are ' + moneyWhole(S.paceDiff) + ' under the plan so far. Keep it and it can go to savings on top of your ' + moneyWhole(S.savings) + ' goal.';
    } else {
      big.textContent = moneyWhole(-S.paceDiff) + ' short';
      msg.textContent = 'You are ' + moneyWhole(-S.paceDiff) + ' over the plan so far. A few lighter days fill the pig back up.';
    }
    big.classList.toggle('bad', state.setup && S.paceDiff < 0);
    if (pig && pigPrev !== null && state.setup && S.paceDiff > pigPrev + 100) pig.drop(Math.min(6, Math.ceil((S.paceDiff - pigPrev) / 5000)));
    pigPrev = state.setup ? S.paceDiff : null;
  }
  (function loadPig() {
    var cv = $('pigCanvas');
    var sc = document.createElement('script');
    sc.src = 'kit/piggy.js'; sc.async = true;
    sc.onload = function () {
      pig = window.Piggy && window.Piggy.mount(cv, { travel: true, pointerTarget: window });
      if (!pig) { document.documentElement.classList.add('no-pig'); return; }
      var S = C.summary(state, todayIso());
      pigPrev = state.setup ? S.paceDiff : null;
      window.dispatchEvent(new CustomEvent('pig:ready', { detail: pig }));
      setTimeout(function () { pig.drop(3); }, 900);
    };
    sc.onerror = function () { document.documentElement.classList.add('no-pig'); };
    document.body.appendChild(sc);
    document.querySelectorAll('[data-pig]').forEach(function (a) { a.addEventListener('click', function () { if (pig) pig.jiggle(); }); });
  })();

  K.toast($('toast'));
  K.smooth();
  load();
  renderChips();
  render();
  K.rise('.faq-list');
  if (K.magnet) K.magnet('.magnet, #logBtn', 0.28);
  if (window.KitBg) window.KitBg.mount($('bgCanvas'));
})();
