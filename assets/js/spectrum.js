/* The 768 singular values of the first layer of ViT-B, with a cut that can be dragged. */
(function () {
  "use strict";
  var C = window.COO, D = window.COO_SPECTRUM;
  var plot = C.$("#specPlot"), cv = C.$("#specCanvas"), cut = C.$("#specCut");
  if (!plot || !cv || !D) return;
  var s = D.s, energy = D.energy, n = s.length, smax = s[0];
  var k = D.k99, shown = k;
  var elK = C.$("#specK"), elE = C.$("#specE"), elRest = C.$("#specRest"), elRem = C.$("#specRem"), elE2 = C.$("#specE2"), meter = C.$("#specMeter");
  var cutLabel = C.$("#specCutLabel"), labS = C.$(".spec__lab--s", plot), labI = C.$(".spec__lab--i", plot);
  var ctx = cv.getContext("2d");

  function fmtTau(v) { return v >= 0.1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toPrecision(2); }
  function draw() {
    var f = C.fitCanvas(cv), W = f.w, H = f.h;
    ctx.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#E4DDCE";
    for (var g = 1; g <= 3; g++) ctx.fillRect(0, Math.round(H * (1 - g / 4)) + 0.5 - 0.5, W, 1);
    var bw = W / n, kk = shown;
    for (var i = 0; i < n; i++) {
      var h = Math.max(2, (s[i] / smax) * (H - 2));
      ctx.fillStyle = i < kk ? "#2748E6" : "#E0A100";
      ctx.fillRect(i * bw, H - h, Math.max(bw - (bw > 3 ? 1 : 0), 0.6), h);
    }
    ctx.fillStyle = "#17163F";
    ctx.fillRect(0, H - 1, W, 1);
  }
  function text() {
    var kk = Math.round(shown), share = energy[kk - 1] * 100;
    elK.textContent = kk;
    elRest.textContent = n - kk;
    var e = share >= 99.95 ? share.toFixed(2) : share.toFixed(1);
    elE.textContent = (Math.abs(share - 99) < 0.06 ? "99" : e) + "%";
    elE2.textContent = e + "%";
    var rem = 100 - share;
    if (elRem) elRem.textContent = (Math.abs(rem - 1) < 0.06 ? "1" : rem >= 0.1 ? rem.toFixed(1) : rem.toFixed(2)) + "%";
    meter.style.width = share + "%";
    var x = (kk / n) * 100;
    cut.style.left = x + "%";
    cut.setAttribute("aria-valuenow", kk);
    cut.setAttribute("aria-valuetext", kk + " sensitive directions, " + e + " percent of the spectral energy");
    cut.classList.toggle("is-flip", x > 62);
    cutLabel.textContent = "τ = " + fmtTau(s[Math.min(kk, n - 1)]);
    labS.style.width = "calc(" + x + "% - 3px)";
    labI.style.left = "calc(" + x + "% + 3px)";
    labS.style.visibility = x < 9 ? "hidden" : "";
    labI.style.visibility = x > 58 ? "hidden" : "";
  }
  var byHand = false;
  function set(v, quiet) {
    if (!quiet) byHand = true;
    k = C.clamp(Math.round(v), 8, n - 8);
    shown = k;
    draw(); text();
  }

  /* dragging: the handle, or anywhere on the plot */
  var dragging = false;
  function fromEvent(e) {
    var r = plot.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * n);
  }
  plot.addEventListener("pointerdown", function (e) {
    if (e.button > 0) return;
    dragging = true;
    try { plot.setPointerCapture(e.pointerId); } catch (err) {}
    C.tip.hide();
    fromEvent(e);
    e.preventDefault();
  });
  plot.addEventListener("pointermove", function (e) {
    if (dragging) { fromEvent(e); return; }
    if (e.pointerType === "touch") return;
    var r = cv.getBoundingClientRect();
    var i = C.clamp(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1);
    C.tip.show(e.clientX, r.top + r.height * (1 - s[i] / smax) - 4, function (t) {
      t.appendChild(C.el("small", null, "direction " + (i + 1) + " of " + n));
      t.appendChild(C.el("b", null, "s = " + (s[i] >= 0.01 ? s[i].toFixed(3) : s[i].toExponential(1))));
    });
  });
  function end() { dragging = false; }
  plot.addEventListener("pointerup", end);
  plot.addEventListener("pointercancel", end);
  plot.addEventListener("pointerleave", function () { C.tip.hide(); });
  cut.addEventListener("keydown", function (e) {
    var step = e.shiftKey ? 20 : 1;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { set(k - step); e.preventDefault(); }
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { set(k + step); e.preventDefault(); }
    if (e.key === "Home") { set(D.k99); e.preventDefault(); }
  });

  var rt = 0;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(draw, 100); });
  set(D.k99, true);
  /* on first sight the cut comes in from the right and stops where 99% of the energy is reached */
  C.once(plot, function () {
    if (C.reduced) return;
    var from = 430, to = D.k99;
    C.tween(1.5, function (t) { if (!byHand) { shown = from + (to - from) * t; k = Math.round(shown); draw(); text(); } }, function () { if (!byHand) set(to, true); }, C.ease.out5);
  }, "-80px");
})();
