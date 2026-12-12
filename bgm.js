(function () {
  // Song info shown in the side text (same order as bgm1.mp3 ... bgm7.mp3).
  var ARTIST = "Toby Fox \u00b7 UNDERTALE OST";
  var TRACKS = [
    { src: "bgm1.mp3", title: "Spider Dance", artist: ARTIST },
    { src: "bgm2.mp3", title: "Death by Glamour", artist: ARTIST },
    { src: "bgm3.mp3", title: "Metal Crusher", artist: ARTIST },
    { src: "bgm4.mp3", title: "Megalovania", artist: ARTIST },
    { src: "bgm5.mp3", title: "Bonetrousle", artist: ARTIST },
    { src: "bgm6.mp3", title: "Fallen Down", artist: ARTIST },
    { src: "bgm7.mp3", title: "Finale", artist: ARTIST }
  ];
  var KEY = "testarc-bgm", VKEY = "testarc-bgm-vol", BGKEY = "testarc-bgm-bg", NOTE_MS = 5000;
  var HOLD_MS = 700; // how long the BGM button must be held to open the sound menu (phones)
  var vol = 0.35;

  var audio = new Audio();
  audio.preload = "auto";
  audio.volume = 0;

  // remembered choices: music is on unless the visitor switched it off; volume is kept too
  var wantOn = true;
  try { wantOn = localStorage.getItem(KEY) !== "off"; } catch (e) {}
  try { var sv = parseFloat(localStorage.getItem(VKEY)); if (sv >= 0 && sv <= 1) vol = sv; } catch (e) {}
  // optional: keep playing when the visitor switches tabs or minimises the window (off by default)
  var bgPlay = false;
  try { bgPlay = localStorage.getItem(BGKEY) === "on"; } catch (e) {}
  function remember(on) { wantOn = on; try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {} }

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "bgm";
  btn.innerHTML = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="lbl">BGM</span><span class="st">OFF</span>';
  // stop the phone's long-press behaviour (text selection, callout, context menu) on the button
  btn.style.webkitUserSelect = "none";
  btn.style.userSelect = "none";
  btn.style.webkitTouchCallout = "none";
  btn.style.touchAction = "manipulation";
  var note = document.createElement("div");
  note.className = "bgm-note";
  note.setAttribute("role", "status");
  note.innerHTML = '<span class="k">NOW PLAYING</span><span class="box"><b class="t"></b><span class="a"></span></span>';

  // secret sound menu (opens with the key code below, or by holding the BGM button)
  var snd = document.createElement("div");
  snd.className = "snd";
  snd.hidden = true;
  snd.setAttribute("role", "dialog");
  snd.setAttribute("aria-label", "Sound controls");
  snd.innerHTML =
    '<span class="cap">SOUND TEST</span>' +
    '<button type="button" class="x" aria-label="Close sound controls">X</button>' +
    '<p class="now"><b class="nt">Nothing playing</b><span class="na"></span></p>' +
    '<div class="seek"><span class="tc">0:00</span><input class="sk" type="range" min="0" max="1000" value="0" aria-label="Seek"><span class="td">0:00</span></div>' +
    '<div class="ctl"><button type="button" data-a="prev">PREV</button><button type="button" data-a="back">-10s</button>' +
    '<button type="button" data-a="toggle" class="pp">PLAY</button><button type="button" data-a="next">NEXT</button></div>' +
    '<div class="ctl2"><button type="button" data-a="loop" class="lp" title="Repeat the current song">LOOP: OFF</button>' +
    '<label class="vl">VOL<input class="vo" type="range" min="0" max="100" value="35" aria-label="Volume"></label></div>' +
    '<div class="ctl2"><button type="button" data-a="bg" class="lp bgp" title="Keep the music playing when you switch tabs or minimise">PLAY IN BACKGROUND: OFF</button></div>' +
    '<div class="songs">' + TRACKS.map(function (t, i) {
      return '<button type="button" class="song" data-i="' + i + '"><b>' + (i + 1) + '</b><span>' + t.title + '</span></button>';
    }).join("") + '</div>';
  document.body.appendChild(note);
  document.body.appendChild(snd);
  document.body.appendChild(btn);

  function q(sel) { return snd.querySelector(sel); }
  var sk = q(".sk"), vo = q(".vo");
  vo.value = Math.round(vol * 100);

  function paint() {
    var on = !audio.paused;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Turn background music off" : "Turn background music on");
    btn.querySelector(".st").textContent = on ? "ON" : "OFF";
    paintMenu();
  }
  audio.addEventListener("play", paint);
  audio.addEventListener("pause", paint);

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
  var current = -1, bag = [], failed = {}, hist = [], intent = false, announce = false, loopOne = false;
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
    [btn, note, snd].forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
  }
  function load(i, noPush) {
    if (!noPush && current >= 0 && current !== i) { hist.push(current); if (hist.length > 30) hist.shift(); }
    current = i;
    announce = true;
    audio.src = TRACKS[i].src;
    paintMenu();
  }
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
      // only fade up if the visitor has not paused again while the song was still starting
      p.then(function () { if (intent) fadeTo(vol, 1200); }).catch(function () { /* blocked until the visitor interacts */ });
    } else {
      fadeTo(vol, 1200);
    }
  }
  function stop() { intent = false; hideNote(); fadeTo(0, 300, function () { audio.pause(); }); }

  // show the song name once the song really starts
  audio.addEventListener("playing", function () {
    if (announce && current >= 0) { announce = false; showNote(TRACKS[current]); }
  });
  // song finished: pick the next random one (never fires while loop is on)
  audio.addEventListener("ended", function () {
    if (loadNext() && intent) audio.play().catch(function () {});
  });
  // missing or broken file: skip it (if none work, the button removes itself)
  audio.addEventListener("error", function () {
    if (current < 0) return;
    failed[current] = true;
    if (loadNext() && intent) audio.play().catch(function () {});
  });

  // a normal tap toggles the music; a long press (see below) opens the sound menu instead
  var held = false;
  btn.addEventListener("click", function () {
    if (held) { held = false; return; } // this click is the end of a long press, so ignore it
    if (audio.paused) { remember(true); start(); }
    else { remember(false); stop(); }
  });
  // hovering or focusing the button shows the song name again
  function peek() { if (!audio.paused && current >= 0) showNote(TRACKS[current]); }
  btn.addEventListener("mouseenter", peek);
  btn.addEventListener("focus", peek);

  // ---- secret sound menu ----
  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  var seeking = false;
  function paintTime() {
    q(".tc").textContent = fmt(audio.currentTime);
    q(".td").textContent = fmt(audio.duration);
    if (!seeking) sk.value = audio.duration ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
  }
  function paintMenu() {
    if (snd.hidden) return;
    var tr = current >= 0 ? TRACKS[current] : null;
    q(".nt").textContent = tr ? tr.title : "Nothing playing";
    q(".na").textContent = tr ? tr.artist : "";
    q(".pp").textContent = audio.paused ? "PLAY" : "PAUSE";
    q(".lp").textContent = "LOOP: " + (loopOne ? "ON" : "OFF");
    q(".lp").classList.toggle("on", loopOne);
    q(".bgp").textContent = "PLAY IN BACKGROUND: " + (bgPlay ? "ON" : "OFF");
    q(".bgp").classList.toggle("on", bgPlay);
    var songs = snd.querySelectorAll(".song");
    for (var i = 0; i < songs.length; i++) {
      songs[i].classList.toggle("on", i === current);
      songs[i].disabled = !!failed[i];
    }
    paintTime();
  }
  audio.addEventListener("timeupdate", function () { if (!snd.hidden) paintTime(); });
  audio.addEventListener("durationchange", function () { if (!snd.hidden) paintTime(); });

  function playIndex(i) {
    if (failed[i]) return;
    bag = bag.filter(function (x) { return x !== i; });
    load(i);
    remember(true);
    start();
  }
  function action(a) {
    if (a === "toggle") {
      if (audio.paused) { remember(true); start(); } else { remember(false); stop(); }
    } else if (a === "next") {
      if (loadNext()) { remember(true); start(); }
    } else if (a === "prev") {
      if (current < 0 || audio.currentTime > 3 || !hist.length) {
        if (current >= 0) audio.currentTime = 0;
        if (audio.paused) { remember(true); start(); }
      } else {
        load(hist.pop(), true);
        remember(true);
        start();
      }
    } else if (a === "back") {
      if (current >= 0) audio.currentTime = Math.max(0, audio.currentTime - 10);
    } else if (a === "loop") {
      loopOne = !loopOne;
      audio.loop = loopOne;
    } else if (a === "bg") {
      bgPlay = !bgPlay;
      try { localStorage.setItem(BGKEY, bgPlay ? "on" : "off"); } catch (e) {}
    }
    paintMenu();
  }
  snd.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("button") : null;
    if (!b || b.disabled) return;
    if (b.classList.contains("x")) closeMenu();
    else if (b.getAttribute("data-a")) action(b.getAttribute("data-a"));
    else if (b.classList.contains("song")) playIndex(+b.getAttribute("data-i"));
  });
  sk.addEventListener("pointerdown", function () { seeking = true; });
  document.addEventListener("pointerup", function () { seeking = false; });
  sk.addEventListener("input", function () {
    if (audio.duration) audio.currentTime = sk.value / 1000 * audio.duration;
    q(".tc").textContent = fmt(audio.currentTime);
  });
  vo.addEventListener("input", function () {
    vol = vo.value / 100;
    try { localStorage.setItem(VKEY, String(vol)); } catch (e) {}
    if (!audio.paused && intent) { clearInterval(fadeTimer); audio.volume = vol; }
  });
  function openMenu() { snd.hidden = false; paintMenu(); }
  function closeMenu() { snd.hidden = true; }

  // ---- long press on the BGM button opens (or closes) the sound menu: works on phones ----
  var holdTimer = null, hx = 0, hy = 0;
  function cancelHold() { clearTimeout(holdTimer); holdTimer = null; }
  btn.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    held = false;
    hx = e.clientX; hy = e.clientY;
    cancelHold();
    holdTimer = setTimeout(function () {
      holdTimer = null;
      held = true; // the click that follows the release must not toggle the music
      try { if (navigator.vibrate) navigator.vibrate(40); } catch (err) {}
      if (snd.hidden) openMenu(); else closeMenu();
    }, HOLD_MS);
  });
  btn.addEventListener("pointermove", function (e) {
    // moving the finger away cancels the hold
    if (holdTimer && (Math.abs(e.clientX - hx) > 12 || Math.abs(e.clientY - hy) > 12)) cancelHold();
  });
  btn.addEventListener("pointerup", cancelHold);
  btn.addEventListener("pointercancel", cancelHold);
  btn.addEventListener("pointerleave", cancelHold);
  // block the browser's own long-press menu on the button
  btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // the secret code: Up Up Right Right Left Left Down Down
  var CODE = ["ArrowUp", "ArrowUp", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft", "ArrowDown", "ArrowDown"], seq = [];
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !snd.hidden) { closeMenu(); return; }
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    seq.push(e.key);
    if (seq.length > CODE.length) seq.shift();
    if (seq.length === CODE.length && seq.every(function (k, i) { return k === CODE[i]; })) {
      seq = [];
      if (snd.hidden) openMenu(); else closeMenu();
    }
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
  paint();

  // pause while the tab is hidden, resume when the visitor comes back (unless background play is on)
  var resume = false;
  document.addEventListener("visibilitychange", function () {
    if (bgPlay) return; // background play is on: leave the music running
    if (document.hidden) { resume = !audio.paused; if (resume) audio.pause(); }
    else if (resume && wantOn) { resume = false; audio.play().catch(function () {}); }
  });
})();
