/* The paper's two-dimensional picture, with the push and the angle as controls.
   f* reads along v2 and is insensitive along v1. Another model reads along v2', turned by theta.
   Pushing the input along v1 leaves <v2, x> as it was and slides <v2', x> by sin(theta) * |delta|. */
(function () {
  "use strict";
  var C = window.COO, svg = C.$("#twoSvg");
  if (!svg) return;
  var inD = C.$("#twoDelta"), inT = C.$("#twoTheta"), outOwn = C.$("#twoOwn"), outOther = C.$("#twoOther");
  var O = [176, 322], U = 168, X = [1.16, 0.4];
  var BLUE = "#2748E6", CORAL = "#F0553A", CORAL_D = "#C23B23", GOLD = "#E0A100", GOLD_D = "#9A6E00", INK = "#17163F", INK3 = "#8A869C";
  function P(p) { return [O[0] + p[0] * U, O[1] - p[1] * U]; }
  function mk(tag, attrs) { return C.svg(tag, attrs, svg); }

  var defs = mk("defs", {});
  [["aI", INK], ["aB", BLUE], ["aC", CORAL], ["aG", GOLD]].forEach(function (m) {
    var mar = C.svg("marker", { id: m[0], viewBox: "0 0 10 10", refX: 8.2, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    C.svg("path", { d: "M0 0.8 9 5 0 9.2z", fill: m[1] }, mar);
  });
  function line(color, w, marker, dash) {
    return mk("line", { stroke: color, "stroke-width": w, "stroke-linecap": "round", "marker-end": marker ? "url(#" + marker + ")" : null, "stroke-dasharray": dash || null });
  }
  function put(l, a, b) { l.setAttribute("x1", a[0]); l.setAttribute("y1", a[1]); l.setAttribute("x2", b[0]); l.setAttribute("y2", b[1]); }
  function text(color, size, weight) {
    return mk("text", { fill: color, "font-size": size || 17, "font-style": "italic", "font-weight": weight || 500, "font-family": '"Fraunces", Georgia, serif', "text-anchor": "middle", "dominant-baseline": "middle" });
  }
  function sub(t, base, idx, prime) {
    t.textContent = "";
    var a = C.svg("tspan", {}, t); a.textContent = base + (prime ? "′" : "");
    var b = C.svg("tspan", { "font-size": "68%", dy: "0.32em" }, t); b.textContent = idx;
  }
  function at(t, p, dx, dy) { t.setAttribute("x", p[0] + (dx || 0)); t.setAttribute("y", p[1] + (dy || 0)); }

  // fixed parts: the axes of f*
  var ax1 = line(BLUE, 2, "aB"), ax2 = line(BLUE, 2, "aB");
  put(ax2, P([-0.12, 0]), P([1.98, 0])); put(ax1, P([0, -0.1]), P([0, 1.8]));
  var lv1 = text(BLUE), lv2 = text(BLUE);
  sub(lv1, "v", "1"); at(lv1, P([0, 1.8]), -18, 4); sub(lv2, "v", "2"); at(lv2, P([1.98, 0]), -8, 22);
  // moving parts
  var bx1 = line(CORAL, 1.6, "aC", "6 5"), bx2 = line(CORAL, 1.6, "aC", "6 5");
  var lb1 = text(CORAL_D), lb2 = text(CORAL_D);
  var arc = mk("path", { fill: "none", stroke: INK3, "stroke-width": 1.2 }), lth = text(INK3, 15);
  lth.textContent = "θ";
  var dropOwn = line(BLUE, 1.2, null, "2 4"), dropA = line(CORAL, 1.2, null, "2 4"), dropB = line(CORAL, 1.2, null, "2 4");
  var slide = line(CORAL, 6), lslide = text(CORAL_D, 15, 600);
  lslide.setAttribute("font-style", "normal"); lslide.setAttribute("font-family", '"Inter", system-ui, sans-serif');
  var footOwn = mk("circle", { r: 5.5, fill: BLUE, stroke: "#FBF8F1", "stroke-width": 2 });
  var lown = text(BLUE, 14, 600);
  lown.setAttribute("font-style", "normal"); lown.setAttribute("font-family", '"Inter", system-ui, sans-serif'); lown.textContent = "unchanged";
  var vx = line(INK3, 2, null), vxt = line(INK, 3, "aI"), vd = line(GOLD, 3.5, "aG");
  var lx = text(INK3), lxt = text(INK), ld = text(GOLD_D, 18, 600), tilde = mk("path", { fill: "none", stroke: INK, "stroke-width": 1.6, "stroke-linecap": "round" });
  lx.textContent = "x"; lxt.textContent = "x"; ld.textContent = "δ";
  var grab = mk("circle", { r: 16, fill: "transparent", style: "cursor:ns-resize" });
  var knob = mk("circle", { r: 6, fill: INK, stroke: "#FBF8F1", "stroke-width": 2, "pointer-events": "none" });
  var fa = mk("circle", { r: 4.5, fill: "#FBF8F1", stroke: CORAL, "stroke-width": 2 }), fb = mk("circle", { r: 5.5, fill: CORAL, stroke: "#FBF8F1", "stroke-width": 2 });

  function draw() {
    var d = (inD.value / 100) * 1.18, th = (inT.value * Math.PI) / 180;
    var u = [Math.cos(th), Math.sin(th)], n = [-Math.sin(th), Math.cos(th)];
    var xt = [X[0], X[1] + d];
    put(bx2, P([-0.1 * u[0], -0.1 * u[1]]), P([1.95 * u[0], 1.95 * u[1]]));
    put(bx1, P([0, 0]), P([0.95 * n[0], 0.95 * n[1]]));
    sub(lb2, "v", "2", true); at(lb2, P([1.95 * u[0], 1.95 * u[1]]), 14 * u[0] - 12 * n[0], -14 * u[1] + 12 * n[1] + 2);
    sub(lb1, "v", "1", true); at(lb1, P([0.95 * n[0], 0.95 * n[1]]), -14, -10);
    var r = 34, e = P([0, 0]);
    arc.setAttribute("d", "M" + (e[0] + r) + " " + e[1] + "A" + r + " " + r + " 0 0 0 " + (e[0] + r * u[0]) + " " + (e[1] - r * u[1]));
    at(lth, e, (r + 13) * Math.cos(th / 2), -(r + 13) * Math.sin(th / 2));
    lth.style.display = th < 0.14 ? "none" : "";
    // readings
    var a = X[0] * u[0] + X[1] * u[1], b = xt[0] * u[0] + xt[1] * u[1];
    var pa = [a * u[0], a * u[1]], pb = [b * u[0], b * u[1]];
    put(dropOwn, P(xt), P([X[0], 0])); footOwn.setAttribute("cx", P([X[0], 0])[0]); footOwn.setAttribute("cy", P([X[0], 0])[1]);
    at(lown, P([X[0], 0]), 0, 21);
    put(dropA, P(X), P(pa)); put(dropB, P(xt), P(pb)); put(slide, P(pa), P(pb));
    fa.setAttribute("cx", P(pa)[0]); fa.setAttribute("cy", P(pa)[1]); fb.setAttribute("cx", P(pb)[0]); fb.setAttribute("cy", P(pb)[1]);
    var mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], s = Math.abs(b - a);
    lslide.textContent = "sin θ ‖δ‖";
    at(lslide, P(mid), 46 * n[0] - 26 * u[0], -46 * n[1] + 26 * u[1]);
    lslide.style.display = s < 0.12 ? "none" : "";
    put(vx, P([0, 0]), P(X)); put(vxt, P([0, 0]), P(xt)); put(vd, P(X), P(xt));
    vd.style.display = d < 0.04 ? "none" : "";
    at(lx, P(X), 14, 12);
    var tp = P(xt);
    at(lxt, tp, 16, -8);
    tilde.setAttribute("d", "M" + (tp[0] + 10.5) + " " + (tp[1] - 18.5) + "q3 -4 5.5 -1t5.5 -1");
    at(ld, P([X[0], X[1] + d / 2]), 15, 2);
    ld.style.display = d < 0.14 ? "none" : "";
    grab.setAttribute("cx", tp[0]); grab.setAttribute("cy", tp[1]); knob.setAttribute("cx", tp[0]); knob.setAttribute("cy", tp[1]);
    outOwn.textContent = "unchanged";
    outOther.textContent = s < 0.005 ? "unchanged" : "slides";
  }
  inD.addEventListener("input", draw);
  inT.addEventListener("input", draw);
  // the tip of the recoded input can be pulled up and down
  var dragging = false;
  grab.addEventListener("pointerdown", function (e) { dragging = true; try { grab.setPointerCapture(e.pointerId); } catch (err) {} e.preventDefault(); });
  grab.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var r = svg.getBoundingClientRect(), y = ((e.clientY - r.top) / r.height) * 400;
    var d = (O[1] - y) / U - X[1];
    inD.value = C.clamp(Math.round((d / 1.18) * 100), 0, 100);
    C.paintRange(inD); draw();
  });
  function end() { dragging = false; }
  grab.addEventListener("pointerup", end); grab.addEventListener("pointercancel", end);
  draw();
})();
