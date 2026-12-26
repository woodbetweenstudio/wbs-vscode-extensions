// Dashboard webview HTML. Theme-aware via VS Code CSS variables. All dynamic text is
// inserted with textContent on the client, so session goals can never inject markup.

export interface DashboardStrings {
  title: string;
  focus: string;
  breakLabel: string;
  paused: string;
  idle: string;
  start: string;
  pause: string;
  resume: string;
  reset: string;
  skipBreak: string;
  stop: string;
  preset: string;
  goalPlaceholder: string;
  todayMinutes: string;
  ofGoal: string;
  streak: string;
  days: string;
  seasonHours: string;
  completed: string;
  last7: string;
  byProject: string;
  history: string;
  noSessions: string;
  noProjects: string;
  exportCsv: string;
  exportMd: string;
  dailyGoal: string;
  budgets: string;
  weeklyReport: string;
  proTag: string;
  privacy: string;
  colDate: string;
  colTime: string;
  colPhase: string;
  colGoal: string;
  colProject: string;
  colMinutes: string;
  partial: string;
  cycle: string;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function dashboardHtml(nonce: string, cspSource: string, strings: DashboardStrings): string {
  const s = JSON.stringify(strings).replace(/</g, '\\u003c');
  return TEMPLATE.split('__NONCE__').join(nonce)
    .split('__CSP__').join(cspSource)
    .replace('__TITLE__', escapeHtml(strings.title))
    .replace('__STRINGS__', s);
}

const TEMPLATE = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src __CSP__ 'unsafe-inline'; script-src 'nonce-__NONCE__'; img-src __CSP__ data:">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>__TITLE__</title>
<style>
  :root {
    --fc-accent: var(--vscode-charts-green, #4caf7d);
    --fc-break: var(--vscode-charts-blue, #4f9cf0);
    --fc-gold: var(--vscode-charts-yellow, #d6b25e);
    --fc-card: var(--vscode-editorWidget-background, rgba(127,127,127,.08));
    --fc-border: var(--vscode-widget-border, rgba(127,127,127,.25));
    --fc-muted: var(--vscode-descriptionForeground, #9aa0a6);
  }
  * { box-sizing: border-box; }
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background: var(--vscode-editor-background); margin: 0; padding: 24px 28px 40px; }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 18px; flex-wrap: wrap; }
  h1 { font-size: 22px; font-weight: 600; margin: 0; letter-spacing: .2px; }
  h1 .brand { color: var(--fc-gold); font-weight: 500; font-size: 13px; margin-left: 10px; letter-spacing: 1.5px; text-transform: uppercase; }
  .privacy { color: var(--fc-muted); font-size: 12px; }
  .grid { display: grid; grid-template-columns: minmax(280px, 360px) 1fr; gap: 18px; }
  @media (max-width: 820px) { .grid { grid-template-columns: 1fr; } }
  .card { background: var(--fc-card); border: 1px solid var(--fc-border); border-radius: 12px; padding: 18px; }
  .timer-card { display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .ring-wrap { position: relative; width: 240px; height: 240px; }
  svg.ring { width: 240px; height: 240px; transform: rotate(-90deg); }
  .ring .track { fill: none; stroke: var(--fc-border); stroke-width: 12; }
  .ring .bar { fill: none; stroke: var(--fc-accent); stroke-width: 12; stroke-linecap: round; transition: stroke-dashoffset .6s linear, stroke .3s; }
  .ring.break .bar { stroke: var(--fc-break); }
  .ring.paused .bar { stroke: var(--fc-gold); }
  .ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .clock { font-variant-numeric: tabular-nums; font-size: 52px; font-weight: 600; letter-spacing: 1px; }
  .phase { font-size: 12px; color: var(--fc-muted); text-transform: uppercase; letter-spacing: 1.5px; margin-top: 4px; max-width: 160px; text-align: center; line-height: 1.35; }
  .goal-now { font-size: 13px; max-width: 160px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 6px; }
  .controls { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  button { font-family: inherit; font-size: 13px; border: none; border-radius: 6px; padding: 7px 14px; cursor: pointer; background: var(--vscode-button-secondaryBackground, #3a3d41); color: var(--vscode-button-secondaryForeground, #fff); }
  button:hover { background: var(--vscode-button-secondaryHoverBackground, #45494e); }
  button.primary { background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #fff); }
  button.primary:hover { background: var(--vscode-button-hoverBackground, #1177bb); }
  button:disabled { opacity: .45; cursor: default; }
  .row { display: flex; gap: 8px; width: 100%; }
  select, input[type=text] { font-family: inherit; font-size: 13px; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--vscode-dropdown-border, var(--fc-border)); background: var(--vscode-dropdown-background, var(--vscode-input-background)); color: var(--vscode-dropdown-foreground, var(--vscode-input-foreground)); width: 100%; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
  @media (max-width: 1000px) { .kpis { grid-template-columns: repeat(2, 1fr); } }
  .kpi .label { color: var(--fc-muted); font-size: 11.5px; text-transform: uppercase; letter-spacing: 1px; }
  .kpi .value { font-size: 30px; font-weight: 600; margin-top: 6px; font-variant-numeric: tabular-nums; }
  .kpi .sub { color: var(--fc-muted); font-size: 12px; margin-top: 2px; }
  .kpi .meter { height: 6px; border-radius: 3px; background: var(--fc-border); margin-top: 10px; overflow: hidden; }
  .kpi .meter > div { height: 100%; background: var(--fc-accent); border-radius: 3px; transition: width .4s; }
  .kpi.gold .value { color: var(--fc-gold); }
  h2 { font-size: 14px; font-weight: 600; margin: 0 0 12px; letter-spacing: .3px; }
  .two { display: grid; grid-template-columns: 1.2fr 1fr; gap: 18px; margin-bottom: 18px; }
  @media (max-width: 1000px) { .two { grid-template-columns: 1fr; } }
  .bars { display: flex; align-items: flex-end; gap: 10px; height: 170px; padding-top: 18px; position: relative; }
  .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; }
  .bar { width: 100%; max-width: 46px; border-radius: 6px 6px 2px 2px; background: var(--vscode-charts-blue, #4f9cf0); opacity: .75; min-height: 2px; transition: height .4s; }
  .bar.met { background: var(--fc-accent); opacity: 1; }
  .bar-val { font-size: 11px; color: var(--fc-muted); margin-bottom: 4px; font-variant-numeric: tabular-nums; }
  .bar-day { font-size: 11px; color: var(--fc-muted); margin-top: 6px; }
  .goal-line { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--fc-gold); pointer-events: none; }
  .proj { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; font-size: 13px; align-items: center; }
  .proj .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .proj .track { grid-column: 1 / span 2; height: 6px; background: var(--fc-border); border-radius: 3px; overflow: hidden; margin-bottom: 6px; }
  .proj .track > div { height: 100%; background: var(--fc-gold); }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; color: var(--fc-muted); font-weight: 500; font-size: 12px; padding: 6px 8px; border-bottom: 1px solid var(--fc-border); }
  td { padding: 7px 8px; border-bottom: 1px solid var(--fc-border); }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  .pill { display: inline-block; padding: 1px 8px; border-radius: 10px; font-size: 11px; border: 1px solid var(--fc-border); }
  .pill.focus { color: var(--fc-accent); }
  .pill.break { color: var(--fc-break); }
  .toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
  .muted { color: var(--fc-muted); font-size: 13px; }
  .pro { font-size: 10px; border: 1px solid var(--fc-gold); color: var(--fc-gold); border-radius: 4px; padding: 0 4px; margin-left: 6px; vertical-align: middle; }
  .budgets { margin-top: 10px; }
</style>
</head>
<body>
<header>
  <h1><span id="t-title"></span><span class="brand">Wood Between Studio</span></h1>
  <div class="privacy" id="t-privacy"></div>
</header>

<div class="toolbar">
  <button data-cmd="exportCsv" id="t-exportCsv"></button>
  <button data-cmd="exportMd" id="t-exportMd"></button>
  <button data-cmd="dailyGoal" id="t-dailyGoal"></button>
  <button data-cmd="budgets"><span id="t-budgets"></span><span class="pro" id="t-pro1"></span></button>
  <button data-cmd="weeklyReport"><span id="t-weekly"></span><span class="pro" id="t-pro2"></span></button>
</div>

<div class="grid">
  <section class="card timer-card">
    <div class="ring-wrap">
      <svg class="ring" id="ring" viewBox="0 0 240 240">
        <circle class="track" cx="120" cy="120" r="104"></circle>
        <circle class="bar" id="ringbar" cx="120" cy="120" r="104"></circle>
      </svg>
      <div class="ring-center">
        <div class="clock" id="clock">25:00</div>
        <div class="phase" id="phase"></div>
        <div class="goal-now" id="goalNow"></div>
      </div>
    </div>
    <div class="muted" id="cycle"></div>
    <div class="row"><select id="preset" aria-label="preset"></select></div>
    <div class="row"><input type="text" id="goal" maxlength="120"></div>
    <div class="controls">
      <button class="primary" id="btnStart" data-cmd="start"></button>
      <button id="btnPause" data-cmd="toggle"></button>
      <button id="btnReset" data-cmd="reset"></button>
      <button id="btnSkip" data-cmd="skipBreak"></button>
      <button id="btnStop" data-cmd="stop"></button>
    </div>
  </section>

  <section>
    <div class="kpis">
      <div class="card kpi"><div class="label" id="t-today"></div><div class="value" id="kToday">0</div><div class="sub" id="kTodaySub"></div><div class="meter"><div id="kTodayMeter" style="width:0%"></div></div></div>
      <div class="card kpi gold"><div class="label" id="t-streak"></div><div class="value" id="kStreak">0</div><div class="sub" id="kStreakSub"></div></div>
      <div class="card kpi"><div class="label" id="t-season"></div><div class="value" id="kSeason">0.00</div><div class="sub">2027</div></div>
      <div class="card kpi"><div class="label" id="t-completed"></div><div class="value" id="kDone">0</div><div class="sub" id="kDoneSub"></div></div>
    </div>
    <div class="two">
      <div class="card"><h2 id="t-last7"></h2><div class="bars" id="bars"></div></div>
      <div class="card"><h2 id="t-byProject"></h2><div class="proj" id="proj"></div><div class="budgets proj" id="budgets"></div></div>
    </div>
  </section>
</div>

<section class="card" style="margin-top:18px">
  <h2 id="t-history"></h2>
  <table>
    <thead><tr><th id="h-date"></th><th id="h-time"></th><th id="h-phase"></th><th id="h-goal"></th><th id="h-project"></th><th class="num" id="h-min"></th></tr></thead>
    <tbody id="hist"></tbody>
  </table>
</section>

<script nonce="__NONCE__">
(function () {
  const vscode = acquireVsCodeApi();
  const S = __STRINGS__;
  const $ = (id) => document.getElementById(id);
  const setText = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  setText('t-title', S.title); setText('t-privacy', S.privacy);
  setText('t-exportCsv', S.exportCsv); setText('t-exportMd', S.exportMd); setText('t-dailyGoal', S.dailyGoal);
  setText('t-budgets', S.budgets); setText('t-weekly', S.weeklyReport); setText('t-pro1', S.proTag); setText('t-pro2', S.proTag);
  setText('t-today', S.todayMinutes); setText('t-streak', S.streak); setText('t-season', S.seasonHours); setText('t-completed', S.completed);
  setText('t-last7', S.last7); setText('t-byProject', S.byProject); setText('t-history', S.history);
  setText('h-date', S.colDate); setText('h-time', S.colTime); setText('h-phase', S.colPhase); setText('h-goal', S.colGoal); setText('h-project', S.colProject); setText('h-min', S.colMinutes);
  setText('btnStart', S.start); setText('btnReset', S.reset); setText('btnSkip', S.skipBreak); setText('btnStop', S.stop);
  $('goal').placeholder = S.goalPlaceholder;
  $('preset').setAttribute('aria-label', S.preset);

  document.querySelectorAll('button[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    const cmd = b.getAttribute('data-cmd');
    if (cmd === 'start') vscode.postMessage({ type: 'start', presetId: $('preset').value, goal: $('goal').value });
    else vscode.postMessage({ type: cmd });
  }));
  $('preset').addEventListener('change', () => vscode.postMessage({ type: 'preset', presetId: $('preset').value }));
  $('goal').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('btnStart').disabled) vscode.postMessage({ type: 'start', presetId: $('preset').value, goal: $('goal').value }); });

  const R = 104, C = 2 * Math.PI * R;
  $('ringbar').style.strokeDasharray = String(C);

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  function render(m) {
    const t = m.timer;
    setText('clock', t.clock);
    const phaseText = t.status === 'idle' ? S.idle : (t.status === 'paused' ? S.paused : (t.phase === 'break' ? S.breakLabel : S.focus));
    setText('phase', phaseText);
    setText('goalNow', t.goal || '');
    setText('cycle', (t.status !== 'idle' ? t.presetLabel : '') + (t.cycle > 0 ? (t.status !== 'idle' ? ' · ' : '') + S.cycle.replace('{0}', String(t.cycle)) : ''));
    const ring = $('ring');
    ring.setAttribute('class', 'ring' + (t.phase === 'break' && t.status !== 'idle' ? ' break' : '') + (t.status === 'paused' ? ' paused' : ''));
    $('ringbar').style.strokeDashoffset = String(C * (1 - t.progress));

    const idle = t.status === 'idle';
    const onBreak = !idle && t.phase === 'break';
    $('btnStart').disabled = !idle && !onBreak;
    $('btnPause').disabled = idle;
    setText('btnPause', t.status === 'paused' ? S.resume : S.pause);
    $('btnReset').disabled = idle;
    $('btnSkip').disabled = !onBreak;
    $('btnStop').disabled = idle;
    $('goal').disabled = !idle && !onBreak;

    const sel = $('preset');
    const want = m.presets.map((p) => p.id + '|' + p.label).join(';');
    if (sel.dataset.sig !== want) {
      sel.innerHTML = '';
      m.presets.forEach((p) => { const o = el('option', '', p.label); o.value = p.id; sel.appendChild(o); });
      sel.dataset.sig = want;
    }
    if (document.activeElement !== sel) sel.value = t.presetId;

    const k = m.kpi;
    setText('kToday', String(Math.round(k.todayMin)));
    setText('kTodaySub', S.ofGoal.replace('{0}', String(k.targetMin)) + ' · ' + Math.min(999, Math.round(k.targetMin ? (k.todayMin / k.targetMin) * 100 : 0)) + '%');
    $('kTodayMeter').style.width = Math.min(100, k.targetMin ? (k.todayMin / k.targetMin) * 100 : 0) + '%';
    setText('kStreak', String(k.streak));
    setText('kStreakSub', S.days.replace('{0}', String(k.longest)));
    setText('kSeason', k.seasonHours.toFixed(2));
    setText('kDone', String(k.completed));
    setText('kDoneSub', m.project ? m.project : '');

    const bars = $('bars'); bars.innerHTML = '';
    const maxV = Math.max(k.targetMin, ...m.week.map((d) => d.minutes), 1);
    m.week.forEach((d) => {
      const col = el('div', 'bar-col');
      col.appendChild(el('div', 'bar-val', String(Math.round(d.minutes))));
      const b = el('div', 'bar' + (d.met ? ' met' : ''));
      b.style.height = Math.max(2, (d.minutes / maxV) * 120) + 'px';
      b.title = d.day + ': ' + Math.round(d.minutes) + ' min';
      col.appendChild(b);
      col.appendChild(el('div', 'bar-day', d.label));
      bars.appendChild(col);
    });
    if (k.targetMin > 0) {
      const line = el('div', 'goal-line');
      line.style.bottom = (22 + (k.targetMin / maxV) * 120) + 'px';
      line.title = S.ofGoal.replace('{0}', String(k.targetMin));
      bars.appendChild(line);
    }

    const proj = $('proj'); proj.innerHTML = '';
    if (!m.projects.length) proj.appendChild(el('div', 'muted', S.noProjects));
    m.projects.forEach((p) => {
      proj.appendChild(el('div', 'name', p.project));
      proj.appendChild(el('div', '', Math.round(p.minutes) + ' min · ' + p.share + '%'));
      const tr = el('div', 'track'); const fill = el('div'); fill.style.width = p.share + '%'; tr.appendChild(fill); proj.appendChild(tr);
    });
    const bud = $('budgets'); bud.innerHTML = '';
    (m.budgets || []).forEach((b) => {
      bud.appendChild(el('div', 'name', b.project + ' · ' + S.budgets));
      bud.appendChild(el('div', '', Math.round(b.actualMin) + ' / ' + b.targetMin + ' · ' + b.pct + '%'));
      const tr = el('div', 'track'); const fill = el('div'); fill.style.width = Math.min(100, b.pct) + '%'; tr.appendChild(fill); bud.appendChild(tr);
    });

    const hist = $('hist'); hist.innerHTML = '';
    if (!m.history.length) { const tr = el('tr'); const td = el('td', 'muted', S.noSessions); td.colSpan = 6; tr.appendChild(td); hist.appendChild(tr); }
    m.history.forEach((h) => {
      const tr = el('tr');
      tr.appendChild(el('td', '', h.day));
      tr.appendChild(el('td', '', h.time));
      const tdP = el('td'); tdP.appendChild(el('span', 'pill ' + h.phase, h.phase === 'break' ? S.breakLabel : S.focus)); tr.appendChild(tdP);
      tr.appendChild(el('td', '', h.goal ? h.goal + (h.completed ? '' : ' (' + S.partial + ')') : (h.completed ? '' : '(' + S.partial + ')')));
      tr.appendChild(el('td', '', h.project));
      tr.appendChild(el('td', 'num', h.minutes));
      hist.appendChild(tr);
    });
  }

  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'state') render(e.data); });
  vscode.postMessage({ type: 'ready' });
})();
</script>
</body>
</html>`;
