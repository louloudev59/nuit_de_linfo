let viewAbort = null;
const activeRafs = new Set();
const activeTimers = new Set();

const EROOM_KEY = 'ndc_eroom_log_v1';
const STABLE_KEY = 'ndc_archive_stable';
const EROSION_PAUSED_KEY = 'ndc_erosion_paused';

function trackRaf(id) {
  activeRafs.add(id);
  return id;
}

function cleanupCurrentView() {
  if (viewAbort) {
    viewAbort.abort();
    viewAbort = null;
  }
  for (const id of activeRafs) cancelAnimationFrame(id);
  activeRafs.clear();
  for (const t of activeTimers) clearTimeout(t);
  activeTimers.clear();

  for (const c of document.querySelectorAll('#main canvas')) {
    c.width = 0;
    c.height = 0;
  }
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function prefersReduced() {
  return (
    document.body.classList.contains('archive-stable') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getEroomLog() {
  try {
    return JSON.parse(sessionStorage.getItem(EROOM_KEY) || '[]');
  } catch {
    return [];
  }
}

function pushEroomEntry(entry) {
  const log = getEroomLog();
  if (entry.step === 1) {
    sessionStorage.setItem(EROOM_KEY, JSON.stringify([entry]));
    return [entry];
  }
  const next = [...log, entry].slice(-12);
  sessionStorage.setItem(EROOM_KEY, JSON.stringify(next));
  return next;
}

function formatBytes(b) {
  if (b >= 1024) return `${(b / 1024).toFixed(2)} Ko (${b} o)`;
  return `${b} o`;
}

function updateMemoryHud() {
  const ramEl = document.getElementById('hud-ram');
  const optRam = document.getElementById('opt-client-ram');
  const optDom = document.getElementById('opt-dom-nodes');
  const nodes = document.getElementsByTagName('*').length;

  let ramText = `DOM ${nodes} nœuds (<15 Mo est.)`;
  if (performance && performance.memory && performance.memory.usedJSHeapSize) {
    const usedMb = (performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1);
    const totalMb = (performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(1);
    ramText = `${usedMb} Mo Heap (${totalMb} Mo alloués) · OK`;
  }
  if (ramEl) ramEl.textContent = ramText.split('·')[0].trim();
  if (optRam) optRam.textContent = ramText;
  if (optDom) optDom.textContent = `${nodes} nœuds actifs`;
}

function updateEroomHud(meta) {
  const stepEl = document.getElementById('hud-step');
  const bytesEl = document.getElementById('hud-bytes');
  const targetEl = document.getElementById('hud-target');
  const totalEl = document.getElementById('hud-total');
  const optTotal = document.getElementById('opt-eroom-total');

  if (stepEl) stepEl.textContent = String(meta.step);
  if (bytesEl) bytesEl.textContent = formatBytes(meta.bytes);
  if (targetEl) targetEl.textContent = `cible ≤ ${meta.maxNext} o`;
  if (totalEl) totalEl.textContent = formatBytes(meta.sessionTotal);
  if (optTotal) optTotal.textContent = String(meta.sessionTotal);
}

function applyMemoryDegradation(entropy) {
  const num = Number(entropy) || 0;
  document.body.dataset.entropy = String(num);
  document.body.classList.toggle('entropy-mid', num >= 20);
  document.body.classList.toggle('entropy-high', num >= 45);

  const entEl = document.getElementById('hud-entropy');
  const barEl = document.getElementById('hud-entropy-bar');
  const heroEnt = document.getElementById('hero-entropy');
  if (entEl) entEl.textContent = `${num.toFixed(1)}%`;
  if (heroEnt) heroEnt.textContent = `${num.toFixed(1)}%`;
  if (barEl) barEl.style.width = `${Math.min(100, num)}%`;

  const stable = prefersReduced();
  for (const el of document.querySelectorAll('.mem-date')) {
    const raw = el.dataset.year || el.textContent;
    el.dataset.year = raw;
    if (stable || num < 32) {
      el.textContent = raw;
    } else if (Number(raw) >= 2027) {
      el.textContent = num >= 60 ? `${raw.slice(0, 2)}░░` : `${raw.slice(0, 3)}░`;
    } else {
      el.textContent = raw;
    }
  }
}

function applyHudData(hud) {
  if (!hud) return;
  applyMemoryDegradation(hud.entropy);
  const tokEl = document.getElementById('hud-tokens');
  const evEl = document.getElementById('hud-last-event');
  if (tokEl && hud.tokens !== undefined) tokEl.textContent = String(hud.tokens);
  if (evEl && hud.lastEvent) evEl.textContent = hud.lastEvent;
}

async function syncStateFromServer() {
  try {
    const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (!res.ok) return;
    const data = await res.json();
    applyHudData({
      entropy: data.state.entropy,
      tokens: data.player.tokens,
      lastEvent: data.state.last_event
    });
    const balanceEl = document.getElementById('roulette-balance');
    if (balanceEl) balanceEl.textContent = `${data.player.tokens} J`;
  } catch {
  }
}

function initEntropyCanvas(signal) {
  const canvas = document.getElementById('entropy-canvas');
  if (!canvas || prefersReduced()) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cols = 26;
  const rows = 8;
  const entropy = Number(document.body.dataset.entropy || 15);
  const corruptRatio = Math.min(0.75, Math.max(0.12, entropy / 100));

  let tick = 0;
  let lastFrame = 0;
  function draw(ts) {
    if (signal.aborted) return;
    if (ts - lastFrame >= 160) {
      lastFrame = ts;
      tick += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cw = canvas.width / cols;
      const ch = canvas.height / rows;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const hash = Math.sin((c + 1) * 12.9898 + (r + 1) * 78.233 + tick * 0.25) * 43758.5453;
          const frac = hash - Math.floor(hash);
          if (frac < corruptRatio) {
            ctx.fillStyle = frac < corruptRatio * 0.4 ? 'rgba(192,132,252,0.55)' : 'rgba(56,189,248,0.3)';
            ctx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
          } else {
            ctx.fillStyle = 'rgba(16,185,129,0.22)';
            ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
          }
        }
      }
    }
    trackRaf(requestAnimationFrame(draw));
  }
  trackRaf(requestAnimationFrame(draw));
}

function bindPreserveButtons(signal) {
  for (const btn of document.querySelectorAll('.js-preserve-btn')) {
    btn.addEventListener(
      'click',
      async () => {
        const id = btn.dataset.id;
        btn.disabled = true;
        try {
          const res = await fetch(`/api/inventions/${encodeURIComponent(id)}/preserve`, { method: 'POST' });
          if (!res.ok) return;
          const data = await res.json();
          for (const el of document.querySelectorAll(`[data-preserve-count="${id}"]`)) {
            el.textContent = String(data.invention.preservation_votes);
          }
          applyHudData({ entropy: data.state.entropy, lastEvent: data.state.last_event });
          btn.textContent = 'Archive préservée ✓';
        } finally {
          btn.disabled = false;
        }
      },
      { signal }
    );
  }
}

async function initCuratorView(signal) {
  const root = document.getElementById('curator-app');
  if (!root) return;

  if (root.dataset.lazyBoot && !document.getElementById('curator-ask-form')) {
    const res = await fetch(root.dataset.lazyBoot);
    if (!res.ok || signal.aborted) return;
    const boot = await res.json();
    const invOpts = boot.inventions
      .map((i) => `<option value="${i.id}">${i.year} — ${esc(i.name)}</option>`)
      .join('');
    const roomOpts = boot.rooms.map((r) => `<option value="${esc(r.slug)}">${esc(r.name)}</option>`).join('');
    root.innerHTML = `<div class="curator-grid">
      <section class="panel"><h2>Questionner le Conservateur</h2>
        <form id="curator-ask-form" class="stack"><input id="curator-question" placeholder="Votre question..."><select id="curator-level"><option value="tout-public">Tout public</option><option value="technique">Technique</option></select><button class="btn btn-primary" type="submit">Interroger</button></form>
        <div id="curator-chat-log" class="chat-log"></div>
      </section>
      <section class="panel"><h2>Comparateur</h2>
        <form id="curator-compare-form" class="stack"><select id="compare-a">${invOpts}</select><select id="compare-b">${invOpts}</select><button class="btn btn-secondary" type="submit">Comparer</button></form>
        <div id="curator-compare-result" class="result-box"></div>
      </section>
      <section class="panel"><h2>Forger (2027–2046)</h2>
        <form id="curator-generate-form" class="stack"><select id="gen-category">${roomOpts}</select><input id="gen-year" type="number" min="2027" max="2046" value="2039"><button class="btn btn-primary" type="submit">Générer</button></form>
        <div id="curator-generate-result" class="result-box"></div>
      </section>
    </div>`;
  }

  const askForm = document.getElementById('curator-ask-form');
  const chatLog = document.getElementById('curator-chat-log');
  const qInput = document.getElementById('curator-question');

  async function submitQuestion(questionText) {
    const q = (questionText || '').trim();
    if (!q || !chatLog) return;
    const level = document.getElementById('curator-level')?.value || 'tout-public';
    const userDiv = document.createElement('div');
    userDiv.className = 'chat-msg user';
    userDiv.textContent = q;
    chatLog.appendChild(userDiv);

    const res = await fetch('/api/curator/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q, level })
    });
    const data = await res.json();
    const botDiv = document.createElement('div');
    botDiv.className = 'chat-msg';
    const links = (data.related || [])
      .map((r) => `<a href="/invention/${r.id}">${esc(r.name)} (${r.year})</a>`)
      .join(' · ');
    botDiv.innerHTML = `<p>${esc(data.answer)}</p>${links ? `<p class="small muted">Références : ${links}</p>` : ''}`;
    chatLog.appendChild(botDiv);
    while (chatLog.children.length > 20) chatLog.removeChild(chatLog.firstChild);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  if (askForm) {
    askForm.addEventListener(
      'submit',
      (e) => {
        e.preventDefault();
        submitQuestion(qInput.value);
        qInput.value = '';
      },
      { signal }
    );
  }
  for (const btn of document.querySelectorAll('.js-curator-preset')) {
    btn.addEventListener('click', () => submitQuestion(btn.dataset.q), { signal });
  }

  const cmpForm = document.getElementById('curator-compare-form');
  if (cmpForm) {
    cmpForm.addEventListener(
      'submit',
      async (e) => {
        e.preventDefault();
        const idA = document.getElementById('compare-a').value;
        const idB = document.getElementById('compare-b').value;
        const res = await fetch('/api/curator/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idA, idB })
        });
        const data = await res.json();
        const out = document.getElementById('curator-compare-result');
        if (data.error) {
          out.textContent = data.error;
          return;
        }
        out.innerHTML = `<p><strong>${esc(data.invA.name)}</strong> (${data.invA.year}) vs <strong>${esc(data.invB.name)}</strong> (${data.invB.year})</p><p>${esc(data.synthesis)}</p>`;
      },
      { signal }
    );
  }

  const genForm = document.getElementById('curator-generate-form');
  if (genForm) {
    genForm.addEventListener(
      'submit',
      async (e) => {
        e.preventDefault();
        const categorySlug = document.getElementById('gen-category').value;
        const year = document.getElementById('gen-year').value;
        const res = await fetch('/api/curator/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ categorySlug, year })
        });
        const data = await res.json();
        const out = document.getElementById('curator-generate-result');
        if (data.invention) {
          out.innerHTML = `<span class="badge badge-fictional">FICTIF / PROSPECTIF</span> <strong>${esc(data.invention.name)} (${data.invention.year})</strong><p>${esc(data.invention.description)}</p><a href="/invention/${data.invention.id}">Ouvrir la fiche →</a>`;
          applyHudData({ entropy: data.state.entropy, lastEvent: data.state.last_event });
        }
      },
      { signal }
    );
  }
}

const ROOM_FALLBACK_COLORS = ['#0284c7', '#7c3aed', '#059669', '#d97706', '#db2777', '#0891b2'];
const RARITY_LIST = ['Commune', 'Rare', 'Épique', 'Légendaire'];

function formatSigned(n) {
  return n >= 0 ? `+${n}` : String(n);
}

function renderRouletteStatsHtml(stats) {
  if (!stats || stats.spins === 0) {
    return '<p class="muted small" id="roulette-stats">Aucun tour joué pour l’instant : vos statistiques apparaîtront ici.</p>';
  }
  const streak =
    stats.streak && stats.streak.length >= 2
      ? `<span>Série : ${stats.streak.length} ${stats.streak.type === 'win' ? 'victoires' : 'tirages perdus'}</span>`
      : '';
  return `<div class="stats-pills roulette-stats" id="roulette-stats">
    <span>${stats.spins} tours</span><span>${stats.winRatePct} % gagnés</span>
    <span class="${stats.net >= 0 ? 'pos' : 'neg'}">Bilan ${formatSigned(stats.net)} J</span><span>Record +${stats.bestWin} J</span>${streak}
  </div>`;
}

async function initRouletteView(signal) {
  const root = document.getElementById('roulette-app');
  if (!root) return;

  let boot = null;
  if (root.dataset.boot) {
    boot = JSON.parse(root.dataset.boot);
  } else if (root.dataset.lazyBoot) {
    const res = await fetch(root.dataset.lazyBoot);
    if (!res.ok || signal.aborted) return;
    boot = await res.json();
    root.innerHTML = `<div class="roulette-grid">
      <section class="panel wheel-panel">
        <div class="wheel-wrap"><svg id="roulette-wheel" viewBox="0 0 280 280" width="240" height="240"></svg><div class="wheel-pointer">▼</div></div>
        <p class="balance-line">Solde : <strong id="roulette-balance">${boot.tokens} J</strong> <button type="button" id="btn-grant" class="btn-chip">Bourse +250 J</button></p>
        <div id="roulette-result" class="result-box">Prêt à miser.</div>
        <ul id="wheel-legend" class="wheel-legend"></ul>
      </section>
      <section class="panel">
        <form id="roulette-form" class="stack">
          <select id="bet-type">${boot.betModes.map((m) => `<option value="${m.mode}">${esc(m.label)} (${esc(m.odds)})</option>`).join('')}</select>
          <select id="bet-target"></select>
          <input type="number" id="bet-amount" min="5" max="5000" value="50">
          <div class="cta-row"><button type="button" id="btn-ai-odds" class="btn btn-secondary">Avis IA</button><button type="submit" id="btn-spin" class="btn btn-primary">Tourner !</button></div>
        </form>
        <aside id="roulette-ai-box" class="ai-box"></aside>
        ${renderRouletteStatsHtml(boot.stats)}
        <ul id="roulette-history" class="history-list"></ul>
      </section>
    </div>`;
  }
  if (!boot) return;

  const wheelData = boot.wheel || [];
  const roomColor = new Map(
    (boot.rooms || []).map((r, idx) => [r.slug, r.accent_color || ROOM_FALLBACK_COLORS[idx % ROOM_FALLBACK_COLORS.length]])
  );
  const wheel = document.getElementById('roulette-wheel');
  const betType = document.getElementById('bet-type');
  const betTarget = document.getElementById('bet-target');
  const betAmount = document.getElementById('bet-amount');
  const spinBtn = document.getElementById('btn-spin');
  const modeBtns = [...document.querySelectorAll('.js-bet-mode')];
  let rotationDeg = 0;
  let spinning = false;
  let currentTokens = Number(boot.tokens || 0);

  function drawWheel() {
    if (!wheel || !wheelData.length) return;
    const n = wheelData.length;
    const cx = 140;
    const cy = 140;
    const r = 126;
    let paths = `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="#0a1120" stroke="#fbbf24" stroke-width="2.5"/>`;
    for (let i = 0; i < n; i += 1) {
      const a0 = (i * 2 * Math.PI) / n - Math.PI / 2;
      const a1 = ((i + 1) * 2 * Math.PI) / n - Math.PI / 2;
      const x1 = cx + r * Math.cos(a0);
      const y1 = cy + r * Math.sin(a0);
      const x2 = cx + r * Math.cos(a1);
      const y2 = cy + r * Math.sin(a1);
      const mid = (a0 + a1) / 2;
      const tx = cx + 92 * Math.cos(mid);
      const ty = cy + 92 * Math.sin(mid);
      const deg = (mid * 180) / Math.PI;
      const inv = wheelData[i];
      const fill = roomColor.get(inv.category_slug) || ROOM_FALLBACK_COLORS[i % ROOM_FALLBACK_COLORS.length];
      paths += `<g class="wheel-seg" data-idx="${i}"><title>${esc(inv.name)} (${inv.year}) · ${inv.status === 'real' ? 'réel' : 'fictif'} · ${esc(inv.rarity)}</title>`;
      paths += `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${esc(fill)}" stroke="#0f172a" stroke-width="2"/>`;
      paths += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${(deg + 90).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})" fill="#fff" font-size="11" font-weight="bold" font-family="monospace" text-anchor="middle" dominant-baseline="middle">${inv.year}</text>`;
      paths += `<circle cx="${(cx + 62 * Math.cos(mid)).toFixed(1)}" cy="${(cy + 62 * Math.sin(mid)).toFixed(1)}" r="3.2" fill="${inv.status === 'real' ? '#10b981' : '#c084fc'}"/></g>`;
    }
    wheel.innerHTML = `${paths}<circle cx="${cx}" cy="${cy}" r="30" fill="#091020" stroke="#fbbf24" stroke-width="3"/><text x="${cx}" y="${cy + 4}" fill="#fbbf24" font-size="11" font-weight="bold" text-anchor="middle">${n} cases</text>`;

    const legend = document.getElementById('wheel-legend');
    if (legend) {
      legend.innerHTML = `${(boot.rooms || [])
        .map((rm) => `<li><span class="legend-dot" style="background:${esc(roomColor.get(rm.slug))}"></span>${esc(rm.name)}</li>`)
        .join('')}<li><span class="legend-dot dot-real"></span>Réel</li><li><span class="legend-dot dot-fictional"></span>Fictif</li>`;
    }
  }

  function matchesBet(inv) {
    const v = betTarget?.value;
    switch (betType?.value) {
      case 'room':
        return inv.category_slug === v;
      case 'era':
        return inv.status === v;
      case 'rarity':
        return inv.rarity === v;
      default:
        return String(inv.id) === String(v);
    }
  }

  function highlightBet() {
    if (!wheel) return;
    for (const seg of wheel.querySelectorAll('.wheel-seg')) {
      const inv = wheelData[Number(seg.dataset.idx)];
      seg.classList.toggle('is-target', matchesBet(inv));
    }
    wheel.classList.add('has-target');
  }

  let analysisSeq = 0;
  async function refreshAiAnalysis() {
    if (!betType || !betTarget || !betAmount) return;
    highlightBet();
    const seq = ++analysisSeq;
    try {
      const res = await fetch('/api/roulette/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType: betType.value, targetValue: betTarget.value, betAmount: betAmount.value }),
        signal
      });
      if (signal.aborted || seq !== analysisSeq) return;
      const data = await res.json();
      const box = document.getElementById('roulette-ai-box');
      if (!box) return;
      if (!res.ok) {
        box.innerHTML = `<p>${esc(data.error || 'Analyse indisponible.')}</p>`;
        return;
      }
      const a = data.analysis;
      const ev = a.expectedValue;
      box.innerHTML = `<h3>Analyse du Conservateur IA</h3>
        <p><strong>Chance :</strong> ${a.hits}/${a.segments} cases (${a.probabilityPct} %) · <strong>Gain brut :</strong> ×${a.effectiveMultiplier}
        · <strong>Espérance :</strong> <span class="${ev >= 0 ? 'pos' : 'neg'}">${formatSigned(ev)} J/tour</span></p>
        <div class="odds-gauge" aria-hidden="true"><span style="width:${Math.min(100, a.probabilityPct)}%"></span></div>
        <p><strong>Événement actif :</strong> ${esc(a.activeEvent.name)} — ${esc(a.activeEvent.description)}</p>
        ${a.potentialScore && betType.value === 'invention' ? `<p class="small">Potentiel de l’archive : ${a.potentialScore}/100</p>` : ''}
        <p class="muted small">${esc(a.advice)}</p>`;
    } catch {
    }
  }

  function populateTargets() {
    if (!betType || !betTarget) return;
    for (const mb of modeBtns) mb.classList.toggle('is-active', mb.dataset.mode === betType.value);
    if (betType.value === 'room') {
      betTarget.innerHTML = boot.rooms.map((r) => `<option value="${esc(r.slug)}">${esc(r.name)}</option>`).join('');
    } else if (betType.value === 'era') {
      betTarget.innerHTML =
        '<option value="real">Réalisations réelles (2006–2026)</option><option value="fictional">Anticipations fictives (2027–2046)</option>';
    } else if (betType.value === 'rarity') {
      betTarget.innerHTML = RARITY_LIST.filter((r) => wheelData.some((i) => i.rarity === r))
        .map((r) => {
          const hits = wheelData.filter((i) => i.rarity === r).length;
          return `<option value="${esc(r)}">${esc(r)} (${hits} case${hits > 1 ? 's' : ''})</option>`;
        })
        .join('');
    } else {
      betTarget.innerHTML = wheelData
        .map((i) => `<option value="${i.id}" ${String(i.id) === String(boot.preselectInvId) ? 'selected' : ''}>${i.year} — ${esc(i.name)}</option>`)
        .join('');
    }
    refreshAiAnalysis();
  }

  drawWheel();

  for (const mb of modeBtns) {
    mb.addEventListener(
      'click',
      () => {
        if (betType) betType.value = mb.dataset.mode;
        populateTargets();
      },
      { signal }
    );
  }

  populateTargets();
  betType?.addEventListener('change', populateTargets, { signal });
  betTarget?.addEventListener('change', refreshAiAnalysis, { signal });

  let amountTimer = null;
  betAmount?.addEventListener(
    'input',
    () => {
      if (amountTimer) clearTimeout(amountTimer);
      amountTimer = setTimeout(refreshAiAnalysis, 350);
      activeTimers.add(amountTimer);
    },
    { signal }
  );

  for (const btn of document.querySelectorAll('.js-stake')) {
    btn.addEventListener(
      'click',
      () => {
        if (betAmount) betAmount.value = btn.dataset.stake;
        refreshAiAnalysis();
      },
      { signal }
    );
  }

  document.querySelector('.js-stake-allin')?.addEventListener(
    'click',
    () => {
      if (betAmount) betAmount.value = String(Math.max(5, Math.min(5000, currentTokens)));
      refreshAiAnalysis();
    },
    { signal }
  );

  document.getElementById('btn-ai-odds')?.addEventListener('click', refreshAiAnalysis, { signal });

  function setBalance(tokens) {
    currentTokens = tokens;
    const el = document.getElementById('roulette-balance');
    if (el) el.textContent = `${tokens} J`;
  }

  document.getElementById('btn-grant')?.addEventListener(
    'click',
    async () => {
      const res = await fetch('/api/roulette/grant', { method: 'POST' });
      const data = await res.json();
      const box = document.getElementById('roulette-result');
      if (!data.ok) {
        if (box) box.textContent = data.error;
        return;
      }
      setBalance(data.newTokens);
      applyHudData({ tokens: data.newTokens });
      if (box) box.textContent = data.message;
    },
    { signal }
  );

  document.getElementById('roulette-form')?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      if (spinning) return;
      const out = document.getElementById('roulette-result');
      const stake = Number(betAmount?.value || 0);
      if (stake > currentTokens) {
        if (out) out.textContent = `Solde insuffisant : ${currentTokens} J disponibles. Réduisez la mise ou demandez la bourse si vous êtes sous 50 J.`;
        return;
      }
      spinning = true;
      if (spinBtn) spinBtn.disabled = true;
      let data;
      try {
        const res = await fetch('/api/roulette/spin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetType: betType.value, targetValue: betTarget.value, betAmount: betAmount.value })
        });
        data = await res.json();
      } catch {
        data = { ok: false, error: 'Connexion perdue avec le musée.' };
      }
      if (!data.ok) {
        spinning = false;
        if (spinBtn) spinBtn.disabled = false;
        if (out) out.textContent = data.error;
        return;
      }

      wheel?.querySelector('.is-landed')?.classList.remove('is-landed');
      if (out) out.innerHTML = '<span class="muted">La roue tourne…</span>';
      if (wheel && !prefersReduced()) {
        const segDeg = 360 / (data.wheelSize || wheelData.length || 12);
        const targetAngle = (360 - (data.landedIndex * segDeg + segDeg / 2)) % 360;
        const jitter = (Math.random() - 0.5) * segDeg * 0.6;
        rotationDeg = Math.ceil(rotationDeg / 360) * 360 + 1440 + targetAngle + jitter;
        wheel.style.transform = `rotate(${rotationDeg}deg)`;
      }

      const showOutcome = () => {
        spinning = false;
        if (spinBtn) spinBtn.disabled = false;
        if (signal.aborted) return;
        setBalance(data.newTokens);
        applyHudData({ tokens: data.newTokens, entropy: data.museumState.entropy, lastEvent: data.museumState.last_event });
        wheel?.querySelector(`.wheel-seg[data-idx="${data.landedIndex}"]`)?.classList.add('is-landed');
        const extras = [];
        if (data.isJackpot777) extras.push('<span class="tag-gold">★ JACKPOT 777 : +350 J</span>');
        if (data.unlockedCard) extras.push(`<span class="tag-gold">★ Carte TCG débloquée : ${esc(data.unlockedCard.name)}</span>`);
        if (!data.won && data.payout > 0) extras.push(`<span class="muted">Subvention : ${data.payout} J remboursés</span>`);
        if (out) {
          out.className = `result-box casino-marquee ${data.won ? 'is-win' : 'is-loss'}`;
          out.innerHTML = `<strong>${data.won ? 'VICTOIRE !' : 'Perdu…'}</strong> La roue s’arrête sur <strong>${esc(data.landedInvention.name)} (${data.landedInvention.year})</strong>.
            Bilan : <strong class="${data.netDelta >= 0 ? 'pos' : 'neg'}">${formatSigned(data.netDelta)} J</strong>. ${extras.join(' ')}`;
        }
        const statsEl = document.getElementById('roulette-stats');
        if (statsEl && data.stats) statsEl.outerHTML = renderRouletteStatsHtml(data.stats);
        const hist = document.getElementById('roulette-history');
        if (hist) {
          const li = document.createElement('li');
          li.className = data.won ? 'hist-win' : 'hist-miss';
          li.innerHTML = `<span class="hist-src">web</span> <span>${data.won ? '★' : '·'} ${esc(data.targetLabel)}</span> <strong>${formatSigned(data.netDelta)} J</strong>`;
          hist.prepend(li);
          while (hist.children.length > 8) hist.removeChild(hist.lastChild);
        }
      };

      if (prefersReduced()) {
        showOutcome();
      } else {
        const tid = setTimeout(showOutcome, 2300);
        activeTimers.add(tid);
      }
    },
    { signal }
  );
}

const CRIT_LABELS = { power: 'ATK', innovation: 'INN', eco_impact: 'ÉCO' };
const CRIT_NAMES = { power: 'Puissance', innovation: 'Innovation', eco_impact: 'Impact écologique' };
const DIFF_LABELS = { apprenti: 'Apprenti Archiviste', conservateur: 'Conservateur Tactique', oracle: 'Oracle Quantique' };
const RARITY_ORDER = { Légendaire: 0, Épique: 1, Rare: 2, Commune: 3 };

async function initTcgView(signal) {
  const root = document.getElementById('tcg-app');
  if (!root) return;

  let boot = null;
  if (root.dataset.boot) {
    boot = JSON.parse(root.dataset.boot);
  } else if (root.dataset.lazyBoot) {
    const res = await fetch(root.dataset.lazyBoot);
    if (!res.ok || signal.aborted) return;
    boot = await res.json();
  }
  if (!boot) return;

  root.innerHTML = `<div class="panel tcg-controls">
      <div class="row-inline">
        <label>Difficulté IA
          <select id="tcg-difficulty">
            <option value="apprenti">${DIFF_LABELS.apprenti}</option>
            <option value="conservateur" selected>${DIFF_LABELS.conservateur}</option>
            <option value="oracle">${DIFF_LABELS.oracle}</option>
          </select>
        </label>
        <button type="button" id="btn-tcg-start" class="btn btn-primary">Nouveau duel</button>
        <button type="button" id="btn-tcg-forfeit" class="btn btn-ghost" hidden>Abandonner</button>
        <span class="tcg-meta">Victoires : <strong id="tcg-wins">${boot.tcgWins}</strong> · Collection : <strong id="tcg-coll-count"></strong></span>
      </div>
      <p class="muted small">Récompenses : victoire 60 / 100 / 160 J selon la difficulté (+50 % sans perdre une manche) et une nouvelle carte ; égalité 25 J ; défaite 10 J.</p>
    </div>
    <section id="tcg-board" class="panel tcg-board" aria-live="polite"></section>
    <section class="section">
      <div class="section-head"><h2>Collection &amp; deck</h2><span class="muted" id="tcg-deck-counter"></span></div>
      <p class="muted small">Cochez 5 cartes débloquées puis enregistrez. Le nouveau deck sera utilisé au prochain duel.</p>
      <div id="tcg-collection-grid" class="cards-grid tcg-collection"></div>
      <div class="cta-row"><button type="button" id="btn-save-deck" class="btn btn-secondary">Enregistrer le deck</button><span id="tcg-deck-msg" class="muted small" aria-live="polite"></span></div>
    </section>`;

  const cardsById = new Map(boot.cards.map((c) => [c.id, c]));
  let deckIds = [...boot.deck];
  const unlockedSet = new Set(boot.unlocked);
  let match = boot.match || null;
  let busy = false;
  let lastRound = null;

  const board = document.getElementById('tcg-board');
  const startBtn = document.getElementById('btn-tcg-start');
  const forfeitBtn = document.getElementById('btn-tcg-forfeit');
  const diffSelect = document.getElementById('tcg-difficulty');

  function statLine(card, highlight, arenaSlug) {
    const synergy = arenaSlug && card.category_slug === arenaSlug;
    return `<div class="stats-pills">${['power', 'innovation', 'eco_impact']
      .map((k) => `<span class="${k === highlight ? 'is-crit' : ''}">${CRIT_LABELS[k]} ${card[k]}${k === highlight && synergy ? '<b>+10</b>' : ''}</span>`)
      .join('')}</div>`;
  }

  function cardHtml(card, { highlight = null, arenaSlug = null, action = '', extraClass = '' } = {}) {
    const synergy = arenaSlug && card.category_slug === arenaSlug;
    return `<article class="card tcg-card ${extraClass}" data-rarity="${esc(card.rarity)}">
      <div class="card-head"><span class="mem-date">${card.year}</span><span class="rarity-pill">${esc(card.rarity)}</span>${synergy ? '<span class="badge badge-real" title="Carte de la salle de l’arène : +10">Arène +10</span>' : ''}</div>
      <h3>${esc(card.name)}</h3>
      <p class="muted small">${esc(card.category_name || '')} · ${card.status === 'real' ? 'Réel' : 'Fictif'}</p>
      ${statLine(card, highlight, arenaSlug)}
      ${action}
    </article>`;
  }

  function renderCriteriaTrack(m) {
    return `<ol class="crit-track" aria-label="Critères des manches">${m.criteria
      .map((c, idx) => {
        const played = m.rounds[idx];
        const isCurrent = m.status === 'active' && idx === m.round - 1;
        const cls = [
          'crit-step',
          isCurrent ? 'is-current' : '',
          played ? `is-${played.winner === 'player' ? 'won' : played.winner === 'ai' ? 'lost' : 'draw'}` : ''
        ].join(' ');
        const mark = played ? (played.winner === 'player' ? '✓' : played.winner === 'ai' ? '✗' : '=') : '';
        return `<li class="${cls}"><small>M${idx + 1}</small><strong>${c ? CRIT_LABELS[c] : '?'}</strong>${mark ? `<em>${mark}</em>` : ''}${played?.joker ? '<i title="Atout utilisé">★</i>' : ''}</li>`;
      })
      .join('')}</ol>`;
  }

  function renderLastRound(r) {
    if (!r) return '';
    const verdict = r.winner === 'player' ? 'Manche gagnée !' : r.winner === 'ai' ? 'Manche perdue' : 'Égalité';
    return `<div class="tcg-reveal is-${r.winner}">
      <strong>Manche ${r.round} · ${CRIT_NAMES[r.criterion]} — ${verdict}</strong>
      <span>Vous : ${esc(r.playerCard.name)} <b>${r.playerScore}</b>${r.playerBonus ? ' (dont +10 arène)' : ''}</span>
      <span>IA : ${esc(r.aiCard.name)} <b>${r.aiScore}</b>${r.aiBonus ? ' (dont +10 arène)' : ''}</span>
    </div>`;
  }

  function renderBoard() {
    if (!board) return;
    const active = match && match.status === 'active';
    if (forfeitBtn) forfeitBtn.hidden = !active;
    if (startBtn) startBtn.textContent = active ? 'Recommencer' : match ? 'Rejouer' : 'Nouveau duel';

    if (!match) {
      const deckCards = deckIds.map((id) => cardsById.get(id)).filter(Boolean);
      board.innerHTML = `<h2>Prêt pour le duel ?</h2>
        <p>Choisissez une difficulté puis lancez un duel en 5 manches avec votre deck :</p>
        <div class="tcg-hand">${deckCards.map((c) => cardHtml(c)).join('')}</div>`;
      return;
    }

    const m = match;
    const header = `<div class="tcg-scoreboard">
        <div><small>Arène</small><strong>${esc(m.arena.name)}</strong></div>
        <div class="tcg-score"><span>Vous</span><strong>${m.score.player} – ${m.score.ai}</strong><span>IA</span></div>
        <div><small>${esc(DIFF_LABELS[m.difficulty] || m.difficulty)}</small><strong>${m.status === 'active' ? `Manche ${m.round}/${m.totalRounds}` : 'Terminé'}</strong></div>
      </div>
      ${renderCriteriaTrack(m)}`;

    if (m.status === 'finished') {
      const res = m.result || {};
      const title = res.outcome === 'win' ? (res.flawless ? 'VICTOIRE PARFAITE !' : 'VICTOIRE !') : res.outcome === 'loss' ? 'DÉFAITE' : 'ÉGALITÉ';
      const unlock = res.unlockedCard
        ? `<p class="tag-gold">★ Nouvelle carte débloquée : ${esc(res.unlockedCard.name)} (${esc(res.unlockedCard.rarity)})</p>`
        : res.collectionComplete
          ? '<p class="tag-gold">Collection complète : +100 J de bonus !</p>'
          : '';
      board.innerHTML = `${header}
        <div class="tcg-result is-${esc(res.outcome || 'draw')}"><h2>${title}</h2><p>+${res.tokenReward || 0} jetons.</p>${unlock}</div>
        ${renderLastRound(lastRound)}
        <h3>Main de l’IA (révélée)</h3>
        <div class="tcg-hand">${m.aiHand.map((c) => cardHtml(c, { arenaSlug: m.arena.slug, extraClass: c.used ? '' : 'is-used' })).join('')}</div>`;
      return;
    }

    const crit = m.currentCriterion;
    const next = m.criteria[m.round] || null;
    const jokerHtml = m.jokerAvailable
      ? `<label class="tcg-joker">Atout (1 fois par match) : imposer le critère
          <select id="tcg-joker"><option value="">— garder ${CRIT_LABELS[crit]} —</option>${['power', 'innovation', 'eco_impact']
            .filter((k) => k !== crit)
            .map((k) => `<option value="${k}">${CRIT_NAMES[k]} (${CRIT_LABELS[k]})</option>`)
            .join('')}</select></label>`
      : '<p class="muted small">Atout déjà utilisé.</p>';

    board.innerHTML = `${header}
      ${renderLastRound(lastRound)}
      <div class="tcg-turn">
        <p>Critère de cette manche : <strong class="crit-now">${CRIT_NAMES[crit]} (${CRIT_LABELS[crit]})</strong>${next ? ` · Manche suivante : <strong>${CRIT_LABELS[next]}</strong>` : ''}</p>
        ${jokerHtml}
      </div>
      <h3>Main de l’IA <span class="muted small">(${m.aiHand.length} cartes cachées)</span></h3>
      <div class="ai-hand">${m.aiHand.map((c) => `<span class="card-back" data-rarity="${esc(c.rarity)}" title="${esc(c.rarity)}">?</span>`).join('')}</div>
      <h3>Votre main</h3>
      <div class="tcg-hand">${m.playerDeck
        .map((c) =>
          cardHtml(c, {
            highlight: crit,
            arenaSlug: m.arena.slug,
            extraClass: c.used ? 'is-used' : '',
            action: c.used
              ? '<span class="muted small">Déjà jouée</span>'
              : `<button type="button" class="btn btn-primary js-play-card" data-id="${c.id}">Jouer</button>`
          })
        )
        .join('')}</div>`;

    const jokerSel = document.getElementById('tcg-joker');
    jokerSel?.addEventListener(
      'change',
      () => {
        const k = jokerSel.value || crit;
        for (const art of board.querySelectorAll('.tcg-hand .tcg-card')) {
          const btn = art.querySelector('.js-play-card');
          const card = btn ? m.playerDeck.find((c) => String(c.id) === btn.dataset.id) : null;
          if (card) art.querySelector('.stats-pills').outerHTML = statLine(card, k, m.arena.slug);
        }
        const now = board.querySelector('.crit-now');
        if (now) now.textContent = `${CRIT_NAMES[k]} (${CRIT_LABELS[k]})`;
      },
      { signal }
    );
    for (const btn of board.querySelectorAll('.js-play-card')) {
      btn.addEventListener('click', () => playCard(btn.dataset.id), { signal });
    }
  }

  function showBoardError(msg) {
    if (!board) return;
    const p = document.createElement('p');
    p.className = 'tcg-error';
    p.textContent = msg;
    board.prepend(p);
  }

  async function postJson(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    });
    return res.json();
  }

  async function startMatch() {
    if (busy) return;
    if (match && match.status === 'active' && match.rounds.length > 0 && !window.confirm('Abandonner le duel en cours ?')) return;
    busy = true;
    try {
      const data = await postJson('/api/tcg/match/start', { difficulty: diffSelect?.value || 'conservateur' });
      if (signal.aborted) return;
      if (!data.ok) {
        showBoardError(data.error || 'Impossible de lancer le duel.');
        return;
      }
      match = data.match;
      lastRound = null;
      renderBoard();
    } finally {
      busy = false;
    }
  }

  async function playCard(cardId) {
    if (busy) return;
    busy = true;
    try {
      const joker = document.getElementById('tcg-joker')?.value || null;
      const data = await postJson('/api/tcg/match/play', { cardId, joker });
      if (signal.aborted) return;
      if (!data.ok) {
        showBoardError(data.error || 'Coup refusé.');
        return;
      }
      match = data.match;
      lastRound = data.round;
      applyHudData({ tokens: data.newTokens });
      const winsEl = document.getElementById('tcg-wins');
      if (winsEl) winsEl.textContent = String(data.tcgWins);
      const unlocked = match.result?.unlockedCard;
      if (unlocked) {
        unlockedSet.add(unlocked.id);
        renderCollection();
      }
      renderBoard();
    } finally {
      busy = false;
    }
  }

  async function forfeit() {
    if (busy) return;
    busy = true;
    try {
      const data = await postJson('/api/tcg/match/forfeit');
      if (signal.aborted) return;
      if (data.ok) {
        match = null;
        lastRound = null;
        renderBoard();
      }
    } finally {
      busy = false;
    }
  }

  function selectedIds() {
    return [...document.querySelectorAll('.js-deck-check:checked')].map((el) => Number(el.value));
  }

  function updateDeckCounter() {
    const sel = selectedIds();
    const counter = document.getElementById('tcg-deck-counter');
    if (counter) {
      const cards = sel.map((id) => cardsById.get(id)).filter(Boolean);
      const avg = (k) => (cards.length ? Math.round(cards.reduce((s, c) => s + c[k], 0) / cards.length) : 0);
      counter.textContent = `${sel.length}/5 sélectionnées${cards.length ? ` · moyenne ATK ${avg('power')} / INN ${avg('innovation')} / ÉCO ${avg('eco_impact')}` : ''}`;
    }
    for (const box of document.querySelectorAll('.js-deck-check')) {
      if (!box.checked) box.disabled = !unlockedSet.has(Number(box.value)) || sel.length >= 5;
    }
    const saveBtn = document.getElementById('btn-save-deck');
    if (saveBtn) saveBtn.disabled = sel.length !== 5;
  }

  function renderCollection() {
    const collGrid = document.getElementById('tcg-collection-grid');
    const collCount = document.getElementById('tcg-coll-count');
    if (collCount) collCount.textContent = `${unlockedSet.size}/${boot.cards.length}`;
    if (!collGrid) return;
    const deckSet = new Set(deckIds);
    const sorted = [...boot.cards].sort(
      (a, b) =>
        Number(unlockedSet.has(b.id)) - Number(unlockedSet.has(a.id)) ||
        (RARITY_ORDER[a.rarity] ?? 9) - (RARITY_ORDER[b.rarity] ?? 9) ||
        a.year - b.year
    );
    collGrid.innerHTML = sorted
      .map((c) => {
        const has = unlockedSet.has(c.id);
        return `<label class="card tcg-card tcg-pick ${has ? '' : 'is-locked'}" data-rarity="${esc(c.rarity)}">
          <span class="row-inline"><input type="checkbox" class="js-deck-check" value="${c.id}" ${deckSet.has(c.id) ? 'checked' : ''} ${has ? '' : 'disabled'}>
          <strong>${has ? esc(c.name) : 'Carte verrouillée'}</strong></span>
          <small>${c.year} · ${esc(c.rarity)} · ${esc(c.category_name || '')}</small>
          ${has ? statLine(c, null, null) : '<small class="muted">Gagnez des duels ou de gros paris à la roulette pour la débloquer.</small>'}
        </label>`;
      })
      .join('');
    for (const box of collGrid.querySelectorAll('.js-deck-check')) {
      box.addEventListener('change', updateDeckCounter, { signal });
    }
    updateDeckCounter();
  }

  startBtn?.addEventListener('click', startMatch, { signal });
  forfeitBtn?.addEventListener('click', forfeit, { signal });

  document.getElementById('btn-save-deck')?.addEventListener(
    'click',
    async () => {
      const data = await postJson('/api/tcg/deck', { cardIds: selectedIds() });
      const msg = document.getElementById('tcg-deck-msg');
      if (!data.ok) {
        if (msg) msg.textContent = data.error;
        return;
      }
      deckIds = data.deck;
      if (msg) msg.textContent = match && match.status === 'active' ? 'Deck enregistré : il servira au prochain duel.' : 'Deck enregistré !';
      if (!match) renderBoard();
    },
    { signal }
  );

  if (match?.status === 'active' && match.rounds.length) lastRound = match.rounds[match.rounds.length - 1];
  if (match?.difficulty && diffSelect) diffSelect.value = match.difficulty;
  renderCollection();
  renderBoard();
}

async function initBreakoutView(signal) {
  const root = document.getElementById('breakout-app');
  if (!root) return;

  let boot = null;
  if (root.dataset.boot) {
    boot = JSON.parse(root.dataset.boot);
  } else if (root.dataset.lazyBoot) {
    const res = await fetch(root.dataset.lazyBoot);
    if (!res.ok || signal.aborted) return;
    boot = await res.json();
    root.innerHTML = `<section class="panel game-panel">
      <div class="game-bar"><span>Score: <strong id="brk-score">0</strong></span><span>Niv: <strong id="brk-level">1</strong></span><span>Vies: <strong id="brk-lives">3</strong></span><span>Combo: <strong id="brk-combo">x1</strong></span><select id="brk-difficulty"><option value="1">Archiviste</option><option value="2">Conservateur</option><option value="3">Quantique</option></select><button id="btn-brk-start" class="btn btn-primary" type="button">Jouer / Pause</button></div>
      <div class="breakout-canvas-wrap"><canvas id="breakout-canvas" width="640" height="400" tabindex="0"></canvas><div id="brk-power-status" class="breakout-power-status">Bonus disponibles : élargir, ralenti, bouclier, vie, multi-boule</div></div>
      <div id="brk-discovery" class="result-box">Cassez des briques !</div>
      <form id="brk-score-form" class="row-inline"><input id="brk-player-name" value="Visiteur"><button class="btn btn-secondary" type="submit">Sauver</button></form>
      <ol id="brk-leaderboard"></ol>
    </section>`;
  }

  const canvas = document.getElementById('breakout-canvas');
  if (!canvas || !boot) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 640;
  const H = 400;
  let score = 0;
  let level = 1;
  let lives = 3;
  let bricksBroken = 0;
  let running = false;
  let started = false;
  let pausedByVisibility = false;
  let combo = 1;
  let maxCombo = 1;
  let comboFrames = 0;
  let shield = 0;
  let slowFrames = 0;
  let shakeFrames = 0;
  let levelBannerFrames = 0;
  let paddleW = 104;
  let paddleX = (W - paddleW) / 2;
  let keys = { left: false, right: false };
  let bricks = [];
  let particles = [];
  let powerups = [];
  let balls = [];

  const scoreEl = document.getElementById('brk-score');
  const levelEl = document.getElementById('brk-level');
  const livesEl = document.getElementById('brk-lives');
  const comboEl = document.getElementById('brk-combo');
  const discEl = document.getElementById('brk-discovery');
  const powerStatusEl = document.getElementById('brk-power-status');

  function buildBricks(lvl) {
    bricks = [];
    const rows = Math.min(7, 3 + lvl);
    const cols = 8;
    const bw = 70;
    const bh = 20;
    const trivia = boot.trivia || [];
    const patternOffset = (lvl - 1) % 3;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        if (lvl > 2 && patternOffset === 1 && r === 3 && (c === 3 || c === 4)) continue;
        if (lvl > 3 && patternOffset === 2 && r === 2 && c % 2 === 1) continue;
        const kind = idx % 13 === 0 ? 'gold' : idx % 9 === 0 ? 'stabilize' : idx % 11 === 0 ? 'wide' : 'normal';
        bricks.push({
          x: 22 + c * 75,
          y: 38 + r * 26,
          w: bw,
          h: bh,
          alive: true,
          hp: kind === 'gold' || kind === 'stabilize' ? 2 : 1,
          kind,
          inv: trivia[idx % Math.max(1, trivia.length)]
        });
      }
    }
  }

  function resetBall() {
    const diff = Number(document.getElementById('brk-difficulty')?.value || 1);
    const speed = 3.2 + (level - 1) * 0.38 + (diff - 1) * 0.65;
    balls = [{ x: W / 2, y: H - 45, vx: speed * (Math.random() < 0.5 ? 1 : -1), vy: -speed, trail: [] }];
  }

  function syncHud() {
    if (scoreEl) scoreEl.textContent = String(score);
    if (levelEl) levelEl.textContent = String(level);
    if (livesEl) livesEl.textContent = String(lives);
    if (comboEl) comboEl.textContent = `x${combo}`;
  }

  function draw() {
    ctx.fillStyle = '#04070e';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (shakeFrames > 0) {
      ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      shakeFrames -= 1;
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    for (let y = 20; y < H; y += 25) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.fillStyle =
        b.kind === 'gold' ? '#fbbf24' : b.kind === 'stabilize' ? '#10b981' : b.kind === 'wide' ? '#c084fc' : '#38bdf8';
      ctx.globalAlpha = b.hp === 2 ? 0.82 : 1;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = b.kind === 'gold' ? '#fde68a' : b.kind === 'stabilize' ? '#6ee7b7' : 'rgba(255,255,255,.32)';
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      ctx.fillStyle = '#020617';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(b.inv ? String(b.inv.year) : 'DATA', b.x + 18, b.y + 14);
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const p of powerups) {
      ctx.fillStyle = p.kind === 'life' ? '#f43f5e' : p.kind === 'shield' ? '#38bdf8' : p.kind === 'slow' ? '#a78bfa' : p.kind === 'multi' ? '#fbbf24' : '#c084fc';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.kind === 'life' ? '+' : p.kind === 'shield' ? 'S' : p.kind === 'slow' ? 'T' : p.kind === 'multi' ? 'M' : 'W', p.x, p.y + 3);
      ctx.textAlign = 'left';
    }

    if (shield > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(80, H - 8); ctx.lineTo(W - 80, H - 8); ctx.stroke();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#38bdf8';
    ctx.fillRect(paddleX, H - 22, paddleW, 11);
    ctx.shadowBlur = 0;

    for (const b of balls) {
      for (let i = b.trail.length - 1; i >= 0; i -= 1) {
        ctx.globalAlpha = (i + 1) / (b.trail.length + 1) * 0.28;
        ctx.beginPath();
        ctx.arc(b.trail[i].x, b.trail[i].y, 7 - i * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = '#fde68a';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#fff7c2';
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#fbbf24';
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    if (!started || (!running && lives > 0)) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.74)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(started ? 'MISSION EN PAUSE' : 'PRÊT À RESTAURER', W / 2, H / 2 - 8);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '13px monospace';
      ctx.fillText(started ? 'Appuyez sur la zone' : 'Toucher pour commencer', W / 2, H / 2 + 20);
      ctx.textAlign = 'left';
    }
    if (levelBannerFrames > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.92)';
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`NIVEAU ${level} — ARCHIVES INSTABLES`, W / 2, 18);
      ctx.textAlign = 'left';
      levelBannerFrames -= 1;
    }
    ctx.restore();
  }

  function burst(x, y, color) {
    if (prefersReduced()) return;
    for (let i = 0; i < 9; i += 1) {
      const angle = (Math.PI * 2 * i) / 9 + Math.random();
      const speed = 1.2 + Math.random() * 2.4;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 34, maxLife: 34, size: 2 + Math.random() * 3, color });
    }
  }

  function spawnPowerup(brick) {
    if (Math.random() > 0.15) return;
    const kinds = ['wide', 'slow', 'shield', 'life', 'multi'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    powerups.push({ x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, vy: 1.7, kind });
  }

  function step() {
    if (signal.aborted) return;
    if (running) {
      if (keys.left) paddleX = Math.max(0, paddleX - 6.5);
      if (keys.right) paddleX = Math.min(W - paddleW, paddleX + 6.5);
      if (slowFrames > 0) slowFrames -= 1;

      for (const ball of balls) {
        const speedFactor = slowFrames > 0 ? 0.72 : 1;
        ball.x += ball.vx * speedFactor;
        ball.y += ball.vy * speedFactor;
        ball.trail.unshift({ x: ball.x, y: ball.y });
        if (ball.trail.length > 7) ball.trail.pop();

        if (ball.x <= 7 || ball.x >= W - 7) ball.vx = -ball.vx;
        if (ball.y <= 7) ball.vy = -ball.vy;

        if (ball.y >= H - 29 && ball.y <= H - 15 && ball.x >= paddleX && ball.x <= paddleX + paddleW && ball.vy > 0) {
          const hitPos = (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2);
          ball.vx = hitPos * 5;
          ball.vy = -Math.abs(ball.vy);
          comboFrames = 75;
        }

        for (const b of bricks) {
          if (!b.alive) continue;
          if (ball.x + 7 >= b.x && ball.x - 7 <= b.x + b.w && ball.y + 7 >= b.y && ball.y - 7 <= b.y + b.h) {
            b.hp -= 1;
            ball.vy = -ball.vy;
            shakeFrames = prefersReduced() ? 0 : 4;
            if (b.hp <= 0) {
              b.alive = false;
              bricksBroken += 1;
              comboFrames = comboFrames > 0 ? comboFrames : 75;
              combo = comboFrames > 0 ? Math.min(9, combo + 1) : 1;
              maxCombo = Math.max(maxCombo, combo);
              score += (b.kind === 'gold' ? 40 : b.kind === 'stabilize' ? 30 : 15) * combo;
              spawnPowerup(b);
              burst(b.x + b.w / 2, b.y + b.h / 2, b.kind === 'gold' ? '#fbbf24' : b.kind === 'stabilize' ? '#10b981' : '#38bdf8');
              if (b.kind === 'wide' || b.kind === 'gold') paddleW = Math.min(156, paddleW + (b.kind === 'wide' ? 18 : 6));
              if (b.kind === 'stabilize' && discEl) {
                discEl.textContent = 'Brique stabilisatrice restaurée : +30 pts et sauvegarde prête à réduire l’entropie.';
              } else if (b.kind === 'gold' && b.inv && discEl) {
                discEl.innerHTML = `<strong>Archive révélée (${esc(b.inv.year)}) :</strong> ${esc(b.inv.name)} — ${esc(b.inv.summary)}`;
              }
              syncHud();
            } else if (discEl) {
              discEl.textContent = 'Brique blindée : encore un impact requis.';
            }
            break;
          }
        }
      }

      if (comboFrames > 0) comboFrames -= 1;
      else combo = 1;

      balls = balls.filter((ball) => {
        if (ball.y <= H + 10) return true;
        if (shield > 0) {
          ball.y = H - 30;
          ball.vy = -Math.abs(ball.vy);
          shield -= 1;
          if (powerStatusEl) powerStatusEl.textContent = `Bouclier actif : ${shield} impact${shield > 1 ? 's' : ''}`;
          return true;
        }
        return false;
      });

      if (balls.length === 0) {
        lives -= 1;
        combo = 1;
        shield = 0;
        syncHud();
        if (lives <= 0) {
          running = false;
          if (discEl) discEl.textContent = `Partie terminée (${score} pts, combo max x${maxCombo}). Enregistrez votre score pour gagner des jetons !`;
        } else {
          resetBall();
          if (powerStatusEl) powerStatusEl.textContent = `Bouclier perdu · ${lives} vies restantes`;
        }
      }

      for (const p of powerups) {
        p.y += p.vy;
        if (p.y + 9 >= H - 22 && p.y - 9 <= H - 11 && p.x >= paddleX && p.x <= paddleX + paddleW) {
          p.caught = true;
          if (p.kind === 'wide') {
            paddleW = Math.min(156, paddleW + 34);
            if (discEl) discEl.textContent = 'Bonus : raquette élargie.';
          } else if (p.kind === 'slow') {
            slowFrames = 540;
            if (discEl) discEl.textContent = 'Bonus : ralenti temporel activé.';
          } else if (p.kind === 'shield') {
            shield = 2;
            if (discEl) discEl.textContent = 'Bonus : bouclier inférieur activé.';
          } else if (p.kind === 'life') {
            lives = Math.min(5, lives + 1);
            if (discEl) discEl.textContent = 'Bonus : une vie d’archive restaurée.';
            syncHud();
          } else if (p.kind === 'multi') {
            const source = balls[0];
            if (source) balls.push({ x: source.x, y: source.y, vx: -source.vx || 3.2, vy: -Math.abs(source.vy), trail: [] }, { x: source.x, y: source.y, vx: source.vx * 0.7, vy: -Math.abs(source.vy) * 0.9, trail: [] });
            if (discEl) discEl.textContent = 'Bonus : division quantique — trois boules !';
          }
          if (powerStatusEl) powerStatusEl.textContent = p.kind === 'multi' ? 'Multi-boule active' : p.kind === 'slow' ? 'Ralenti actif' : p.kind === 'shield' ? 'Bouclier actif' : p.kind === 'life' ? 'Vie restaurée' : 'Raquette élargie';
          burst(p.x, p.y, '#38bdf8');
        }
      }
      powerups = powerups.filter((p) => !p.caught && p.y < H + 20);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.life -= 1;
      }
      particles = particles.filter((p) => p.life > 0);

      if (!bricks.some((b) => b.alive)) {
        level += 1;
        score += 100 * combo;
        combo = 1;
        buildBricks(level);
        resetBall();
        paddleW = Math.max(104, paddleW - 8);
        levelBannerFrames = 180;
        if (discEl) discEl.textContent = `Niveau ${level} débloqué ! Nouvel amas d’archives instables.`;
        syncHud();
      }
    }

    draw();
    trackRaf(requestAnimationFrame(step));
  }

  buildBricks(level);
  resetBall();
  syncHud();
  draw();

  document.getElementById('btn-brk-start')?.addEventListener(
    'click',
    () => {
      if (lives <= 0) {
        score = 0;
        level = 1;
        lives = 3;
        bricksBroken = 0;
        combo = 1;
        maxCombo = 1;
        comboFrames = 0;
        shield = 0;
        slowFrames = 0;
        paddleW = 104;
        powerups = [];
        particles = [];
        buildBricks(1);
        resetBall();
        syncHud();
      }
      started = true;
      running = !running;
      if (discEl) discEl.textContent = running ? 'Mission lancée — protégez les archives !' : 'Mission en pause.';
      canvas.focus();
    },
    { signal }
  );

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.key === ' ' && document.activeElement === canvas) {
        e.preventDefault();
        if (lives <= 0) {
          document.getElementById('btn-brk-start')?.click();
          return;
        }
        started = true;
        running = !running;
        if (discEl) discEl.textContent = running ? 'Mission reprise.' : 'Mission en pause.';
      }
    },
    { signal }
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    },
    { signal }
  );

  const movePaddleTo = (clientX) => {
    const rect = canvas.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    paddleX = Math.min(W - paddleW, Math.max(0, relX - paddleW / 2));
  };
  canvas.addEventListener('mousemove', (e) => movePaddleTo(e.clientX), { signal });
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      movePaddleTo(e.clientX);
      if (!started || lives <= 0) {
        document.getElementById('btn-brk-start')?.click();
      } else {
        running = true;
        canvas.focus();
      }
    },
    { signal }
  );
  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches[0]) {
        e.preventDefault();
        movePaddleTo(e.touches[0].clientX);
      }
    },
    { signal, passive: false }
  );

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && running) {
        running = false;
        pausedByVisibility = true;
        if (discEl) discEl.textContent = 'Mission automatiquement mise en pause.';
      } else if (!document.hidden && pausedByVisibility) {
        pausedByVisibility = false;
        if (discEl) discEl.textContent = 'Mission prête — appuyez sur le bouton pour reprendre.';
      }
    },
    { signal }
  );

  document.getElementById('brk-score-form')?.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();
      const playerName = document.getElementById('brk-player-name')?.value || 'Visiteur';
      const res = await fetch('/api/breakout/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName, score, level, bricksBroken })
      });
      const data = await res.json();
      applyHudData({ tokens: data.newTokens, entropy: data.state.entropy, lastEvent: data.state.last_event });
      if (discEl) discEl.textContent = `Score sauvegardé ! +${data.bonusTokens} jetons attribués et mémoire stabilisée.`;
      const lb = document.getElementById('brk-leaderboard');
      if (lb && Array.isArray(data.scores)) {
        lb.innerHTML = data.scores.map((s) => `<li><strong>${esc(s.player_name)}</strong> — ${s.score} pts (niv. ${s.level})</li>`).join('');
      }
    },
    { signal }
  );

  trackRaf(requestAnimationFrame(step));
}

function initOptimizationsView(signal) {
  const tableBody = document.getElementById('opt-eroom-history');
  if (tableBody) {
    const log = getEroomLog();
    if (log.length) {
      tableBody.innerHTML = log
        .map(
          (h, idx) => {
            const prev = idx > 0 ? log[idx - 1].bytes : h.bytes;
            const ratio = idx > 0 ? ((h.bytes / prev) * 100).toFixed(1) : '100.0';
            return `<tr><td>Étape ${h.step}</td><td><code>${esc(h.path)}</code></td><td>Tier ${h.tier}</td><td>${h.bytes} o</td><td>${ratio}%</td></tr>`;
          }
        )
        .join('');
    }
  }

  document.getElementById('btn-eroom-reset')?.addEventListener(
    'click',
    async () => {
      await fetch('/api/eroom/reset', { method: 'POST' });
      sessionStorage.removeItem(EROOM_KEY);
      window.location.href = '/';
    },
    { signal }
  );
}

function mountCurrentView() {
  cleanupCurrentView();
  viewAbort = new AbortController();
  const { signal } = viewAbort;

  const main = document.getElementById('main');
  if (!main) return;
  let hud = null;
  if (main.dataset.hud) {
    try {
      hud = JSON.parse(main.dataset.hud);
      applyHudData(hud);
    } catch {
    }
  }

  for (const a of document.querySelectorAll('.main-nav a')) {
    a.setAttribute('aria-current', a.getAttribute('href') === window.location.pathname ? 'page' : 'false');
  }

  initEntropyCanvas(signal);
  bindPreserveButtons(signal);
  initCuratorView(signal);
  initRouletteView(signal);
  initTcgView(signal);
  initBreakoutView(signal);
  initOptimizationsView(signal);
  updateMemoryHud();
}

async function navigatePjax(url, push = true) {
  try {
    const res = await fetch(url, {
      headers: { 'X-EROOM-Mode': 'fragment', Accept: 'text/html' }
    });
    if (!res.ok) {
      window.location.href = url;
      return;
    }
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const nextMain = doc.getElementById('main');
    const curMain = document.getElementById('main');
    if (!nextMain || !curMain) {
      window.location.href = url;
      return;
    }

    cleanupCurrentView();
    curMain.replaceWith(document.importNode(nextMain, true));
    if (nextMain.dataset.title) {
      document.title = `${nextMain.dataset.title} — Musée des réussites de l’Humanité`;
    }
    if (push) history.pushState({}, '', url);

    const step = Number(res.headers.get('X-EROOM-Step') || 1);
    const bytes = Number(res.headers.get('X-EROOM-Bytes') || new Blob([html]).size);
    const maxNext = Number(res.headers.get('X-EROOM-Max-Next') || 480);
    const sessionTotal = Number(res.headers.get('X-EROOM-Session-Total') || bytes);
    const tier = Number(res.headers.get('X-EROOM-Tier') || 1);

    pushEroomEntry({ step, path: new URL(url, window.location.origin).pathname, bytes, tier });
    updateEroomHud({ step, bytes, maxNext, sessionTotal });
    mountCurrentView();
    document.getElementById('main')?.focus();
  } catch {
    window.location.href = url;
  }
}

function createPixelErosionController() {
  const canvas = document.getElementById('pixel-erosion-canvas');
  const hudEl = document.getElementById('hud-erosion');
  if (!canvas) return { reset: () => {}, stop: () => {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { reset: () => {}, stop: () => {} };

  const W = canvas.width;
  const H = canvas.height;
  const startDelaySec = 1.2;
  let ageSec = 0;
  let paused = localStorage.getItem(EROSION_PAUSED_KEY) === '1';

  function updateHud(pct) {
    if (hudEl) hudEl.textContent = `${pct}%`;
  }

  function reset() {
    ageSec = 0;
    ctx.clearRect(0, 0, W, H);
    updateHud(0);
  }

  function tick() {
    if (paused || prefersReduced() || document.hidden) {
      if (prefersReduced()) {
        ctx.clearRect(0, 0, W, H);
        updateHud(0);
      }
      return;
    }

    ageSec += 0.4;
    if (ageSec < startDelaySec) {
      updateHud(0);
      return;
    }

    const entropyBoost = Number(document.body.dataset.entropy || 14) / 140;
    const progress = Math.min(1, (ageSec - startDelaySec) / 72 + entropyBoost * 0.15);
    const pct = Math.round(progress * 100);
    updateHud(pct);

    const pixelsPerTick = Math.max(12, Math.floor(24 + progress * 120));
    for (let i = 0; i < pixelsPerTick; i += 1) {
      const px = Math.floor(Math.random() * W);
      const py = Math.floor(Math.random() * H);
      const nx = (px / W) * 2 - 1;
      const ny = (py / H) * 2 - 1;
      const edgeDist = Math.max(Math.abs(nx), Math.abs(ny));

      const threshold = 1 - progress * 0.88;
      if (edgeDist < threshold && Math.random() > progress * 0.18) continue;

      const size = Math.random() < 0.7 ? 1 : 2;
      const roll = Math.random();
      if (roll < 0.08) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      } else if (roll < 0.14) {
        ctx.fillStyle = 'rgba(192, 132, 252, 0.52)';
      } else {
        ctx.fillStyle = 'rgba(5, 8, 17, 0.88)';
      }
      ctx.fillRect(px, py, size, size);
    }
  }

  window.addEventListener('mousemove', (e) => {
    if (paused || prefersReduced() || ageSec < startDelaySec) return;
    const x = Math.floor((e.clientX / Math.max(1, window.innerWidth)) * W);
    const y = Math.floor((e.clientY / Math.max(1, window.innerHeight)) * H);
    ctx.clearRect(x - 6, y - 6, 12, 12);
  });

  const timerId = setInterval(tick, 400);

  return {
    reset,
    isPaused: () => paused,
    setPaused: (next) => {
      paused = next;
    },
    stop: () => {
      clearInterval(timerId);
      ctx.clearRect(0, 0, W, H);
    }
  };
}

function initGlobalShell() {
  const stableSaved = localStorage.getItem(STABLE_KEY) === '1';
  if (stableSaved) document.body.classList.add('archive-stable');
  const erosion = createPixelErosionController();

  const stableBtn = document.getElementById('btn-stable-mode');
  if (stableBtn) {
    stableBtn.setAttribute('aria-pressed', stableSaved ? 'true' : 'false');
    stableBtn.addEventListener('click', () => {
      const next = !document.body.classList.contains('archive-stable');
      document.body.classList.toggle('archive-stable', next);
      localStorage.setItem(STABLE_KEY, next ? '1' : '0');
      stableBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
      if (next) erosion.reset();
      mountCurrentView();
    });
  }

  const erosionBtn = document.getElementById('btn-erosion-toggle');
  if (erosionBtn) {
    const syncErosionButton = (paused) => {
      erosionBtn.textContent = paused ? 'Reprendre érosion' : 'Pause érosion';
      erosionBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      erosionBtn.setAttribute(
        'aria-label',
        paused ? 'Reprendre la dégradation pixel par pixel' : 'Mettre en pause la dégradation pixel par pixel'
      );
      erosionBtn.title = paused ? 'Reprendre la dégradation pixel par pixel' : 'Mettre en pause la dégradation pixel par pixel';
    };
    syncErosionButton(erosion.isPaused());
    erosionBtn.addEventListener('click', () => {
      const paused = !erosion.isPaused();
      erosion.setPaused(paused);
      localStorage.setItem(EROSION_PAUSED_KEY, paused ? '1' : '0');
      syncErosionButton(paused);
    });
  }

  document.getElementById('btn-restore-mem')?.addEventListener('click', async () => {
    erosion.reset();
    const res = await fetch('/api/memory/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta: -8, reason: 'Web : Stabilisation des souvenirs et purge de l’érosion pixel' })
    });
    if (res.ok) {
      const { state } = await res.json();
      applyHudData({ entropy: state.entropy, lastEvent: state.last_event });
    }
  });

  document.getElementById('btn-sync-state')?.addEventListener('click', syncStateFromServer);
  window.addEventListener('focus', syncStateFromServer);

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || link.origin !== window.location.origin) return;
    e.preventDefault();
    navigatePjax(link.href, true);
  });

  window.addEventListener('popstate', () => navigatePjax(window.location.href, false));
  window.addEventListener('pagehide', () => {
    erosion.stop();
    cleanupCurrentView();
  });

  const main = document.getElementById('main');
  let step = 1;
  let tier = 1;
  try {
    const hud = JSON.parse(main?.dataset.hud || '{}');
    step = hud.step || 1;
    tier = hud.tier || 1;
  } catch {
  }

  const navEntry = performance.getEntriesByType('navigation')[0];
  const docBytes =
    navEntry && navEntry.encodedBodySize > 0
      ? Math.round(navEntry.encodedBodySize)
      : document.documentElement.outerHTML.length;
  const maxNext = Math.max(1200, Math.floor((docBytes * 2) / 3));
  const log = pushEroomEntry({ step, path: window.location.pathname, bytes: docBytes, tier });
  const total = log.reduce((acc, item) => acc + item.bytes, 0);
  updateEroomHud({ step, bytes: docBytes, maxNext, sessionTotal: total });

  let secretBuf = '';
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    secretBuf = (secretBuf + e.key).slice(-3);
    if (secretBuf === '777') {
      secretBuf = '';
      const ev = document.getElementById('hud-last-event');
      if (ev) ev.textContent = '★ Easter Egg Casino 777 activé : la chance sourit aux archivistes !';
    }
  });

  mountCurrentView();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGlobalShell);
} else {
  initGlobalShell();
}
