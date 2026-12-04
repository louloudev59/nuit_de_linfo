import { config } from '../config.js';
import { clampInt } from '../utils/security.js';

const STOP_WORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'ou', 'en', 'dans',
  'pour', 'sur', 'avec', 'par', 'qui', 'que', 'quoi', 'comment', 'pourquoi',
  'est', 'sont', 'etre', 'avoir', 'quel', 'quelle', 'quelles', 'quels', 'musee',
  'invention', 'inventions', 'plus', 'entre', 'vers', 'chez', 'aux', 'ce', 'cette'
]);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function scoreInventionMatch(tokens, inv) {
  if (!tokens.length) return 0;
  const haystack = tokenize(
    `${inv.name} ${inv.year} ${inv.category_name || ''} ${inv.summary} ${inv.description} ${inv.inventor} ${inv.impact} ${inv.status === 'real' ? 'reel historique' : 'fictif prospectif futur'}`
  );
  const haySet = new Set(haystack);
  let score = 0;
  for (const t of tokens) {
    if (haySet.has(t)) score += 3;
    for (const h of haySet) {
      if (h !== t && (h.includes(t) || t.includes(h))) score += 1;
    }
  }
  return score;
}

async function callExternalLlm(prompt) {
  if (config.ai.geminiApiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.ai.geminiModel)}:generateContent?key=${encodeURIComponent(config.ai.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5, maxOutputTokens: 350 }
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && typeof text === 'string') return text.trim();
      }
    } catch {
    } finally {
      clearTimeout(timer);
    }
  }

  if (config.ai.openaiApiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.ai.openaiApiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.ai.openaiModel,
          messages: [
            {
              role: 'system',
              content:
                'Tu es le Conservateur du Musée des réussites de l’Humanité (2006–2046). Réponds en français concis, rigoureux, et distingue clairement faits réels (2006–2026) et anticipations fictives (2027–2046).'
            },
            { role: 'user', content: prompt }
          ],
          temperature: 0.5,
          max_tokens: 350
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text && typeof text === 'string') return text.trim();
      }
    } catch {
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

const PROSPECTIVE_BLUEPRINTS = {
  'sciences-medecine': {
    prefixes: ['Synthétiseur cellulaire', 'Bio-sonde quantique', 'Régénérateur neuronal', 'Horloge télomérique'],
    suffixes: ['à résonance douce', 'ciblé par ARN', 'adaptatif', 'symbiotique'],
    motif: 'helix',
    inventors: ['Consortium Pasteur-40', 'Institut Hippocampus-X', 'BioAtelier Léman'],
    impacts: [
      'Réparation ciblée des lésions tissulaires sans intervention invasive.',
      'Préservation durable de la mémoire épisodique face au vieillissement.'
    ]
  },
  'informatique-ia': {
    prefixes: ['Processeur photonique', 'Mémoire cristalline', 'Ordonnanceur sémantique', 'Compilateur éco-quantique'],
    suffixes: ['à zéro dérive', 'frugal', 'auto-vérifié', 'topologique'],
    motif: 'neural',
    inventors: ['Laboratoire Turing-2040', 'Fondation Archiva-Libre', 'Pôle Calcul Sobre'],
    impacts: [
      'Archivage des connaissances humaines sur plusieurs millénaires à coût énergétique minimal.',
      'Réduction de 85 % de l’empreinte énergétique des calculs scientifiques.'
    ]
  },
  'transports-espace': {
    prefixes: ['Navette magnéto-ionique', 'Câble orbital', 'Voile solaire métamatériau', 'Propulseur à plasma froid'],
    suffixes: ['modulaire', 'interplanétaire', 'zéro-carbone', 'autonome'],
    motif: 'orbit',
    inventors: ['Alliance Orbitale Équatoriale', 'Atelier Icare-Europe', 'Agence Lagragia'],
    impacts: [
      'Accès orbital décarboné pour les missions climatiques et astronomiques.',
      'Transport de charges scientifiques vers Mars en moins de quatre semaines.'
    ]
  },
  'energie-environnement': {
    prefixes: ['Bio-réacteur océanique', 'Captureur atmosphérique', 'Micro-tokamak', 'Membrane photosynthétique'],
    suffixes: ['régénératif', 'auto-stabilisé', 'mycélien', 'supraconducteur'],
    motif: 'fusion',
    inventors: ['Station Bleu-Vivant', 'Consortium Helios-Libre', 'Collectif Terra-Rénov'],
    impacts: [
      'Production électrique propre continue couplée au captage actif de carbone marin.',
      'Restauration accélérée des récifs et des sols agricoles appauvris.'
    ]
  },
  'communication-societe': {
    prefixes: ['Traducteur inter-espèces', 'Agora civique', 'Archive holo-linguistique', 'Réseau d’entraide'],
    suffixes: ['à preuve nulle', 'multilingue', 'décentralisé', 'acoustique'],
    motif: 'wave',
    inventors: ['Observatoire Océan-Voix', 'Institut Civis-Ouvert', 'Réseau Babel-Éthique'],
    impacts: [
      'Sauvegarde vivante des langues menacées et délibération citoyenne vérifiable.',
      'Protection des corridors marins grâce au décodage bio-acoustique.'
    ]
  },
  'robotique-futur': {
    prefixes: ['Essaim pollinisateur', 'Exosquelette neuronal', 'Gardien magnétosphérique', 'Robot jardinier'],
    suffixes: ['biomimétique', 'solaire', 'collaboratif', 'auto-réparant'],
    motif: 'cyber',
    inventors: ['Atelier Bio-Méca', 'Initiative Terra-46', 'Collectif Mécatronique Douce'],
    impacts: [
      'Soutien aux écosystèmes fragilisés et autonomie motrice accrue pour tous.',
      'Protection des réseaux terrestres face aux tempêtes solaires.'
    ]
  }
};

export function createCuratorService(repo) {
  async function answerQuestion(rawQuery, { level = 'tout-public' } = {}) {
    const query = String(rawQuery || '').trim().slice(0, 400);
    if (!query) {
      return {
        mode: 'local',
        answer:
          'Bienvenue dans les archives 2006–2046 ! Posez-moi une question sur une invention (ex. CRISPR, iPS, James-Webb, fusion), demandez une recommandation de salle, ou lancez une comparaison.',
        related: repo.getFeaturedInventions(3)
      };
    }

    const inventions = repo.getAllInventions();
    const rooms = repo.getRooms();
    const state = repo.getState();
    const tokens = tokenize(query);

    const ranked = inventions
      .map((inv) => ({ inv, score: scoreInventionMatch(tokens, inv) }))
      .sort((a, b) => b.score - a.score || b.inv.importance - a.inv.importance);

    const topMatches = ranked.filter((x) => x.score > 0).slice(0, 3).map((x) => x.inv);
    const contextList = (topMatches.length ? topMatches : repo.getFeaturedInventions(3))
      .map((i) => `- ${i.name} (${i.year}, ${i.status === 'real' ? 'RÉEL' : 'FICTIF/PROSPECTIF'}) : ${i.summary} Impact: ${i.impact}`)
      .join('\n');

    const llmPrompt = `Question visiteur (${level}): "${query}"
État du musée: entropie mémorielle ${state.entropy}%, ${inventions.length} archives (2006-2046).
Archives pertinentes:\n${contextList}
Réponds en 3 à 5 phrases maximum en français.`;

    const externalReply = await callExternalLlm(llmPrompt);
    if (externalReply) {
      return {
        mode: 'llm',
        answer: externalReply,
        related: topMatches.length ? topMatches : repo.getFeaturedInventions(3)
      };
    }

    const lower = query.toLowerCase();
    if (lower.includes('entropie') || lower.includes('disparai') || lower.includes('souvenir')) {
      return {
        mode: 'local',
        answer: `L'indice d'entropie mémorielle du musée est actuellement de ${state.entropy} %. Plus les visiteurs parcourent les couloirs temporels, plus les archives anciennes ou futures s'estompent. Vous pouvez stabiliser les souvenirs en votant sur une fiche (Web ou curl), en activant le Mode Archive Stable, ou en détruisant les briques stabilisatrices dans Casse-site !`,
        related: topMatches.length ? topMatches : repo.getFeaturedInventions(2)
      };
    }

    if (lower.includes('recommand') || lower.includes('salle') || lower.includes('parcours')) {
      const matchedRoom =
        rooms.find((r) => scoreInventionMatch(tokens, { ...r, year: '', summary: r.subtitle, inventor: '', impact: '', status: 'real' }) > 0) ||
        rooms[Math.floor(state.total_visits % rooms.length)];
      const roomInvs = repo.getInventionsByRoom(matchedRoom.slug).slice(0, 3);
      return {
        mode: 'local',
        answer: `Je vous recommande la salle « ${matchedRoom.name} » (${matchedRoom.subtitle}). ${matchedRoom.description} Commencez par ${roomInvs.map((i) => `${i.name} (${i.year})`).join(', ')}.`,
        related: roomInvs
      };
    }

    if (topMatches.length > 0) {
      const lead = topMatches[0];
      const badge = lead.status === 'real' ? 'réalisation historique vérifiée' : 'anticipation prospective fictive';
      const detail =
        level === 'technique'
          ? `${lead.description} Impact documenté : ${lead.impact} Profil TCG : ATK ${lead.power} / INN ${lead.innovation} / ÉCO ${lead.eco_impact}.`
          : `${lead.summary} Portée par ${lead.inventor}, cette ${badge} de ${lead.year} a pour impact majeur : ${lead.impact}`;

      const others = topMatches
        .slice(1)
        .map((i) => `${i.name} (${i.year})`)
        .join(' et ');
      const suffix = others ? ` À découvrir également dans la même lignée : ${others}.` : '';

      return {
        mode: 'local',
        answer: `${lead.name} (${lead.year}) — ${detail}${suffix}`,
        related: topMatches
      };
    }

    return {
      mode: 'local',
      answer: `Votre question explore la période 2006–2046 (${inventions.length} archives répertoriées sur 6 salles). Je vous invite à explorer nos pièces phares ci-dessous, ou à me demander de comparer deux inventions ou d'en forger une nouvelle pour le futur !`,
      related: repo.getFeaturedInventions(3)
    };
  }

  function explainInvention(invention, level = 'tout-public') {
    if (!invention) return null;
    const isReal = invention.status === 'real';
    const eraNote = isReal
      ? `Cette réalisation historique de ${invention.year} (${invention.inventor}) appartient aux acquis vérifiés de l'Humanité.`
      : `Attention : il s'agit d'une archive prospective fictive imaginée pour ${invention.year} (${invention.inventor}).`;

    if (level === 'technique') {
      return `${eraNote} Mécanisme & contexte : ${invention.description} Indice d'impact : ${invention.impact} Paramètres analytiques : Puissance ${invention.power}/100, Innovation ${invention.innovation}/100, Impact écologique ${invention.eco_impact}/100.`;
    }
    return `${eraNote} En clair : ${invention.summary} Pourquoi ça compte : ${invention.impact}`;
  }

  function compareInventions(idA, idB) {
    const invA = repo.resolveInvention(idA);
    const invB = repo.resolveInvention(idB);
    if (!invA || !invB) {
      return { error: 'Veuillez sélectionner deux inventions valides à comparer.' };
    }

    const yearGap = Math.abs(invA.year - invB.year);
    const moreInnovative = invA.innovation >= invB.innovation ? invA : invB;
    const greener = invA.eco_impact >= invB.eco_impact ? invA : invB;
    const stronger = invA.power >= invB.power ? invA : invB;

    const synthesis =
      `Séparées de ${yearGap} ans (${invA.year} vs ${invB.year}), « ${invA.name} » (${invA.status === 'real' ? 'Réel' : 'Fictif'}) et « ${invB.name} » (${invB.status === 'real' ? 'Réel' : 'Fictif'}) illustrent deux piliers complémentaires. ` +
      `Sur le plan conceptuel, ${moreInnovative.name} domine en innovation (${moreInnovative.innovation}/100), ` +
      `tandis que ${greener.name} présente le meilleur bilan écologique (${greener.eco_impact}/100) et ${stronger.name} la plus forte puissance d'impact (${stronger.power}/100).`;

    return { invA, invB, yearGap, synthesis };
  }

  function recommendExhibitions(interestRaw) {
    const rooms = repo.getRooms();
    const tokens = tokenize(interestRaw);
    const scoredRooms = rooms.map((room) => {
      const invs = repo.getInventionsByRoom(room.slug);
      const roomScore =
        scoreInventionMatch(tokens, {
          name: room.name,
          year: '',
          category_name: room.subtitle,
          summary: room.description,
          description: invs.map((i) => i.name).join(' '),
          inventor: '',
          impact: '',
          status: 'real'
        }) + invs.length;
      return { room, invs: invs.slice(0, 3), score: roomScore };
    });
    scoredRooms.sort((a, b) => b.score - a.score);
    const top = scoredRooms[0];
    return {
      recommendedRoom: top.room,
      suggestedInventions: top.invs,
      reason: tokens.length
        ? `Selon vos centres d'intérêt, la salle « ${top.room.name} » rassemble les archives les plus pertinentes.`
        : `Parcours inaugural recommandé : commencez par « ${top.room.name} » pour mesurer le saut entre 2006 et 2046.`
    };
  }

  function generateProspectiveInvention({ categorySlug, year } = {}) {
    const rooms = repo.getRooms();
    const chosenRoom =
      rooms.find((r) => r.slug === categorySlug) ||
      rooms[Math.floor(Math.random() * rooms.length)];
    const blueprint = PROSPECTIVE_BLUEPRINTS[chosenRoom.slug] || PROSPECTIVE_BLUEPRINTS['informatique-ia'];
    const targetYear = clampInt(year, 2027, 2046, 2027 + Math.floor(Math.random() * 20));

    const prefix = blueprint.prefixes[Math.floor(Math.random() * blueprint.prefixes.length)];
    const suffix = blueprint.suffixes[Math.floor(Math.random() * blueprint.suffixes.length)];
    const inventor = blueprint.inventors[Math.floor(Math.random() * blueprint.inventors.length)];
    const impact = blueprint.impacts[Math.floor(Math.random() * blueprint.impacts.length)];

    const name = `${prefix} ${suffix}`;
    const uid = Math.floor(100 + Math.random() * 899);
    const slug = `${name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${targetYear}-${uid}`;

    const power = 65 + Math.floor(Math.random() * 31);
    const innovation = 75 + Math.floor(Math.random() * 24);
    const eco_impact = 68 + Math.floor(Math.random() * 30);
    const avg = (power + innovation + eco_impact) / 3;
    const rarity = avg >= 90 ? 'Légendaire' : avg >= 82 ? 'Épique' : 'Rare';
    const importance = avg >= 86 ? 5 : 4;

    return repo.insertGeneratedInvention({
      slug,
      name,
      year: targetYear,
      category_slug: chosenRoom.slug,
      summary: `Prototype prospectif généré par le Conservateur IA pour ${targetYear} dans l'aile ${chosenRoom.name}.`,
      description: `Archive prospective ${targetYear} (FICTIF) : ${name} combine avancées de pointe en ${chosenRoom.name.toLowerCase()} et sobriété opérationnelle afin de répondre aux défis du milieu du XXIe siècle.`,
      inventor: `${inventor} (Archive IA Fictive)`,
      svg_motif: blueprint.motif,
      alt_text: `Schéma prospectif de ${name} (${targetYear})`,
      impact,
      importance,
      power,
      innovation,
      eco_impact,
      rarity
    });
  }

  function analyzeRouletteBet({
    targetType,
    targetDescription = 'Pari',
    probability,
    hits = 1,
    segments = 12,
    multiplier,
    betAmount,
    invention,
    museumState
  }) {
    const entropy = museumState?.entropy ?? 15;

    const potentialScore = invention
      ? Math.round(invention.innovation * 0.45 + invention.eco_impact * 0.3 + invention.power * 0.25)
      : 78;

    let activeEvent = {
      id: 'standard',
      name: 'Flux Temporel Stable',
      description: 'Cotes standards du musée appliquées.',
      bonusMultiplier: 1,
      lossRefundRatio: 0
    };

    if (entropy >= 35) {
      activeEvent = {
        id: 'paradox_boost',
        name: 'Paradoxe Temporel (Entropie haute)',
        description: 'Gains majorés de +25 % pour financer la stabilisation des archives.',
        bonusMultiplier: 1.25,
        lossRefundRatio: 0
      };
    } else if (betAmount >= 100) {
      activeEvent = {
        id: 'curator_grant',
        name: 'Subvention du Conservateur',
        description: 'Mise élevée protégée : 30 % des jetons remboursés en cas d’échec.',
        bonusMultiplier: 1,
        lossRefundRatio: 0.3
      };
    }

    const effectiveMultiplier = multiplier * activeEvent.bonusMultiplier;
    const expectedValue = Number(
      (betAmount * (probability * (effectiveMultiplier - 1) - (1 - probability) * (1 - activeEvent.lossRefundRatio))).toFixed(1)
    );
    const returnToPlayerPct = Number(
      ((probability * effectiveMultiplier + (1 - probability) * activeEvent.lossRefundRatio) * 100).toFixed(1)
    );

    const pctLabel = `${(probability * 100).toFixed(1).replace('.', ',')} %`;
    let advice;
    if (betAmount > 250) {
      advice = 'Mise audacieuse ! Le Conservateur conseille de répartir sur une salle ou une ère pour lisser la variance.';
    } else if (expectedValue > 0) {
      advice = `Fenêtre favorable : l’événement « ${activeEvent.name} » rend ce pari rentable en moyenne (${expectedValue > 0 ? '+' : ''}${expectedValue} J par tour).`;
    } else if (probability >= 0.4) {
      advice = `Approche prudente : ${hits} cases sur ${segments} (${pctLabel}), idéale pour accumuler régulièrement des jetons.`;
    } else if (targetType === 'invention') {
      advice = `Pari de conviction sur ${targetDescription} : 1 case sur ${segments} (${pctLabel}) pour un gain brut ×${effectiveMultiplier.toFixed(2)}.`;
    } else {
      advice = `${targetDescription} : ${hits} cases sur ${segments} (${pctLabel}), gain brut ×${effectiveMultiplier.toFixed(2)}.`;
    }

    return {
      targetDescription,
      probabilityPct: Number((probability * 100).toFixed(1)),
      hits,
      segments,
      multiplier,
      effectiveMultiplier: Number(effectiveMultiplier.toFixed(2)),
      potentialScore,
      activeEvent,
      expectedValue,
      returnToPlayerPct,
      advice
    };
  }

  function permutations(list) {
    if (list.length <= 1) return [list];
    const out = [];
    list.forEach((item, idx) => {
      const rest = [...list.slice(0, idx), ...list.slice(idx + 1)];
      for (const perm of permutations(rest)) out.push([item, ...perm]);
    });
    return out;
  }

  function chooseTcgMove({
    aiHand,
    opponentCards = [],
    criterion,
    upcomingCriteria = [],
    difficulty = 'conservateur',
    arenaRoomSlug
  }) {
    if (!aiHand || aiHand.length === 0) return null;

    const scoreCard = (card, crit) => {
      const base = Number(card[crit] ?? card.power ?? 50);
      const synergy = card.category_slug === arenaRoomSlug ? 10 : 0;
      return base + synergy;
    };

    if (difficulty === 'apprenti') {
      return aiHand[Math.floor(Math.random() * aiHand.length)];
    }

    if (difficulty === 'oracle' && opponentCards.length > 0) {
      const plan = [criterion, ...upcomingCriteria].slice(0, aiHand.length);
      const winChance = (card, crit) => {
        const mine = scoreCard(card, crit);
        let pts = 0;
        for (const opp of opponentCards) {
          const theirs = scoreCard(opp, crit);
          pts += mine > theirs ? 1 : mine === theirs ? 0.5 : 0;
        }
        return pts / opponentCards.length;
      };
      let best = null;
      let bestValue = -Infinity;
      for (const perm of permutations(aiHand)) {
        let value = 0;
        for (let r = 0; r < plan.length; r += 1) {
          value += winChance(perm[r], plan[r]) * (r === 0 ? 1.15 : 1);
        }
        if (value > bestValue) {
          bestValue = value;
          best = perm[0];
        }
      }
      return best;
    }

    const sorted = [...aiHand].sort((a, b) => scoreCard(b, criterion) - scoreCard(a, criterion));
    if (difficulty === 'oracle') return sorted[0];
    return sorted.length > 1 && Math.random() < 0.25 ? sorted[1] : sorted[0];
  }

  return {
    answerQuestion,
    explainInvention,
    compareInventions,
    recommendExhibitions,
    generateProspectiveInvention,
    analyzeRouletteBet,
    chooseTcgMove
  };
}
