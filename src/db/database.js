import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      year INTEGER NOT NULL CHECK(year >= 2006 AND year <= 2046),
      category_slug TEXT NOT NULL REFERENCES rooms(slug),
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      inventor TEXT NOT NULL,
      svg_motif TEXT NOT NULL DEFAULT 'orbit',
      alt_text TEXT NOT NULL,
      impact TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('real', 'fictional')),
      importance INTEGER NOT NULL CHECK(importance >= 1 AND importance <= 5),
      power INTEGER NOT NULL CHECK(power >= 10 AND power <= 100),
      innovation INTEGER NOT NULL CHECK(innovation >= 10 AND innovation <= 100),
      eco_impact INTEGER NOT NULL CHECK(eco_impact >= 10 AND eco_impact <= 100),
      rarity TEXT NOT NULL CHECK(rarity IN ('Commune', 'Rare', 'Épique', 'Légendaire')),
      preservation_votes INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT 'curator_seed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_inventions_year ON inventions(year);
    CREATE INDEX IF NOT EXISTS idx_inventions_category ON inventions(category_slug);
    CREATE INDEX IF NOT EXISTS idx_inventions_status ON inventions(status);

    CREATE TABLE IF NOT EXISTS museum_state (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      entropy REAL NOT NULL DEFAULT 14.0,
      total_visits INTEGER NOT NULL DEFAULT 1,
      total_preservations INTEGER NOT NULL DEFAULT 0,
      community_pot INTEGER NOT NULL DEFAULT 2500,
      last_event TEXT NOT NULL DEFAULT 'Ouverture des archives temporelles 2006–2046',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      tokens INTEGER NOT NULL DEFAULT 1000,
      unlocked_cards_json TEXT NOT NULL,
      deck_json TEXT NOT NULL,
      tcg_wins INTEGER NOT NULL DEFAULT 0,
      roulette_wins INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roulette_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id TEXT NOT NULL,
      target_label TEXT NOT NULL,
      bet_amount INTEGER NOT NULL,
      payout INTEGER NOT NULL,
      won INTEGER NOT NULL,
      event_name TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'web',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_roulette_player ON roulette_history(player_id, id);

    CREATE TABLE IF NOT EXISTS tcg_matches (
      player_id TEXT PRIMARY KEY,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS breakout_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_name TEXT NOT NULL,
      score INTEGER NOT NULL,
      level INTEGER NOT NULL,
      bricks_broken INTEGER NOT NULL,
      source TEXT NOT NULL DEFAULT 'web',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.prepare(`
    INSERT OR IGNORE INTO museum_state (id, entropy, total_visits, total_preservations, community_pot, last_event)
    VALUES (1, 14.0, 1, 0, 2500, 'Ouverture des archives temporelles 2006–2046')
  `).run();

  const stmts = {
    getRooms: db.prepare('SELECT * FROM rooms ORDER BY display_order ASC'),
    getRoomBySlug: db.prepare('SELECT * FROM rooms WHERE slug = ?'),
    getAllInventions: db.prepare(`
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      ORDER BY i.year ASC, i.id ASC
    `),
    getFeaturedInventions: db.prepare(`
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      ORDER BY i.importance DESC, i.preservation_votes DESC, i.year ASC
      LIMIT ?
    `),
    getInventionById: db.prepare(`
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      WHERE i.id = ?
    `),
    getInventionBySlug: db.prepare(`
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      WHERE i.slug = ?
    `),
    getInventionByYear: db.prepare(`
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      WHERE i.year = ?
      ORDER BY i.importance DESC, i.id ASC
      LIMIT 1
    `),
    getInventionsByRoom: db.prepare(`
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      WHERE i.category_slug = ?
      ORDER BY i.year ASC
    `),
    getState: db.prepare('SELECT * FROM museum_state WHERE id = 1'),
    getPlayer: db.prepare('SELECT * FROM players WHERE id = ?'),
    insertPlayer: db.prepare(`
      INSERT INTO players (id, tokens, unlocked_cards_json, deck_json)
      VALUES (?, ?, ?, ?)
    `),
    updatePlayerTokens: db.prepare(`
      UPDATE players SET tokens = ?, updated_at = datetime('now') WHERE id = ?
    `),
    updatePlayerCards: db.prepare(`
      UPDATE players
      SET unlocked_cards_json = ?, deck_json = ?, tcg_wins = ?, updated_at = datetime('now')
      WHERE id = ?
    `),
    updatePlayerRouletteWin: db.prepare(`
      UPDATE players
      SET tokens = ?, roulette_wins = roulette_wins + 1, updated_at = datetime('now')
      WHERE id = ?
    `),
    insertRouletteHistory: db.prepare(`
      INSERT INTO roulette_history (player_id, target_label, bet_amount, payout, won, event_name, source)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `),
    getRecentRouletteHistory: db.prepare(`
      SELECT * FROM roulette_history ORDER BY id DESC LIMIT ?
    `),
    getPlayerRouletteHistory: db.prepare(`
      SELECT * FROM roulette_history WHERE player_id = ? ORDER BY id DESC LIMIT ?
    `),
    getPlayerRouletteStats: db.prepare(`
      SELECT COUNT(*) AS spins,
             COALESCE(SUM(won), 0) AS wins,
             COALESCE(SUM(payout - bet_amount), 0) AS net,
             COALESCE(MAX(CASE WHEN won = 1 THEN payout - bet_amount END), 0) AS best_win
      FROM roulette_history WHERE player_id = ?
    `),
    getTcgMatch: db.prepare('SELECT state_json FROM tcg_matches WHERE player_id = ?'),
    upsertTcgMatch: db.prepare(`
      INSERT INTO tcg_matches (player_id, state_json, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(player_id) DO UPDATE SET state_json = excluded.state_json, updated_at = datetime('now')
    `),
    deleteTcgMatch: db.prepare('DELETE FROM tcg_matches WHERE player_id = ?'),
    insertBreakoutScore: db.prepare(`
      INSERT INTO breakout_scores (player_name, score, level, bricks_broken, source)
      VALUES (?, ?, ?, ?, ?)
    `),
    getTopBreakoutScores: db.prepare(`
      SELECT * FROM breakout_scores ORDER BY score DESC, id ASC LIMIT ?
    `)
  };

  function filterInventions({ year, category, importance, status, search } = {}) {
    const clauses = [];
    const params = [];

    if (year !== undefined && year !== '' && year !== null) {
      if (year === 'real-era') {
        clauses.push('i.year <= 2026');
      } else if (year === 'future-era') {
        clauses.push('i.year >= 2027');
      } else {
        const parsed = Number.parseInt(String(year), 10);
        if (Number.isFinite(parsed)) {
          clauses.push('i.year = ?');
          params.push(parsed);
        }
      }
    }

    if (category) {
      clauses.push('i.category_slug = ?');
      params.push(String(category));
    }

    if (importance !== undefined && importance !== '' && importance !== null) {
      const imp = Number.parseInt(String(importance), 10);
      if (Number.isFinite(imp)) {
        clauses.push('i.importance >= ?');
        params.push(imp);
      }
    }

    if (status === 'real' || status === 'fictional') {
      clauses.push('i.status = ?');
      params.push(status);
    }

    if (search && String(search).trim()) {
      const q = `%${String(search).trim().slice(0, 80)}%`;
      clauses.push('(i.name LIKE ? OR i.description LIKE ? OR i.inventor LIKE ? OR i.impact LIKE ?)');
      params.push(q, q, q, q);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const sql = `
      SELECT i.*, r.name AS category_name, r.accent_color
      FROM inventions i
      JOIN rooms r ON r.slug = i.category_slug
      ${whereSql}
      ORDER BY i.year ASC, i.importance DESC, i.id ASC
    `;
    return db.prepare(sql).all(...params);
  }

  function resolveInvention(idOrYearOrSlug) {
    const raw = String(idOrYearOrSlug || '').trim();
    if (!raw) return null;
    if (/^\d+$/.test(raw)) {
      const num = Number.parseInt(raw, 10);
      if (num >= 2006 && num <= 2046) {
        return stmts.getInventionByYear.get(num) || stmts.getInventionById.get(num) || null;
      }
      return stmts.getInventionById.get(num) || null;
    }
    return stmts.getInventionBySlug.get(raw) || null;
  }

  function getOrCreatePlayer(playerId) {
    let player = stmts.getPlayer.get(playerId);
    if (!player) {
      const starterIds = stmts.getAllInventions.all().slice(0, 8).map((inv) => inv.id);
      const deckIds = starterIds.slice(0, 5);
      stmts.insertPlayer.run(playerId, 1000, JSON.stringify(starterIds), JSON.stringify(deckIds));
      player = stmts.getPlayer.get(playerId);
    }
    return {
      ...player,
      unlockedCards: JSON.parse(player.unlocked_cards_json),
      deck: JSON.parse(player.deck_json)
    };
  }

  const preserveInventionTx = db.transaction((inventionId, sourceLabel) => {
    const inv = stmts.getInventionById.get(inventionId);
    if (!inv) return null;
    db.prepare('UPDATE inventions SET preservation_votes = preservation_votes + 1 WHERE id = ?').run(inventionId);
    const current = stmts.getState.get();
    const nextEntropy = Math.max(0, Number((current.entropy - 2.5).toFixed(1)));
    const eventText = `${sourceLabel} : "${inv.name}" (${inv.year}) préservée (-2,5% entropie)`;
    db.prepare(`
      UPDATE museum_state
      SET entropy = ?, total_preservations = total_preservations + 1, last_event = ?, updated_at = datetime('now')
      WHERE id = 1
    `).run(nextEntropy, eventText);
    return {
      invention: stmts.getInventionById.get(inventionId),
      state: stmts.getState.get()
    };
  });

  const adjustEntropyTx = db.transaction((delta, eventText, potDelta = 0) => {
    const current = stmts.getState.get();
    const nextEntropy = Math.min(95, Math.max(0, Number((current.entropy + delta).toFixed(1))));
    const nextPot = Math.max(500, current.community_pot + potDelta);
    db.prepare(`
      UPDATE museum_state
      SET entropy = ?, community_pot = ?, last_event = ?, updated_at = datetime('now')
      WHERE id = 1
    `).run(nextEntropy, nextPot, eventText);
    return stmts.getState.get();
  });

  const recordVisitTx = db.transaction(() => {
    const current = stmts.getState.get();
    const nextEntropy = Math.min(82, Number((current.entropy + 0.4).toFixed(1)));
    db.prepare(`
      UPDATE museum_state
      SET total_visits = total_visits + 1, entropy = ?, updated_at = datetime('now')
      WHERE id = 1
    `).run(nextEntropy);
    return stmts.getState.get();
  });

  function insertGeneratedInvention(invData) {
    const existing = stmts.getInventionBySlug.get(invData.slug);
    if (existing) return existing;

    const info = db.prepare(`
      INSERT INTO inventions (
        slug, name, year, category_slug, summary, description, inventor,
        svg_motif, alt_text, impact, status, importance, power, innovation, eco_impact, rarity, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invData.slug,
      invData.name,
      invData.year,
      invData.category_slug,
      invData.summary,
      invData.description,
      invData.inventor,
      invData.svg_motif || 'neural',
      invData.alt_text,
      invData.impact,
      'fictional',
      invData.importance,
      invData.power,
      invData.innovation,
      invData.eco_impact,
      invData.rarity,
      'ai_curator'
    );

    const created = stmts.getInventionById.get(info.lastInsertRowid);
    adjustEntropyTx(1.0, `Conservateur IA : Nouvelle archive prospective "${created.name}" (${created.year})`);
    return created;
  }

  return {
    db,
    getRooms: () => stmts.getRooms.all(),
    getRoomBySlug: (slug) => stmts.getRoomBySlug.get(slug),
    getAllInventions: () => stmts.getAllInventions.all(),
    getFeaturedInventions: (limit = 6) => stmts.getFeaturedInventions.all(limit),
    getInventionsByRoom: (slug) => stmts.getInventionsByRoom.all(slug),
    filterInventions,
    resolveInvention,
    getInventionById: (id) => stmts.getInventionById.get(id),
    getState: () => stmts.getState.get(),
    recordVisit: () => recordVisitTx(),
    preserveInvention: (id, sourceLabel = 'Web') => preserveInventionTx(id, sourceLabel),
    adjustEntropy: (delta, eventText, potDelta = 0) => adjustEntropyTx(delta, eventText, potDelta),
    insertGeneratedInvention,
    getOrCreatePlayer,
    updatePlayerTokens: (playerId, tokens) => stmts.updatePlayerTokens.run(tokens, playerId),
    updatePlayerCards: (playerId, unlocked, deck, tcgWins) =>
      stmts.updatePlayerCards.run(JSON.stringify(unlocked), JSON.stringify(deck), tcgWins, playerId),
    recordRouletteSpin: ({ playerId, newTokens, won, targetLabel, betAmount, payout, eventName, source = 'web' }) => {
      const tx = db.transaction(() => {
        if (won) {
          stmts.updatePlayerRouletteWin.run(newTokens, playerId);
        } else {
          stmts.updatePlayerTokens.run(newTokens, playerId);
        }
        stmts.insertRouletteHistory.run(playerId, targetLabel, betAmount, payout, won ? 1 : 0, eventName, source);
      });
      tx();
    },
    getRecentRouletteHistory: (limit = 10) => stmts.getRecentRouletteHistory.all(limit),
    getPlayerRouletteStats: (playerId, recentLimit = 20) => {
      const agg = stmts.getPlayerRouletteStats.get(playerId);
      const recent = stmts.getPlayerRouletteHistory.all(playerId, recentLimit);
      let streak = 0;
      const streakWon = recent.length ? recent[0].won === 1 : false;
      for (const h of recent) {
        if ((h.won === 1) !== streakWon) break;
        streak += 1;
      }
      return {
        spins: agg.spins,
        wins: agg.wins,
        winRatePct: agg.spins ? Math.round((agg.wins / agg.spins) * 100) : 0,
        net: agg.net,
        bestWin: agg.best_win,
        streak: recent.length ? { type: streakWon ? 'win' : 'loss', length: streak } : null
      };
    },
    getTcgMatch: (playerId) => {
      const row = stmts.getTcgMatch.get(playerId);
      if (!row) return null;
      try {
        return JSON.parse(row.state_json);
      } catch {
        return null;
      }
    },
    saveTcgMatch: (playerId, match) => stmts.upsertTcgMatch.run(playerId, JSON.stringify(match)),
    deleteTcgMatch: (playerId) => stmts.deleteTcgMatch.run(playerId),
    transaction: (fn) => db.transaction(fn)(),
    addBreakoutScore: ({ playerName, score, level, bricksBroken, source = 'web' }) => {
      stmts.insertBreakoutScore.run(playerName, score, level, bricksBroken, source);
      return stmts.getTopBreakoutScores.all(10);
    },
    getTopBreakoutScores: (limit = 10) => stmts.getTopBreakoutScores.all(limit)
  };
}
