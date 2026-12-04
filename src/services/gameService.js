import crypto from 'node:crypto';
import { clampInt } from '../utils/security.js';

export const ROULETTE_RTP = 0.95;
export const ROULETTE_BET_TYPES = ['invention', 'room', 'era', 'rarity'];
export const RARITIES = ['Commune', 'Rare', 'Épique', 'Légendaire'];

export const TCG_CRITERIA = ['power', 'innovation', 'eco_impact'];
export const TCG_CRITERION_LABELS = { power: 'ATK', innovation: 'INN', eco_impact: 'ÉCO' };
export const TCG_DIFFICULTIES = ['apprenti', 'conservateur', 'oracle'];
export const TCG_ROUNDS = 5;
export const TCG_WIN_TARGET = 3;
export const TCG_SYNERGY_BONUS = 10;
const TCG_REWARDS = { apprenti: 60, conservateur: 100, oracle: 160 };
const TCG_DRAW_REWARD = 25;
const TCG_LOSS_REWARD = 10;
const TCG_COMPLETE_COLLECTION_BONUS = 100;

const RARITY_WEIGHTS = { Commune: 50, Rare: 30, 'Épique': 15, 'Légendaire': 5 };

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickWeightedCard(lockedCards, highTierBoost = 1) {
  if (!lockedCards.length) return null;
  const weights = lockedCards.map((c) => {
    const base = RARITY_WEIGHTS[c.rarity] || 20;
    return c.rarity === 'Épique' || c.rarity === 'Légendaire' ? base * highTierBoost : base;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = crypto.randomInt(0, total);
  for (let i = 0; i < lockedCards.length; i += 1) {
    roll -= weights[i];
    if (roll < 0) return lockedCards[i];
  }
  return lockedCards[lockedCards.length - 1];
}

export function buildRouletteWheel(allInventions, rooms) {
  const seedOnly = allInventions.filter((i) => i.created_by === 'curator_seed');
  const source = seedOnly.length >= 12 ? seedOnly : allInventions;
  const rank = (a, b) => b.importance - a.importance || a.year - b.year || a.id - b.id;

  const pairs = rooms.map((room) => {
    const inRoom = source.filter((i) => i.category_slug === room.slug).sort(rank);
    const pair = [inRoom.find((i) => i.status === 'real'), inRoom.find((i) => i.status === 'fictional')].filter(Boolean);
    for (const inv of inRoom) {
      if (pair.length >= 2) break;
      if (!pair.includes(inv)) pair.push(inv);
    }
    return pair;
  });

  const wheel = [];
  for (let k = 0; k < 2; k += 1) {
    pairs.forEach((pair, idx) => {
      const wanted = (idx + k) % 2 === 0 ? 'real' : 'fictional';
      const pick = pair.find((i) => i.status === wanted && !wheel.includes(i)) || pair.find((i) => !wheel.includes(i));
      if (pick) wheel.push(pick);
    });
  }

  return wheel.length >= 4 ? wheel : allInventions.slice(0, 12);
}

export function wheelPublicView(wheel) {
  return wheel.map((i) => ({
    id: i.id,
    name: i.name,
    year: i.year,
    status: i.status,
    rarity: i.rarity,
    category_slug: i.category_slug,
    accent_color: i.accent_color
  }));
}

function computeMultiplier(probability) {
  return Math.floor((ROULETTE_RTP / probability) * 10 + 1e-9) / 10;
}

export function computeRouletteOdds({ wheel, rooms, targetType, targetValue }) {
  const value = String(targetValue ?? '').trim();
  let predicate = null;
  let label = '';
  let invention = null;

  if (targetType === 'invention') {
    invention =
      wheel.find((i) => String(i.id) === value) ||
      wheel.find((i) => String(i.year) === value) ||
      wheel.find((i) => i.slug && i.slug === value) ||
      null;
    if (!invention) {
      return {
        ok: false,
        error: `Cette invention n’est pas sur la roue. Cases disponibles : ${wheel.map((i) => i.year).join(', ')}.`
      };
    }
    predicate = (landed) => landed.id === invention.id;
    label = `${invention.name} (${invention.year})`;
  } else if (targetType === 'room') {
    const room = rooms.find((r) => r.slug === value);
    if (!room) return { ok: false, error: 'Salle thématique inconnue.' };
    predicate = (landed) => landed.category_slug === room.slug;
    label = `Salle ${room.name}`;
  } else if (targetType === 'era') {
    if (value !== 'real' && value !== 'fictional') return { ok: false, error: 'Ère inconnue (real ou fictional).' };
    predicate = (landed) => landed.status === value;
    label = value === 'real' ? 'Réel (2006–2026)' : 'Fictif (2027–2046)';
  } else if (targetType === 'rarity') {
    if (!RARITIES.includes(value)) return { ok: false, error: 'Rareté inconnue.' };
    predicate = (landed) => landed.rarity === value;
    label = `Rareté ${value}`;
  } else {
    return { ok: false, error: 'Type de pari inconnu.' };
  }

  const hits = wheel.filter(predicate).length;
  if (hits === 0) {
    return { ok: false, error: `Aucune case de la roue ne correspond à « ${label} ».` };
  }
  const probability = hits / wheel.length;
  return {
    ok: true,
    hits,
    segments: wheel.length,
    probability,
    multiplier: computeMultiplier(probability),
    label,
    invention,
    predicate
  };
}

function formatPct(p) {
  return `${(Math.round(p * 1000) / 10).toString().replace('.', ',')} %`;
}

export function summarizeBetModes(wheel, rooms) {
  const n = wheel.length;
  const roomHits = rooms.map((r) => wheel.filter((i) => i.category_slug === r.slug).length).filter((h) => h > 0);
  const eraHits = Math.max(wheel.filter((i) => i.status === 'real').length, 1);
  const rarityHits = RARITIES.map((r) => wheel.filter((i) => i.rarity === r).length).filter((h) => h > 0);
  const describe = (minHits, maxHits) =>
    minHits === maxHits
      ? { odds: `×${computeMultiplier(minHits / n)}`, chance: formatPct(minHits / n) }
      : {
          odds: `×${computeMultiplier(maxHits / n)} à ×${computeMultiplier(minHits / n)}`,
          chance: `${formatPct(minHits / n)} à ${formatPct(maxHits / n)}`
        };
  return [
    { mode: 'invention', label: 'Invention', ...describe(1, 1) },
    { mode: 'room', label: 'Salle', ...describe(Math.min(...roomHits), Math.max(...roomHits)) },
    { mode: 'era', label: 'Ère', ...describe(eraHits, eraHits) },
    { mode: 'rarity', label: 'Rareté', ...describe(Math.min(...rarityHits), Math.max(...rarityHits)) }
  ];
}

export function createGameService(repo, curatorAI) {
  function getWheel() {
    return buildRouletteWheel(repo.getAllInventions(), repo.getRooms());
  }

  function analyzeBet({ targetType, targetValue, betAmount }) {
    const rooms = repo.getRooms();
    const wheel = getWheel();
    const odds = computeRouletteOdds({ wheel, rooms, targetType, targetValue });
    if (!odds.ok) return odds;
    const amount = clampInt(betAmount, 5, 5000, 50);
    const analysis = curatorAI.analyzeRouletteBet({
      targetType,
      targetDescription: odds.label,
      probability: odds.probability,
      hits: odds.hits,
      segments: odds.segments,
      multiplier: odds.multiplier,
      betAmount: amount,
      invention: odds.invention,
      museumState: repo.getState()
    });
    return { ok: true, analysis, odds, wheel, rooms, amount };
  }

  function spinRoulette({ player, targetType = 'invention', targetValue = '', betAmount = 25, source = 'web' }) {
    const prepared = analyzeBet({ targetType, targetValue, betAmount });
    if (!prepared.ok) return { ok: false, error: prepared.error };
    const { analysis, odds, wheel, amount } = prepared;

    if (player.tokens < amount) {
      return {
        ok: false,
        error: `Solde insuffisant (${player.tokens} jetons disponibles pour une mise de ${amount}).`
      };
    }

    const landedIdx = crypto.randomInt(0, wheel.length);
    const landedInvention = wheel[landedIdx];
    const luckyNumber = crypto.randomInt(100, 1000);
    const isJackpot777 = luckyNumber === 777;
    const won = odds.predicate(landedInvention);

    let payout = 0;
    if (won) {
      payout = Math.round(amount * analysis.multiplier * analysis.activeEvent.bonusMultiplier);
      if (isJackpot777) payout += 350;
    } else if (analysis.activeEvent.lossRefundRatio > 0) {
      payout = Math.floor(amount * analysis.activeEvent.lossRefundRatio);
    }
    const netDelta = payout - amount;
    const newTokens = Math.max(0, player.tokens + netDelta);

    let unlockedCard = null;
    if (won && (netDelta >= 150 || isJackpot777)) {
      const locked = repo.getAllInventions().filter((i) => !player.unlockedCards.includes(i.id));
      unlockedCard = pickWeightedCard(locked, 2);
      if (unlockedCard) {
        repo.updatePlayerCards(player.id, [...player.unlockedCards, unlockedCard.id], player.deck, player.tcg_wins);
      }
    }

    repo.recordRouletteSpin({
      playerId: player.id,
      newTokens,
      won,
      targetLabel: odds.label,
      betAmount: amount,
      payout,
      eventName: isJackpot777 ? 'JACKPOT 777 Mémoriel' : analysis.activeEvent.name,
      source
    });

    const entropyDelta = won ? -1.5 : 0.8;
    const updatedState = repo.adjustEntropy(
      entropyDelta,
      `${source.toUpperCase()} Roulette : ${won ? 'Victoire' : 'Tirage'} sur "${landedInvention.name}" (${netDelta >= 0 ? `+${netDelta}` : netDelta} jetons)`,
      won ? -Math.min(100, Math.floor(payout / 4)) : Math.floor(amount / 2)
    );

    return {
      ok: true,
      won,
      isJackpot777,
      luckyNumber,
      landedInvention,
      landedIndex: landedIdx,
      wheelSize: wheel.length,
      wheel: wheelPublicView(wheel),
      targetLabel: odds.label,
      betAmount: amount,
      payout,
      netDelta,
      newTokens,
      analysis,
      unlockedCard,
      museumState: updatedState,
      stats: repo.getPlayerRouletteStats(player.id)
    };
  }

  function claimResearchGrant(player) {
    if (player.tokens >= 50) {
      return {
        ok: false,
        error: 'La bourse d’archive est réservée aux visiteurs ayant moins de 50 jetons.'
      };
    }
    const nextTokens = player.tokens + 250;
    repo.updatePlayerTokens(player.id, nextTokens);
    return {
      ok: true,
      newTokens: nextTokens,
      message: 'Bourse du Conservateur attribuée : +250 jetons virtuels !'
    };
  }

  function updateDeck(player, cardIds) {
    if (!Array.isArray(cardIds)) {
      return { ok: false, error: 'Format de deck invalide.' };
    }
    const uniqueValid = [...new Set(cardIds.map((x) => Number.parseInt(String(x), 10)))].filter(
      (id) => Number.isFinite(id) && player.unlockedCards.includes(id)
    );
    if (uniqueValid.length !== 5) {
      return { ok: false, error: 'Un deck valide doit contenir exactement 5 cartes distinctes de votre collection.' };
    }
    repo.updatePlayerCards(player.id, player.unlockedCards, uniqueValid, player.tcg_wins);
    return { ok: true, deck: uniqueValid };
  }

  function cardView(card) {
    if (!card) return null;
    return {
      id: card.id,
      name: card.name,
      year: card.year,
      status: card.status,
      rarity: card.rarity,
      category_slug: card.category_slug,
      category_name: card.category_name,
      power: card.power,
      innovation: card.innovation,
      eco_impact: card.eco_impact
    };
  }

  function matchView(match) {
    if (!match) return null;
    const byId = new Map(repo.getAllInventions().map((i) => [i.id, i]));
    const room = repo.getRoomBySlug(match.arenaSlug);
    const finished = match.status === 'finished';
    const aiRemaining = match.aiHand.filter((id) => !match.aiUsed.includes(id));
    return {
      id: match.id,
      status: match.status,
      difficulty: match.difficulty,
      arena: { slug: match.arenaSlug, name: room?.name || match.arenaSlug },
      round: Math.min(match.round + 1, TCG_ROUNDS),
      totalRounds: TCG_ROUNDS,
      winTarget: TCG_WIN_TARGET,
      criteria: match.criteria.map((c, idx) => (finished || idx <= match.round + 1 ? c : null)),
      currentCriterion: finished ? null : match.criteria[match.round],
      jokerAvailable: !match.jokerUsed && !finished,
      score: match.score,
      playerDeck: match.playerDeck.map((id) => ({ ...cardView(byId.get(id)), used: match.playerUsed.includes(id) })),
      aiHand: finished
        ? match.aiHand.map((id) => ({ ...cardView(byId.get(id)), used: match.aiUsed.includes(id) }))
        : aiRemaining.map((id) => ({ hidden: true, rarity: byId.get(id)?.rarity || 'Commune' })),
      rounds: match.rounds,
      result: match.result || null
    };
  }

  function getTcgMatch(player) {
    return matchView(repo.getTcgMatch(player.id));
  }

  function startTcgMatch({ player, difficulty = 'conservateur' }) {
    const level = TCG_DIFFICULTIES.includes(difficulty) ? difficulty : 'conservateur';
    const allInventions = repo.getAllInventions();
    const deck = (player.deck || []).filter((id) => player.unlockedCards.includes(id));
    if (deck.length !== 5) {
      return { ok: false, error: 'Composez d’abord un deck valide de 5 cartes.' };
    }

    const previous = repo.getTcgMatch(player.id);
    const forfeited = Boolean(previous && previous.status === 'active');

    const aiPool =
      level === 'apprenti'
        ? allInventions.filter((i) => i.rarity === 'Commune' || i.rarity === 'Rare')
        : level === 'oracle'
          ? allInventions.filter((i) => i.rarity === 'Épique' || i.rarity === 'Légendaire')
          : allInventions;
    const pool = aiPool.length >= 5 ? aiPool : allInventions;
    const aiHand = shuffle(pool)
      .slice(0, 5)
      .map((i) => i.id);

    const criteria = shuffle([
      ...TCG_CRITERIA,
      TCG_CRITERIA[crypto.randomInt(0, 3)],
      TCG_CRITERIA[crypto.randomInt(0, 3)]
    ]);

    const rooms = repo.getRooms();
    const arena = rooms[crypto.randomInt(0, rooms.length)];

    const match = {
      id: crypto.randomUUID(),
      status: 'active',
      difficulty: level,
      arenaSlug: arena.slug,
      criteria,
      round: 0,
      playerDeck: deck,
      playerUsed: [],
      aiHand,
      aiUsed: [],
      jokerUsed: false,
      score: { player: 0, ai: 0 },
      rounds: [],
      startedAt: new Date().toISOString()
    };
    repo.saveTcgMatch(player.id, match);
    return { ok: true, forfeited, match: matchView(match) };
  }

  function forfeitTcgMatch(player) {
    const match = repo.getTcgMatch(player.id);
    if (!match || match.status !== 'active') {
      return { ok: false, error: 'Aucun match en cours.' };
    }
    repo.deleteTcgMatch(player.id);
    return { ok: true };
  }

  function playTcgRound({ player, cardId, joker = null }) {
    const match = repo.getTcgMatch(player.id);
    if (!match || match.status !== 'active') {
      return { ok: false, error: 'Aucun match en cours : lancez un nouveau duel.' };
    }
    const id = Number.parseInt(String(cardId), 10);
    if (!match.playerDeck.includes(id)) {
      return { ok: false, error: 'Cette carte ne fait pas partie de votre deck de match.' };
    }
    if (match.playerUsed.includes(id)) {
      return { ok: false, error: 'Cette carte a déjà été jouée pendant ce match.' };
    }

    let jokerApplied = false;
    if (joker) {
      if (match.jokerUsed) return { ok: false, error: 'L’Atout critère a déjà été utilisé pendant ce match.' };
      if (!TCG_CRITERIA.includes(joker)) return { ok: false, error: 'Critère d’Atout invalide.' };
      match.criteria[match.round] = joker;
      match.jokerUsed = true;
      jokerApplied = true;
    }

    const byId = new Map(repo.getAllInventions().map((i) => [i.id, i]));
    const criterion = match.criteria[match.round];
    const playerCard = byId.get(id);
    const aiRemaining = match.aiHand
      .filter((cid) => !match.aiUsed.includes(cid))
      .map((cid) => byId.get(cid))
      .filter(Boolean);
    const playerRemaining = match.playerDeck
      .filter((cid) => !match.playerUsed.includes(cid))
      .map((cid) => byId.get(cid))
      .filter(Boolean);

    const aiCard = curatorAI.chooseTcgMove({
      aiHand: aiRemaining,
      opponentCards: playerRemaining,
      criterion,
      upcomingCriteria: match.criteria.slice(match.round + 1),
      difficulty: match.difficulty,
      arenaRoomSlug: match.arenaSlug
    });

    const pBonus = playerCard.category_slug === match.arenaSlug ? TCG_SYNERGY_BONUS : 0;
    const aBonus = aiCard.category_slug === match.arenaSlug ? TCG_SYNERGY_BONUS : 0;
    const playerScore = playerCard[criterion] + pBonus;
    const aiScore = aiCard[criterion] + aBonus;
    const winner = playerScore > aiScore ? 'player' : playerScore < aiScore ? 'ai' : 'draw';

    if (winner === 'player') match.score.player += 1;
    if (winner === 'ai') match.score.ai += 1;
    match.playerUsed.push(playerCard.id);
    match.aiUsed.push(aiCard.id);

    const roundRecord = {
      round: match.round + 1,
      criterion,
      joker: jokerApplied,
      playerCard: { id: playerCard.id, name: playerCard.name, year: playerCard.year },
      aiCard: { id: aiCard.id, name: aiCard.name, year: aiCard.year, rarity: aiCard.rarity },
      playerBonus: pBonus,
      aiBonus: aBonus,
      playerScore,
      aiScore,
      winner
    };
    match.rounds.push(roundRecord);
    match.round += 1;

    const remaining = TCG_ROUNDS - match.round;
    const decided =
      match.score.player >= TCG_WIN_TARGET ||
      match.score.ai >= TCG_WIN_TARGET ||
      remaining === 0 ||
      Math.abs(match.score.player - match.score.ai) > remaining;

    let newTokens = player.tokens;
    let tcgWins = player.tcg_wins;

    if (decided) {
      const outcome =
        match.score.player > match.score.ai ? 'win' : match.score.player < match.score.ai ? 'loss' : 'draw';
      let tokenReward =
        outcome === 'win' ? TCG_REWARDS[match.difficulty] : outcome === 'draw' ? TCG_DRAW_REWARD : TCG_LOSS_REWARD;
      const flawless = outcome === 'win' && match.score.ai === 0;
      if (flawless) tokenReward = Math.round(tokenReward * 1.5);

      let unlockedCard = null;
      const nextUnlocked = [...player.unlockedCards];
      if (outcome === 'win') {
        tcgWins += 1;
        const boost = match.difficulty === 'oracle' ? 4 : match.difficulty === 'conservateur' ? 2 : 1;
        const locked = [...byId.values()].filter((i) => !nextUnlocked.includes(i.id));
        unlockedCard = pickWeightedCard(locked, boost);
        if (unlockedCard) {
          nextUnlocked.push(unlockedCard.id);
        } else {
          tokenReward += TCG_COMPLETE_COLLECTION_BONUS;
        }
      }

      newTokens = player.tokens + tokenReward;
      match.status = 'finished';
      match.result = {
        outcome,
        flawless,
        tokenReward,
        unlockedCard: unlockedCard ? cardView(unlockedCard) : null,
        collectionComplete: outcome === 'win' && !unlockedCard
      };

      repo.transaction(() => {
        repo.updatePlayerTokens(player.id, newTokens);
        repo.updatePlayerCards(player.id, nextUnlocked, player.deck, tcgWins);
        repo.saveTcgMatch(player.id, match);
      });
    } else {
      repo.saveTcgMatch(player.id, match);
    }

    return {
      ok: true,
      round: roundRecord,
      aiCard: cardView(aiCard),
      playerCard: cardView(playerCard),
      finished: decided,
      match: matchView(match),
      newTokens,
      tcgWins
    };
  }

  return {
    getWheel,
    analyzeBet,
    spinRoulette,
    claimResearchGrant,
    updateDeck,
    getTcgMatch,
    startTcgMatch,
    playTcgRound,
    forfeitTcgMatch
  };
}
