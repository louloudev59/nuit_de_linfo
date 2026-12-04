import { renderAsciiArt } from '../../utils/svgIllustrations.js';

const ANSI_RE = /\x1b\[[0-9;]*m/g;

export function stripAnsi(str) {
  return String(str || '').replace(ANSI_RE, '');
}

export function visibleLen(str) {
  return [...stripAnsi(str)].length;
}

function makePalette(noColor) {
  const wrap = (code) => (txt) => (noColor ? String(txt) : `\x1b[${code}m${txt}\x1b[0m`);
  return {
    bold: wrap('1'),
    dim: wrap('2'),
    cyan: wrap('36'),
    blue: wrap('34'),
    green: wrap('32'),
    yellow: wrap('33'),
    magenta: wrap('35'),
    red: wrap('31'),
    white: wrap('97')
  };
}

export function truncateVisible(str, maxWidth) {
  const s = String(str || '');
  if (visibleLen(s) <= maxWidth) return s;

  const plain = stripAnsi(s);
  const chars = [...plain];
  if (maxWidth <= 1) return chars.slice(0, Math.max(0, maxWidth)).join('');
  return `${chars.slice(0, maxWidth - 1).join('')}…`;
}

export function padVisible(str, width) {
  const clipped = truncateVisible(str, width);
  const diff = Math.max(0, width - visibleLen(clipped));
  return clipped + ' '.repeat(diff);
}

export function wrapLines(text, maxWidth = 76) {
  const raw = String(text || '').replace(/\r?\n/g, ' ').trim();
  if (!raw) return [''];
  const words = raw.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const wordChars = [...word];
    if (wordChars.length > maxWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < wordChars.length; i += maxWidth) {
        lines.push(wordChars.slice(i, i + maxWidth).join(''));
      }
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if ([...candidate].length <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function makeBar(percent, width = 18) {
  const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
  const filled = Math.round((clamped / 100) * width);
  return `[${'█'.repeat(filled)}${'░'.repeat(width - filled)}] ${clamped.toFixed(1)}%`;
}

function buildBox(title, bodyLines, c) {
  const INNER = 76;
  const cleanTitle = truncateVisible(title, 70);
  const titleText = cleanTitle ? ` ${cleanTitle} ` : '';
  const topDashes = Math.max(0, 78 - visibleLen(titleText));
  const top = c.cyan(`┌─${c.bold(titleText)}${'─'.repeat(topDashes - 1)}┐`);
  const bottom = c.cyan(`└${'─'.repeat(78)}┘`);

  const rows = bodyLines.map((line) => `${c.cyan('│')} ${padVisible(line, INNER)} ${c.cyan('│')}`);
  return [top, ...rows, bottom].join('\n');
}

function renderHeader(c, state) {
  const title = c.bold(c.cyan('LE MUSÉE DES RÉUSSITES DE L’HUMANITÉ (2006–2046)'));
  const entropyBar = makeBar(state.entropy, 14);
  const statusLine = `Entropie: ${c.yellow(entropyBar)} | Préservations: ${c.green(state.total_preservations)} | Pot: ${c.magenta(state.community_pot + ' J')}`;
  const eventLines = wrapLines(`Dernier événement: ${state.last_event}`, 76).map((l) => c.dim(l));
  return buildBox('MUSÉE NUMÉRIQUE • TERMINAL UTF-8 (80 COL)', [title, statusLine, ...eventLines], c);
}

function renderFooterNav(c, host) {
  const base = host ? `http://${host}` : 'https://votre-site';
  const commands = [
    ['Accueil', `curl -sL ${base}/`],
    ['Catalogue', `curl -sL ${base}/inventions (?era=real|fictional&cat=...)`],
    ['Fiche 2006', `curl -sL ${base}/invention/2006`],
    ['Salles', `curl -sL ${base}/salles`],
    ['Préserver', `curl -sL -X POST ${base}/invention/2006/preserver`],
    ['Générer IA', `curl -sL -X POST ${base}/conservateur/generer`],
    ['Miser', `curl -sL -X POST -d "invention=2006&mise=50" ${base}/roulette/miser`],
    ['Restaurer', `curl -sL -X POST ${base}/memoire/restaurer`]
  ];
  const commandLines = commands.flatMap(([label, command]) => {
    const words = command.match(/"[^"]*"|'[^']*'|\S+/g) || [];
    const lines = [];
    let line = '';

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (visibleLen(candidate) <= 75) {
        line = candidate;
      } else {
        lines.push(`${line} \\`);
        line = `  ${word}`;
      }
    }

    return [`# ${label}`, ...lines, line];
  });

  return buildBox(
    'COMMANDES CURL & INTERACTIONS PARTAGÉES WEB <-> TERMINAL',
    [],
    c
  ) + `\n${commandLines.join('\n')}`;
}

export function renderCliHome({ state, rooms, featured, totalInventions, host, noColor = false }) {
  const c = makePalette(noColor);
  const intro = wrapLines(
    'Bienvenue dans les archives temporelles 2006-2046. Tandis que les souvenirs du futur s’estompent progressivement, chaque visite et chaque vote contribue à préserver le patrimoine scientifique et technologique humain.',
    76
  );

  const statsLines = [
    ...intro,
    '',
    `Archives indexées : ${c.bold(totalInventions)} inventions (Réelles 2006–2026 & Fictives 2027–2046)`,
    `Visites cumulées  : ${c.bold(state.total_visits)}   |   Mode terminal strict : 0 octet HTML`
  ];

  const roomLines = rooms.map(
    (r, idx) => `${c.bold(`${idx + 1}.`)} ${padVisible(r.name, 42)} ${c.dim(`/salles/${r.slug}`)}`
  );

  const featuredLines = featured.slice(0, 5).map((inv) => {
    const tag = inv.status === 'real' ? c.green('[RÉEL]') : c.magenta('[FICTIF]');
    return `${c.yellow(String(inv.year))} ${tag} ${padVisible(inv.name, 30)} (${inv.preservation_votes}v) -> /invention/${inv.year}`;
  });

  return [
    renderHeader(c, state),
    buildBox('EXPOSITION PERMANENTE 2006–2046', statsLines, c),
    buildBox('LES 6 SALLES THÉMATIQUES', roomLines, c),
    buildBox('PIÈCES PHARES DU MOMENT', featuredLines, c),
    renderFooterNav(c, host)
  ].join('\n');
}

export function renderCliCatalog({ inventions, filters = {}, state, host, noColor = false }) {
  const c = makePalette(noColor);
  const filterInfo = `Filtres actifs -> ère: ${filters.era || 'toutes'} | cat: ${filters.category || 'toutes'} | total: ${inventions.length}`;
  const rows = [c.dim(filterInfo), ''];

  if (inventions.length === 0) {
    rows.push('Aucune invention ne correspond à ces critères.');
  } else {
    rows.push(c.bold('ANNÉE  STATUT    INVENTION                        SCEAUX  ROUTE'));
    rows.push('─'.repeat(76));
    for (const inv of inventions.slice(0, 20)) {
      const st = inv.status === 'real' ? c.green('RÉEL  ') : c.magenta('FICTIF');
      const name = padVisible(inv.name, 32);
      const votes = padVisible(String(inv.preservation_votes), 6);
      rows.push(`${c.yellow(String(inv.year))}   ${st}    ${name} ${votes}  /invention/${inv.id}`);
    }
    if (inventions.length > 20) {
      rows.push(c.dim(`... +${inventions.length - 20} autres fiches (filtrez via ?cat=... ou ?era=real|fictional)`));
    }
  }

  return [
    renderHeader(c, state),
    buildBox('CATALOGUE DES INVENTIONS (2006–2046)', rows, c),
    renderFooterNav(c, host)
  ].join('\n');
}

export function renderCliInvention({ invention, state, host, noColor = false, actionBanner = '' }) {
  const c = makePalette(noColor);
  if (!invention) {
    return [
      renderHeader(c, state),
      buildBox('ARCHIVE INTROUVABLE', ['Aucune invention trouvée pour cet identifiant ou cette année.'], c),
      renderFooterNav(c, host)
    ].join('\n');
  }

  const art = renderAsciiArt(invention);
  const statusBadge =
    invention.status === 'real'
      ? c.green('RÉEL (2006–2026)')
      : c.magenta('FICTIF / PROSPECTIF (2027–2046)');

  const lines = [];
  if (actionBanner) {
    lines.push(c.bold(c.green(`★ ${actionBanner}`)));
    lines.push('');
  }
  lines.push(`${c.bold(invention.name)} — ${c.yellow(String(invention.year))} (${statusBadge})`);
  lines.push(`Salle      : ${invention.category_name}`);
  lines.push(`Inventeur  : ${truncateVisible(invention.inventor, 62)}`);
  lines.push(`Importance : ${'★'.repeat(invention.importance)}${'☆'.repeat(5 - invention.importance)} | Sceaux préservation : ${c.green(invention.preservation_votes)}`);
  lines.push(`Stats TCG  : ATK ${invention.power} | INN ${invention.innovation} | ÉCO ${invention.eco_impact} | Rareté: ${invention.rarity}`);
  lines.push('');
  for (const artLine of art) {
    lines.push(c.cyan(`   ${artLine}`));
  }
  lines.push('');
  lines.push(c.bold('Description :'));
  lines.push(...wrapLines(invention.description, 76));
  lines.push('');
  lines.push(c.bold('Impact sur l’Humanité :'));
  lines.push(...wrapLines(invention.impact, 76));
  lines.push('');
  lines.push(
    c.yellow(`Action directe : curl -sL -X POST http://${host || 'localhost:3000'}/invention/${invention.id}/preserver`)
  );

  return [
    renderHeader(c, state),
    buildBox(`FICHE D'ARCHIVE #${invention.id}`, lines, c),
    renderFooterNav(c, host)
  ].join('\n');
}

export function renderCliRooms({ rooms, selectedRoom, roomInventions = [], state, host, noColor = false }) {
  const c = makePalette(noColor);

  if (selectedRoom) {
    const lines = [
      c.bold(selectedRoom.name),
      c.dim(selectedRoom.subtitle),
      '',
      ...wrapLines(selectedRoom.description, 76),
      '',
      c.bold('Œuvres exposées dans cette salle :')
    ];
    for (const inv of roomInventions) {
      const tag = inv.status === 'real' ? c.green('[RÉEL]') : c.magenta('[FICTIF]');
      lines.push(` • ${c.yellow(String(inv.year))} ${tag} ${inv.name} -> /invention/${inv.id}`);
    }
    return [renderHeader(c, state), buildBox('SALLE THÉMATIQUE', lines, c), renderFooterNav(c, host)].join('\n');
  }

  const lines = [];
  for (const r of rooms) {
    lines.push(`${c.bold(c.cyan(r.name))} -> /salles/${r.slug}`);
    lines.push(...wrapLines(r.subtitle, 74).map((l) => `  ${c.dim(l)}`));
  }

  return [renderHeader(c, state), buildBox('SALLES THÉMATIQUES DU MUSÉE', lines, c), renderFooterNav(c, host)].join('\n');
}

export function renderCliRoulette({ state, history = [], lastResult = null, wheel = [], stats = null, host, noColor = false }) {
  const c = makePalette(noColor);
  const lines = [];
  const base = `http://${host || 'localhost:3000'}`;

  if (lastResult) {
    if (lastResult.ok) {
      const outcome = lastResult.won ? c.green('VICTOIRE !') : c.yellow('ARCHIVES MOUVANTES');
      lines.push(`${outcome} Roue : ${truncateVisible(lastResult.landedInvention.name, 44)} (${lastResult.landedInvention.year})`);
      lines.push(`Pari : ${truncateVisible(lastResult.targetLabel || '', 40)} (${lastResult.analysis.probabilityPct} %, ×${lastResult.analysis.effectiveMultiplier})`);
      const delta = lastResult.netDelta >= 0 ? c.green(`+${lastResult.netDelta}`) : c.red(String(lastResult.netDelta));
      lines.push(`Mise: ${lastResult.betAmount} J | Gain: ${lastResult.payout} J | Net: ${delta} J | Solde: ${lastResult.newTokens} J`);
      if (lastResult.isJackpot777) lines.push(c.magenta('*** JACKPOT 777 MÉMORIEL : +350 J ***'));
      if (lastResult.unlockedCard) lines.push(c.cyan(`Carte TCG débloquée : ${truncateVisible(lastResult.unlockedCard.name, 50)}`));
      lines.push(...wrapLines(`Événement IA: ${lastResult.analysis.activeEvent.name} — ${lastResult.analysis.advice}`, 76));
      lines.push('');
    } else {
      lines.push(...wrapLines(`Erreur : ${lastResult.error}`, 76).map((l) => c.red(l)));
      lines.push('');
    }
  }

  if (wheel.length) {
    lines.push(`Roue (${wheel.length} cases, tirage équitable) :`);
    const cells = wheel.map((i) => `${i.year}${i.status === 'real' ? 'R' : 'F'}`);
    lines.push(`  ${cells.join(' ')}`);
    const invOdds = String(Math.floor(0.95 * wheel.length * 10 + 1e-9) / 10).replace('.', ',');
    lines.push(c.dim(`  R = réel, F = fictif · Cote invention ×${invOdds} · RTP 95 %`));
  }
  if (stats && stats.spins > 0) {
    const net = stats.net >= 0 ? c.green(`+${stats.net}`) : c.red(String(stats.net));
    lines.push(`Vos stats : ${stats.spins} tour${stats.spins > 1 ? 's' : ''} · ${stats.winRatePct} % gagnés · bilan ${net} J`);
  }
  lines.push(`Pot communautaire du musée : ${c.magenta(`${state.community_pot} jetons`)}`);
  lines.push('Derniers tirages (Web + Terminal) :');
  if (history.length === 0) {
    lines.push(c.dim('  Aucun tirage enregistré pour le moment.'));
  } else {
    for (const h of history.slice(0, 6)) {
      const flag = h.won ? c.green('WIN ') : c.dim('MISS');
      lines.push(`  [${h.source.toUpperCase()}] ${flag} ${padVisible(truncateVisible(h.target_label, 34), 34)} mise:${h.bet_amount} gain:${h.payout}`);
    }
  }
  lines.push('');
  const example = wheel[0]?.year || 2006;
  lines.push(c.yellow('Jouer (mise max 500 J) :'));
  lines.push(c.yellow(`  curl -sL -X POST -d "invention=${example}&mise=50" \\`));
  lines.push(c.yellow(`       ${base}/roulette/miser`));
  lines.push(c.dim('  Autres paris : salle=<slug>, ere=reel|fictif, rarete=Légendaire'));

  return [renderHeader(c, state), buildBox('ROULETTE DES INVENTIONS (JETONS VIRTUELS)', lines, c), renderFooterNav(c, host)].join('\n');
}

export function renderCliOptimizations({ state, memUsage, host, noColor = false }) {
  const c = makePalette(noColor);
  const rssMb = (memUsage.rss / (1024 * 1024)).toFixed(1);
  const heapMb = (memUsage.heapUsed / (1024 * 1024)).toFixed(1);

  const lines = [
    c.bold('1. Défi Prends tes ailes ! (< 300 Mo RAM)'),
    `   RSS processus serveur : ${c.green(`${rssMb} Mo`)} | Heap JS : ${heapMb} Mo`,
    '   Client Web : Vanilla ES Modules + SVG vectoriel (<1 Ko/image), zéro framework lourd.',
    '',
    c.bold('2. Défi EROOM (Pn+1 <= 2/3 Pn)'),
    '   Paliers serveur progressifs (Tier 1..6) + Brotli/Gzip + cache immuable CSS/JS.',
    '   Seuils minimaux : 480 octets (delta PJAX) / 1200 octets (document autonome).',
    '',
    c.bold('3. Défi Curl-moi ça'),
    '   Détection User-Agent automatique, 0 octet HTML, UTF-8 + ANSI strict <= 80 col.',
    `   État global partagé -> Entropie: ${state.entropy}% | Préservations: ${state.total_preservations}`
  ];

  return [renderHeader(c, state), buildBox('OPTIMISATIONS TECHNIQUES & MÉTRIQUES', lines, c), renderFooterNav(c, host)].join('\n');
}

export function renderCliMessage({ title, messageLines, state, host, noColor = false }) {
  const c = makePalette(noColor);
  return [
    renderHeader(c, state),
    buildBox(title, messageLines.flatMap((m) => wrapLines(m, 76)), c),
    renderFooterNav(c, host)
  ].join('\n');
}
