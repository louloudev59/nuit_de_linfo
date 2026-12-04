import { config } from '../../config.js';
import { escapeHtml, safeJsonAttr } from '../../utils/security.js';

export const ASSET_VERSION = 'v1.1.0';

export function renderWebDocument({
  title,
  viewName,
  contentHtml,
  state,
  player,
  eroomMeta,
  tier = 1,
  isFragment = false
}) {
  const safeTitle = escapeHtml(title);
  const entropy = Number(state?.entropy ?? 14).toFixed(1);
  const hudPayload = safeJsonAttr({
    entropy: Number(entropy),
    visits: state?.total_visits ?? 1,
    preservations: state?.total_preservations ?? 0,
    pot: state?.community_pot ?? 2500,
    lastEvent: state?.last_event ?? '',
    tokens: player?.tokens ?? 1000,
    step: eroomMeta.step,
    tier,
    minDoc: config.eroom.minDocumentBytes,
    minFrag: config.eroom.minFragmentBytes
  });

  if (isFragment) {
    return `<main id="main" tabindex="-1" data-view="${escapeHtml(viewName)}" data-title="${safeTitle}" data-hud="${hudPayload}">${contentHtml}</main>`;
  }

  const navLinks =
    tier <= 3
      ? `<a href="/">Accueil</a><a href="/catalogue">Catalogue</a><a href="/salles">Salles</a><a href="/conservateur">Conservateur IA</a><a href="/roulette">Roulette</a><a href="/tcg">TCG</a><a href="/casse-site">Casse-site</a><a href="/optimisations">Optimisations</a>`
      : `<a href="/">Accueil</a><a href="/catalogue">Catalogue</a><a href="/salles">Salles</a><a href="/conservateur">IA</a><a href="/roulette">Roulette</a><a href="/tcg">TCG</a><a href="/casse-site">Casse-site</a>`;

  const hudHtml =
    tier <= 4
      ? `<section class="hud-bar" aria-label="Télémétrie du musée">
  <div class="hud-item"><span>Entropie</span><strong id="hud-entropy">${entropy}%</strong><div class="meter" aria-hidden="true"><span id="hud-entropy-bar" style="width:${Math.min(100, Number(entropy))}%"></span></div></div>
  <div class="hud-item"><span>Ancienneté</span><strong id="hud-erosion">0%</strong></div>
  <div class="hud-item"><span>Jetons</span><strong id="hud-tokens">${player?.tokens ?? 1000}</strong></div>
  <div class="hud-item"><span>EROOM (P<sub id="hud-step">${eroomMeta.step}</sub>)</span><strong id="hud-bytes">…</strong><small id="hud-target">cible ≤ …</small></div>
  <div class="hud-item"><span>Session</span><strong id="hud-total">…</strong></div>
  <div class="hud-item"><span>RAM (&lt;300 Mo)</span><strong id="hud-ram">…</strong></div>
  <div class="hud-actions">
    <button type="button" id="btn-stable-mode" class="btn-chip" aria-pressed="false">Archive stable</button>
    <button type="button" id="btn-restore-mem" class="btn-chip" title="Restaurer les souvenirs et effacer l’érosion pixel">Stabiliser</button>
    <button type="button" id="btn-sync-state" class="btn-chip" title="Synchroniser avec le terminal curl">Sync</button>
  </div>
</section>`
      : '';

  const footerHtml =
    tier <= 2
      ? `<footer class="site-footer">
  <div class="footer-inner">
    <div><strong>Le musée des réussites de l’Humanité</strong> (2006–2046) — <span id="hud-last-event">${escapeHtml(state?.last_event || '')}</span></div>
    <div class="footer-meta">Terminal : <code>curl -sL --max-time 10 http://localhost:${config.port}/invention/2006</code> · <a href="/optimisations">Audit Mémoire &amp; EROOM</a></div>
  </div>
</footer>`
      : '';

  if (tier >= 6) {
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><link rel="stylesheet" href="/assets/museum.css?v=${ASSET_VERSION}"><script type="module" src="/assets/museum.js?v=${ASSET_VERSION}" defer></script></head><body data-entropy="${entropy}"><nav class="mini-nav" aria-label="Navigation">${navLinks}</nav><main id="main" tabindex="-1" data-view="${escapeHtml(viewName)}" data-hud="${hudPayload}">${contentHtml}</main></body></html>`;
  }

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Le musée des réussites de l'Humanité (2006-2046) : archives, IA, Roulette, TCG, Casse-site et terminal curl.">
<title>${safeTitle} — Musée des réussites de l’Humanité</title>
<link rel="stylesheet" href="/assets/museum.css?v=${ASSET_VERSION}">
<script type="module" src="/assets/museum.js?v=${ASSET_VERSION}" defer></script>
</head>
<body data-entropy="${entropy}" data-tier="${tier}">
<a class="skip-link" href="#main">Aller directement au contenu</a>
<canvas id="pixel-erosion-canvas" width="320" height="180" aria-hidden="true"></canvas>
<button type="button" id="btn-erosion-toggle" class="btn-chip erosion-toggle" aria-pressed="false" aria-label="Mettre en pause la dégradation pixel par pixel">Pause érosion</button>
<header class="site-header">
  <div class="header-top">
    <a class="brand" href="/">◈ Musée 2006–2046</a>
    <nav class="main-nav" aria-label="Navigation principale">${navLinks}</nav>
  </div>
  ${hudHtml}
</header>
<main id="main" tabindex="-1" data-view="${escapeHtml(viewName)}" data-title="${safeTitle}" data-hud="${hudPayload}">
${contentHtml}
</main>
${footerHtml}
</body>
</html>`;
}
