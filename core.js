/* Safe to Spend — budget math. All money is whole cents (integers). No DOM here.
 *
 * Budget period: starts on day S (1–28) of a month and ends the day before day S of the next month.
 * Spendable budget = income − fixed bills − savings goal.
 * Daily number (at the start of today) = floor((budget − spent before today) / days left incl. today).
 * Left today = daily number − spent today.
 */
(function (root) {
  'use strict';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { // m is 1–12; handles overflow through Date.UTC
    var t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
  }
  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (iso(y, mo, d) !== s) return null;
    return { y: y, m: mo, d: d };
  }
  function dayNum(s) { var p = parse(s); return Date.UTC(p.y, p.m - 1, p.d) / 86400000; }
  function addDays(s, n) { var p = parse(s); return iso(p.y, p.m, p.d + n); }
  function diffDays(a, b) { return dayNum(b) - dayNum(a); }

  function period(todayIso, startDay) {
    var S = Math.min(28, Math.max(1, startDay | 0));
    var p = parse(todayIso);
    var start = p.d >= S ? iso(p.y, p.m, S) : iso(p.y, p.m - 1, S);
    var sp = parse(start);
    var next = iso(sp.y, sp.m + 1, S);
    var end = addDays(next, -1);
    return { start: start, end: end, days: diffDays(start, end) + 1 };
  }
  function inRange(d, per) { return d >= per.start && d <= per.end; }

  function sum(arr, f) { var s = 0; for (var i = 0; i < arr.length; i++) s += f(arr[i]); return s; }
  function floorDiv(a, b) { return Math.floor(a / b); }

  function summary(data, todayIso) {
    var per = period(todayIso, data.startDay || 1);
    var bills = sum(data.bills || [], function (b) { return b.amount; });
    var budget = (data.income || 0) - bills - (data.savings || 0);
    var spends = (data.spends || []).filter(function (s) { return inRange(s.date, per); });
    var spentTotal = sum(spends, function (s) { return s.amount; });
    var spentToday = sum(spends, function (s) { return s.date === todayIso ? s.amount : 0; });
    var spentBefore = sum(spends, function (s) { return s.date < todayIso ? s.amount : 0; });
    var daysLeft = diffDays(todayIso, per.end) + 1;
    var dailyStart = floorDiv(budget - spentBefore, daysLeft);
    var plannedDaily = floorDiv(budget, per.days);

    var byDay = {};
    for (var i = 0; i < per.days; i++) byDay[addDays(per.start, i)] = 0;
    spends.forEach(function (s) { byDay[s.date] += s.amount; });

    var byCat = {};
    spends.forEach(function (s) { byCat[s.cat] = (byCat[s.cat] || 0) + s.amount; });

    var dayIndex = diffDays(per.start, todayIso); // 0-based
    var paceSpent = plannedDaily * (dayIndex + 1); // budget pace through end of today

    return {
      period: per,
      income: data.income || 0,
      bills: bills,
      savings: data.savings || 0,
      budget: budget,
      spentTotal: spentTotal,
      spentToday: spentToday,
      spentBefore: spentBefore,
      daysLeft: daysLeft,
      dailyStart: dailyStart,
      leftToday: dailyStart - spentToday,
      leftPeriod: budget - spentTotal,
      plannedDaily: plannedDaily,
      paceDiff: paceSpent - spentTotal, // >0 = ahead of plan (spent less)
      byDay: byDay,
      byCat: byCat,
      count: spends.length
    };
  }

  // "12.5" / "$1,234.56" / "7" -> cents, or null
  function toCents(str) {
    if (typeof str === 'number') return Number.isFinite(str) ? Math.round(str * 100) : null;
    var s = String(str || '').replace(/[$,\s]/g, '');
    if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
    var parts = s.split('.');
    return (parts[0] ? parseInt(parts[0], 10) : 0) * 100 + (parts[1] ? parseInt((parts[1] + '0').slice(0, 2), 10) : 0);
  }
  function fmt(c, opts) {
    var neg = c < 0;
    var a = Math.abs(c);
    var dollars = Math.floor(a / 100), cents = a % 100;
    var s = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (!(opts && opts.whole && cents === 0)) s += '.' + pad(cents);
    return (neg ? '−' : '') + '$' + s;
  }

  var api = { iso: iso, parse: parse, addDays: addDays, diffDays: diffDays, period: period, summary: summary, toCents: toCents, fmt: fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SafeToSpend = api;
})(typeof window !== 'undefined' ? window : this);
