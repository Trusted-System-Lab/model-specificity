/* The title as a cloud of points.
   Every point of the title lies somewhere along the line from one viewpoint through its place in the title.
   From that viewpoint the cloud is the title. From any other direction the points come apart. */
(function () {
  "use strict";
  var C = window.COO;
  var hero = C.$("#top"), canvas = C.$("#heroCloud");
  var title = C.$("#heroTitle"), word = C.$("#heroWord"), oEl = C.$("#heroO"), base = C.$("#heroBase"), star = C.$("#heroStar");
  var hintText = C.$("#heroHintText"), sight = C.$("#heroSightLine");
  if (!hero || !canvas || !title) return;

  var STAR = [[0, -9.2], [2.5, -3.1], [9, -2.8], [3.9, 1.3], [5.6, 7.6], [0, 4], [-5.6, 7.6], [-3.9, 1.3], [-9, -2.8], [-2.5, -3.1]];
  var HINTS = {
    start: window.innerWidth < 600 ? "Drag the title sideways to turn it." : "Drag the title to look at it from another direction.",
    turned: "From here the title is a cloud of points. It reads only along the blue line.",
    back: "Recoded data is like this: one model reads it, and every other model sees a cloud."
  };

  /* ---- layout: fit the title to its column, put the star in the O ---- */
  var geo = null;
  function fit() {
    title.style.fontSize = "";
    var cw = title.parentElement.clientWidth;
    var fs = parseFloat(getComputedStyle(title).fontSize);
    var w = word.getBoundingClientRect().width;
    if (w > 0) title.style.fontSize = (fs * (cw / w) * 0.998).toFixed(2) + "px";
  }
  function measure() {
    var fs = parseFloat(getComputedStyle(title).fontSize);
    var hr = hero.getBoundingClientRect(), tr = title.getBoundingClientRect(), wr = word.getBoundingClientRect();
    var or = oEl.getBoundingClientRect();
    var by = base.getBoundingClientRect().top;
    var size = fs * 0.2;
    var cx = or.left + or.width / 2 + fs * 0.002, cy = by - fs * 0.349;
    star.style.width = star.style.height = size.toFixed(2) + "px";
    star.style.left = (cx - tr.left - size / 2).toFixed(2) + "px";
    star.style.top = (cy - tr.top - size / 2).toFixed(2) + "px";
    geo = {
      fs: fs, baseY: by - hr.top, left: wr.left - hr.left, width: wr.width,
      cx: wr.left - hr.left + wr.width / 2, cy: by - hr.top - fs * 0.36,
      star: { x: cx - hr.left, y: cy - hr.top, s: size / 20 },
      heroW: hr.width, heroH: hr.height
    };
  }

  /* ---- WebGL ---- */
  var gl = null, prog = null, buf = null, count = 0, U = {};
  function initGL() {
    try { gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true }); } catch (e) { gl = null; }
    if (!gl) return false;
    var vs =
      "attribute vec3 aP;attribute float aK;" +
      "uniform mat3 uR;uniform vec2 uC;uniform vec2 uV;uniform float uD;uniform float uS;uniform float uSize;uniform float uPersp;" +
      "varying float vK;varying float vA;" +
      "void main(){" +
      "vec3 E=vec3(0.,0.,uD);vec3 P=E+(vec3(aP.xy,0.)-E)*(1.+aP.z*uS);" +
      "vec3 c=uR*P;float w=(uD-c.z)/uD;float ww=max(w,.06);" +
      "vec2 s=c.xy/ww;vec2 px=uC+vec2(s.x,-s.y);" +
      "gl_Position=vec4(px.x/uV.x*2.-1.,1.-px.y/uV.y*2.,0.,1.);" +
      "if(w<.1)gl_Position=vec4(3.,3.,3.,1.);" +
      "gl_PointSize=uSize*mix(1.,clamp(1./ww,.55,2.6),uPersp);" +
      "vK=aK;vA=mix(1.,clamp(1.25-.45*ww,.5,1.),uPersp);}";
    var fsrc =
      "precision mediump float;uniform vec3 uInk;uniform vec3 uBlue;uniform float uAlpha;varying float vK;varying float vA;" +
      "void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);float a=smoothstep(1.,.5,r)*uAlpha*vA;" +
      "vec3 col=mix(uInk,uBlue,vK);gl_FragColor=vec4(col*a,a);}";
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fsrc);
    if (!a || !b) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, a); gl.attachShader(prog, b); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    ["uR", "uC", "uV", "uD", "uS", "uSize", "uPersp", "uInk", "uBlue", "uAlpha"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    buf = gl.createBuffer();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform3f(U.uInk, 0x17 / 255, 0x16 / 255, 0x3f / 255);
    gl.uniform3f(U.uBlue, 0x27 / 255, 0x48 / 255, 0xe6 / 255);
    return true;
  }

  /* ---- sample the title, exactly where the page draws it ---- */
  var pitch = 1.2;
  function sample() {
    var g = geo, fs = g.fs, pad = Math.ceil(fs * 0.3), sc = 2;
    var ox = Math.floor(g.left) - pad, oy = Math.floor(g.baseY - fs) - pad;
    var W = Math.ceil(g.width) + 2 * pad, H = Math.ceil(fs * 1.42) + 2 * pad;
    var off = document.createElement("canvas");
    off.width = W * sc; off.height = H * sc;
    var ctx = off.getContext("2d", { willReadFrequently: true });
    ctx.scale(sc, sc);
    ctx.font = "700 " + fs + "px FrauncesTitle";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f00";
    var hr = hero.getBoundingClientRect();
    var walker = document.createTreeWalker(word, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = walker.nextNode())) {
      var r = document.createRange();
      r.selectNodeContents(n);
      var rect = r.getBoundingClientRect();
      ctx.fillText(n.textContent, rect.left - hr.left - ox, g.baseY - oy);
    }
    ctx.fillStyle = "#00f";
    ctx.beginPath();
    STAR.forEach(function (p, i) {
      var x = g.star.x + p[0] * g.star.s - ox, y = g.star.y + p[1] * g.star.s - oy;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.closePath(); ctx.fill();
    var data = ctx.getImageData(0, 0, off.width, off.height).data, ow = off.width, oh = off.height;
    pitch = C.clamp(fs / 132, 1.02, 1.5);
    var rnd = C.rng(20261201), pts = [];
    var nx = Math.floor(W / pitch), ny = Math.floor(H / pitch);
    for (var j = 0; j < ny; j++) {
      for (var i = 0; i < nx; i++) {
        var x = (i + rnd()) * pitch, y = (j + rnd()) * pitch;
        var ix = (x * sc) | 0, iy = (y * sc) | 0;
        if (ix >= ow || iy >= oh) continue;
        var k = (iy * ow + ix) * 4;
        if (data[k + 3] < 120) continue;
        var t = C.clamp(C.gauss(rnd) * 0.2, -0.46, 0.46);
        pts.push(x + ox - g.cx, -(y + oy - g.cy), t, data[k + 2] > data[k] ? 1 : 0);
      }
    }
    count = pts.length / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    var aP = gl.getAttribLocation(prog, "aP"), aK = gl.getAttribLocation(prog, "aK");
    gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(aK); gl.vertexAttribPointer(aK, 1, gl.FLOAT, false, 16, 12);
  }

  /* ---- state ---- */
  var yaw = 0, pitchA = 0;            // what is drawn
  var user = { yaw: 0, pitch: 0 };    // from dragging
  var auto = { yaw: 0, pitch: 0 };    // from the opening move and the sway
  var alpha = 0, cloud = false, dragging = false, everDragged = false, wasTurned = false;
  var returnTimer = 0, cancelTween = null, visible = true, ready = false;
  var said = HINTS.start;

  function setCloud(on) {
    if (cloud === on) return;
    cloud = on;
    hero.classList.toggle("is-cloud", on);
  }
  function draw() {
    var f = C.fitCanvas(canvas), g = geo;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (alpha <= 0.002 || !count) return;
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitchA), sp = Math.sin(pitchA);
    // rotation about the vertical axis, then about the horizontal one (column-major for GL)
    var R = [cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp];
    var D = g.width * 2.3;
    var turn = Math.min(1, (Math.abs(yaw) + Math.abs(pitchA)) / 0.16);
    gl.uniformMatrix3fv(U.uR, false, R);
    gl.uniform2f(U.uC, g.cx, g.cy);
    gl.uniform2f(U.uV, f.w, f.h);
    gl.uniform1f(U.uD, D);
    gl.uniform1f(U.uS, 1);
    gl.uniform1f(U.uSize, pitch * 1.62 * f.dpr);
    gl.uniform1f(U.uPersp, turn);
    gl.uniform1f(U.uAlpha, alpha);
    gl.drawArrays(gl.POINTS, 0, count);
    // the line of sight of the one viewpoint that reads the title
    function proj(z) {
      var cx = R[6] * z, cyy = R[7] * z, cz = R[8] * z;
      var w = Math.max(0.06, (D - cz) / D);
      return [g.cx + cx / w, g.cy - cyy / w];
    }
    var a = proj(D * 0.86), b = proj(-D * 1.4);
    sight.setAttribute("x1", a[0].toFixed(1)); sight.setAttribute("y1", a[1].toFixed(1));
    sight.setAttribute("x2", b[0].toFixed(1)); sight.setAttribute("y2", b[1].toFixed(1));
  }

  var slow = false, frames = 0, tFirst = 0, lastNow = 0;
  function giveUp() {                 // a device that cannot draw the cloud smoothly keeps the plain title
    slow = true;
    if (cancelTween) cancelTween();
    auto.yaw = 0; auto.pitch = 0;
    if (!dragging) { user.yaw = 0; user.pitch = 0; yaw = 0; pitchA = 0; }
  }
  var loop = C.loop(function (t, dt) {
    var now = performance.now();
    var real = lastNow ? Math.min(0.25, (now - lastNow) / 1000) : dt;
    lastNow = now;
    if (!slow && frames < 9) {
      if (!frames) tFirst = now;
      frames++;
      if (frames === 9 && (now - tFirst) / 8 > 70 && !/[?&]motion=force/.test(location.search)) giveUp();
    }
    dt = real;
    var scrollK = slow ? 0 : C.clamp((window.scrollY - hero.offsetHeight * 0.16) / (hero.offsetHeight * 0.7), 0, 1);
    var ty = user.yaw + auto.yaw + scrollK * 0.85, tp = user.pitch + auto.pitch + scrollK * 0.12;
    var k = dragging ? 1 : 1 - Math.pow(0.0006, dt);
    yaw += (ty - yaw) * k; pitchA += (tp - pitchA) * k;
    var ang = Math.abs(yaw) + Math.abs(pitchA);
    var turned = ang > 0.012;
    if (turned !== wasTurned) {
      wasTurned = turned;
      hero.classList.toggle("is-turned", turned);
    }
    var say = !everDragged ? HINTS.start : turned ? HINTS.turned : HINTS.back;
    if (say !== said) { said = say; hintText.textContent = say; }
    var still = !dragging && Math.abs(ty) + Math.abs(tp) < 1e-4 && ang < 0.0016;
    if (still) {
      yaw = 0; pitchA = 0;
      setCloud(false);
      alpha = Math.max(0, alpha - dt / 0.14);
      draw();
      if (alpha <= 0) loop.stop();
      return;
    }
    setCloud(true);
    alpha = Math.min(1, alpha + dt / 0.1);
    draw();
  });
  function wake() { if (ready && visible && !loop.isOn()) { lastNow = 0; loop.start(); } }

  function moveAuto(to, dur, ease, done) {
    if (cancelTween) cancelTween();
    var from = { yaw: auto.yaw, pitch: auto.pitch };
    cancelTween = C.tween(dur, function (k) {
      auto.yaw = C.lerp(from.yaw, to.yaw, k); auto.pitch = C.lerp(from.pitch, to.pitch, k);
    }, done, ease);
    wake();
  }
  function comeBack() {
    var from = { yaw: user.yaw, pitch: user.pitch };
    if (cancelTween) cancelTween();
    cancelTween = C.tween(1.25, function (k) {
      user.yaw = from.yaw * (1 - k); user.pitch = from.pitch * (1 - k);
    }, null, C.ease.inOut);
    wake();
  }

  /* ---- dragging ---- */
  var px = 0, py = 0, pid = null;
  hero.addEventListener("pointerdown", function (e) {
    if (!ready || e.button > 0) return;
    if (e.target.closest("a,button,.hero__people")) return;
    dragging = true; everDragged = true; pid = e.pointerId; px = e.clientX; py = e.clientY;
    clearTimeout(returnTimer);
    if (cancelTween) cancelTween();
    user.yaw += auto.yaw; user.pitch += auto.pitch; auto.yaw = 0; auto.pitch = 0;
    hero.classList.add("is-drag");
    try { hero.setPointerCapture(pid); } catch (err) {}
    wake();
  });
  hero.addEventListener("pointermove", function (e) {
    if (!dragging || e.pointerId !== pid) return;
    var k = 2.4 / Math.max(320, geo.width);
    user.yaw = C.clamp(user.yaw + (e.clientX - px) * k, -1.25, 1.25);
    user.pitch = C.clamp(user.pitch + (e.clientY - py) * k * 0.6, -0.5, 0.5);
    px = e.clientX; py = e.clientY;
  });
  function release(e) {
    if (!dragging || (e && e.pointerId !== pid)) return;
    dragging = false;
    hero.classList.remove("is-drag");
    clearTimeout(returnTimer);
    returnTimer = setTimeout(comeBack, 1500);
  }
  hero.addEventListener("pointerup", release);
  hero.addEventListener("pointercancel", release);
  window.addEventListener("scroll", function () { if (!slow && window.scrollY < hero.offsetHeight) wake(); }, { passive: true });

  /* ---- start ---- */
  function layout() {
    fit(); measure();
    if (gl) { sample(); if (!loop.isOn()) { alpha = 0; draw(); } }
  }
  function start() {
    hintText.textContent = HINTS.start;
    fit(); measure();
    if (!initGL()) return;
    sample();
    ready = true;
    C.heroState = function () { return { yaw: +yaw.toFixed(3), cloud: cloud, alpha: +alpha.toFixed(2), slow: slow, count: count }; };
    C.heroView = function (y, p) {                 // for stills: hold a given view
      if (cancelTween) cancelTween();
      clearTimeout(returnTimer);
      auto.yaw = 0; auto.pitch = 0; user.yaw = y; user.pitch = p || 0; everDragged = true; wake();
    };
    C.onVisible(hero, function (v) { visible = v; if (v) wake(); else loop.stop(); });
    if (C.reduced) return;
    // a few frames nobody sees, to learn whether this device draws the cloud smoothly
    var n = 0, t0 = 0;
    alpha = 0.004;
    (function probe(now) {
      draw();
      if (!n) t0 = now;
      if (++n <= 5) { requestAnimationFrame(probe); return; }
      alpha = 0; draw();
      if ((now - t0) / 5 > 45 && !/[?&]motion=force/.test(location.search)) { slow = true; return; }
      setTimeout(opening, 500);
    })(performance.now());
  }
  /* the opening move: the title turns away into a cloud, and comes back to the one direction that reads */
  function opening() {
    if (everDragged || window.scrollY > 60) return;
    moveAuto({ yaw: -0.5, pitch: 0.07 }, 1.0, C.ease.inOut, function () {
      if (everDragged) return;
      moveAuto({ yaw: 0, pitch: 0 }, 2.1, C.ease.out5, function () {
        var sways = 0;
        (function again() {
          setTimeout(function () {
            if (slow || everDragged || sways >= 2 || window.scrollY > 40) return;
            sways++;
            moveAuto({ yaw: 0.18, pitch: 0.02 }, 1.5, C.ease.inOut, function () {
              if (!everDragged) moveAuto({ yaw: 0, pitch: 0 }, 1.6, C.ease.inOut, again);
            });
          }, sways ? 9000 : 5000);
        })();
      });
    });
  }
  var resizeT = 0, lastW = window.innerWidth;
  window.addEventListener("resize", function () {
    if (window.innerWidth === lastW) return;       // mobile address bars change the height only
    lastW = window.innerWidth;
    clearTimeout(resizeT);
    resizeT = setTimeout(layout, 120);
  });
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 100px "FrauncesTitle"').then(function () { return document.fonts.ready; }).then(start, start);
  } else {
    window.addEventListener("load", start);
  }
})();
