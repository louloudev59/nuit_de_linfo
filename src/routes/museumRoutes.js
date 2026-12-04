import express from 'express';
import { aiRateLimiter, mutationRateLimiter } from '../middleware/security.js';
import { clampInt } from '../utils/security.js';
import {
  renderCliCatalog,
  renderCliHome,
  renderCliInvention,
  renderCliMessage,
  renderCliOptimizations,
  renderCliRooms,
  renderCliRoulette
} from '../views/terminal/renderer.js';
import { renderWebDocument } from '../views/web/layout.js';
import { buildTcgBoot } from './apiRoutes.js';
import { ROULETTE_RTP, TCG_CRITERION_LABELS, summarizeBetModes, wheelPublicView } from '../services/gameService.js';
import {
  renderBreakoutPage,
  renderCatalogPage,
  renderCuratorPage,
  renderHomePage,
  renderInventionDetailPage,
  renderOptimizationsPage,
  renderRoomsPage,
  renderRoulettePage,
  renderTcgPage
} from '../views/web/pages.js';

function sendCli(res, text, statusCode = 200) {
  res.status(statusCode);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Client-Mode', 'terminal-utf8');
  return res.send(`${text}\n`);
}

export function createMuseumRouter(repo, curatorAI, gameService) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const state = req.isCli ? repo.recordVisit() : req.eroom.step === 1 ? repo.recordVisit() : repo.getState();
    const rooms = repo.getRooms();
    const featured = repo.getFeaturedInventions(6);
    const totalCount = repo.getAllInventions().length;

    if (req.isCli) {
      return sendCli(
        res,
        renderCliHome({
          state,
          rooms,
          featured,
          totalInventions: totalCount,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Accueil',
        viewName: 'home',
        contentHtml: renderHomePage({
          rooms,
          featured,
          totalCount,
          state,
          tier,
          entropy: state.entropy
        }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get(['/catalogue', '/inventions'], (req, res) => {
    const filters = {
      year: req.query.year || (req.query.era === 'real' ? 'real-era' : req.query.era === 'fictional' ? 'future-era' : ''),
      category: req.query.cat || '',
      importance: req.query.importance || '',
      status: req.query.status || (req.query.era === 'real' || req.query.era === 'fictional' ? req.query.era : ''),
      search: req.query.q || ''
    };
    const inventions = repo.filterInventions(filters);
    const rooms = repo.getRooms();
    const state = repo.getState();

    if (req.isCli) {
      return sendCli(
        res,
        renderCliCatalog({
          inventions,
          filters: { era: req.query.era, category: filters.category },
          state,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Catalogue',
        viewName: 'catalog',
        contentHtml: renderCatalogPage({
          inventions,
          rooms,
          filters,
          state,
          tier,
          entropy: state.entropy
        }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get('/invention/:idOrYear', (req, res) => {
    const invention = repo.resolveInvention(req.params.idOrYear);
    const state = repo.getState();

    if (req.isCli) {
      return sendCli(
        res,
        renderCliInvention({
          invention,
          state,
          host: req.get('host'),
          noColor: req.noColor
        }),
        invention ? 200 : 404
      );
    }

    const related = invention
      ? repo.getInventionsByRoom(invention.category_slug).filter((x) => x.id !== invention.id)
      : [];

    if (!invention) res.status(404);
    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: invention ? invention.name : 'Archive introuvable',
        viewName: 'invention',
        contentHtml: renderInventionDetailPage({
          invention,
          related,
          state,
          tier,
          entropy: state.entropy
        }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get(['/salles', '/salles/:slug'], (req, res) => {
    const rooms = repo.getRooms();
    const selectedRoom = req.params.slug ? repo.getRoomBySlug(req.params.slug) : null;
    if (req.params.slug && !selectedRoom) {
      const state = repo.getState();
      if (req.isCli) {
        return sendCli(
          res,
          renderCliMessage({
            title: 'SALLE INTROUVABLE',
            messageLines: [`La salle "${req.params.slug}" n’existe pas. Consultez /salles.`],
            state,
            host: req.get('host'),
            noColor: req.noColor
          }),
          404
        );
      }
    }

    const roomInventions = selectedRoom ? repo.getInventionsByRoom(selectedRoom.slug) : [];
    const state = repo.getState();

    if (req.isCli) {
      return sendCli(
        res,
        renderCliRooms({
          rooms,
          selectedRoom,
          roomInventions,
          state,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: selectedRoom ? selectedRoom.name : 'Salles thématiques',
        viewName: 'rooms',
        contentHtml: renderRoomsPage({
          rooms,
          selectedRoom,
          roomInventions,
          tier,
          entropy: state.entropy
        }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get('/conservateur', (req, res) => {
    const state = repo.getState();
    const inventions = repo.getAllInventions();
    const rooms = repo.getRooms();

    if (req.isCli) {
      return sendCli(
        res,
        renderCliMessage({
          title: 'CONSERVATEUR IA (TERMINAL)',
          messageLines: [
            'Le Conservateur IA peut forger une nouvelle invention prospective (2027–2046) visible immédiatement sur le Web et dans curl :',
            `curl -sL -X POST -d "theme=energie-environnement&year=2039" http://${req.get('host') || 'localhost:3000'}/conservateur/generer`
          ],
          state,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Conservateur IA',
        viewName: 'curator',
        contentHtml: renderCuratorPage({
          inventions,
          rooms,
          prefillQuestion: String(req.query.ask || ''),
          tier
        }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get('/roulette', (req, res) => {
    const state = repo.getState();
    const rooms = repo.getRooms();
    const history = repo.getRecentRouletteHistory(8);
    const wheel = gameService.getWheel();
    const stats = repo.getPlayerRouletteStats(req.player.id);

    if (req.isCli) {
      return sendCli(
        res,
        renderCliRoulette({
          state,
          history,
          wheel,
          stats,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Roulette des inventions',
        viewName: 'roulette',
        contentHtml: renderRoulettePage({
          wheel: wheelPublicView(wheel),
          betModes: summarizeBetModes(wheel, rooms),
          rtpPct: Math.round(ROULETTE_RTP * 100),
          rooms,
          player: req.player,
          history,
          stats,
          preselectInvId: String(req.query.inv || ''),
          tier
        }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get('/tcg', (req, res) => {
    const state = repo.getState();
    const inventions = repo.getAllInventions();
    const rooms = repo.getRooms();
    const match = gameService.getTcgMatch(req.player);

    if (req.isCli) {
      const byId = new Map(inventions.map((i) => [i.id, i]));
      const deckLines = req.player.deck
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((c) => `  ${c.year} ${c.name.slice(0, 34)} — ATK ${c.power} / INN ${c.innovation} / ÉCO ${c.eco_impact}`);
      const matchLine = !match
        ? 'Aucun match en cours.'
        : match.status === 'active'
          ? `Match en cours (${match.difficulty}) : manche ${match.round}/${match.totalRounds}, score ${match.score.player}-${match.score.ai}, critère ${TCG_CRITERION_LABELS[match.currentCriterion]}.`
          : `Dernier match : ${match.result?.outcome === 'win' ? 'VICTOIRE' : match.result?.outcome === 'loss' ? 'DÉFAITE' : 'ÉGALITÉ'} ${match.score.player}-${match.score.ai} (${match.difficulty}).`;
      return sendCli(
        res,
        renderCliMessage({
          title: 'JEU DE CARTES TCG',
          messageLines: [
            `Collection : ${req.player.unlockedCards.length}/${inventions.length} cartes · Victoires : ${req.player.tcg_wins}`,
            'Deck actif :',
            ...deckLines,
            matchLine,
            'Duel en 5 manches contre le Conservateur IA dans le navigateur sur /tcg !'
          ],
          state,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Jeu de cartes TCG',
        viewName: 'tcg',
        contentHtml: renderTcgPage({ boot: buildTcgBoot(req.player, inventions, rooms, match), tier }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get('/casse-site', (req, res) => {
    const state = repo.getState();
    const inventions = repo.getAllInventions();
    const scores = repo.getTopBreakoutScores(10);

    if (req.isCli) {
      return sendCli(
        res,
        renderCliMessage({
          title: 'DÉFI CASSE-SITE — PALMARÈS',
          messageLines: scores.length
            ? scores.map((s, i) => `${i + 1}. ${s.player_name} — ${s.score} pts (niveau ${s.level})`)
            : ['Aucun score enregistré pour le moment. Ouvrez /casse-site dans un navigateur !'],
          state,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Casse-site',
        viewName: 'breakout',
        contentHtml: renderBreakoutPage({ inventions, scores, state, tier }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.get('/optimisations', (req, res) => {
    const state = repo.getState();
    const memUsage = process.memoryUsage();

    if (req.isCli) {
      return sendCli(
        res,
        renderCliOptimizations({
          state,
          memUsage,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }

    return res.sendEroom(({ tier, isFragment }) =>
      renderWebDocument({
        title: 'Optimisations Mémoire & EROOM',
        viewName: 'optimizations',
        contentHtml: renderOptimizationsPage({ state, memUsage, eroomMeta: req.eroom, tier }),
        state,
        player: req.player,
        eroomMeta: req.eroom,
        tier,
        isFragment
      })
    );
  });

  router.post('/invention/:idOrYear/preserver', (req, res) => {
    const ip = req.ip || 'local';
    if (!mutationRateLimiter(ip).allowed) {
      return sendCli(res, 'Trop de requêtes : patientez quelques secondes.', 429);
    }
    const found = repo.resolveInvention(req.params.idOrYear);
    if (!found) {
      return sendCli(
        res,
        renderCliMessage({
          title: 'ARCHIVE INTROUVABLE',
          messageLines: ['Impossible de préserver une invention inexistante.'],
          state: repo.getState(),
          host: req.get('host'),
          noColor: req.noColor
        }),
        404
      );
    }

    const result = repo.preserveInvention(found.id, req.isCli ? 'Curl CLI' : 'Web');
    if (req.isCli) {
      return sendCli(
        res,
        renderCliInvention({
          invention: result.invention,
          state: result.state,
          host: req.get('host'),
          noColor: req.noColor,
          actionBanner: `Sceau de préservation ajouté ! (${result.invention.preservation_votes} sceaux, entropie: ${result.state.entropy}%)`
        })
      );
    }
    return res.redirect(`/invention/${found.id}`);
  });

  router.post('/memoire/restaurer', (req, res) => {
    const ip = req.ip || 'local';
    if (!mutationRateLimiter(ip).allowed) {
      return sendCli(res, 'Trop de requêtes : patientez quelques secondes.', 429);
    }
    const source = req.isCli ? 'Curl CLI' : 'Web';
    const nextState = repo.adjustEntropy(-10.0, `${source} : Stabilisation globale des archives (-10% entropie)`);

    if (req.isCli) {
      return sendCli(
        res,
        renderCliMessage({
          title: 'MÉMOIRE RESTAURÉE',
          messageLines: [
            `Les archives ont été stabilisées depuis le terminal.`,
            `Nouvel indice d'entropie partagé (Web + Curl) : ${nextState.entropy}%`
          ],
          state: nextState,
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }
    return res.redirect('/');
  });

  router.post('/conservateur/generer', (req, res) => {
    const ip = req.ip || 'local';
    if (!aiRateLimiter(ip).allowed) {
      return sendCli(res, 'Limite d’appels IA atteinte, réessayez dans une minute.', 429);
    }
    const created = curatorAI.generateProspectiveInvention({
      categorySlug: req.body?.theme || req.query?.theme,
      year: req.body?.year || req.query?.year
    });
    const state = repo.getState();

    if (req.isCli) {
      return sendCli(
        res,
        renderCliInvention({
          invention: created,
          state,
          host: req.get('host'),
          noColor: req.noColor,
          actionBanner: 'Nouvelle archive prospective forgée par le Conservateur IA (visible Web & Curl) !'
        })
      );
    }
    return res.redirect(`/invention/${created.id}`);
  });

  router.post('/roulette/miser', (req, res) => {
    const ip = req.ip || 'local';
    if (!mutationRateLimiter(ip).allowed) {
      return sendCli(res, 'Trop de requêtes : patientez quelques secondes.', 429);
    }
    const input = { ...(req.query || {}), ...(req.body || {}) };
    let targetType = 'invention';
    let targetValue = input.invention || '2006';
    if (input.salle) {
      targetType = 'room';
      targetValue = input.salle;
    } else if (input.ere) {
      targetType = 'era';
      targetValue = input.ere === 'fictif' ? 'fictional' : input.ere === 'reel' ? 'real' : input.ere;
    } else if (input.rarete) {
      targetType = 'rarity';
      targetValue = input.rarete;
    }
    const bet = clampInt(input.mise ?? 50, 5, 500, 50);

    if (req.player.tokens < bet) {
      repo.updatePlayerTokens(req.player.id, 1000);
      req.player.tokens = 1000;
    }

    const result = gameService.spinRoulette({
      player: req.player,
      targetType,
      targetValue: String(targetValue),
      betAmount: bet,
      source: req.isCli ? 'curl' : 'web'
    });

    const state = repo.getState();
    const history = repo.getRecentRouletteHistory(6);
    if (req.isCli) {
      return sendCli(
        res,
        renderCliRoulette({
          state,
          history,
          lastResult: result,
          wheel: gameService.getWheel(),
          stats: repo.getPlayerRouletteStats(req.player.id),
          host: req.get('host'),
          noColor: req.noColor
        })
      );
    }
    return res.redirect('/roulette');
  });

  return router;
}
