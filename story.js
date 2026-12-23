/* Hero + scroll story + the travelling pig. Works without GSAP (static layout). */
(function () {
  'use strict';
  var G = window.gsap, ST = window.ScrollTrigger, SPLIT = window.SplitText;
  var $ = function (id) { return document.getElementById(id); };
  var TODAY = 22;

  /* day tiles for the story */
  var days = $('days');
  for (var i = 0; i < 31; i++) {
    var t = document.createElement('div');
    t.className = 'tile' + (i === TODAY ? ' is-today' : '') + (i < TODAY ? ' past' : '');
    t.innerHTML = '<span>' + (i + 1) + '</span>' + (i === TODAY ? '<b>$47.16</b>' : '');
    days.appendChild(t);
  }

  /* pig follows whichever anchor is nearest the middle of the screen */
  var pig = null, anchors = [].slice.call(document.querySelectorAll('[data-pig]'));
  var current = null, switchedAt = 0;
  function follow() {
    if (!pig) return;
    var H = innerHeight, best = null, bd = Infinity;
    anchors.forEach(function (a) {
      var r = a.getBoundingClientRect();
      if (!r.width) return;
      var visible = r.bottom > 0 && r.top < H;
      var d = Math.abs(r.top + r.height / 2 - H * 0.5) + (visible ? 0 : 100000);
      if (d < bd) { bd = d; best = { a: a, r: r }; }
    });
    if (!best) return;
    var now = performance.now();
    if (best.a !== current) { if (current) switchedAt = now; current = best.a; }
    // glued to its spot like a picture; flies only right after it switches spots
    var rate = now - switchedAt < 700 ? 7 : 40;
    var r = best.r;
    pig.setTarget(r.left + r.width / 2, r.top + r.height / 2, Math.min(r.width, r.height), +best.a.getAttribute('data-turn') || 0, rate);
  }
  window.addEventListener('pig:ready', function (e) {
    pig = e.detail; follow();
    if (G) G.ticker.add(follow); else (function loop() { follow(); requestAnimationFrame(loop); })();
  });

  if (!G || !ST) return;
  G.registerPlugin(ST);
  if (SPLIT) G.registerPlugin(SPLIT);


  var mm = G.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', function () {
    document.documentElement.classList.add('anim');

    /* hero intro */
    var intro = G.timeline({ delay: 0.15 });
    function heroIn() {
      if (SPLIT) {
        var split = SPLIT.create('.hero-title', { type: 'words', mask: 'words' });
        intro.from(split.words, { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: 0.07 });
      }
      intro.from('.hero-sub', { y: 24, autoAlpha: 0, duration: 0.9, ease: 'power3.out' }, '-=0.8')
        .from('.hero-cta > *', { y: 20, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out' }, '-=0.7')
        .from('.marquee', { autoAlpha: 0, duration: 1 }, '-=0.6');
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(heroIn); else heroIn();

    /* hero drifts away as you scroll */
    G.to('.hero-inner', { yPercent: -18, autoAlpha: 0.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* marquee, faster when you scroll faster */
    var mq = G.to('.marquee-track', { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
    ST.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onUpdate: function (s) {
      G.to(mq, { timeScale: 1 + Math.min(5, Math.abs(s.getVelocity()) / 300), duration: 0.2, overwrite: true });
      G.to(mq, { timeScale: 1, duration: 1.2, delay: 0.25, overwrite: false });
    } });

    /* the story */
    var stage = $('stage'), steps = G.utils.toArray('.step'), bills = G.utils.toArray('.seg-bill');
    var save = document.querySelector('.seg-save'), left = document.querySelector('.seg-left');
    var tiles = G.utils.toArray('.tile'), today = tiles[TODAY], others = tiles.filter(function (t) { return t !== today; });
    var num = $('stNum'), units = G.utils.toArray('.st-u');
    var c = { v: 3200 };
    function money() { num.textContent = '$' + (c.v < 100 ? c.v.toFixed(2) : Math.round(c.v).toLocaleString('en-US')); }
    function off(el) { var x = 0, y = 0; while (el && el !== stage) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return { x: x, y: y }; }

    G.set(steps, { autoAlpha: 0, y: 40 }); G.set(steps[0], { autoAlpha: 1, y: 0 });
    G.set(units, { autoAlpha: 0, y: 10 }); G.set(units[0], { autoAlpha: 1, y: 0 });
    G.set(tiles, { autoAlpha: 0 });

    var tl = G.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: { trigger: '.story-pin', start: 'top top', end: '+=420%', pin: true, scrub: 0.9, anticipatePin: 1, invalidateOnRefresh: true }
    });
    function swap(a, b, at) {
      tl.to(steps[a], { autoAlpha: 0, y: -40, duration: 0.45 }, at)
        .to(steps[b], { autoAlpha: 1, y: 0, duration: 0.5 }, at + 0.25);
    }
    function unit(a, b, at) {
      tl.to(units[a], { autoAlpha: 0, y: -10, duration: 0.3 }, at).to(units[b], { autoAlpha: 1, y: 0, duration: 0.3 }, at + 0.2);
    }
    tl.to({}, { duration: 0.8 });
    // 1. bills fall off
    swap(0, 1, 0.8);
    tl.to(bills, { y: function () { return innerHeight * 0.55; }, rotation: function (i) { return [-16, 12, -24, 20][i]; }, autoAlpha: 0, duration: 1.3, stagger: 0.1, ease: 'power2.in' }, 1.0)
      .to(c, { v: 1662, duration: 1.3, onUpdate: money }, 1.0);
    // 2. savings fly into the pig
    swap(1, 2, 2.6);
    tl.to(save, {
      x: function () { var a = off(document.querySelector('.story-pig')), s = off(save); return a.x + 60 - s.x - save.offsetWidth / 2; },
      y: function () { var a = off(document.querySelector('.story-pig')), s = off(save); return a.y + 20 - s.y; },
      scale: 0.18, borderRadius: '50%', duration: 1.2, ease: 'power3.in'
    }, 2.8)
      .to(save, { autoAlpha: 0, duration: 0.15 }, 3.95)
      .call(function () { if (pig) pig.drop(2); }, null, 3.95)
      .to(c, { v: 1462, duration: 1, onUpdate: money }, 2.9);
    // 3. what's left breaks into 31 days
    swap(2, 3, 4.4);
    unit(0, 1, 4.8);
    tl.set(tiles, { autoAlpha: 1 }, 4.7)
      .fromTo(tiles, {
        x: function (i, el) { return off(left).x + i * left.offsetWidth / 31 - off(el).x; },
        y: function (i, el) { return off(left).y - off(el).y; },
        scaleX: function (i, el) { return (left.offsetWidth / 31) / el.offsetWidth; },
        scaleY: function (i, el) { return left.offsetHeight / el.offsetHeight; },
        borderRadius: 0
      }, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 12, duration: 1.6, stagger: { each: 0.028 }, ease: 'power3.inOut', immediateRender: false }, 4.7)
      .to(left, { autoAlpha: 0, duration: 0.1 }, 4.7)
      .to('.paybar', { autoAlpha: 0, duration: 0.3 }, 4.75)
      .to(c, { v: 47.16, duration: 1.4, ease: 'power3.inOut', onUpdate: money }, 4.8);
    // 4. today
    swap(3, 4, 7.0);
    unit(1, 2, 7.1);
    tl.to(others, { autoAlpha: 0.28, duration: 0.6 }, 7.1)
      .to(today, { scale: 2.2, zIndex: 3, duration: 1.1, ease: 'back.out(1.7)' }, 7.2)
      .to(today.querySelector('b'), { autoAlpha: 1, duration: 0.4 }, 7.6)
      .to({}, { duration: 0.9 });

    /* app headings + blocks */
    G.utils.toArray('.band-head h2, .pig-text h2, .spot > .title').forEach(function (h) {
      if (!SPLIT) return;
      var s = SPLIT.create(h, { type: 'words', mask: 'words' });
      G.from(s.words, { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });
    G.from('.spot .work, .spot .detail', { y: 50, autoAlpha: 0, duration: 1, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: '.spot', start: 'top 75%', once: true } });
    G.from('.cal .d', { scale: 0.6, autoAlpha: 0, duration: 0.6, stagger: { each: 0.012, from: 'start' }, ease: 'back.out(2)', scrollTrigger: { trigger: '#cal', start: 'top 85%', once: true } });

    return function () { document.documentElement.classList.remove('anim'); };
  });

  /* top bar turns light over the app (created after the pinned story so it measures the pin spacing) */
  var bar = document.querySelector('.topbar');
  ST.create({ trigger: '#app', start: 'top 70px', end: 'max', onToggle: function (s) { bar.classList.toggle('light', s.isActive); } });
  ST.create({ start: 10, end: 'max', onToggle: function (s) { bar.classList.toggle('scrolled', s.isActive); } });
  window.addEventListener('load', function () { ST.refresh(); });
})();
