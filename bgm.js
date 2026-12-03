(function () {
  var SRC = "bgm.mp3", VOL = 0.35, KEY = "testarc-bgm";
  var audio = new Audio(SRC);
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = 0;

  // remembered choice: music is on unless the visitor switched it off
  var wantOn = true;
  try { wantOn = localStorage.getItem(KEY) !== "off"; } catch (e) {}
  function remember(on) { wantOn = on; try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {} }

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "bgm";
  btn.innerHTML = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="lbl">BGM</span><span class="st">OFF</span>';
  document.body.appendChild(btn);

  function paint() {
    var on = !audio.paused;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Turn background music off" : "Turn background music on");
    btn.querySelector(".st").textContent = on ? "ON" : "OFF";
  }
  audio.addEventListener("play", paint);
  audio.addEventListener("pause", paint);
  paint();

  var fadeTimer;
  function fadeTo(v, ms, done) {
    clearInterval(fadeTimer);
    var from = audio.volume, t0 = Date.now();
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, from + (v - from) * k));
      if (k === 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 50);
  }

  function start() {
    var p = audio.play();
    if (p && p.then) {
      p.then(function () { fadeTo(VOL, 1200); }).catch(function () { /* blocked until the visitor interacts */ });
    } else {
      fadeTo(VOL, 1200);
    }
  }
  function stop() { fadeTo(0, 300, function () { audio.pause(); }); }

  // no music file yet (or it failed to load): remove the button so there is no dead control
  audio.addEventListener("error", function () { if (btn.parentNode) btn.parentNode.removeChild(btn); });

  btn.addEventListener("click", function () {
    if (audio.paused) { remember(true); start(); }
    else { remember(false); stop(); }
  });

  // browsers block sound until the visitor interacts, so start on the first click, tap or key press
  var EVENTS = ["pointerdown", "keydown", "touchstart"];
  function onFirstGesture(e) {
    if (e.target && btn.contains(e.target)) return; // the button handles itself
    EVENTS.forEach(function (n) { document.removeEventListener(n, onFirstGesture, true); });
    if (wantOn && audio.paused) start();
  }
  EVENTS.forEach(function (n) { document.addEventListener(n, onFirstGesture, true); });
  if (wantOn) start(); // works if the browser already allows autoplay for this site

  // pause while the tab is hidden, resume when the visitor comes back
  var resume = false;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { resume = !audio.paused; if (resume) audio.pause(); }
    else if (resume && wantOn) { resume = false; audio.play().catch(function () {}); }
  });
})();
