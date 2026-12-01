/* Shared helpers: small maths, visibility, tweens, the tooltip, segmented controls, sliders, navigation. */
(function () {
  "use strict";
  var COO = (window.COO = window.COO || {});
  var d = document;
  d.documentElement.classList.remove("no-js");

  COO.$ = function (s, r) { return (r || d).querySelector(s); };
  COO.$$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  COO.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  COO.lerp = function (a, b, t) { return a + (b - a) * t; };
  COO.ease = {
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    out5: function (t) { return 1 - Math.pow(1 - t, 5); }
  };
  COO.reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  COO.dpr = function () { return Math.min(window.devicePixelRatio || 1, 2); };

  /* a small seeded generator, so that every visitor sees the same clouds */
  COO.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  COO.gauss = function (rnd) {
    var u = 0, v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  COO.onVisible = function (el, cb, margin) {
    if (!("IntersectionObserver" in window)) { cb(true); return null; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); }, { rootMargin: margin || "0px" });
    io.observe(el);
    return io;
  };
  COO.once = function (el, cb, margin) {
    if (!("IntersectionObserver" in window)) { cb(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); cb(); }
    }, { rootMargin: margin || "300px" });
    io.observe(el);
  };

  /* a frame loop that can be started and stopped */
  COO.loop = function (fn) {
    var on = false, id = 0, last = 0;
    function tick(t) {
      if (!on) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0);
      last = t;
      fn(t / 1000, dt);
      if (on) id = requestAnimationFrame(tick);
    }
    return {
      start: function () { if (!on) { on = true; last = performance.now(); id = requestAnimationFrame(tick); } },
      stop: function () { on = false; cancelAnimationFrame(id); },
      isOn: function () { return on; }
    };
  };
  COO.tween = function (dur, step, done, ease) {
    var t0 = performance.now(), e = ease || COO.ease.inOut, dead = false;
    if (COO.reduced) { step(1); if (done) done(); return function () {}; }
    function f(now) {
      if (dead) return;
      var k = COO.clamp((now - t0) / (dur * 1000), 0, 1);
      step(e(k));
      if (k < 1) requestAnimationFrame(f); else if (done) done();
    }
    requestAnimationFrame(f);
    return function () { dead = true; };
  };

  /* canvas sized to its box, in device pixels */
  COO.fitCanvas = function (cv) {
    var r = cv.getBoundingClientRect(), dpr = COO.dpr();
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: r.width, h: r.height, dpr: dpr };
  };

  /* tooltip: one for the page */
  var tip = COO.$("#tip");
  COO.tip = {
    show: function (x, y, build) {
      if (!tip) return;
      tip.textContent = "";
      build(tip);
      tip.hidden = false;
      var w = tip.offsetWidth, vw = window.innerWidth;
      var cx = COO.clamp(x, w / 2 + 8, vw - w / 2 - 8);
      tip.style.left = cx + "px";
      tip.style.top = Math.max(y, tip.offsetHeight + 20) + "px";
    },
    hide: function () { if (tip) tip.hidden = true; }
  };
  COO.el = function (tag, cls, text) {
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  COO.svg = function (tag, attrs, parent) {
    var e = d.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  /* segmented controls: buttons with aria-checked or aria-selected */
  COO.seg = function (root, cb) {
    if (!root) return;
    var attr = root.getAttribute("role") === "tablist" ? "aria-selected" : "aria-checked";
    var btns = COO.$$("button", root);
    function pick(b, silent) {
      btns.forEach(function (o) { o.setAttribute(attr, o === b ? "true" : "false"); });
      if (!silent) cb(b.dataset, b);
    }
    btns.forEach(function (b, i) {
      b.addEventListener("click", function () { pick(b); });
      b.addEventListener("keydown", function (e) {
        var j = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : -9;
        if (j === -9) return;
        e.preventDefault();
        var t = btns[(j + btns.length) % btns.length];
        t.focus();
        pick(t);
      });
    });
    return { set: function (i, silent) { pick(btns[i], silent); } };
  };

  /* range inputs paint their own filled part */
  function paint(inp) {
    var a = +inp.min || 0, b = +inp.max || 100;
    inp.style.setProperty("--v", ((inp.value - a) / (b - a)) * 100 + "%");
  }
  COO.paintRange = paint;
  COO.$$('input[type="range"]').forEach(function (inp) {
    paint(inp);
    inp.addEventListener("input", function () { paint(inp); });
  });

  /* reveal on scroll */
  if ("IntersectionObserver" in window && !COO.reduced) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    COO.$$(".rv").forEach(function (e) { io.observe(e); });
  } else {
    COO.$$(".rv").forEach(function (e) { e.classList.add("in"); });
  }

  /* numbers that count up once */
  COO.$$("[data-count]").forEach(function (e) {
    var v = parseFloat(e.dataset.count), dec = +e.dataset.dec || 0;
    if (COO.reduced) return;
    e.textContent = (0).toFixed(dec);
    COO.once(e, function () {
      COO.tween(1.3, function (k) { e.textContent = (v * k).toFixed(dec); }, null, COO.ease.out5);
    }, "-40px");
  });

  /* navigation: solid after the title, the current section marked */
  var nav = COO.$("#nav"), hero = COO.$("#top");
  function onScroll() {
    if (!nav || !hero) return;
    nav.classList.toggle("is-solid", window.scrollY > hero.offsetHeight * 0.55);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  var links = COO.$$(".nav__links a");
  if ("IntersectionObserver" in window && links.length) {
    var seen = {};
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
      var cur = null;
      links.forEach(function (a) { var id = a.getAttribute("href").slice(1); if (seen[id]) cur = id; });
      links.forEach(function (a) { a.classList.toggle("is-on", a.getAttribute("href").slice(1) === cur); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(function (a) { var s = COO.$(a.getAttribute("href")); if (s) io2.observe(s); });
  }

  /* copy the BibTeX entry */
  var bibBtn = COO.$("#bibCopy"), bib = COO.$("#bib");
  if (bibBtn && bib) {
    bibBtn.addEventListener("click", function () {
      var text = bib.textContent;
      var label = COO.$("span", bibBtn);
      function ok() { label.textContent = "Copied"; setTimeout(function () { label.textContent = "Copy BibTeX"; }, 1800); }
      function byHand() {
        var r = d.createRange(); r.selectNodeContents(bib);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        try { if (d.execCommand("copy")) ok(); } catch (e) {}
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, byHand);
      else byHand();
    });
  }
})();
