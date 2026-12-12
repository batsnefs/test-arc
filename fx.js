(function () {
  // Site-wide animation helper: waits for the loader, plays the entrance, counts numbers up,
  // draws the scroll bar and pops a comic burst on clicks. Does nothing for reduced motion.
  var d = document.documentElement;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  d.classList.add("fx-wait");
  var started = false, release;
  var ready = new Promise(function (r) { release = r; });
  function go() {
    if (started) return;
    started = true;
    d.classList.remove("fx-wait");
    d.classList.add("fx-go");
    release();
  }
  (window.__loaderDone || Promise.resolve()).then(function () { setTimeout(go, 200); });
  setTimeout(go, 5000); // safety: never leave the page hidden

  // count numbers up from zero (only simple values such as 76.03 or 94%)
  function countUp(el) {
    if (el.getAttribute("data-fx") || el.childNodes.length !== 1 || el.firstChild.nodeType !== 3) return;
    var m = /^(\D*)(\d+(?:\.\d+)?)(\D*)$/.exec(el.textContent.trim());
    if (!m) return;
    el.setAttribute("data-fx", "1");
    var end = parseFloat(m[2]), dec = (m[2].split(".")[1] || "").length;
    ready.then(function () {
      var t0 = Date.now(), ms = 1000;
      (function tick() {
        var k = Math.min(1, (Date.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        el.textContent = m[1] + (end * e).toFixed(dec) + m[3];
        if (k < 1) requestAnimationFrame(tick);
      })();
    });
  }
  function scan() {
    var list = document.querySelectorAll(".big, .num, .n");
    for (var i = 0; i < list.length; i++) countUp(list[i]);
  }
  var app = document.getElementById("app");
  if (app && window.MutationObserver) new MutationObserver(scan).observe(app, { childList: true, subtree: true });
  scan();

  // scroll progress bar
  function bar() {
    var h = d.scrollHeight - innerHeight;
    d.style.setProperty("--fx-p", h > 0 ? Math.min(1, scrollY / h).toFixed(3) : 0);
  }
  addEventListener("scroll", bar, { passive: true });
  addEventListener("resize", bar);
  bar();

  // comic burst where the page is clicked
  var WORDS = ["POW!", "BAM!", "ZAP!", "DON!", "BOOM!", "WHAM!", "\u30c9\u30f3!"];
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("button, a, input, label, .snd")) return;
    var s = document.createElement("span");
    s.className = "fx-pow";
    s.textContent = WORDS[Math.floor(Math.random() * WORDS.length)];
    s.style.left = e.clientX + "px";
    s.style.top = e.clientY + "px";
    s.style.setProperty("--r", (Math.random() * 20 - 10).toFixed(1) + "deg");
    document.body.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 750);
  });
})();
