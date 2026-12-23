/* asn kit: motion helpers for every site.
   Needs (optional, all local): vendor/gsap.min.js, ScrollTrigger.min.js, SplitText.min.js, lenis.min.js.
   Every helper falls back to an instant result with prefers-reduced-motion or without GSAP. */
(function () {
  'use strict';
  var G = window.gsap || null;
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var Kit = { reduce: reduce, lenis: null };
  if (G && window.ScrollTrigger) G.registerPlugin(window.ScrollTrigger);
  if (G && window.SplitText) G.registerPlugin(window.SplitText);

  /* buttery scroll (Lenis), synced with ScrollTrigger; anchors scroll smoothly too */
  Kit.smooth = function () {
    if (reduce || !window.Lenis) return null;
    var lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, anchors: { offset: -16 }, autoRaf: !G });
    if (G) {
      if (window.ScrollTrigger) lenis.on('scroll', window.ScrollTrigger.update);
      G.ticker.add(function (t) { lenis.raf(t * 1000); });
      G.ticker.lagSmoothing(0);
    }
    Kit.lenis = lenis;
    return lenis;
  };
  Kit.pause = function (on) { if (Kit.lenis) on ? Kit.lenis.stop() : Kit.lenis.start(); };

  /* text reveal: words rise out of a mask when they enter the screen */
  Kit.reveal = function (selector) {
    var els = document.querySelectorAll(selector);
    if (reduce || !G || !window.SplitText || !window.ScrollTrigger) return;
    els.forEach(function (el) {
      var split = window.SplitText.create(el, { type: 'words', mask: 'words' });
      G.from(split.words, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.045,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
  };
  /* fade-up for blocks */
  Kit.rise = function (selector) {
    if (reduce || !G || !window.ScrollTrigger) return;
    document.querySelectorAll(selector).forEach(function (el) {
      G.from(el, { y: 28, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
  };

  /* rolling digits (idea from React Bits "Counter"): each digit is a 0-9 strip that rolls to its value */
  Kit.roll = function (el, text) {
    el.setAttribute('aria-label', text);
    var old = el._roll || '';
    if (old.length !== text.length || !el.querySelector('.kr-d')) {
      el.textContent = '';
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        if (/\d/.test(ch)) {
          var d = document.createElement('span'); d.className = 'kr-d'; d.setAttribute('aria-hidden', 'true');
          var s = document.createElement('span'); s.className = 'kr-s';
          for (var n = 0; n < 10; n++) { var x = document.createElement('span'); x.textContent = n; s.appendChild(x); }
          d.appendChild(s); el.appendChild(d);
          var from = /\d/.test(old.charAt(i)) ? +old.charAt(i) : 0;
          s.style.transform = 'translateY(' + (-from * 10) + '%)';
        } else {
          var c = document.createElement('span'); c.className = 'kr-c'; c.setAttribute('aria-hidden', 'true'); c.textContent = ch; el.appendChild(c);
        }
      }
      void el.offsetWidth;
    }
    void el.offsetWidth; // start from the current digits, even after a re-render
    var strips = el.querySelectorAll('.kr-s'), k = 0;
    for (var j = 0; j < text.length; j++) {
      if (/\d/.test(text.charAt(j))) {
        var st = strips[k++];
        st.style.transitionDelay = reduce ? '0s' : (k * 0.035) + 's';
        st.style.transform = 'translateY(' + (-text.charAt(j) * 10) + '%)';
      }
    }
    el._roll = text;
  };

  /* error shake */
  Kit.shake = function (el) {
    if (reduce || !G) return;
    G.fromTo(el, { x: 0 }, { keyframes: { x: [-9, 8, -6, 4, -2, 0] }, duration: 0.42, ease: 'power1.out', clearProps: 'x' });
  };

  /* button text swap + drawn check (success state), then back */
  Kit.success = function (btn, text, ms) {
    if (btn._busy) clearTimeout(btn._busy);
    var orig = btn._orig || (btn._orig = btn.innerHTML);
    btn.classList.add('k-ok');
    btn.innerHTML = '<span class="k-swap"><svg class="k-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + text + '</span>';
    btn._busy = setTimeout(function () {
      btn.classList.remove('k-ok');
      btn.innerHTML = '<span class="k-swap">' + orig + '</span>';
      btn._busy = 0;
    }, ms || 1400);
  };

  /* coin / confetti burst from an element */
  Kit.burst = function (from, opts) {
    if (reduce || !G) return;
    opts = opts || {};
    var r = from.getBoundingClientRect(), n = opts.count || 14;
    var colors = opts.colors || ['#f0bd52', '#ffd77a', '#e0a232'];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      p.className = 'k-bit' + (opts.round === false ? '' : ' round');
      p.style.background = colors[i % colors.length];
      p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top + r.height / 2) + 'px';
      document.body.appendChild(p);
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 90 + Math.random() * 120;
      (function (p) {
        G.to(p, { x: Math.cos(a) * v, y: Math.sin(a) * v, rotation: Math.random() * 360, duration: 0.55, ease: 'power3.out' });
        G.to(p, { y: '+=' + (60 + Math.random() * 60), autoAlpha: 0, scale: 0.4, duration: 0.6, delay: 0.45, ease: 'power2.in', onComplete: function () { p.remove(); } });
      })(p);
    }
  };

  /* input clear with dissolve: the typed value floats up and blurs away */
  Kit.dissolve = function (input) {
    var v = input.value;
    input.value = '';
    if (reduce || !G || !v) return;
    var r = input.getBoundingClientRect(), cs = getComputedStyle(input);
    var ghost = document.createElement('span');
    ghost.className = 'k-ghost';
    ghost.style.cssText = 'left:' + (r.left + parseFloat(cs.paddingLeft)) + 'px;top:' + r.top + 'px;height:' + r.height + 'px;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing + ';color:' + cs.color;
    v.split('').forEach(function (ch) { var s = document.createElement('span'); s.textContent = ch; ghost.appendChild(s); });
    document.body.appendChild(ghost);
    G.to(ghost.children, { y: function () { return -20 - Math.random() * 30; }, x: function () { return (Math.random() - 0.5) * 24; }, filter: 'blur(6px)', autoAlpha: 0, duration: 0.6, stagger: 0.03, ease: 'power2.out', onComplete: function () { ghost.remove(); } });
  };

  /* hold to confirm (idea from React Bits "HoldButton"): pointer or Space/Enter, held for ms */
  Kit.hold = function (btn, ms, onDone) {
    ms = ms || 1200;
    var fill = document.createElement('span'); fill.className = 'k-hold'; fill.setAttribute('aria-hidden', 'true');
    btn.appendChild(fill); btn.classList.add('k-holdbtn');
    var t0 = 0, raf = 0, timer = 0;
    function tick() {
      if (!t0) return;
      fill.style.transform = 'scaleX(' + Math.min(1, (performance.now() - t0) / ms) + ')';
      raf = requestAnimationFrame(tick);
    }
    function go(e) {
      if (e && e.button > 0) return;
      if (t0) return;
      t0 = performance.now(); raf = requestAnimationFrame(tick);
      timer = setTimeout(function () { stop(); onDone(); }, ms);
    }
    function stop() { t0 = 0; clearTimeout(timer); cancelAnimationFrame(raf); fill.style.transform = 'scaleX(0)'; }
    btn.addEventListener('pointerdown', go);
    ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (ev) { btn.addEventListener(ev, stop); });
    btn.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); go(); } });
    btn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') stop(); });
    btn.addEventListener('click', function (e) { e.preventDefault(); });
  };

  /* toast that springs in and can be swiped away */
  Kit.toast = function (el) {
    var sx = 0, dx = 0, drag = false;
    el.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; drag = true; sx = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', function (e) { if (!drag) return; dx = e.clientX - sx; el.style.setProperty('--kx', dx + 'px'); el.style.opacity = String(1 - Math.min(1, Math.abs(dx) / 220)); });
    el.addEventListener('pointerup', function () {
      if (!drag) return; drag = false;
      if (Math.abs(dx) > 80) el.classList.remove('show');
      el.style.removeProperty('--kx'); el.style.opacity = ''; dx = 0;
    });
  };

  /* magnet (idea from React Bits "Magnet"): the element leans toward a nearby pointer */
  Kit.magnet = function (sel, pull) {
    if (reduce || !G || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    pull = pull || 0.3;
    document.querySelectorAll(sel).forEach(function (el) {
      var xTo = G.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.45)' }), yTo = G.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * pull); yTo((e.clientY - r.top - r.height / 2) * pull);
      });
      el.addEventListener('pointerleave', function () { xTo(0); yTo(0); });
    });
  };

  window.Kit = Kit;
})();
