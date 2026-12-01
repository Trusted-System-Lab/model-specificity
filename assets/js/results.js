/* The evaluation: the cross-model matrix as lenses, the sweep over recoding strength,
   the vision-language results, the adaptive adversary and the language models. */
(function () {
  "use strict";
  var C = window.COO, D = window.COO_DATA, P = window.COO_POINTS;
  if (!D) return;
  var BLUE = "#2748E6", CORAL = "#F0553A", INK = "#17163F", INK2 = "#55526F", INK3 = "#8A869C", LINE = "#E4DDCE", CARD = "#FBF8F1";
  var DUST = ["#FF7A5C", "#FF9466", "#FFB067", "#FFCB73", "#FFE0A3"];
  function pct(v) { return v.toFixed(1); }

  /* ------------------------------------------------------------------ the matrix */
  (function matrix() {
    var grid = C.$("#mxGrid"), say = C.$("#mxSay");
    if (!grid || !P) return;
    var src = P.icon_coarse, N = src.u.length, U = src.u, V = src.v, Z = src.z.map(function (z) { return C.clamp(z, -2.3, 2.3); });
    var half = 0, i;
    for (i = 0; i < N; i++) half = Math.max(half, Math.abs(U[i]), Math.abs(V[i]));
    var order = Z.map(function (z, j) { return [z, j]; }).sort(function (a, b) { return a[0] - b[0]; }), Q = new Uint8Array(N);
    order.forEach(function (r, j) { Q[r[1]] = Math.min(4, Math.floor((j / N) * 5)); });
    var TILT = (-18 * Math.PI) / 180, AX = Math.cos(TILT), AY = Math.sin(TILT), SIG = 0.56;

    /* a lens shows the icon as sharp as the share of clean accuracy that is kept */
    function lens(cv, share, own) {
      var f = C.fitCanvas(cv), ctx = cv.getContext("2d"), r = Math.min(f.w, f.h) / 2;
      ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
      ctx.clearRect(0, 0, f.w, f.h);
      var g = ctx.createRadialGradient(r * 0.7, r * 0.65, r * 0.1, r, r, r);
      if (own) { g.addColorStop(0, "#4F6DFF"); g.addColorStop(1, "#1F3BD2"); } else { g.addColorStop(0, "#2D2B78"); g.addColorStop(1, "#0C0B28"); }
      ctx.beginPath(); ctx.arc(r, r, r, 0, 6.2832); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(r, r, r - 0.5, 0, 6.2832); ctx.clip();
      var th = Math.asin(C.clamp(1 - share, 0, 1)), c1 = Math.cos(th) - 1, s1 = Math.sin(th);
      var fit = (r * 0.7) / half, ds = Math.max(1, r / 30), step = r < 30 ? 2 : 1, j, c;
      for (c = 0; c < (own ? 1 : 5); c++) {
        ctx.fillStyle = own ? "#FFF9EC" : DUST[c];
        for (j = 0; j < N; j += step) {
          if (!own && Q[j] !== c) continue;
          var sh = c1 * (U[j] * AX + V[j] * AY) + s1 * Z[j] * SIG;
          ctx.fillRect(r + (U[j] + sh * AX) * fit - ds / 2, r - (V[j] + sh * AY) * fit - ds / 2, ds, ds);
        }
      }
      ctx.restore();
    }

    var set = "imagenet", row = -1, cells = [], heads = [], shares = [];
    function name(el, m) {
      if (m.indexOf("MambaVision") < 0) { el.appendChild(document.createTextNode(m)); return; }
      el.appendChild(C.el("span", "full", m)); el.appendChild(C.el("span", "short", m.replace("MambaVision", "Mamba")));
    }
    var corner = C.el("div", "mx__corner"); corner.appendChild(C.el("span", null, "recoded for ↓")); corner.appendChild(document.createElement("br")); corner.appendChild(C.el("span", null, "read by →"));
    grid.appendChild(corner);
    D.models.forEach(function (m, c) {
      var h = C.el("div", "mx__h"); name(h, m);
      var s = C.el("small"); h.appendChild(s); heads.push(s);
      grid.appendChild(h);
    });
    D.models.forEach(function (m, r) {
      var b = C.el("button", "mx__r"); name(b, m);
      b.type = "button";
      b.setAttribute("aria-label", "Inputs recoded for " + m);
      b.addEventListener("click", function () { pick(row === r ? -1 : r); });
      b.addEventListener("mouseenter", function () { hover(r); });
      b.addEventListener("focus", function () { hover(r); });
      grid.appendChild(b);
      cells[r] = []; shares[r] = [];
      D.models.forEach(function (m2, c) {
        var cell = C.el("div", "mx__c" + (r === c ? " is-own" : ""));
        var cv = document.createElement("canvas"), v = C.el("b");
        cell.appendChild(cv); cell.appendChild(v);
        cell.addEventListener("mouseenter", function () { hover(r); });
        cell.addEventListener("mouseleave", function () { C.tip.hide(); });
        cell.addEventListener("click", function () { pick(row === r ? -1 : r); });
        grid.appendChild(cell);
        cells[r][c] = { el: cell, cv: cv, v: v, btn: b };
        shares[r][c] = 1;
      });
    });
    grid.addEventListener("mouseleave", function () { hover(-1); });
    function tip(r, c, cell) {
      var T = D.table1[set], b = cell.getBoundingClientRect();
      C.tip.show(b.left + b.width / 2, b.top + 4, function (t) {
        t.appendChild(C.el("small", null, "recoded for " + D.models[r] + ", read by " + D.models[c]));
        t.appendChild(C.el("b", null, pct(T.rows[r][c]) + "%"));
        t.appendChild(C.el("small", null, "clean inputs: " + pct(T.base[c]) + "%"));
      });
    }
    var hov = -1;
    function mark() {
      var r = hov >= 0 ? hov : row;
      grid.classList.toggle("has-row", r >= 0);
      cells.forEach(function (line, i) {
        line.forEach(function (cell) { cell.el.classList.toggle("is-row", i === r); cell.btn.classList.toggle("is-row", i === r); });
      });
      sentence(r);
    }
    function hover(r) { hov = r; mark(); }
    function pick(r) { row = r; mark(); }
    function sentence(r) {
      if (!say) return;
      var T = D.table1[set];
      say.textContent = "";
      function add(tag, text) { say.appendChild(tag ? C.el(tag, null, text) : document.createTextNode(text)); }
      if (r < 0) {
        var dg = [], off = [];
        T.rows.forEach(function (line, i) { line.forEach(function (v, j) { (i === j ? dg : off).push(v); }); });
        add(null, "On the diagonal the authorized model keeps "); add("b", pct(Math.min.apply(0, dg)) + "–" + pct(Math.max.apply(0, dg)) + "%");
        add(null, " (" + pct(Math.min.apply(0, T.base)) + "–" + pct(Math.max.apply(0, T.base)) + "% on clean inputs). Off the diagonal the other models reach ");
        add("i", pct(Math.min.apply(0, off)) + "–" + pct(Math.max.apply(0, off)) + "%"); add(null, T.chance >= 1 ? ", where chance is " + T.chance + "%." : ".");
        return;
      }
      var others = T.rows[r].filter(function (v, j) { return j !== r; });
      add(null, "Recoded for " + D.models[r] + ": " + D.models[r] + " keeps "); add("b", pct(T.rows[r][r]) + "%");
      add(null, " (" + pct(T.base[r]) + "% on clean inputs). The other four reach ");
      add("i", pct(Math.min.apply(0, others)) + "–" + pct(Math.max.apply(0, others)) + "%"); add(null, ".");
    }
    function paint(k) {
      var T = D.table1[set];
      cells.forEach(function (line, r) {
        line.forEach(function (cell, c) {
          var target = C.clamp(T.rows[r][c] / T.base[c], 0, 1);
          var s = k >= 1 ? target : C.lerp(cell.from, target, k);
          shares[r][c] = s;
          lens(cell.cv, s, r === c);
        });
      });
    }
    function show(animated) {
      var T = D.table1[set];
      heads.forEach(function (h, c) { h.textContent = "clean " + pct(T.base[c]); });
      cells.forEach(function (line, r) { line.forEach(function (cell, c) { cell.v.textContent = pct(T.rows[r][c]); cell.from = shares[r][c]; }); });
      if (animated && !C.reduced) C.tween(0.9, paint, null, C.ease.inOut); else paint(1);
      mark();
    }
    C.seg(C.$("#mxSet"), function (d) { set = d.set; show(true); });
    var started = false;
    C.once(grid, function () {
      started = true;
      cells.forEach(function (line) { line.forEach(function (cell) { cell.from = 1; }); });
      show(false);
      if (!C.reduced) { cells.forEach(function (line, r) { line.forEach(function (cell, c) { shares[r][c] = 1; cell.from = 1; }); }); C.tween(1.4, paint, null, C.ease.inOut); }
    }, "0px");
    var rt = 0;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (started) paint(1); }, 150); });
    show(false);
  })();

  /* ------------------------------------------------------------------ accuracy against recoding strength */
  (function sweep() {
    var svg = C.$("#sweepSvg"), F = D.fig3;
    if (!svg) return;
    var W = C.clamp(Math.round(svg.parentElement.clientWidth - 30), 320, 560), H = W < 440 ? 270 : 300;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var m = { l: 36, r: 16, t: 24, b: 44 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    function X(p) { return m.l + ((45 - p) / 45) * pw; }
    function Y(v) { return m.t + (1 - v / 90) * ph; }
    [0, 20, 40, 60, 80].forEach(function (v) {
      C.svg("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "gr" }, svg);
      var t = C.svg("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end", class: "ax-t" }, svg); t.textContent = v;
    });
    F.psnr.forEach(function (p, i) {
      if (i % 2 && W < 440) return;
      var t = C.svg("text", { x: X(p), y: H - m.b + 18, "text-anchor": "middle", class: "ax-t" }, svg); t.textContent = p;
    });
    var tl = C.svg("text", { x: m.l, y: H - 6, class: "ax-l" }, svg); tl.textContent = "← weaker";
    var tm = C.svg("text", { x: m.l + pw / 2, y: H - 6, "text-anchor": "middle", class: "ax-l" }, svg); tm.textContent = "PSNR (dB)";
    var tr = C.svg("text", { x: W - m.r, y: H - 6, "text-anchor": "end", class: "ax-l" }, svg); tr.textContent = "stronger →";
    var def = C.svg("line", { x1: X(20), x2: X(20), y1: m.t - 6, y2: H - m.b, stroke: INK, "stroke-width": 1 }, svg);
    var defT = C.svg("text", { x: X(20) + 6, y: m.t - 8, class: "ax-l", "font-weight": 600, fill: INK }, svg); defT.textContent = "20 dB, the default";
    var area = C.svg("path", { fill: INK, opacity: 0.06 }, svg);
    var lo = C.svg("path", { fill: "none", stroke: CORAL, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    var hi = C.svg("path", { fill: "none", stroke: BLUE, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    var mA = C.svg("circle", { r: 5, fill: BLUE, stroke: CARD, "stroke-width": 2 }, svg), mU = C.svg("circle", { r: 5, fill: CORAL, stroke: CARD, "stroke-width": 2 }, svg);
    var cross = C.svg("line", { y1: m.t, y2: H - m.b, stroke: INK3, "stroke-width": 1, visibility: "hidden" }, svg);
    var hA = C.svg("circle", { r: 4.5, fill: BLUE, stroke: CARD, "stroke-width": 2, visibility: "hidden" }, svg), hU = C.svg("circle", { r: 4.5, fill: CORAL, stroke: CARD, "stroke-width": 2, visibility: "hidden" }, svg);
    var hit = C.svg("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent" }, svg);
    var key = "ViT", a = F.authorized[key].slice(), u = F.unauthorized[key].slice();
    function path(arr) { return arr.map(function (v, i) { return (i ? "L" : "M") + X(F.psnr[i]).toFixed(1) + " " + Y(v).toFixed(1); }).join(""); }
    function render() {
      hi.setAttribute("d", path(a)); lo.setAttribute("d", path(u));
      area.setAttribute("d", path(a) + u.map(function (v, i) { var j = u.length - 1 - i; return "L" + X(F.psnr[j]).toFixed(1) + " " + Y(u[j]).toFixed(1); }).join("") + "Z");
      var i20 = F.psnr.indexOf(20);
      mA.setAttribute("cx", X(20)); mA.setAttribute("cy", Y(a[i20])); mU.setAttribute("cx", X(20)); mU.setAttribute("cy", Y(u[i20]));
    }
    function to(k2) {
      var a0 = a.slice(), u0 = u.slice(), a1 = F.authorized[k2], u1 = F.unauthorized[k2];
      key = k2;
      C.tween(0.7, function (t) {
        a = a0.map(function (v, i) { return C.lerp(v, a1[i], t); }); u = u0.map(function (v, i) { return C.lerp(v, u1[i], t); });
        render();
      });
    }
    C.seg(C.$("#sweepModel"), function (d) { to(d.m); });
    function move(e) {
      var r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W;
      var p = 45 - ((x - m.l) / pw) * 45, i = C.clamp(Math.round((45 - p) / 5), 0, F.psnr.length - 1);
      var A = F.authorized[key][i], Uv = F.unauthorized[key][i], cx = X(F.psnr[i]);
      cross.setAttribute("x1", cx); cross.setAttribute("x2", cx);
      hA.setAttribute("cx", cx); hA.setAttribute("cy", Y(A)); hU.setAttribute("cx", cx); hU.setAttribute("cy", Y(Uv));
      [cross, hA, hU].forEach(function (n) { n.setAttribute("visibility", "visible"); });
      C.tip.show(r.left + (cx / W) * r.width, r.top + (Y(Math.max(A, Uv)) / H) * r.height - 4, function (t) {
        t.appendChild(C.el("small", null, F.psnr[i] + " dB"));
        var s1 = C.el("span"); s1.style.setProperty("--c", "#6E8BFF"); s1.appendChild(C.el("b", null, pct(A) + "%")); s1.appendChild(document.createTextNode(" " + F.names[key] + ", authorized")); t.appendChild(s1);
        var s2 = C.el("span"); s2.style.setProperty("--c", "#FF8F76"); s2.appendChild(C.el("b", null, pct(Uv) + "%")); s2.appendChild(document.createTextNode(" ResNet-50")); t.appendChild(s2);
      });
    }
    function out() { [cross, hA, hU].forEach(function (n) { n.setAttribute("visibility", "hidden"); }); C.tip.hide(); }
    hit.addEventListener("pointermove", move); hit.addEventListener("pointerdown", move); hit.addEventListener("pointerleave", out);
    render();
    var strip = C.$("#sweepStrip");
    if (strip) for (var i = 1; i <= 9; i++) { var im = new Image(); im.loading = "lazy"; im.alt = ""; im.width = 240; im.height = 240; im.src = "assets/img/strength_" + i + ".jpg"; strip.appendChild(im); }
  })();

  /* ------------------------------------------------------------------ vision-language models */
  (function vlm() {
    var box = C.$("#vlmBars"), M = D.mmbench;
    if (box)
    [["own", "authorized"], ["other", "not authorized"]].forEach(function (g) {
      var d = M[g[0]], el = C.el("div", "vbar vbar--" + g[0]);
      var h = C.el("div", "vbar__h"); h.appendChild(C.el("b", null, d.name)); h.appendChild(C.el("span", null, g[1])); el.appendChild(h);
      var rows = C.el("div", "vbar__rows");
      [["clean", d.clean[0], ""], ["recoded", d.nte[0], " is-nte"]].forEach(function (r) {
        var row = C.el("div", "vbar__row" + r[2]); row.appendChild(C.el("span", null, r[0]));
        var bar = C.el("i"); bar.style.setProperty("--w", "0%"); row.appendChild(bar); row.appendChild(C.el("b", null, pct(r[1])));
        rows.appendChild(row);
        C.once(row, function () { requestAnimationFrame(function () { bar.style.setProperty("--w", r[1] + "%"); }); }, "-20px");
      });
      el.appendChild(rows); box.appendChild(el);
    });
    var list = C.$("#chatList"), img = C.$("#chatImg"), chat = C.$("#chat");
    function fill(mode) {
      list.textContent = "";
      chat.classList.toggle("is-clean", mode === "clean");
      img.src = mode === "clean" ? "assets/img/street_clean.png" : "assets/img/street_nte.png";
      D.chat[mode].forEach(function (r) {
        var li = C.el("li", r.own ? "is-own" : ""), who = C.el("b", null, r.who);
        who.appendChild(C.el("small", null, r.own ? "authorized" : "not authorized"));
        var p = C.el("p");
        r.text.forEach(function (piece) { p.appendChild(typeof piece === "string" ? document.createTextNode(piece) : C.el("mark", null, piece[0])); });
        li.appendChild(who); li.appendChild(p); list.appendChild(li);
      });
    }
    C.seg(C.$("#chatMode"), function (d) { fill(d.mode); });
    fill("nte");
  })();

  /* ------------------------------------------------------------------ the adaptive adversary */
  (function adaptive() {
    var svg = C.$("#aaSvg"), T = D.table4;
    if (!svg) return;
    var W = 420, x0 = 104, x1 = 404, top = 26, rh = 32;
    function X(v) { return x0 + (v / 100) * (x1 - x0); }
    [0, 50, 100].forEach(function (v) {
      C.svg("line", { x1: X(v), x2: X(v), y1: top - 6, y2: top + rh * 5 - 6, class: "gr" }, svg);
      var t = C.svg("text", { x: X(v), y: top + rh * 5 + 12, "text-anchor": "middle", class: "ax-t" }, svg); t.textContent = v + "%";
    });
    C.svg("line", { x1: X(10), x2: X(10), y1: top - 12, y2: top + rh * 5 - 6, stroke: INK, "stroke-width": 1 }, svg);
    var ch = C.svg("text", { x: X(10) + 5, y: top - 14, class: "ax-l", fill: INK, "font-weight": 600 }, svg); ch.textContent = "chance 10%";
    D.models.forEach(function (m, i) {
      var y = top + rh * i + 10;
      var lab = C.svg("text", { x: x0 - 12, y: y + 4, "text-anchor": "end", class: "ax-l" }, svg); lab.textContent = m;
      C.svg("line", { x1: X(T.tuned[i]), x2: X(T.clean[i]), y1: y, y2: y, stroke: LINE, "stroke-width": 2 }, svg);
      var c1 = C.svg("circle", { cx: X(T.clean[i]), cy: y, r: 5, fill: INK, stroke: CARD, "stroke-width": 2 }, svg);
      var c2 = C.svg("circle", { cx: X(T.clean[i]), cy: y, r: 5.5, fill: CORAL, stroke: CARD, "stroke-width": 2 }, svg);
      var hit = C.svg("rect", { x: 0, y: y - rh / 2, width: W, height: rh, fill: "transparent" }, svg);
      hit.addEventListener("pointermove", function (e) {
        C.tip.show(e.clientX, svg.getBoundingClientRect().top + ((y - 12) / 210) * svg.getBoundingClientRect().height, function (t) {
          t.appendChild(C.el("small", null, m + " as the attacker"));
          var s1 = C.el("span"); s1.style.setProperty("--c", "#FFF9EC"); s1.appendChild(C.el("b", null, pct(T.clean[i]) + "%")); s1.appendChild(document.createTextNode(" clean inputs")); t.appendChild(s1);
          var s2 = C.el("span"); s2.style.setProperty("--c", "#FF8F76"); s2.appendChild(C.el("b", null, pct(T.attacker[i]) + "%")); s2.appendChild(document.createTextNode(" recoded inputs")); t.appendChild(s2);
          var s3 = C.el("span"); s3.style.setProperty("--c", "#FF8F76"); s3.appendChild(C.el("b", null, pct(T.tuned[i]) + "%")); s3.appendChild(document.createTextNode(" after fine-tuning on them")); t.appendChild(s3);
        });
      });
      hit.addEventListener("pointerleave", function () { C.tip.hide(); });
      C.once(svg, function () {
        if (C.reduced) { c2.setAttribute("cx", X(T.tuned[i])); return; }
        setTimeout(function () {
          C.tween(1.1, function (k) { c2.setAttribute("cx", X(C.lerp(T.clean[i], T.tuned[i], k))); }, null, C.ease.inOut);
        }, 150 + i * 110);
      }, "-60px");
    });
  })();

})();
