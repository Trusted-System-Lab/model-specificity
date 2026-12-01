/* The eye figure. Each model is an eye; its line of sight is a direction it is insensitive to.
   Recoding slides every point of the data along the line of sight of the authorized model.
   Three dimensions stand for 768, and the angles between the eyes are for the picture only. */
(function () {
  "use strict";
  var C = window.COO, P = window.COO_POINTS;
  var root = C.$("#eyes"), stage = C.$("#eyes .eyes__stage"), cv = C.$("#eyesCanvas");
  if (!root || !stage || !cv || !P) return;
  var ctx = cv.getContext("2d");
  var lensCv = document.createElement("canvas"), lctx = lensCv.getContext("2d");

  var src = window.innerWidth < 700 ? P.icon_coarse : P.icon;
  var N = src.u.length, PU = src.u, PV = src.v;
  var PZ = src.z.map(function (z) { return C.clamp(z, -2.3, 2.3); });
  var HU = 0, HV = 0, i;
  for (i = 0; i < N; i++) { HU = Math.max(HU, Math.abs(PU[i])); HV = Math.max(HV, Math.abs(PV[i])); }
  var rank = PZ.map(function (z, j) { return [z, j]; }).sort(function (a, b) { return a[0] - b[0]; });
  var QUANT = new Uint8Array(N);
  rank.forEach(function (r, j) { QUANT[r[1]] = Math.min(4, Math.floor((j / N) * 5)); });

  var RAD = Math.PI / 180, TILT = -18 * RAD, THETA = [0, 25 * RAD, 50 * RAD], SIGMA = 0.5, DIST = 2.8;
  var BOX = [HU + 0.42, HV + 0.16, SIGMA * 2.3 + 0.12];
  var COL = { cream: "#FFF9EC", blue: "#7C96FF", coral: "#FF8F76", gold: "#FFC24A", ink: "#121136" };
  var DUST = ["#FF7A5C", "#FF9466", "#FFB067", "#FFCB73", "#FFE0A3"];
  var CAP = [
    "Each model is an eye, and the data is a cloud of points. Before recoding, every model reads the picture.",
    "Recoding slides every point along the line of sight of the blue eye. Its lens still shows the picture. The other two eyes see the points come apart.",
    "This is the cloud from where the blue eye looks. Every point has moved along its line of sight, so for this eye the picture is unchanged."
  ];

  function sightOf(t) { return [-Math.sin(t) * Math.cos(TILT), -Math.sin(t) * Math.sin(TILT), Math.cos(t)]; }
  function frameOf(t) {               // rows: the reader's image axes and its line of sight
    var ax = Math.sin(TILT), ay = -Math.cos(TILT), c = Math.cos(t), s = Math.sin(t), k = 1 - c;
    return [c + k * ax * ax, k * ax * ay, -s * ay, k * ax * ay, c + k * ay * ay, s * ax, s * ay, -s * ax, c];
  }
  function orbit(az, el) {
    var ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    return [ca, 0, sa, -sa * se, ce, ca * se, -sa * ce, -se, ca * ce];
  }
  function m2q(m) {
    var tr = m[0] + m[4] + m[8], S;
    if (tr > 0) { S = Math.sqrt(tr + 1) * 2; return [(m[7] - m[5]) / S, (m[2] - m[6]) / S, (m[3] - m[1]) / S, 0.25 * S]; }
    if (m[0] > m[4] && m[0] > m[8]) { S = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [0.25 * S, (m[1] + m[3]) / S, (m[2] + m[6]) / S, (m[7] - m[5]) / S]; }
    if (m[4] > m[8]) { S = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / S, 0.25 * S, (m[5] + m[7]) / S, (m[2] - m[6]) / S]; }
    S = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2;
    return [(m[2] + m[6]) / S, (m[5] + m[7]) / S, 0.25 * S, (m[3] - m[1]) / S];
  }
  function q2m(q) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
            2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
            2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
  }
  function slerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
    if (d < 0) { d = -d; s = -1; }
    var ka, kb;
    if (d > 0.9995) { ka = 1 - t; kb = t; } else {
      var th = Math.acos(d), sn = Math.sin(th);
      ka = Math.sin((1 - t) * th) / sn; kb = Math.sin(t * th) / sn;
    }
    var q = [ka * a[0] + s * kb * b[0], ka * a[1] + s * kb * b[1], ka * a[2] + s * kb * b[2], ka * a[3] + s * kb * b[3]];
    var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  }

  /* ---- state ---- */
  var AZ0 = 38 * RAD, EL0 = 20 * RAD;
  var st = { view: 0, strength: 0, own: 0, az: AZ0, el: EL0, cam: 0 };   // cam: 0 = the outside view, 1 = from the authorized eye
  var dirty = true, lensDirty = true, touched = false, cancel = [], inView = false, sway = 0, drag = null;
  var names = ["", "", ""];
  function relabel() {
    var others = ["'", "''"], j = 0;
    for (var e = 0; e < 3; e++) names[e] = e === st.own ? "*" : others[j++];
  }
  relabel();

  /* ---- drawing ---- */
  var R = orbit(AZ0, EL0), unit = 80, cx = 0, cy = 0, W = 0, H = 0;
  function pr(u, v, w) {
    return [cx + (R[0] * u + R[1] * v + R[2] * w) * unit, cy - (R[3] * u + R[4] * v + R[5] * w) * unit, R[6] * u + R[7] * v + R[8] * w];
  }
  function star(c, x, y, r, color) {
    c.beginPath();
    for (var a = 0; a < 10; a++) {
      var rr = a % 2 ? r * 0.44 : r, an = -Math.PI / 2 + (a * Math.PI) / 5;
      c[a ? "lineTo" : "moveTo"](x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    c.closePath(); c.fillStyle = color; c.fill();
  }
  /* "f" with a star or with primes, centred on x; returns the width it took */
  function label(c, x, y, name, color, size, alpha, tail) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.font = "italic 500 " + size + 'px "Fraunces", Georgia, serif';
    c.textBaseline = "middle"; c.textAlign = "left";
    var w = c.measureText("f").width;
    var tw = name === "*" ? size * 0.5 : size * (name.length > 1 ? 0.42 : 0.26);
    var rest = 0;
    if (tail) { c.font = "500 " + Math.round(size * 0.66) + 'px "Inter", system-ui, sans-serif'; rest = c.measureText(tail).width + size * 0.4; }
    var x0 = x - (w + tw + rest) / 2;
    c.font = "italic 500 " + size + 'px "Fraunces", Georgia, serif';
    c.fillText("f", x0, y);
    if (name === "*") star(c, x0 + w + size * 0.24, y - size * 0.3, size * 0.22, color);
    else {
      c.lineWidth = Math.max(1.2, size * 0.075); c.strokeStyle = color; c.lineCap = "round";
      for (var p = 0; p < name.length; p++) {
        var px = x0 + w + size * 0.12 + p * size * 0.17;
        c.beginPath(); c.moveTo(px + size * 0.07, y - size * 0.46); c.lineTo(px, y - size * 0.2); c.stroke();
      }
    }
    if (tail) {
      c.font = "500 " + Math.round(size * 0.66) + 'px "Inter", system-ui, sans-serif';
      c.globalAlpha = alpha * 0.86;
      c.fillStyle = "#FFF9EC";
      c.fillText(tail, x0 + w + tw + size * 0.4, y + 1);
    }
    c.restore();
  }

  var lay = null;
  function layout(f) {
    W = f.w; H = f.h;
    var lr = Math.min(W * 0.122, H * 0.155, 100);
    var ly = H - lr - Math.max(40, H * 0.085), lx = [W * 0.19, W * 0.5, W * 0.81];
    lay = { lr: lr, ly: ly, lx: lx, sceneH: ly - lr - 24 };
  }
  /* the three lenses change only when the data changes, so they are kept on a canvas of their own */
  function drawLenses(f) {
    lensDirty = false;
    if (lensCv.width !== cv.width || lensCv.height !== cv.height) { lensCv.width = cv.width; lensCv.height = cv.height; }
    lctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    lctx.clearRect(0, 0, W, H);
    var own = st.own, S = sightOf(THETA[own]), amp = SIGMA * st.strength;
    var lr = lay.lr, ly = lay.ly, fit = (lr * 0.72) / Math.max(HU, HV), e, j, c;
    for (e = 0; e < 3; e++) {
      var F = frameOf(THETA[e]), isOwn = e === own, gx = lay.lx[e];
      var g = lctx.createRadialGradient(gx - lr * 0.3, ly - lr * 0.35, lr * 0.1, gx, ly, lr);
      if (isOwn) { g.addColorStop(0, "#4F6DFF"); g.addColorStop(1, "#1F3BD2"); } else { g.addColorStop(0, "#2D2B78"); g.addColorStop(1, "#0C0B28"); }
      lctx.beginPath(); lctx.arc(gx, ly, lr, 0, 6.2832); lctx.fillStyle = g; lctx.fill();
      lctx.lineWidth = 1.5; lctx.strokeStyle = isOwn ? "rgba(255,249,236,.5)" : "rgba(255,143,118,.55)"; lctx.stroke();
      lctx.save();
      lctx.beginPath(); lctx.arc(gx, ly, lr - 1.5, 0, 6.2832); lctx.clip();
      var ds = Math.max(1.3, lr / 42);
      if (isOwn) lctx.fillStyle = COL.cream;
      for (c = 0; c < (isOwn ? 1 : 5); c++) {
        if (!isOwn) lctx.fillStyle = DUST[c];
        for (j = 0; j < N; j++) {
          if (!isOwn && QUANT[j] !== c) continue;
          var ww = PZ[j] * amp, pu = PU[j] + ww * S[0], pv = PV[j] + ww * S[1], pw = ww * S[2];
          lctx.fillRect(gx + (F[0] * pu + F[1] * pv + F[2] * pw) * fit - ds / 2, ly - (F[3] * pu + F[4] * pv + F[5] * pw) * fit - ds / 2, ds, ds);
        }
      }
      lctx.restore();
      var reads = isOwn || st.strength < 0.12;
      var tail = W < 520 ? null : st.strength < 0.12 ? "reads it" : isOwn ? "still reads it" : "no longer reads it";
      label(lctx, gx, ly + lr + 19, names[e], isOwn ? COL.blue : COL.coral, 19, 1, tail);
    }
  }

  function draw(t) {
    dirty = false;
    var f = C.fitCanvas(cv);
    if (!lay || f.w !== W || f.h !== H) { layout(f); lensDirty = true; }
    if (lensDirty) drawLenses(f);
    ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var lr = lay.lr, ly = lay.ly, lx = lay.lx, sceneH = lay.sceneH;
    var camK = C.ease.inOut(st.cam);
    unit = Math.min(W / 6.0, sceneH / 4.15) * (1 + 0.5 * camK);
    cx = W * 0.5 + unit * 0.62 * (1 - camK); cy = sceneH * 0.5 + 6 - unit * 0.3 * (1 - camK);
    var own = st.own, S = sightOf(THETA[own]);
    R = q2m(slerp(m2q(orbit(st.az + sway, st.el)), m2q(frameOf(THETA[own])), camK));
    var str = st.strength, amp = SIGMA * str;

    // the box: far edges first
    var cs = [], a, b, e, j;
    for (a = 0; a < 8; a++) cs.push(pr((a & 1 ? 1 : -1) * BOX[0], (a & 2 ? 1 : -1) * BOX[1], (a & 4 ? 1 : -1) * BOX[2]));
    var ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    function edges(front) {
      ctx.beginPath();
      for (e = 0; e < 12; e++) {
        a = cs[ED[e][0]]; b = cs[ED[e][1]];
        if (((a[2] + b[2]) / 2 > 0) === front) continue;
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      ctx.lineWidth = 1; ctx.strokeStyle = front ? "rgba(255,249,236,.34)" : "rgba(255,249,236,.14)";
      ctx.stroke();
    }
    edges(false);

    // the sheet the picture lies on before it is recoded
    var q = [pr(-HU - 0.1, -HV - 0.1, 0), pr(HU + 0.1, -HV - 0.1, 0), pr(HU + 0.1, HV + 0.1, 0), pr(-HU - 0.1, HV + 0.1, 0)];
    ctx.beginPath();
    q.forEach(function (p, n) { ctx[n ? "lineTo" : "moveTo"](p[0], p[1]); });
    ctx.closePath();
    ctx.fillStyle = "rgba(124,150,255," + (0.13 - 0.07 * str) + ")"; ctx.fill();
    ctx.lineWidth = 1 + camK; ctx.strokeStyle = "rgba(124,150,255," + (0.55 + 0.45 * camK) + ")"; ctx.stroke();

    // lines of sight
    var eyes = [];
    for (e = 0; e < 3; e++) {
      var sv = sightOf(THETA[e]);
      eyes.push({ p: pr(-DIST * sv[0], -DIST * sv[1], -DIST * sv[2]), far: pr(1.9 * sv[0], 1.9 * sv[1], 1.9 * sv[2]), own: e === own });
    }
    eyes.forEach(function (E) {
      var al = E.own ? 1 - camK : 1 - 0.75 * camK;
      if (al <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = al * (E.own ? 0.95 : 0.8);
      ctx.strokeStyle = E.own ? COL.blue : COL.coral; ctx.lineWidth = E.own ? 2 : 1.4;
      if (!E.own) ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(E.p[0], E.p[1]); ctx.lineTo(E.far[0], E.far[1]); ctx.stroke();
      ctx.restore();
    });

    // each point's slide, then the points
    var X = new Float32Array(N), Y = new Float32Array(N), Dp = new Float32Array(N), p;
    for (j = 0; j < N; j++) {
      var w = PZ[j] * amp;
      p = pr(PU[j] + w * S[0], PV[j] + w * S[1], w * S[2]);
      X[j] = p[0]; Y[j] = p[1]; Dp[j] = p[2];
    }
    if (str > 0.02 && camK < 0.98) {
      ctx.beginPath();
      var stepL = Math.max(1, Math.round(N / 330));
      for (j = 0; j < N; j += stepL) { p = pr(PU[j], PV[j], 0); ctx.moveTo(p[0], p[1]); ctx.lineTo(X[j], Y[j]); }
      ctx.strokeStyle = "rgba(255,194,74," + 0.5 * Math.min(1, str * 2.5) * (1 - camK) + ")";
      ctx.lineWidth = 1; ctx.stroke();
    }
    var sz = Math.max(1.6, unit / 44), band = BOX[2] * 0.36;
    [[0.5, 0.82], [0.8, 1], [1, 1.18]].forEach(function (L, li) {
      ctx.fillStyle = "rgba(255,249,236," + L[0] + ")";
      var s2 = sz * L[1];
      for (j = 0; j < N; j++) {
        var bk = Dp[j] > band ? 0 : Dp[j] < -band ? 2 : 1;
        if (bk === li) ctx.fillRect(X[j] - s2 / 2, Y[j] - s2 / 2, s2, s2);
      }
    });
    edges(true);

    // from each eye to its lens
    var la = 1 - camK;
    if (la > 0.02) {
      ctx.beginPath();
      for (e = 0; e < 3; e++) { ctx.moveTo(eyes[e].p[0], eyes[e].p[1] + 10); ctx.lineTo(lx[e], ly - lr - 4); }
      ctx.strokeStyle = "rgba(255,249,236," + 0.24 * la + ")"; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.drawImage(lensCv, 0, 0, W, H);

    // the eyes
    eyes.forEach(function (E, n) {
      var al = E.own ? 1 - camK : 1 - 0.7 * camK;
      if (al <= 0.02) return;
      var dx = E.far[0] - E.p[0], dy = E.far[1] - E.p[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
      dx /= L; dy /= L;
      var r = Math.max(8, unit * 0.105);
      ctx.save(); ctx.globalAlpha = al;
      ctx.beginPath(); ctx.arc(E.p[0], E.p[1], r, 0, 6.2832); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = COL.ink; ctx.stroke();
      ctx.beginPath(); ctx.arc(E.p[0] + dx * r * 0.42, E.p[1] + dy * r * 0.42, r * 0.5, 0, 6.2832); ctx.fillStyle = E.own ? "#2748E6" : "#F0553A"; ctx.fill();
      ctx.beginPath(); ctx.arc(E.p[0] + dx * r * 0.52, E.p[1] + dy * r * 0.52, r * 0.22, 0, 6.2832); ctx.fillStyle = COL.ink; ctx.fill();
      ctx.restore();
      label(ctx, E.p[0] - dx * (r + 15), E.p[1] - dy * (r + 15) - 2, names[n], E.own ? COL.blue : COL.coral, 21, al);
    });
  }
  function tick(t) {
    // while nobody holds it, the scene turns a little by itself, so that its depth can be seen
    if (inView && !C.reduced && !drag && st.cam < 0.02) {
      var target = Math.sin(t / 1000 * 0.42) * 0.11;
      sway += (target - sway) * 0.04;
      dirty = true;
    } else if (Math.abs(sway) > 0.0005) { sway *= 0.9; dirty = true; }
    if (dirty && inView) draw(t);
    requestAnimationFrame(tick);
  }
  function touch(data) { dirty = true; if (data) lensDirty = true; }

  /* ---- moving between the three views ---- */
  var capEl = C.$("#eyesCap"), slider = C.$("#eyesStrength");
  var tabs = C.seg(C.$(".eyes__tabs", root), function (d) { touched = true; go(+d.k); });
  function stopAll() { cancel.forEach(function (c) { c(); }); cancel = []; }
  function showStrength() { slider.value = Math.round(st.strength * 100); C.paintRange(slider); }
  function animate(to, dur) {
    stopAll();
    var from = { strength: st.strength, cam: st.cam, az: st.az, el: st.el };
    cancel.push(C.tween(dur, function (k) {
      for (var key in to) st[key] = C.lerp(from[key], to[key], k);
      showStrength();
      touch(from.strength !== to.strength);
    }));
  }
  function go(view) {
    st.view = view;
    capEl.textContent = CAP[view];
    if (view === 0) animate({ strength: 0, cam: 0, az: AZ0, el: EL0 }, 1.1);
    else if (view === 1) animate({ strength: 1, cam: 0, az: AZ0, el: EL0 }, st.cam > 0.3 ? 1.4 : 1.2);
    else animate({ strength: 1, cam: 1 }, 1.7);
  }
  slider.addEventListener("input", function () {
    touched = true; stopAll();
    st.strength = slider.value / 100;
    if (st.view !== 2) {
      var v = st.strength < 0.04 ? 0 : 1;
      if (v !== st.view) { st.view = v; tabs.set(v, true); capEl.textContent = CAP[v]; }
    }
    touch(true);
  });
  C.seg(C.$(".eyes__who .seg", root), function (d) {
    touched = true;
    var next = +d.own;
    if (next === st.own) return;
    stopAll();
    var s0 = st.strength, backTo = st.view === 0 ? 0 : 1;
    cancel.push(C.tween(s0 > 0.02 ? 0.45 : 0.01, function (k) { st.strength = s0 * (1 - k); showStrength(); touch(true); }, function () {
      st.own = next; relabel(); touch(true);
      cancel.push(C.tween(0.9, function (k) { st.strength = backTo * k; showStrength(); touch(true); }));
    }));
  });

  /* ---- turning the scene by hand ---- */
  stage.addEventListener("pointerdown", function (e) {
    if (e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    touched = true; stopAll();
    st.az += sway; sway = 0;
    if (st.view === 2) { st.view = 1; tabs.set(1, true); capEl.textContent = CAP[1]; cancel.push(C.tween(0.7, function (k) { st.cam = Math.min(st.cam, 1 - k); touch(); })); }
    stage.classList.add("is-drag");
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  });
  stage.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    st.az = C.clamp(st.az - (e.clientX - drag.x) * 0.008, -70 * RAD, 110 * RAD);
    st.el = C.clamp(st.el + (e.clientY - drag.y) * 0.006, -12 * RAD, 62 * RAD);
    drag.x = e.clientX; drag.y = e.clientY;
    touch();
  });
  function up() { drag = null; stage.classList.remove("is-drag"); }
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);

  window.addEventListener("resize", function () { touch(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { touch(true); });
  C.onVisible(stage, function (v) { inView = v; if (v) touch(); }, "100px");
  requestAnimationFrame(tick);
  /* the first time the figure is seen, it recodes once by itself */
  C.once(stage, function () {
    if (C.reduced) return;
    setTimeout(function () { if (!touched) { tabs.set(1, true); go(1); } }, 1100);
  }, "-25%");
  C.eyesGo = function (v) { tabs.set(v, true); go(v); };
})();
