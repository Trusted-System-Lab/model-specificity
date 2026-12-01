/* The screenshot story: the figure stays in place and changes as the four paragraphs pass. */
(function () {
  "use strict";
  var C = window.COO, stage = C.$("#storyStage"), steps = C.$$("#story .step");
  if (!stage || !steps.length) return;
  function set(n) {
    if (stage.dataset.step === String(n)) return;
    stage.dataset.step = n;
    steps.forEach(function (s) { s.classList.toggle("is-on", s.dataset.step === String(n)); });
  }
  steps[0].classList.add("is-on");
  if (!("IntersectionObserver" in window)) { set(4); return; }
  var narrow = window.matchMedia("(max-width: 860px)");
  var io = null;
  function watch() {
    if (io) io.disconnect();
    // wide: a paragraph is current when it crosses the middle of the window; narrow: when its card comes up from below
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) set(e.target.dataset.step); });
    }, { rootMargin: narrow.matches ? "-70% 0px -24% 0px" : "-48% 0px -48% 0px" });
    steps.forEach(function (s) { io.observe(s); });
  }
  watch();
  if (narrow.addEventListener) narrow.addEventListener("change", watch);
})();
