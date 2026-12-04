import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { stripAnsi, visibleLen } from '../src/views/terminal/renderer.js';

function startTestServer() {
  const { app, repo } = createApp({ dbPath: ':memory:' });
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        repo,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              repo.db.close();
              done();
            });
          })
      });
    });
  });
}

function rawRequest(url, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: `${u.pathname}${u.search}`,
        method,
        headers
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            buffer,
            text: buffer.toString('utf8')
          });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function extractCookies(setCookieHeaders = [], jar = {}) {
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders].filter(Boolean);
  for (const line of list) {
    const first = line.split(';')[0];
    const idx = first.indexOf('=');
    if (idx > 0) {
      jar[first.slice(0, idx).trim()] = first.slice(idx + 1).trim();
    }
  }
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

test('Catalogue 2006–2046 : intégrité des champs et distinction réel/fictif', async () => {
  const srv = await startTestServer();
  try {
    const rooms = srv.repo.getRooms();
    assert.equal(rooms.length, 6);

    const invs = srv.repo.getAllInventions();
    assert.ok(invs.length >= 24);

    const inv2006 = srv.repo.resolveInvention('2006');
    assert.ok(inv2006);
    assert.equal(inv2006.year, 2006);
    assert.equal(inv2006.status, 'real');

    for (const inv of invs) {
      assert.ok(inv.name && inv.description && inv.inventor && inv.impact && inv.alt_text);
      assert.ok(inv.year >= 2006 && inv.year <= 2046);
      if (inv.year >= 2027) {
        assert.equal(inv.status, 'fictional', `${inv.name} (${inv.year}) doit être marqué fictif`);
      }
    }

    const realOnly = srv.repo.filterInventions({ status: 'real' });
    const fictOnly = srv.repo.filterInventions({ status: 'fictional' });
    assert.ok(realOnly.length >= 10 && fictOnly.length >= 10);
  } finally {
    await srv.close();
  }
});

test('Défi Curl-moi ça : 0 HTML, UTF-8, <= 80 colonnes et état partagé Web <-> Terminal', async () => {
  const srv = await startTestServer();
  try {
    const cliHeaders = { 'User-Agent': 'curl/8.18.0' };
    const routes = ['/', '/inventions', '/invention/2006', '/salles', '/roulette', '/tcg', '/optimisations'];

    for (const route of routes) {
      const start = Date.now();
      const res = await rawRequest(`${srv.baseUrl}${route}`, { headers: cliHeaders });
      const elapsed = Date.now() - start;

      assert.equal(res.status, 200, `Route curl ${route} doit retourner 200`);
      assert.match(String(res.headers['content-type']), /^text\/plain; charset=utf-8/i);
      assert.ok(elapsed < 2000, `Réponse curl trop lente (${elapsed}ms)`);
      assert.doesNotMatch(res.text, /<\/?(html|head|body|div|script|main|section)\b/i, `Aucun HTML ne doit être envoyé sur ${route}`);

      for (const line of res.text.split('\n')) {
        const w = visibleLen(line);
        assert.ok(w <= 80, `Ligne > 80 colonnes (${w} col) sur ${route}: ${stripAnsi(line)}`);
      }

      if (route === '/') {
        const completeOutput = stripAnsi(res.text).replace(/\\\n\s*/g, ' ');
        for (const commandPart of [
          '?era=real|fictional&cat=...',
          '/invention/2006/preserver',
          '/conservateur/generer',
          '"invention=2006&mise=50"',
          '/roulette/miser',
          '/memoire/restaurer'
        ]) {
          assert.ok(completeOutput.includes(commandPart), `La commande curl doit rester entière : ${commandPart}`);
        }

        for (const line of stripAnsi(res.text).split('\n')) {
          if (/^\s*curl /.test(line) || /^\s{2,}https?:\/\//.test(line)) {
            assert.doesNotMatch(line, /[│┌└┐┘]/, 'Les lignes de commande copiables ne doivent pas contenir le cadre');
          }
        }
      }
    }

    const beforeRes = await rawRequest(`${srv.baseUrl}/api/state`);
    const before = JSON.parse(beforeRes.text);

    const postRes = await rawRequest(`${srv.baseUrl}/invention/2006/preserver`, {
      method: 'POST',
      headers: cliHeaders
    });
    assert.equal(postRes.status, 200);
    assert.match(stripAnsi(postRes.text), /préservation/i);

    const afterRes = await rawRequest(`${srv.baseUrl}/api/state`);
    const after = JSON.parse(afterRes.text);
    assert.equal(after.state.total_preservations, before.state.total_preservations + 1);
    assert.match(after.state.last_event, /Curl CLI/i);

    const genRes = await rawRequest(`${srv.baseUrl}/conservateur/generer`, {
      method: 'POST',
      headers: { ...cliHeaders, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'theme=energie-environnement&year=2042'
    });
    assert.equal(genRes.status, 200);
    assert.match(stripAnsi(genRes.text), /FICTIF \/ PROSPECTIF/);
    const afterGen = JSON.parse((await rawRequest(`${srv.baseUrl}/api/state`)).text);
    assert.equal(afterGen.totalInventions, before.totalInventions + 1);
  } finally {
    await srv.close();
  }
});

test('Défi EROOM : Pn+1 <= (2/3)*Pn sur parcours fragment PJAX ET document autonome', async () => {
  const srv = await startTestServer();
  try {
    const jarPjax = {};
    const pjaxRoutes = ['/', '/catalogue', '/salles', '/invention/2006', '/conservateur', '/roulette', '/tcg', '/casse-site', '/optimisations'];
    let prevBytes = 0;

    for (let i = 0; i < pjaxRoutes.length; i += 1) {
      const headers = {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'text/html',
        'Accept-Encoding': 'br, gzip'
      };
      if (i > 0) headers['X-EROOM-Mode'] = 'fragment';
      const cookieStr = Object.entries(jarPjax)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
      if (cookieStr) headers.Cookie = cookieStr;

      const res = await rawRequest(`${srv.baseUrl}${pjaxRoutes[i]}`, { headers });
      extractCookies(res.headers['set-cookie'], jarPjax);

      assert.equal(res.status, 200);
      const bytes = res.buffer.byteLength;
      const reported = Number(res.headers['x-eroom-bytes']);
      assert.equal(bytes, reported, 'X-EROOM-Bytes doit correspondre exactement au payload réel');

      if (i > 0) {
        const minThreshold = config.eroom.minFragmentBytes;
        const limit = Math.max(minThreshold, Math.floor((prevBytes * 2) / 3));
        assert.ok(
          bytes <= limit,
          `EROOM PJAX étape ${i + 1} (${pjaxRoutes[i]}) : ${bytes} o > limite ${limit} o (précédent=${prevBytes} o)`
        );
      }
      prevBytes = bytes;
    }

    const jarDoc = {};
    const docRoutes = ['/', '/catalogue', '/salles', '/invention/2006', '/roulette', '/optimisations'];
    let prevDocBytes = 0;

    for (let i = 0; i < docRoutes.length; i += 1) {
      const headers = { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html' };
      const cookieStr = Object.entries(jarDoc)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
      if (cookieStr) headers.Cookie = cookieStr;

      const res = await rawRequest(`${srv.baseUrl}${docRoutes[i]}`, { headers });
      extractCookies(res.headers['set-cookie'], jarDoc);

      assert.equal(res.status, 200);
      const bytes = res.buffer.byteLength;
      if (i > 0) {
        const limit = Math.max(config.eroom.minDocumentBytes, Math.floor((prevDocBytes * 2) / 3));
        assert.ok(
          bytes <= limit,
          `EROOM Document étape ${i + 1} (${docRoutes[i]}) : ${bytes} o > limite ${limit} o (précédent=${prevDocBytes} o)`
        );
      }
      prevDocBytes = bytes;
    }
  } finally {
    await srv.close();
  }
});

test('Fonctionnalités interactives : Conservateur IA, Roulette, TCG & Casse-site', async () => {
  const srv = await startTestServer();
  try {
    const jar = {};
    const initRes = await rawRequest(`${srv.baseUrl}/api/state`);
    const cookieHeader = extractCookies(initRes.headers['set-cookie'], jar);

    const askRes = await rawRequest(`${srv.baseUrl}/api/curator/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ question: 'Parle-moi de CRISPR-Cas9', level: 'technique' })
    });
    assert.equal(askRes.status, 200);
    const askJson = JSON.parse(askRes.text);
    assert.match(askJson.answer, /CRISPR/i);

    const cmpRes = await rawRequest(`${srv.baseUrl}/api/curator/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ idA: '2006', idB: '2035' })
    });
    assert.equal(cmpRes.status, 200);
    assert.match(JSON.parse(cmpRes.text).synthesis, /29 ans/);

    const oddsRes = await rawRequest(`${srv.baseUrl}/api/roulette/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ targetType: 'era', targetValue: 'real', betAmount: 50 })
    });
    assert.equal(oddsRes.status, 200);
    const odds = JSON.parse(oddsRes.text).analysis;
    assert.equal(odds.segments, 12);
    assert.equal(odds.probabilityPct, 50);
    assert.equal(odds.multiplier, 1.9);

    const badTarget = await rawRequest(`${srv.baseUrl}/api/roulette/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ targetType: 'room', targetValue: 'salle-inexistante', betAmount: 50 })
    });
    assert.equal(badTarget.status, 400);

    const spinRes = await rawRequest(`${srv.baseUrl}/api/roulette/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ targetType: 'era', targetValue: 'real', betAmount: 50 })
    });
    assert.equal(spinRes.status, 200);
    const spinJson = JSON.parse(spinRes.text);
    assert.equal(spinJson.ok, true);
    assert.equal(spinJson.wheel[spinJson.landedIndex].id, spinJson.landedInvention.id);
    assert.equal(spinJson.won, spinJson.landedInvention.status === 'real');
    assert.equal(spinJson.stats.spins, 1);

    const raritySpin = await rawRequest(`${srv.baseUrl}/api/roulette/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ targetType: 'rarity', targetValue: 'Légendaire', betAmount: 10 })
    });
    assert.equal(raritySpin.status, 200);
    const rarityJson = JSON.parse(raritySpin.text);
    assert.equal(rarityJson.won, rarityJson.landedInvention.rarity === 'Légendaire');

    const badSpin = await rawRequest(`${srv.baseUrl}/api/roulette/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ targetType: 'era', targetValue: 'real', betAmount: 4999 })
    });
    assert.equal(badSpin.status, 400);

    const post = (url, body) =>
      rawRequest(`${srv.baseUrl}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
        body: JSON.stringify(body)
      });
    const startRes = await post('/api/tcg/match/start', { difficulty: 'oracle' });
    assert.equal(startRes.status, 200);
    let match = JSON.parse(startRes.text).match;
    assert.equal(match.status, 'active');
    assert.equal(match.playerDeck.length, 5);
    assert.equal(match.aiHand.length, 5);
    assert.ok(match.aiHand.every((c) => c.hidden && !c.name), 'La main de l’IA doit rester cachée');

    const outside = await post('/api/tcg/match/play', { cardId: 9999 });
    assert.equal(outside.status, 400);

    const firstCard = match.playerDeck[0].id;
    const r1 = await post('/api/tcg/match/play', { cardId: firstCard, joker: 'eco_impact' });
    assert.equal(r1.status, 200);
    const r1Json = JSON.parse(r1.text);
    assert.equal(r1Json.round.criterion, 'eco_impact');
    assert.equal(r1Json.match.jokerAvailable, false);

    assert.equal((await post('/api/tcg/match/play', { cardId: firstCard })).status, 400);
    match = r1Json.match;
    let finished = r1Json.finished;
    for (const card of match.playerDeck.filter((c) => !c.used)) {
      if (finished) break;
      const r = await post('/api/tcg/match/play', { cardId: card.id });
      assert.equal(r.status, 200);
      const rj = JSON.parse(r.text);
      finished = rj.finished;
      match = rj.match;
    }
    assert.equal(match.status, 'finished');
    assert.ok(['win', 'loss', 'draw'].includes(match.result.outcome));
    assert.ok(match.score.player + match.score.ai <= 5);
    assert.ok(match.aiHand.every((c) => c.name), 'La main de l’IA est révélée en fin de match');
    assert.equal((await post('/api/tcg/match/play', { cardId: firstCard })).status, 400);

    const brkRes = await rawRequest(`${srv.baseUrl}/api/breakout/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ playerName: '<script>alert(1)</script>Ada', score: 450, level: 2, bricksBroken: 16 })
    });
    assert.equal(brkRes.status, 200);
    const brkJson = JSON.parse(brkRes.text);
    assert.ok(brkJson.bonusTokens > 0);
    assert.doesNotMatch(brkJson.scores[0].player_name, /[<>]/);
  } finally {
    await srv.close();
  }
});
