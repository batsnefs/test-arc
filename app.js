const SUBJECTS = ["English","Urdu","Math","Biology","Physics","Chemistry","Quran","Pak Studies"];
const SPANS = [5,4,3,3,4,5,6,6]; // uneven panel widths, like a manga page
const app = document.getElementById("app");
const foot = document.getElementById("foot");

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = x => String(+x.toFixed(1));
const pc = (x, d = 1) => (x * 100).toFixed(d);
const fmtDate = iso => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// A test is "pending" until both its MCQ and subjective scores are in data.json.
const pendingT = t => !t.mcq || !t.subj;

function score(t) {
  const got = (t.mcq ? t.mcq[0] : 0) + (t.subj ? t.subj[0] : 0);
  const max = (t.mcq ? t.mcq[1] : 0) + (t.subj ? t.subj[1] : 0);
  return { got, max, pct: max ? got / max : 0 };
}
const sum = (arr, f) => arr.reduce((a, t) => a + f(t), 0);
const ratio = (a, b) => (b ? a / b : null);

function stats(tests) {
  const got = sum(tests, t => score(t).got), max = sum(tests, t => score(t).max);
  const mg = sum(tests, t => t.mcq ? t.mcq[0] : 0), mm = sum(tests, t => t.mcq ? t.mcq[1] : 0);
  const sg = sum(tests, t => t.subj ? t.subj[0] : 0), sm = sum(tests, t => t.subj ? t.subj[1] : 0);
  return { n: tests.length, got, max, overall: ratio(got, max), mcq: ratio(mg, mm), subj: ratio(sg, sm) };
}

const TIERS = [
  [95, "UNSTOPPABLE!!", "s"], [90, "ON FIRE!", "a"], [85, "KEEP GOING!", "b"],
  [80, "WARMING UP", "c"], [70, "PUSH HARDER!", "d"], [0, "COMEBACK ARC", "d"]
];
const tier = p => TIERS.find(t => p * 100 >= t[0]);
const grade = p => (p >= .95 ? "S" : p >= .9 ? "A" : p >= .8 ? "B" : p >= .7 ? "C" : "D");

function render(data) {
  const tests = [...data.tests].sort((a, b) => a.date.localeCompare(b.date));
  if (!tests.length) {
    app.innerHTML = '<p class="loading">No tests yet. Add the first one to data.json.</p>';
    return;
  }
  // Only completed tests (MCQ + subjective) feed the overall, averages, streak, best test and trend.
  const done = tests.filter(t => !pendingT(t));
  const pend = tests.filter(pendingT);
  if (!done.length) {
    app.innerHTML = '<p class="loading">No completed tests yet. A test counts once both its MCQ and subjective scores are in data.json.</p>';
    return;
  }
  const all = stats(done);
  const allRaw = stats(tests); // "All MCQs" keeps pending MCQ scores
  const pcts = done.map(t => score(t).pct);
  const avgDaily = pcts.reduce((a, b) => a + b, 0) / pcts.length;
  const bestIdx = pcts.indexOf(Math.max(...pcts));

  let streak = 0;
  for (let i = pcts.length - 1; i >= 0 && pcts[i] >= .9; i--) streak++;
  const T = tier(all.overall);

  const per = SUBJECTS.map(s => {
    const d = stats(done.filter(t => t.subject === s));
    const pp = pend.filter(t => t.subject === s);
    return {
      name: s, ...d, pend: pp.length,
      pm: sum(pp, t => t.mcq ? t.mcq[0] : 0), px: sum(pp, t => t.mcq ? t.mcq[1] : 0)
    };
  });
  const tested = per.filter(p => p.n);
  const best = tested.length > 1 ? tested.reduce((a, b) => (b.overall > a.overall ? b : a)) : null;
  const weak = tested.length > 1 ? tested.reduce((a, b) => (b.overall < a.overall ? b : a)) : null;

  let rivalRow = "";
  if (typeof data.rival === "number") {
    const gap = all.overall * 100 - data.rival;
    const cls = gap >= 0 ? "win" : "lose";
    rivalRow = `<div class="row"><dt>Rival at ${data.rival.toFixed(2)}%</dt><dd><span class="${cls}">${gap >= 0 ? "+" : ""}${gap.toFixed(2)}</span></dd></div>`;
  }

  const subjectPanels = per.map((p, i) => {
    const span = `style="grid-column:span ${SPANS[i]}"`;
    if (!p.n) {
      const meta = p.pend ? `MCQ ${num(p.pm)}/${num(p.px)}, subjective pending` : "Not tested yet";
      return `<article class="panel subj empty" ${span}><span class="cap">${esc(p.name)}</span>
        <p class="big">–</p><p class="meta">${meta}</p></article>`;
    }
    const tag = best && p.name === best.name ? '<span class="tag">best</span>'
              : weak && p.name === weak.name ? '<span class="tag weak">weakest</span>' : "";
    const bar = (label, v) => v === null ? "" :
      `<div class="bar-row"><span>${label}</span><div class="bar"><i style="width:${pc(v, 1)}%"></i></div><b>${pc(v, 0)}%</b></div>`;
    return `<article class="panel subj" ${span}><span class="cap">${esc(p.name)}<b class="gr g-${grade(p.overall)}" title="Grade">${grade(p.overall)}</b></span>${tag}
      <p class="big">${p.overall >= .9995 ? "100" : pc(p.overall)}<small>%</small></p>
      ${bar("MCQ", p.mcq)}${bar("Subj", p.subj)}
      <p class="meta">${p.n} test${p.n > 1 ? "s" : ""}, ${num(p.got)} of ${num(p.max)} marks${p.pend ? ", +" + p.pend + " pending" : ""}</p></article>`;
  }).join("");

  // Log numbering matches the trend graph: completed tests are numbered, pending ones show a dot.
  let c = 0;
  const rows = tests.map(t => ({ t, n: pendingT(t) ? "·" : ++c })).reverse().map(({ t, n }) => {
    const cell = v => v ? `${num(v[0])}/${num(v[1])}` : "pending";
    if (pendingT(t)) {
      return `<tr><td class="n">${n}</td><td>${fmtDate(t.date)}</td><td>${esc(t.subject)} <span class="note">${esc(t.note)}</span></td>
        <td class="n">${cell(t.mcq)}</td><td class="n">${cell(t.subj)}</td><td class="n">–</td><td class="n pct">–</td></tr>`;
    }
    const s = score(t);
    return `<tr><td class="n">${n}</td><td>${fmtDate(t.date)}</td><td>${esc(t.subject)} <span class="note">${esc(t.note)}</span></td>
      <td class="n">${cell(t.mcq)}</td><td class="n">${cell(t.subj)}</td><td class="n">${num(s.got)}/${num(s.max)}</td><td class="n pct">${pc(s.pct)}%</td></tr>`;
  }).join("");

  app.innerHTML = `
    <section class="panel hero"><span class="cap">Overall</span>
      <p class="num" id="big">${pc(all.overall, 2)}<small>%</small></p>
      <p class="sub">${all.n} test${all.n > 1 ? "s" : ""}, ${num(all.got)} of ${num(all.max)} marks${pend.length ? ", " + pend.length + " pending" : ""}</p>
      <p class="sfx t-${T[2]}">${T[1]}</p>
    </section>
    <section class="panel stats"><span class="cap">Numbers</span><dl>
      <div class="row"><dt>Average per test (equal weight)</dt><dd>${pc(avgDaily, 2)}%</dd></div>
      <div class="row"><dt>Best test</dt><dd>${pc(pcts[bestIdx])}% ${esc(done[bestIdx].subject)}</dd></div>
      <div class="row"><dt>All MCQs</dt><dd>${allRaw.mcq === null ? "–" : pc(allRaw.mcq) + "%"}</dd></div>
      <div class="row"><dt>All subjective</dt><dd>${allRaw.subj === null ? "–" : pc(allRaw.subj) + "%"}</dd></div>
      <div class="row"><dt>Streak at 90%+</dt><dd>${streak} test${streak === 1 ? "" : "s"}</dd></div>
      ${rivalRow}</dl></section>
    <section class="panel trend"><span class="cap">Test by test</span>${trend(done, pcts)}
      <div class="key"><span>Each test</span><span class="k2">Running overall</span></div></section>
    ${subjectPanels}
    <section class="panel log"><span class="cap">Every test</span><div class="scroll"><table>
      <thead><tr><th class="n">#</th><th>Date</th><th>Subject</th><th class="n">MCQ</th><th class="n">Subjective</th><th class="n">Total</th><th class="n">%</th></tr></thead>
      <tbody>${rows}</tbody></table></div></section>`;

  addTools(all,done,tests);
  foot.textContent = data.updated ? "Last updated " + fmtDate(data.updated) + " " + new Date(data.updated).getFullYear() : "";
  // Wait for the loading screen's cut, then count the score up.
  (window.__loaderDone || Promise.resolve()).then(() => countUp(document.getElementById("big"), all.overall * 100));
}

function trend(tests, pcts) {
  const W = 900, H = 260, L = 44, R = 14, T = 12, B = 30;
  const lo = Math.max(0, Math.floor((Math.min(...pcts) - 0.05) * 10) / 10), hi = 1;
  const x = i => tests.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (tests.length - 1);
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let cg = 0, cm = 0;
  const run = tests.map(t => { const s = score(t); cg += s.got; cm += s.max; return cg / cm; });
  const grid = [];
  for (let v = lo; v <= hi + 1e-9; v += 0.1) {
    grid.push(`<line class="gridline" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 100)}</text>`);
  }
  const step = Math.ceil(tests.length / 12);
  const labels = tests.map((t, i) => i % step === 0
    ? `<text class="axis" x="${x(i)}" y="${H - 8}" text-anchor="middle">${i + 1}</text>` : "").join("");
  const line = arr => arr.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const dots = pcts.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="6" fill="#fff" stroke="#000" stroke-width="3"><title>Test ${i + 1}, ${esc(tests[i].subject)}: ${pc(v)}%</title></circle>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Score of each test and running overall percentage">
    ${grid.join("")}${labels}
    <polyline points="${line(run)}" fill="none" stroke="#E5112B" stroke-width="4" stroke-dasharray="10 7"/>
    <polyline points="${line(pcts)}" fill="none" stroke="#000" stroke-width="4" stroke-linejoin="round"/>${dots}</svg>`;
}

function countUp(el, target) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const t0 = performance.now(), dur = 900;
  (function tick(now) {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.innerHTML = (target * e).toFixed(2) + "<small>%</small>";
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
}

fetch("data.json?v=" + Date.now())
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(render)
  .catch(() => { app.innerHTML = '<p class="err">Could not load data.json. If you opened index.html straight from a folder, serve it over http (for example: python -m http.server).</p>'; });

function addTools(all,done,tests) {
  const css=document.createElement('style');
  css.textContent=`
  .mission,.planner{border:3px solid var(--ink);background:var(--paper);color:var(--ink);box-shadow:5px 5px var(--ink);padding:13px 15px;font-weight:700}
  .mission{grid-area:mission;align-self:center;margin:0 6px 5px 0;background:repeating-linear-gradient(115deg,transparent 0 6px,#8881 6px 8px),var(--paper)}
  .masthead:has(.mission){grid-template-areas:"m t" "m p" "mission mission"}
  @media(max-width:620px){.masthead:has(.mission){grid-template-areas:"m t" "p p" "mission mission"}}
  @media(min-width:1150px){.masthead:has(.mission){grid-template-columns:auto 1fr 35%;grid-template-areas:"m t mission" "m p mission"}}
  .mission header,.planner header,.focusbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .mission strong,.planner strong{background:var(--yellow);color:black;transform:rotate(-2deg);padding:3px 8px;font:400 .85rem var(--display)}
  .mission button,.planner button,.focusbar select,.focusbar button{font:900 .86rem var(--body);border:2px solid var(--ink);color:var(--ink);background:var(--paper);padding:4px 9px;cursor:pointer}
  .mission button:hover,.planner button:hover,.focusbar button:hover{background:var(--ink);color:var(--paper)}
  .mission .target{font:400 clamp(1.2rem,2vw,1.65rem) var(--display);margin:7px 0;display:flex;justify-content:space-between;align-items:center}
  .mission .target span{color:var(--red);font-size:.85em}
  .mission .bar{height:12px}
  .mission output{display:block;margin-top:6px;font-size:.91rem}
  @media(max-width:370px){.mission{padding:10px}.mission strong{font-size:.72rem}.mission button{padding:4px 6px;font-size:.8rem}}
  .planner{width:min(420px,90vw);padding:20px;max-height:85dvh}
  .planner::backdrop{background:#000a}
  .planner label{display:flex;justify-content:space-between;align-items:center;margin:16px 0;gap:10px}
  .planner input{width:6em;font:inherit;padding:6px;border:2px solid var(--ink);background:var(--paper);color:inherit}
  .planner output{display:block;border-block:2px dashed var(--ink);padding:12px 0;margin-bottom:16px}
  .planner button[type=submit]{background:var(--yellow);color:black;width:100%;font:400 1rem var(--display);padding:10px}
  .focusbar{margin:6px 0 12px;font-weight:900}
  .focusbar a{color:inherit}
  .focusbar output{flex:1 1 180px;font-size:.94rem}
  .log tr[hidden]{display:none!important}
  .subj .inspect{font:900 .84rem var(--body);background:transparent;color:var(--ink);border:0;padding:8px 0 2px;text-decoration:underline;cursor:pointer}
  .subj .inspect:hover{color:var(--red)}
  `;
  document.head.append(css);
  const box=document.createElement('section');
  box.className='mission';
  box.innerHTML=`<header><strong>★ NEXT GOAL</strong><button type="button">Edit goal ↗</button></header>
    <div class="target"></div><div class="bar"><i></i></div><output></output>`;
  document.querySelector('.masthead').append(box);
  const modal=document.createElement('dialog');
  modal.className='planner';
  modal.setAttribute('aria-label','Score planner');
  modal.innerHTML=`<form><header><strong>Score planner</strong><button type="button">Cancel</button></header>
    <label>Overall goal (%) <input name="goal" type="number" required min="1" max="100" step=".01"></label>
    <label>Next test total <input name="total" type="number" required min="1" max="10000"></label>
    <label>Predicted marks <input name="marks" type="number" required min="0" step=".01"></label>
    <output aria-live="polite"></output><button type="submit">Save goal</button></form>`;
  document.body.append(modal);
  const form=modal.querySelector('form'), {goal,total,marks}=form.elements;
  let g=70,m=50;
  try{
    const saved=JSON.parse(localStorage.getItem('arc-plan'));
    if(saved && Number.isFinite(saved.g)&&saved.g>=1&&saved.g<=100&&Number.isInteger(saved.m)&&saved.m>0&&saved.m<=10000){g=saved.g;m=saved.m}
  }catch{}
  function need(target,max){
    const raw=(all.max+max)*target/100-all.got;
    if(raw>max+1e-8) return 'Best possible: '+max+'/'+max+' → '+pc((all.got+max)/(all.max+max),2)+'% overall. Goal takes more tests.';
    const required=Math.max(0,Math.ceil(raw*100-1e-7)/100);
    return 'Next test: '+required+' / '+max+' to '+(all.overall*100>=target?'keep':'reach')+' '+target+'%.';
  }
  function paint(){
    box.querySelector('.target').innerHTML=pc(all.overall,2)+'% <span>→</span> '+g+'%';
    box.querySelector('i').style.width=Math.min(100,all.overall*10000/g)+'%';
    box.querySelector('output').textContent=need(g,m);
  }
  function preview(){
    marks.max=total.value;
    modal.querySelector('output').textContent=form.matches(':valid')?
      'Projected overall: '+pc((all.got+Number(marks.value))/(all.max+Number(total.value)),2)+'%. '+need(+goal.value,+total.value):
      'Enter a valid goal and marks within the test total.';
  }
  paint();
  box.querySelector('button').onclick=()=>{
    goal.value=g;total.value=m;marks.value=Math.round(m*all.overall);
    modal.showModal();preview();
  };
  form.oninput=preview;
  form.querySelector('button').onclick=()=>modal.close();
  form.onsubmit=e=>{
    e.preventDefault();g=+goal.value;m=+total.value;
    try{localStorage.setItem('arc-plan',JSON.stringify({g,m}))}catch{}
    paint();modal.close();
  };
  const chart=app.querySelector('.trend'),log=app.querySelector('.log');
  log.id='history';
  const tools=document.createElement('div');
  tools.className='focusbar';
  tools.innerHTML='<select aria-label="Filter chart and log by subject"></select><output></output><a href="#history">Test log ↓</a>';
  chart.querySelector('.cap').after(tools);
  const select=tools.querySelector('select');
  select.add(new Option('All subjects',''));
  SUBJECTS.forEach(s=>select.add(new Option(s,s)));
  const reset=document.createElement('div');
  reset.className='focusbar';
  reset.innerHTML='<output></output><button type="button">Show all</button>';
  log.querySelector('.cap').after(reset);
  const reversed=tests.slice().reverse();
  function filter(name){
    select.value=name;
    const subset=done.filter(t=>!name||t.subject===name);
    const info=stats(subset);
    tools.querySelector('output').textContent=info.n?info.n+' completed · '+pc(info.overall,2)+'% overall':'No completed tests';
    chart.querySelector('svg,.no-chart').outerHTML=info.n?trend(subset,subset.map(t=>score(t).pct)):'<div class="no-chart"></div>';
    chart.querySelector('.key').style.display=info.n?'':'none';
    reset.style.display=name?'flex':'none';
    reset.querySelector('output').textContent=name;
    let n=subset.length;
    log.querySelectorAll('tbody tr').forEach((row,i)=>{
      const t=reversed[i];
      row.hidden=!!name&&t.subject!==name;
      if(!row.hidden)row.cells[0].textContent=pendingT(t)?'·':String(n--);
    });
    log.querySelector('.scroll').scrollTop=0;
  }
  select.onchange=()=>filter(select.value);
  reset.querySelector('button').onclick=()=>filter('');
  app.querySelectorAll('.subj').forEach((panel,i)=>{
    const btn=document.createElement('button');
    btn.className='inspect';btn.textContent='View trend ↗';
    btn.setAttribute('aria-label','View '+SUBJECTS[i]+' trend');
    btn.onclick=()=>{filter(SUBJECTS[i]);chart.scrollIntoView({block:'center'});select.focus({preventScroll:true})};
    panel.append(btn);
  });
  filter('');
}
