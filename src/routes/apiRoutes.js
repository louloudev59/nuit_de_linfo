import express from 'express';
import { aiRateLimiter, mutationRateLimiter } from '../middleware/security.js';
import { clampInt } from '../utils/security.js';
import { ROULETTE_BET_TYPES, ROULETTE_RTP, summarizeBetModes, wheelPublicView } from '../services/gameService.js';

function parseTargetType(value) {
  return ROULETTE_BET_TYPES.includes(value) ? value : 'invention';
}

export function buildTcgBoot(player, inventions, rooms, match = undefined) {
  const unlockedSet = new Set(player.unlockedCards);
  return {
    tokens: player.tokens,
    tcgWins: player.tcg_wins,
    deck: player.deck,
    unlocked: player.unlockedCards,
    cards: inventions.map((i) => ({
      id: i.id,
      name: i.name,
      year: i.year,
      category_slug: i.category_slug,
      category_name: i.category_name,
      status: i.status,
      power: i.power,
      innovation: i.innovation,
      eco_impact: i.eco_impact,
      rarity: i.rarity,
      unlocked: unlockedSet.has(i.id)
    })),
    rooms: rooms.map((r) => ({ slug: r.slug, name: r.name })),
    match
  };
}

export function createApiRouter(repo, curatorAI, gameService) {
  const router = express.Router();

  router.get('/state', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      state: repo.getState(),
      player: {
        tokens: req.player.tokens,
        tcgWins: req.player.tcg_wins,
        unlockedCount: req.player.unlockedCards.length
      },
      totalInventions: repo.getAllInventions().length
    });
  });

  router.get('/boot/:view', (req, res) => {
    const { view } = req.params;
    const inventions = repo.getAllInventions();
    const rooms = repo.getRooms();
    const state = repo.getState();

    if (view === 'curator') {
      return res.json({
        rooms: rooms.map((r) => ({ slug: r.slug, name: r.name })),
        inventions: inventions.map((i) => ({ id: i.id, name: i.name, year: i.year, status: i.status }))
      });
    }
    if (view === 'roulette') {
      const wheel = gameService.getWheel();
      return res.json({
        tokens: req.player.tokens,
        wheel: wheelPublicView(wheel),
        betModes: summarizeBetModes(wheel, rooms),
        rtpPct: Math.round(ROULETTE_RTP * 100),
        rooms: rooms.map((r) => ({ slug: r.slug, name: r.name, accent_color: r.accent_color })),
        history: repo.getRecentRouletteHistory(8),
        stats: repo.getPlayerRouletteStats(req.player.id)
      });
    }
    if (view === 'tcg') {
      return res.json(buildTcgBoot(req.player, inventions, rooms, gameService.getTcgMatch(req.player)));
    }
    if (view === 'breakout') {
      return res.json({
        entropy: state.entropy,
        trivia: inventions.slice(0, 12).map((i) => ({ id: i.id, year: i.year, name: i.name, summary: i.summary })),
        scores: repo.getTopBreakoutScores(10)
      });
    }
    return res.status(404).json({ error: 'Vue inconnue.' });
  });

  router.post('/inventions/:id/preserve', (req, res) => {
    if (!mutationRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Trop de requêtes.' });
    }
    const found = repo.resolveInvention(req.params.id);
    if (!found) return res.status(404).json({ error: 'Invention introuvable.' });
    const result = repo.preserveInvention(found.id, 'Web');
    return res.json(result);
  });

  router.post('/memory/restore', (req, res) => {
    if (!mutationRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Trop de requêtes.' });
    }
    const delta = clampInt(req.body?.delta ?? -8, -15, -1, -8);
    const reason = String(req.body?.reason || 'Web : Stabilisation des souvenirs').slice(0, 100);
    const state = repo.adjustEntropy(delta, reason);
    return res.json({ state });
  });

  router.post('/curator/ask', async (req, res) => {
    if (!aiRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Limite de requêtes IA atteinte. Patientez un instant.' });
    }
    const question = String(req.body?.question || '').trim().slice(0, 400);
    const level = req.body?.level === 'technique' ? 'technique' : 'tout-public';
    const reply = await curatorAI.answerQuestion(question, { level });
    return res.json(reply);
  });

  router.post('/curator/compare', (req, res) => {
    if (!aiRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Limite de requêtes IA atteinte.' });
    }
    const comparison = curatorAI.compareInventions(req.body?.idA, req.body?.idB);
    if (comparison.error) return res.status(400).json(comparison);
    return res.json(comparison);
  });

  router.post('/curator/generate', (req, res) => {
    if (!aiRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Limite de requêtes IA atteinte.' });
    }
    const created = curatorAI.generateProspectiveInvention({
      categorySlug: req.body?.categorySlug,
      year: req.body?.year
    });
    return res.status(201).json({ invention: created, state: repo.getState() });
  });

  router.post('/roulette/analyze', (req, res) => {
    const prepared = gameService.analyzeBet({
      targetType: parseTargetType(req.body?.targetType),
      targetValue: String(req.body?.targetValue || ''),
      betAmount: clampInt(req.body?.betAmount ?? 50, 5, 5000, 50)
    });
    if (!prepared.ok) return res.status(400).json({ ok: false, error: prepared.error });
    return res.json({ analysis: prepared.analysis });
  });

  router.post('/roulette/spin', (req, res) => {
    if (!mutationRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Trop de requêtes.' });
    }
    const result = gameService.spinRoulette({
      player: req.player,
      targetType: parseTargetType(req.body?.targetType),
      targetValue: String(req.body?.targetValue || ''),
      betAmount: req.body?.betAmount,
      source: 'web'
    });
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  router.get('/roulette/stats', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ stats: repo.getPlayerRouletteStats(req.player.id), tokens: req.player.tokens });
  });

  router.post('/roulette/grant', (req, res) => {
    const result = gameService.claimResearchGrant(req.player);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  router.post('/tcg/deck', (req, res) => {
    const result = gameService.updateDeck(req.player, req.body?.cardIds);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  router.get('/tcg/match', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ match: gameService.getTcgMatch(req.player) });
  });

  router.post('/tcg/match/start', (req, res) => {
    if (!mutationRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Trop de requêtes.' });
    }
    const result = gameService.startTcgMatch({ player: req.player, difficulty: req.body?.difficulty });
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  router.post('/tcg/match/play', (req, res) => {
    if (!mutationRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Trop de requêtes.' });
    }
    const result = gameService.playTcgRound({
      player: req.player,
      cardId: req.body?.cardId,
      joker: req.body?.joker || null
    });
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  router.post('/tcg/match/forfeit', (req, res) => {
    const result = gameService.forfeitTcgMatch(req.player);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  router.post('/breakout/score', (req, res) => {
    if (!mutationRateLimiter(req.ip || 'local').allowed) {
      return res.status(429).json({ error: 'Trop de requêtes.' });
    }
    const rawName = String(req.body?.playerName || 'Visiteur').trim().replace(/[^\p{L}\p{N}_ -]/gu, '').slice(0, 24) || 'Visiteur';
    const score = clampInt(req.body?.score, 0, 100000, 0);
    const level = clampInt(req.body?.level, 1, 20, 1);
    const bricksBroken = clampInt(req.body?.bricksBroken, 0, 5000, 0);

    const scores = repo.addBreakoutScore({ playerName: rawName, score, level, bricksBroken, source: 'web' });
    const bonusTokens = Math.min(200, Math.floor(score / 15));
    const nextTokens = req.player.tokens + bonusTokens;
    repo.updatePlayerTokens(req.player.id, nextTokens);

    const entropyGain = bricksBroken > 0 ? -Math.min(8, Number((bricksBroken * 0.25).toFixed(1))) : 0;
    const state =
      entropyGain < 0
        ? repo.adjustEntropy(entropyGain, `Casse-site : ${rawName} a restauré ${bricksBroken} briques d'archive (${score} pts)`)
        : repo.getState();

    return res.json({ scores, bonusTokens, newTokens: nextTokens, state });
  });

  router.post('/eroom/reset', (_req, res) => {
    res.setHeader('Set-Cookie', 'ndc_eroom=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
    res.json({ ok: true });
  });

  return router;
}
