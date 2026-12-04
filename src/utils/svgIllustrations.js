import { escapeHtml } from './security.js';

const CATEGORY_PALETTES = {
  'sciences-medecine': { accent: '#38bdf8', secondary: '#22d3ee', glyph: '⚛' },
  'informatique-ia': { accent: '#a78bfa', secondary: '#c084fc', glyph: '◈' },
  'transports-espace': { accent: '#fbbf24', secondary: '#f97316', glyph: '✦' },
  'energie-environnement': { accent: '#34d399', secondary: '#10b981', glyph: '✹' },
  'communication-societe': { accent: '#f472b6', secondary: '#fb7185', glyph: '◎' },
  'robotique-futur': { accent: '#60a5fa', secondary: '#818cf8', glyph: '⚙' }
};

export function getCategoryVisual(categorySlug) {
  return CATEGORY_PALETTES[categorySlug] || CATEGORY_PALETTES['informatique-ia'];
}

export function renderInventionSvg(invention, { compact = false } = {}) {
  const palette = getCategoryVisual(invention.category_slug);
  const seed = Number(invention.year) + (invention.id || 1) * 17;
  const cx = 36 + (seed % 28);
  const cy = 28 + (seed % 18);
  const r = 14 + (seed % 10);
  const isFictional = invention.status === 'fictional';
  const strokeDash = isFictional ? 'stroke-dasharray="4 3"' : '';
  const sizeAttr = compact ? 'width="64" height="44"' : 'width="120" height="80"';
  const label = escapeHtml(invention.alt_text || `Illustration schématique de ${invention.name}`);

  const motifMap = {
    helix: `<path d="M22 18C42 18 42 62 62 62M22 62C42 62 42 18 62 18M76 20v40M92 20v40" stroke="${palette.accent}" stroke-width="2.4" fill="none" ${strokeDash}/><circle cx="62" cy="40" r="5" fill="${palette.secondary}"/>`,
    neural: `<circle cx="30" cy="40" r="6" fill="${palette.accent}"/><circle cx="62" cy="22" r="6" fill="${palette.secondary}"/><circle cx="62" cy="58" r="6" fill="${palette.secondary}"/><circle cx="94" cy="40" r="7" fill="${palette.accent}"/><path d="M36 40L56 24M36 40L56 56M68 24L87 40M68 56L87 40" stroke="${palette.accent}" stroke-width="1.8" ${strokeDash}/>`,
    orbit: `<ellipse cx="60" cy="40" rx="42" ry="16" transform="rotate(-18 60 40)" stroke="${palette.accent}" stroke-width="2" fill="none" ${strokeDash}/><circle cx="60" cy="40" r="10" fill="${palette.secondary}"/><circle cx="96" cy="28" r="4" fill="#fff"/>`,
    fusion: `<circle cx="60" cy="40" r="22" stroke="${palette.accent}" stroke-width="2" fill="none" ${strokeDash}/><circle cx="60" cy="40" r="11" fill="${palette.secondary}" fill-opacity="0.75"/><path d="M60 10v10M60 60v10M30 40h10M80 40h10" stroke="${palette.accent}" stroke-width="2"/>`,
    wave: `<path d="M14 42Q30 16 46 42T78 42T108 42" stroke="${palette.accent}" stroke-width="2.5" fill="none" ${strokeDash}/><circle cx="${cx}" cy="${cy}" r="5" fill="${palette.secondary}"/>`,
    cyber: `<rect x="34" y="18" width="52" height="44" rx="8" stroke="${palette.accent}" stroke-width="2.2" fill="none" ${strokeDash}/><circle cx="50" cy="36" r="4" fill="${palette.secondary}"/><circle cx="70" cy="36" r="4" fill="${palette.secondary}"/><path d="M48 50h24" stroke="${palette.accent}" stroke-width="2.2"/>`
  };

  const shape = motifMap[invention.svg_motif] || `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${palette.accent}" stroke-width="2.4" fill="none" ${strokeDash}/><polygon points="60,14 84,58 36,58" stroke="${palette.secondary}" stroke-width="1.8" fill="none"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" ${sizeAttr} role="img" aria-label="${label}" class="inv-svg"><rect width="120" height="80" rx="10" fill="#0f172a"/><text x="10" y="16" font-size="10" font-family="monospace" fill="${palette.secondary}">${escapeHtml(String(invention.year))}</text>${shape}</svg>`;
}

export function renderAsciiArt(invention) {
  const artByMotif = {
    helix: [
      '  .---.   .---.  ',
      ' /  o  \\ /  o  \\ ',
      ' |-----+X------+|',
      ' \\  o  / \\  o  / ',
      '  `---\'   `---\'  '
    ],
    neural: [
      '    (O)-----(O)   ',
      '   /   \\   /   \\  ',
      ' (O)----(X)----(O)',
      '   \\   /   \\   /  ',
      '    (O)-----(O)   '
    ],
    orbit: [
      '     .-------.    ',
      '   .\'   .-.   \'.  ',
      '  /    ( * )    \\ ',
      '  \'.    \'-\'    .\' ',
      '    \'---------\'   '
    ],
    fusion: [
      '      \\  |  /     ',
      '    .--.(#).--.   ',
      '  --(  ((@))  )-- ',
      '    \'--\'(#)\'--\'   ',
      '      /  |  \\     '
    ],
    wave: [
      '   _.-.     _.-.  ',
      ' .\'    \\  .\'    \\ ',
      '/       \'\'       \\',
      '   ~  ~  ~  ~  ~  ',
      '  [SIGNAL ARCHIVE]'
    ],
    cyber: [
      '   .-----------.  ',
      '   | [o]   [o] |  ',
      '   |   .===.   |  ',
      '   \'-----------\'  ',
      '     /|     |\\    '
    ]
  };
  return artByMotif[invention.svg_motif] || artByMotif.orbit;
}
