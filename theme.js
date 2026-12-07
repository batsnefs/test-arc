(function () {
  var KEY = "testarc-theme", root = document.documentElement;
  var theme = root.getAttribute("data-theme") === "dark" ? "dark" : "light";

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "theme";
  btn.innerHTML = '<span class="ico" aria-hidden="true"></span><span class="lbl">MODE</span><span class="st"></span>';
  document.body.appendChild(btn);

  function paint() {
    btn.querySelector(".st").textContent = theme === "dark" ? "DARK" : "LIGHT";
    btn.setAttribute("aria-label", "Switch to " + (theme === "dark" ? "light" : "dark") + " mode");
  }

  var fadeTimer;
  function setTheme(next) {
    if (next === theme) return;
    theme = next;
    root.classList.add("theming");
    root.setAttribute("data-theme", next);
    try { localStorage.setItem(KEY, next); } catch (e) {}
    paint();
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(function () { root.classList.remove("theming"); }, 400);
  }

  btn.addEventListener("click", function () { setTheme(theme === "dark" ? "light" : "dark"); });

  // type "dark" or "light" anywhere on the page (ignored while using the sliders)
  var buf = "", bufTimer;
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey || !e.key || e.key.length !== 1) return;
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    buf = (buf + e.key.toLowerCase()).slice(-5);
    clearTimeout(bufTimer);
    bufTimer = setTimeout(function () { buf = ""; }, 2000);
    if (buf.slice(-4) === "dark") { buf = ""; setTheme("dark"); }
    else if (buf === "light") { buf = ""; setTheme("light"); }
  });

  paint();
})();
