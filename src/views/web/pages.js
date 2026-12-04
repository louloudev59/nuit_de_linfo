import { escapeHtml, safeJsonAttr } from '../../utils/security.js';
import { getCategoryVisual, renderInventionSvg } from '../../utils/svgIllustrations.js';

function statusBadge(status) {
  return status === 'real'
    ? '<span class="badge badge-real">RÉEL · 2006–2026</span>'
    : '<span class="badge badge-fictional">FICTIF / PROSPECTIF · 2027–2046</span>';
}

function renderMemoryYear(year, tier, entropy) {
  const y = String(year);
  if (tier >= 4 || entropy >= 45) {
    return `<span class="mem-date" data-year="${escapeHtml(y)}" aria-label="Année ${escapeHtml(y)}" title="Archive vérifiée : ${escapeHtml(y)}">${escapeHtml(y)}</span>`;
  }
  return `<span class="mem-date" data-year="${escapeHtml(y)}" aria-label="Année ${escapeHtml(y)}">${escapeHtml(y)}</span>`;
}

function renderInventionCard(inv, { tier = 1, entropy = 14 } = {}) {
  const visual = getCategoryVisual(inv.category_slug);
  if (tier >= 5) {
    return `<li class="compact-row"><a href="/invention/${inv.id}"><strong>${escapeHtml(inv.year)}</strong> · ${escapeHtml(inv.name)}</a> <span>[${inv.status === 'real' ? 'Réel' : 'Fictif'}]</span></li>`;
  }
  if (tier >= 3) {
    return `<article class="card card-compact" data-status="${inv.status}">
  <div class="card-head"><span class="glyph" style="color:${visual.accent}">${visual.glyph}</span>${renderMemoryYear(inv.year, tier, entropy)} ${statusBadge(inv.status)}</div>
  <h3><a href="/invention/${inv.id}">${escapeHtml(inv.name)}</a></h3>
  <p>${escapeHtml(inv.summary)}</p>
</article>`;
  }

  return `<article class="card" data-status="${inv.status}" data-rarity="${escapeHtml(inv.rarity)}">
  <div class="card-media">${renderInventionSvg(inv, { compact: tier === 2 })}</div>
  <div class="card-body">
    <div class="card-head">${renderMemoryYear(inv.year, tier, entropy)} ${statusBadge(inv.status)} <span class="rarity-pill">${escapeHtml(inv.rarity)}</span></div>
    <h3><a href="/invention/${inv.id}">${escapeHtml(inv.name)}</a></h3>
    <p class="muted">${escapeHtml(inv.category_name)} · ${escapeHtml(inv.inventor)}</p>
    <p>${escapeHtml(inv.summary)}</p>
    <div class="card-foot">
      <span>Importance ${'★'.repeat(inv.importance)}</span>
      <span>Sceaux : <strong data-preserve-count="${inv.id}">${inv.preservation_votes}</strong></span>
      <a class="btn-link" href="/invention/${inv.id}">Explorer →</a>
    </div>
  </div>
</article>`;
}

export function renderHomePage({ rooms, featured, totalCount, state, tier, entropy }) {
  if (tier >= 6) {
    return `<h1>Musée 2006–2046</h1><p>Entropie ${state.entropy}% · ${totalCount} archives.</p><ul>${featured.slice(0, 4).map((i) => renderInventionCard(i, { tier: 5, entropy })).join('')}</ul>`;
  }

  if (tier >= 4) {
    return `<section class="hero-compact">
  <h1>Le musée des réussites de l’Humanité</h1>
  <p>Période 2006–2046 · ${totalCount} archives (réelles et prospectives) · Entropie : <strong>${state.entropy}%</strong>.</p>
  <div class="quick-pills"><a href="/catalogue">Catalogue</a><a href="/salles">6 Salles</a><a href="/conservateur">Conservateur IA</a><a href="/roulette">Roulette</a><a href="/tcg">TCG</a><a href="/casse-site">Casse-site</a></div>
</section>
<ul class="compact-list">${featured.slice(0, 5).map((i) => renderInventionCard(i, { tier: 5, entropy })).join('')}</ul>`;
  }

  const roomCards = rooms
    .slice(0, tier === 1 ? 6 : 4)
    .map((r, idx) => {
      const vis = getCategoryVisual(r.slug);
      return `<a class="room-tile" href="/salles/${escapeHtml(r.slug)}" style="--accent:${vis.accent}">
  <div class="room-top"><span class="glyph" aria-hidden="true">${vis.glyph}</span><span class="room-num">AILE 0${idx + 1}</span></div>
  <h3>${escapeHtml(r.name)}</h3>
  <p>${escapeHtml(r.subtitle)}</p>
</a>`;
    })
    .join('');

  const featuredCards = featured
    .slice(0, tier === 1 ? 6 : 4)
    .map((inv) => renderInventionCard(inv, { tier, entropy }))
    .join('');

  const timelineNodes = [
    { year: 2006, label: 'Cellules iPS', kind: 'real' },
    { year: 2012, label: 'CRISPR-Cas9', kind: 'real' },
    { year: 2015, label: 'Lanceur réutilisable', kind: 'real' },
    { year: 2017, label: 'Transformers IA', kind: 'real' },
    { year: 2021, label: 'Télescope James-Webb', kind: 'real' },
    { year: 2022, label: 'Fusion inertielle', kind: 'real' },
    { year: 2029, label: 'Traducteur cétacé', kind: 'fictional' },
    { year: 2032, label: 'Micro-tokamak IA', kind: 'fictional' },
    { year: 2035, label: 'Ascenseur orbital', kind: 'fictional' },
    { year: 2041, label: 'Mémoire cristal 5D', kind: 'fictional' },
    { year: 2046, label: 'Bouclier solaire', kind: 'fictional' }
  ];

  const timelineSection =
    tier === 1
      ? `<section class="section">
  <div class="section-head"><h2>Manifeste des archives temporelles</h2><span class="muted">Conserver la mémoire face à l’oubli numérique</span></div>
  <div class="pillars-grid">
    <article class="pillar-card">
      <span class="pillar-num">01</span>
      <h3>Réalisations historiques (2006–2026)</h3>
      <p>Des cellules reprogrammées de Kyoto aux premiers miroirs infrarouges en L2 : chaque avancée vérifiée retrace vingt ans de progrès scientifique ouvert.</p>
    </article>
    <article class="pillar-card">
      <span class="pillar-num">02</span>
      <h3>Horizon prospectif (2027–2046)</h3>
      <p>Des anticipations imaginées pour le musée — ascenseurs orbitaux, fusion compacte, dépollution mycélienne — systématiquement identifiées comme <strong>FICTIF</strong>.</p>
    </article>
    <article class="pillar-card">
      <span class="pillar-num">03</span>
      <h3>Érosion pixel par pixel</h3>
      <p>Plus vous demeurez sur une page ancienne, plus ses bords s’effritent pixel par pixel pour témoigner de l’ancienneté. Stabilisez-les en jouant ou via le mode accessible.</p>
    </article>
  </div>
</section>

<section class="section">
  <div class="section-head"><h2>Frise monumentale 2006–2046</h2><a href="/catalogue">Filtrer par année →</a></div>
  <div class="timeline-track" role="list" aria-label="Jalons historiques et prospectifs 2006–2046">
    ${timelineNodes
      .map(
        (n) => `<a role="listitem" href="/invention/${n.year}" class="timeline-node ${n.kind === 'fictional' ? 'node-future' : 'node-real'}">
      <span class="tl-year">${n.year}</span>
      <span class="tl-tag">${n.kind === 'real' ? 'RÉEL' : 'FICTIF'}</span>
      <span class="tl-label">${escapeHtml(n.label)}</span>
    </a>`
      )
      .join('')}
  </div>
</section>`
      : '';

  const journalSection =
    tier === 1
      ? `<section class="section journal-band">
  <div class="journal-copy">
    <p class="eyebrow">Synchronisation Web ↔ Terminal Curl</p>
    <h2>Préservation collective en direct</h2>
    <p>Chaque sceau apposé depuis le navigateur ou en ligne de commande via <code>curl</code> renforce l’intégrité mondiale des souvenirs du futur.</p>
    <div class="journal-stats">
      <div><span>Visites</span><strong>${state.total_visits}</strong></div>
      <div><span>Préservations</span><strong>${state.total_preservations}</strong></div>
      <div><span>Pot communautaire</span><strong>${state.community_pot} J</strong></div>
    </div>
    <p class="small muted">Dernier événement enregistré : <em>${escapeHtml(state.last_event)}</em></p>
  </div>
  <div class="journal-cli">
    <h3>Tester depuis votre terminal</h3>
    <pre class="code-sample">curl -sL --max-time 10 http://localhost:3000/
curl -sL http://localhost:3000/invention/2006
curl -sL -X POST http://localhost:3000/invention/2006/preserver</pre>
    <a class="btn btn-secondary" href="/optimisations">Voir l’audit Mémoire &amp; EROOM →</a>
  </div>
</section>`
      : '';

  return `<section class="hero">
  <div class="hero-copy">
    <div class="hero-badges"><span class="eyebrow">Nuit de l’Info 2026</span><span class="pill-live">Archives 2006–2046</span></div>
    <h1 class="degrade-target">Le musée des réussites de l’Humanité</h1>
    <p class="lead">Traversez quatre décennies d’ingéniosité humaine : des découvertes vérifiées de <strong>2006–2026</strong> aux visions prospectives de <strong>2027–2046</strong> (signalées comme fictives). Attention : si vous vous attardez trop longtemps, les pages anciennes commencent à disparaître pixel par pixel.</p>
    <div class="cta-row">
      <a class="btn btn-primary" href="/catalogue">Explorer les ${totalCount} inventions</a>
      <a class="btn btn-secondary" href="/roulette">Tenter la Roulette IA</a>
      <a class="btn btn-ghost" href="/conservateur">Consulter le Conservateur IA</a>
    </div>
    <div class="hero-kpis">
      <div><strong>${totalCount}</strong><span>Inventions</span></div>
      <div><strong>6</strong><span>Salles thématiques</span></div>
      <div><strong>&lt; 300 Mo</strong><span>Empreinte cible</span></div>
      <div><strong>Pn+1 ≤ ⅔ Pn</strong><span>Budget EROOM</span></div>
    </div>
  </div>
  <aside class="memory-alert" aria-label="État des souvenirs du futur">
    <div class="alert-head"><h2>Mémoire du futur en déclin</h2><span class="pulse-dot" aria-hidden="true"></span></div>
    <p>Entropie globale : <strong id="hero-entropy">${state.entropy}%</strong> · <strong>${state.total_preservations}</strong> sceaux de sauvegarde.</p>
    <p class="muted small">Plus le temps s’écoule, plus l’érosion pixel par pixel gagne les bords de l’archive. Préservez des œuvres ou jouez à Casse-site pour la contenir.</p>
    <canvas id="entropy-canvas" width="260" height="84" aria-label="Visualisation dynamique des fragments de mémoire"></canvas>
    <div class="cta-row" style="margin-top:0.7rem">
      <a class="btn-chip" href="/casse-site">Restaurer via Casse-site →</a>
      <a class="btn-chip" href="/invention/2006">Préserver 2006 →</a>
    </div>
  </aside>
</section>

${timelineSection}

<section class="section">
  <div class="section-head"><h2>Les 6 salles thématiques</h2><a href="/salles">Explorer toutes les ailes →</a></div>
  <div class="rooms-grid">${roomCards}</div>
</section>

<section class="section">
  <div class="section-head"><h2>Inventions phares (2006–2046)</h2><a href="/catalogue">Catalogue &amp; filtres →</a></div>
  <div class="cards-grid">${featuredCards}</div>
</section>

<section class="section">
  <div class="section-head"><h2>Pavillon interactif &amp; Défis</h2><span class="muted">IA · Casino · TCG · Breakout · Terminal</span></div>
  <div class="features-grid">
    <a class="feature-card feat-ai" href="/conservateur"><span class="feat-tag">IA Hybride</span><h3>Conservateur IA</h3><p>Posez vos questions, comparez 2 innovations et forgez des archives fictives 2027–2046.</p></a>
    <a class="feature-card feat-casino" href="/roulette"><span class="feat-tag">All In</span><h3>Roulette des inventions</h3><p>Table de pari virtuelle : cotes exactes, potentiel IA et événements temporels dynamiques.</p></a>
    <a class="feature-card feat-tcg" href="/tcg"><span class="feat-tag">Stratégie</span><h3>Jeu de cartes TCG</h3><p>Composez votre deck de 5 cartes rares et défiez l’IA sur 3 niveaux de difficulté.</p></a>
    <a class="feature-card feat-game" href="/casse-site"><span class="feat-tag">Arcade</span><h3>Casse-site (Breakout)</h3><p>Détruisez les briques corrompues pour révéler des anecdotes et stopper l’oubli.</p></a>
    <a class="feature-card feat-tech" href="/optimisations"><span class="feat-tag">Perf &amp; CLI</span><h3>Curl · RAM · EROOM</h3><p>Sortie 80 col. UTF-8, &lt; 300 Mo garantis et poids décroissant mesuré en direct.</p></a>
  </div>
</section>

${journalSection}`;
}

export function renderCatalogPage({ inventions, rooms, filters, state, tier, entropy }) {
  const limit = tier >= 5 ? 8 : tier >= 3 ? 12 : inventions.length;
  const shown = inventions.slice(0, limit);

  if (tier >= 6) {
    return `<h1>Catalogue (${inventions.length})</h1><ul>${shown.map((i) => renderInventionCard(i, { tier: 5, entropy })).join('')}</ul>`;
  }

  const filterForm =
    tier <= 4
      ? `<form class="filter-bar" method="get" action="/catalogue">
  <label>Recherche <input type="search" name="q" value="${escapeHtml(filters.search || '')}" placeholder="CRISPR, fusion, 2035..."></label>
  <label>Année / Ère
    <select name="year">
      <option value="">Toutes (2006–2046)</option>
      <option value="real-era" ${filters.year === 'real-era' ? 'selected' : ''}>Historique (2006–2026)</option>
      <option value="future-era" ${filters.year === 'future-era' ? 'selected' : ''}>Prospectif (2027–2046)</option>
      <option value="2006" ${filters.year === '2006' ? 'selected' : ''}>2006</option>
    </select>
  </label>
  <label>Catégorie
    <select name="cat">
      <option value="">Toutes les salles</option>
      ${rooms.map((r) => `<option value="${escapeHtml(r.slug)}" ${filters.category === r.slug ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')}
    </select>
  </label>
  <label>Importance
    <select name="importance">
      <option value="">Toutes</option>
      <option value="5" ${filters.importance === '5' ? 'selected' : ''}>★★★★★ Majeure (5)</option>
      <option value="4" ${filters.importance === '4' ? 'selected' : ''}>★★★★+ Élevée (4+)</option>
      <option value="3" ${filters.importance === '3' ? 'selected' : ''}>★★★+ Notable (3+)</option>
    </select>
  </label>
  <label>Statut
    <select name="status">
      <option value="">Réel &amp; Fictif</option>
      <option value="real" ${filters.status === 'real' ? 'selected' : ''}>Réel uniquement</option>
      <option value="fictional" ${filters.status === 'fictional' ? 'selected' : ''}>Fictif uniquement</option>
    </select>
  </label>
  <button type="submit" class="btn btn-primary">Filtrer</button>
</form>`
      : '';

  const listHtml =
    tier >= 5
      ? `<ul class="compact-list">${shown.map((i) => renderInventionCard(i, { tier: 5, entropy })).join('')}</ul>`
      : `<div class="cards-grid">${shown.map((i) => renderInventionCard(i, { tier, entropy })).join('')}</div>`;

  return `<section class="page-head">
  <h1>Catalogue des inventions (2006–2046)</h1>
  <p>${inventions.length} archives trouvées · Entropie actuelle : ${state.entropy}%</p>
</section>
${filterForm}
${shown.length ? listHtml : '<p class="empty-msg">Aucune invention ne correspond à ces filtres.</p>'}`;
}

export function renderInventionDetailPage({ invention, related = [], state, tier, entropy }) {
  if (!invention) {
    return `<section class="page-head"><h1>Archive introuvable</h1><p>Cette invention n’est pas encore répertoriée.</p><a class="btn btn-primary" href="/catalogue">Retour au catalogue</a></section>`;
  }

  if (tier >= 6) {
    return `<h1>${escapeHtml(invention.name)} (${invention.year})</h1><p>${escapeHtml(invention.summary)}</p><p>Impact : ${escapeHtml(invention.impact)}</p>`;
  }

  const svgHtml = tier <= 3 ? `<div class="detail-art">${renderInventionSvg(invention)}</div>` : '';

  return `<article class="detail-sheet" data-status="${invention.status}">
  <div class="detail-top">
    ${svgHtml}
    <div>
      <div class="card-head">${renderMemoryYear(invention.year, tier, entropy)} ${statusBadge(invention.status)}</div>
      <h1 class="degrade-target">${escapeHtml(invention.name)}</h1>
      <p class="muted"><strong>Catégorie :</strong> <a href="/salles/${escapeHtml(invention.category_slug)}">${escapeHtml(invention.category_name)}</a> · <strong>Inventeur :</strong> ${escapeHtml(invention.inventor)}</p>
      <div class="stats-pills">
        <span>Importance : ${'★'.repeat(invention.importance)}</span>
        <span>ATK ${invention.power}</span>
        <span>INN ${invention.innovation}</span>
        <span>ÉCO ${invention.eco_impact}</span>
        <span>Rareté : ${escapeHtml(invention.rarity)}</span>
      </div>
    </div>
  </div>
  <div class="detail-columns">
    <section><h2>Description</h2><p>${escapeHtml(invention.description)}</p></section>
    <section><h2>Impact sur l’Humanité</h2><p>${escapeHtml(invention.impact)}</p></section>
  </div>
  <section class="preserve-box">
    <div>
      <strong>Sceaux de préservation (Web + Terminal) :</strong>
      <span id="preserve-count-${invention.id}" data-preserve-count="${invention.id}">${invention.preservation_votes}</span>
    </div>
    <div class="cta-row">
      <button type="button" class="btn btn-primary js-preserve-btn" data-id="${invention.id}">Préserver cette archive (-2,5 % entropie)</button>
      <a class="btn btn-secondary" href="/conservateur?ask=${encodeURIComponent(`Explique ${invention.name}`)}">Demander au Conservateur IA</a>
      <a class="btn btn-ghost" href="/roulette?inv=${invention.id}">Miser à la Roulette</a>
    </div>
    <p class="muted small">Via terminal : <code>curl -sL -X POST http://localhost:3000/invention/${invention.id}/preserver</code></p>
  </section>
  ${
    tier <= 3 && related.length
      ? `<section class="section"><h2>Dans la même salle</h2><div class="cards-grid">${related.slice(0, 3).map((r) => renderInventionCard(r, { tier: 3, entropy })).join('')}</div></section>`
      : ''
  }
</article>`;
}

export function renderRoomsPage({ rooms, selectedRoom, roomInventions = [], tier, entropy }) {
  if (selectedRoom) {
    if (tier >= 6) {
      return `<h1>${escapeHtml(selectedRoom.name)}</h1><ul>${roomInventions.slice(0, 5).map((i) => renderInventionCard(i, { tier: 5, entropy })).join('')}</ul>`;
    }
    return `<section class="page-head">
  <a href="/salles" class="muted">← Toutes les salles</a>
  <h1>${escapeHtml(selectedRoom.name)}</h1>
  <p class="lead">${escapeHtml(selectedRoom.subtitle)}</p>
  <p>${escapeHtml(selectedRoom.description)}</p>
</section>
<div class="cards-grid">${roomInventions.map((i) => renderInventionCard(i, { tier: Math.min(tier, 3), entropy })).join('')}</div>`;
  }

  return `<section class="page-head">
  <h1>Les 6 salles thématiques</h1>
  <p>Explorez les réussites humaines classées par grand domaine scientifique et technologique.</p>
</section>
<div class="rooms-grid">${rooms
    .map((r) => {
      const vis = getCategoryVisual(r.slug);
      return `<a class="room-tile room-tile-lg" href="/salles/${escapeHtml(r.slug)}" style="--accent:${vis.accent}">
  <span class="glyph">${vis.glyph}</span>
  <h2>${escapeHtml(r.name)}</h2>
  <p><strong>${escapeHtml(r.subtitle)}</strong></p>
  ${tier <= 3 ? `<p class="muted">${escapeHtml(r.description)}</p>` : ''}
</a>`;
    })
    .join('')}</div>`;
}

export function renderCuratorPage({ inventions, rooms, prefillQuestion = '', tier }) {
  if (tier >= 5) {
    return `<section id="curator-app" data-view="curator" data-lazy-boot="/api/boot/curator"><h1>Conservateur IA</h1><div id="curator-mount"><p>Console IA prête.</p></div></section>`;
  }

  const options = inventions
    .map((i) => `<option value="${i.id}">${escapeHtml(i.year)} — ${escapeHtml(i.name)} (${i.status === 'real' ? 'Réel' : 'Fictif'})</option>`)
    .join('');

  return `<section class="page-head">
  <h1>Le Conservateur IA du musée</h1>
  <p>Assistant curatorial intelligent : questions, vulgarisation, recommandations, comparateur d’innovations et forge d’archives prospectives (2027–2046).</p>
</section>
<div class="curator-grid" id="curator-app">
  <section class="panel">
    <h2>Dialoguer avec le Conservateur</h2>
    <form id="curator-ask-form" class="stack">
      <label>Votre question
        <input type="text" id="curator-question" maxlength="400" value="${escapeHtml(prefillQuestion)}" placeholder="Ex. Comment fonctionne CRISPR-Cas9 ? Recommande une salle...">
      </label>
      <div class="row-inline">
        <label>Niveau
          <select id="curator-level">
            <option value="tout-public">Tout public</option>
            <option value="technique">Technique</option>
          </select>
        </label>
        <button type="submit" class="btn btn-primary">Interroger l’IA</button>
      </div>
    </form>
    <div class="quick-pills">
      <button type="button" class="btn-chip js-curator-preset" data-q="Explique les cellules iPS de 2006">Cellules iPS 2006</button>
      <button type="button" class="btn-chip js-curator-preset" data-q="Recommande une salle sur l’énergie propre">Recommandation énergie</button>
      <button type="button" class="btn-chip js-curator-preset" data-q="Pourquoi les souvenirs disparaissent ?">Disparition des souvenirs</button>
    </div>
    <div id="curator-chat-log" class="chat-log" aria-live="polite"></div>
  </section>

  <section class="panel">
    <h2>Comparateur d’innovations</h2>
    <form id="curator-compare-form" class="stack">
      <label>Invention A <select id="compare-a">${options}</select></label>
      <label>Invention B <select id="compare-b">${inventions.map((i, idx) => `<option value="${i.id}" ${idx === 10 ? 'selected' : ''}>${escapeHtml(i.year)} — ${escapeHtml(i.name)}</option>`).join('')}</select></label>
      <button type="submit" class="btn btn-secondary">Comparer</button>
    </form>
    <div id="curator-compare-result" class="result-box" aria-live="polite"></div>
  </section>

  <section class="panel">
    <h2>Forger une invention prospective (2027–2046)</h2>
    <p class="muted">Chaque création IA est clairement étiquetée <strong>FICTIF / PROSPECTIF</strong> et ajoutée en direct au catalogue Web &amp; Terminal.</p>
    <form id="curator-generate-form" class="stack">
      <label>Salle thématique
        <select id="gen-category">${rooms.map((r) => `<option value="${escapeHtml(r.slug)}">${escapeHtml(r.name)}</option>`).join('')}</select>
      </label>
      <label>Année cible (2027–2046)
        <input type="number" id="gen-year" min="2027" max="2046" value="2039">
      </label>
      <button type="submit" class="btn btn-primary">Générer et exposer</button>
    </form>
    <div id="curator-generate-result" class="result-box" aria-live="polite"></div>
  </section>
</div>`;
}

function renderRouletteStats(stats) {
  if (!stats || stats.spins === 0) {
    return '<p class="muted small" id="roulette-stats">Aucun tour joué pour l’instant : vos statistiques apparaîtront ici.</p>';
  }
  const net = stats.net >= 0 ? `+${stats.net}` : String(stats.net);
  const streak = stats.streak && stats.streak.length >= 2
    ? `<span>Série : ${stats.streak.length} ${stats.streak.type === 'win' ? 'victoires' : 'tirages perdus'}</span>`
    : '';
  return `<div class="stats-pills roulette-stats" id="roulette-stats">
    <span>${stats.spins} tours</span><span>${stats.winRatePct} % gagnés</span>
    <span class="${stats.net >= 0 ? 'pos' : 'neg'}">Bilan ${net} J</span><span>Record +${stats.bestWin} J</span>${streak}
  </div>`;
}

export function renderRoulettePage({ wheel, betModes, rtpPct = 95, rooms, player, history, stats, preselectInvId = '', tier }) {
  if (tier >= 5) {
    return `<section id="roulette-app" data-lazy-boot="/api/boot/roulette"><h1>Roulette des inventions</h1><div id="roulette-mount"><p>Initialisation…</p></div></section>`;
  }

  const boot = safeJsonAttr({
    tokens: player.tokens,
    wheel,
    betModes,
    rtpPct,
    rooms: rooms.map((r) => ({ slug: r.slug, name: r.name, accent_color: r.accent_color })),
    preselectInvId: preselectInvId || String(wheel[0]?.id || 1)
  });

  const modeCards = betModes
    .map(
      (m, idx) =>
        `<button type="button" class="mode-card js-bet-mode${idx === 0 ? ' is-active' : ''}" data-mode="${m.mode}"><strong>${escapeHtml(m.label)}</strong><span>${escapeHtml(m.odds)}</span><small>${escapeHtml(m.chance)}</small></button>`
    )
    .join('');
  const modeOptions = betModes
    .map((m) => `<option value="${m.mode}">${escapeHtml(m.label)} (${escapeHtml(m.odds)})</option>`)
    .join('');

  return `<section class="page-head casino-banner">
  <div>
    <p class="eyebrow">Salon Grand Siècle × Casino Quantique · Aucun argent réel</p>
    <h1>Roulette des inventions — Défi All In</h1>
    <p>Misez vos jetons virtuels sur les innovations de la roue. Les ${wheel.length} cases affichées sont exactement celles du tirage : probabilités réelles, cotes transparentes (redistribution ${rtpPct} %).</p>
  </div>
  <div class="casino-wallet">
    <span class="muted small">Votre banque virtuelle</span>
    <strong id="roulette-balance">${player.tokens} J</strong>
    <button type="button" id="btn-grant" class="btn-chip">Bourse +250 J</button>
  </div>
</section>
<div id="roulette-app" class="roulette-grid casino-table" data-boot="${boot}">
  <section class="panel wheel-panel casino-stage">
    <div class="wheel-bezel">
      <div class="wheel-pointer" aria-hidden="true">▼</div>
      <div class="wheel-wrap">
        <svg id="roulette-wheel" viewBox="0 0 280 280" width="280" height="280" role="img" aria-label="Roue des ${wheel.length} inventions du musée"></svg>
      </div>
    </div>
    <div id="roulette-result" class="result-box casino-marquee" aria-live="polite">Choisissez une cible sur le tapis : les cases concernées s’illuminent sur la roue.</div>
    <ul id="wheel-legend" class="wheel-legend" aria-label="Légende des salles"></ul>
    <p class="small muted">Astuce casino : un tirage porte-bonheur <code>777</code> ajoute +350 J à toute victoire.</p>
  </section>

  <section class="panel bet-felt">
    <h2>Tapis de mise des archives</h2>
    <form id="roulette-form" class="stack">
      <div class="bet-mode-cards" role="group" aria-label="Modes de pari">${modeCards}</div>
      <label class="sr-hidden-label">Type de pari
        <select id="bet-type">${modeOptions}</select>
      </label>
      <label id="bet-target-wrap">Cible de votre pari
        <select id="bet-target"></select>
      </label>
      <div class="stake-zone">
        <label>Jetons engagés
          <input type="number" id="bet-amount" min="5" max="5000" step="5" value="50">
        </label>
        <div class="casino-chips" aria-label="Jetons rapides">
          <button type="button" class="chip chip-blue js-stake" data-stake="10">10</button>
          <button type="button" class="chip chip-emerald js-stake" data-stake="25">25</button>
          <button type="button" class="chip chip-amber js-stake" data-stake="50">50</button>
          <button type="button" class="chip chip-violet js-stake" data-stake="100">100</button>
          <button type="button" class="chip chip-gold js-stake" data-stake="250">250</button>
          <button type="button" class="chip chip-allin js-stake-allin">ALL IN</button>
        </div>
      </div>
      <div class="cta-row">
        <button type="button" id="btn-ai-odds" class="btn btn-secondary">Analyse Conservateur IA</button>
        <button type="submit" id="btn-spin" class="btn btn-gold">Lancer la roulette !</button>
      </div>
    </form>
    <aside id="roulette-ai-box" class="ai-box" aria-live="polite">
      <h3>Évaluation du Conservateur IA</h3>
      <p class="muted">L’analyse se met à jour dès que vous changez de cible ou de mise.</p>
    </aside>
  </section>

  <section class="panel history-panel">
    <h2>Vos statistiques</h2>
    ${renderRouletteStats(stats)}
    <h2>Tableau des tirages (Web &amp; Curl)</h2>
    <ul id="roulette-history" class="history-list">
      ${history.map((h) => `<li class="${h.won ? 'hist-win' : 'hist-miss'}"><span class="hist-src">${escapeHtml(h.source)}</span> <span>${h.won ? '★' : '·'} ${escapeHtml(h.target_label)}</span> <strong>${h.payout - h.bet_amount >= 0 ? '+' : ''}${h.payout - h.bet_amount} J</strong></li>`).join('')}
    </ul>
  </section>
</div>`;
}

export function renderTcgPage({ boot, tier }) {
  if (tier >= 5) {
    return `<section id="tcg-app" data-lazy-boot="/api/boot/tcg"><h1>Jeu de cartes TCG</h1><div id="tcg-mount"><p>Initialisation…</p></div></section>`;
  }

  return `<section class="page-head">
  <h1>Archives TCG — Duel d’Inventions</h1>
  <p>Composez votre deck de 5 archives et affrontez le Conservateur IA en <strong>5 manches</strong> (premier à 3 manches gagnées).
  Chaque carte ne sert qu’une fois par match. Le critère de la manche (ATK, INN ou ÉCO) et celui de la suivante sont révélés à l’avance :
  planifiez ! Une carte de la salle de l’arène gagne <strong>+10</strong>, et vous disposez d’un <strong>Atout</strong> par match pour imposer le critère d’une manche.</p>
</section>
<div id="tcg-app" data-boot="${safeJsonAttr(boot)}"><noscript><p>Le duel TCG nécessite JavaScript.</p></noscript></div>`;
}

export function renderBreakoutPage({ inventions, scores, state, tier }) {
  if (tier >= 5) {
    return `<section id="breakout-app" data-lazy-boot="/api/boot/breakout"><h1>Défi Casse-site</h1><div id="breakout-mount"><p>Initialisation…</p></div></section>`;
  }

  const boot = safeJsonAttr({
    entropy: state.entropy,
    trivia: inventions.slice(0, 12).map((i) => ({ id: i.id, year: i.year, name: i.name, summary: i.summary })),
    scores
  });

  return `<section class="page-head">
  <h1>Défi Casse-site — Restauration des archives</h1>
  <p>Brisez les briques de données corrompues pour révéler des inventions cachées, gagner des jetons et faire reculer l’entropie du musée.</p>
</section>
<div id="breakout-app" class="breakout-layout" data-boot="${boot}">
  <section class="panel game-panel">
    <div class="game-bar">
      <span>Score : <strong id="brk-score">0</strong></span>
      <span>Niveau : <strong id="brk-level">1</strong></span>
      <span>Vies : <strong id="brk-lives">3</strong></span>
      <span>Combo : <strong id="brk-combo">x1</strong></span>
      <label>Difficulté
        <select id="brk-difficulty">
          <option value="1">Archiviste</option>
          <option value="2">Conservateur</option>
          <option value="3">Quantique</option>
        </select>
      </label>
      <button type="button" id="btn-brk-start" class="btn btn-primary">Jouer / Pause</button>
    </div>
    <div class="breakout-canvas-wrap">
      <canvas id="breakout-canvas" width="640" height="400" tabindex="0" aria-label="Jeu Casse-site : déplacez la raquette avec les flèches gauche/droite, A/D, la souris ou le doigt"></canvas>
      <div id="brk-power-status" class="breakout-power-status" aria-live="polite">Bonus disponibles : élargir, ralenti, bouclier, vie, multi-boule</div>
    </div>
    <p class="muted small">Contrôles : Flèches <code>← →</code> ou <code>le curseur</code> · <code>Clic</code> pour lancer  / Tactile.</p>
    <div id="brk-discovery" class="result-box" aria-live="polite">Cassez une brique dorée ou stabilisatrice pour révéler une archive !</div>
  </section>

  <aside class="panel">
    <h2>Enregistrer le score</h2>
    <form id="brk-score-form" class="stack">
      <label>Pseudonyme <input type="text" id="brk-player-name" maxlength="24" value="Visiteur"></label>
      <button type="submit" class="btn btn-secondary">Sauvegarder &amp; Convertir en jetons</button>
    </form>
    <h3>Meilleurs scores</h3>
    <ol id="brk-leaderboard" class="history-list">
      ${scores.map((s) => `<li><strong>${escapeHtml(s.player_name)}</strong> — ${s.score} pts (niv. ${s.level})</li>`).join('')}
    </ol>
  </aside>
</div>`;
}

export function renderOptimizationsPage({ state, memUsage, eroomMeta, tier }) {
  const rssMb = (memUsage.rss / (1024 * 1024)).toFixed(1);
  const heapMb = (memUsage.heapUsed / (1024 * 1024)).toFixed(1);
  const historyRows = (eroomMeta.history || [])
    .map(
      (h) =>
        `<tr><td>Étape ${h.step}</td><td><code>${escapeHtml(h.path)}</code></td><td>Tier ${h.tier}</td><td>${h.bytes} o</td><td>${h.ratio}%</td></tr>`
    )
    .join('');

  if (tier >= 6) {
    return `<h1>Audit Mémoire &amp; EROOM</h1><p>RSS serveur : ${rssMb} Mo · Étape EROOM : ${eroomMeta.step}</p>`;
  }

  return `<section class="page-head">
  <h1>Optimisations — Prends tes ailes ! &amp; EROOM</h1>
  <p>Mesures en direct de la consommation mémoire (&lt; 300 Mo), de la décroissance progressive du poids des pages (P<sub>n+1</sub> ≤ ⅔ P<sub>n</sub>) et de la sortie terminal Curl.</p>
</section>
<div class="opt-grid">
  <section class="panel">
    <h2>Défi Prends tes ailes ! (&lt; 300 Mo RAM)</h2>
    <ul>
      <li><strong>Client Web RAM (Heap JS mesuré)</strong> : <span id="opt-client-ram">Mesure navigateur en cours…</span></li>
      <li><strong>Nœuds DOM actuels</strong> : <span id="opt-dom-nodes">…</span></li>
      <li><strong>Processus serveur Node.js</strong> : RSS ${rssMb} Mo · Heap ${heapMb} Mo</li>
    </ul>
    <h3>Techniques appliquées &amp; évaluées</h3>
    <ul>
      <li>Zéro framework SPA lourd : HTML SSR + ES Modules natifs (~10 Ko compressés).</li>
      <li>Illustrations vectorielles SVG paramétriques (&lt; 700 octets/œuvre) au lieu de bitmaps décompressés en RAM.</li>
      <li>Cycle de vie strict PJAX : annulation des boucles <code>requestAnimationFrame</code>, <code>AbortController</code> sur les écouteurs et libération des buffers Canvas à chaque sortie de vue.</li>
      <li>Historiques DOM et caches serveur bornés (zéro fuite mémoire).</li>
    </ul>
  </section>

  <section class="panel">
    <h2>Défi EROOM (P<sub>n+1</sub> ≤ ⅔ P<sub>n</sub>)</h2>
    <p>Seuil minimal : <strong>480 octets</strong> (fragment PJAX) · <strong>1 200 octets</strong> (document autonome).</p>
    <p>Étape actuelle : <strong>${eroomMeta.step}</strong> · Total session : <strong id="opt-eroom-total">${eroomMeta.totalBytesBefore}</strong> octets.</p>
    <table class="data-table">
      <thead><tr><th>Étape</th><th>Route</th><th>Palier</th><th>Poids réseau</th><th>Ratio P<sub>n</sub>/P<sub>n-1</sub></th></tr></thead>
      <tbody id="opt-eroom-history">${historyRows || '<tr><td colspan="5">Naviguez vers une autre page pour tracer la courbe EROOM.</td></tr>'}</tbody>
    </table>
    <div class="cta-row"><button type="button" id="btn-eroom-reset" class="btn btn-secondary">Réinitialiser la session EROOM</button></div>
  </section>

  <section class="panel">
    <h2>Défi Curl-moi ça (80 col. UTF-8)</h2>
    <p>État partagé Web ↔ Terminal : Entropie <strong>${state.entropy}%</strong> · Préservations <strong>${state.total_preservations}</strong>.</p>
    <pre class="code-sample">curl -sL --max-time 10 http://localhost:3000/
curl -sL http://localhost:3000/inventions
curl -sL http://localhost:3000/invention/2006
curl -sL -X POST http://localhost:3000/invention/2006/preserver</pre>
  </section>
</div>`;
}
