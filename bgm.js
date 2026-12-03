(function () {
  // Song info shown in the side text (same order as bgm1.mp3 ... bgm6.mp3).
  var ARTIST = "Toby Fox \u00b7 UNDERTALE OST";
  var TRACKS = [
    { src: "bgm1.mp3", title: "Spider Dance", artist: ARTIST },
    { src: "bgm2.mp3", title: "Death by Glamour", artist: ARTIST },
    { src: "bgm3.mp3", title: "Metal Crusher", artist: ARTIST },
    { src: "bgm4.mp3", title: "Megalovania", artist: ARTIST },
    { src: "bgm5.mp3", title: "Bonetrousle", artist: ARTIST },
    { src: "bgm6.mp3", title: "Fallen Down", artist: ARTIST }
  ];
  var VOL = 0.35, KEY = "testarc-bgm", NOTE_MS = 5000;

  var audio = new Audio();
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
  var note = document.createElement("div");
  note.className = "bgm-note";
  note.setAttribute("role", "status");
  note.innerHTML = '<span class="k">NOW PLAYING</span><span class="box"><b class="t"></b><span class="a"></span></span>';
  document.body.appendChild(note);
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

  // side text: slides in from the right edge with the song name, then slides away
  var noteTimer;
  function showNote(track) {
    note.querySelector(".t").textContent = track.title;
    note.querySelector(".a").textContent = track.artist;
    note.classList.add("show");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(hideNote, NOTE_MS);
  }
  function hideNote() { clearTimeout(noteTimer); note.classList.remove("show"); }

  // random order: every song plays once (shuffled) before any song repeats
  var current = -1, bag = [], failed = {}, intent = false, announce = false;
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function refill() {
    var all = [];
    for (var i = 0; i < TRACKS.length; i++) if (!failed[i]) all.push(i);
    bag = shuffle(all);
    if (bag.length > 1 && bag[0] === current) { var t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t; }
  }
  function nextIndex() {
    while (true) {
      if (!bag.length) { refill(); if (!bag.length) return -1; }
      var i = bag.shift();
      if (!failed[i]) return i;
    }
  }
  function giveUp() {
    intent = false;
    [btn, note].forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
  }
  function load(i) { current = i; announce = true; audio.src = TRACKS[i].src; }
  function loadNext() {
    var i = nextIndex();
    if (i < 0) { giveUp(); return false; }
    load(i);
    return true;
  }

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
    intent = true;
    if (current < 0 && !loadNext()) return;
    var p = audio.play();
    if (p && p.then) {
      p.then(function () { fadeTo(VOL, 1200); }).catch(function () { /* blocked until the visitor interacts */ });
    } else {
      fadeTo(VOL, 1200);
    }
  }
  function stop() { intent = false; hideNote(); fadeTo(0, 300, function () { audio.pause(); }); }

  // show the song name once the song really starts
  audio.addEventListener("playing", function () {
    if (announce && current >= 0) { announce = false; showNote(TRACKS[current]); }
  });
  // song finished: pick the next random one
  audio.addEventListener("ended", function () {
    if (loadNext() && intent) audio.play().catch(function () {});
  });
  // missing or broken file: skip it (if none work, the button removes itself)
  audio.addEventListener("error", function () {
    if (current < 0) return;
    failed[current] = true;
    if (loadNext() && intent) audio.play().catch(function () {});
  });

  btn.addEventListener("click", function () {
    if (audio.paused) { remember(true); start(); }
    else { remember(false); stop(); }
  });
  // hovering or focusing the button shows the song name again
  function peek() { if (!audio.paused && current >= 0) showNote(TRACKS[current]); }
  btn.addEventListener("mouseenter", peek);
  btn.addEventListener("focus", peek);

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
