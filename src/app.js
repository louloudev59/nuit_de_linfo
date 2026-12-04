import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import { config } from './config.js';
import { createDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { detectClient } from './middleware/clientDetector.js';
import { attachEroom } from './middleware/eroom.js';
import { attachCookies, attachPlayerSession, securityHeaders } from './middleware/security.js';
import { createApiRouter } from './routes/apiRoutes.js';
import { createMuseumRouter } from './routes/museumRoutes.js';
import { createCuratorService } from './services/curatorAI.js';
import { createGameService } from './services/gameService.js';
import { renderCliMessage } from './views/terminal/renderer.js';

function loadCompressedAsset(filePath, contentType) {
  const raw = fs.readFileSync(filePath);
  return {
    contentType,
    raw,
    gz: zlib.gzipSync(raw, { level: 9 }),
    br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } })
  };
}

export function createApp({ dbPath = config.dbPath } = {}) {
  const repo = createDatabase(dbPath);
  seedDatabase(repo);

  const curatorAI = createCuratorService(repo);
  const gameService = createGameService(repo, curatorAI);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '16kb' }));
  app.use(detectClient);
  app.use(securityHeaders);
  app.use(attachCookies);

  const assets = new Map([
    ['/assets/museum.css', loadCompressedAsset(path.join(config.rootDir, 'public/css/museum.css'), 'text/css; charset=utf-8')],
    ['/assets/museum.js', loadCompressedAsset(path.join(config.rootDir, 'public/js/museum.js'), 'text/javascript; charset=utf-8')]
  ]);

  app.get(['/assets/museum.css', '/assets/museum.js'], (req, res) => {
    const asset = assets.get(req.path);
    if (!asset) return res.status(404).end();
    const enc = String(req.headers['accept-encoding'] || '').toLowerCase();
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Vary', 'Accept-Encoding');

    if (enc.includes('br')) {
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Content-Length', String(asset.br.byteLength));
      return res.send(asset.br);
    }
    if (enc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', String(asset.gz.byteLength));
      return res.send(asset.gz);
    }
    res.setHeader('Content-Length', String(asset.raw.byteLength));
    return res.send(asset.raw);
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy', memoryMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)) });
  });

  app.use(attachPlayerSession(repo));
  app.use('/api', createApiRouter(repo, curatorAI, gameService));
  app.use(attachEroom);
  app.use('/', createMuseumRouter(repo, curatorAI, gameService));

  app.use((req, res) => {
    if (req.isCli) {
      res.status(404).setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(
        `${renderCliMessage({
          title: 'ROUTE INTROUVABLE (404)',
          messageLines: [`La route "${req.path}" n’existe pas dans les archives. Essayez / ou /inventions.`],
          state: repo.getState(),
          host: req.get('host'),
          noColor: req.noColor
        })}\n`
      );
    }
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'Endpoint introuvable.' });
    }
    return res.status(404).type('text/html; charset=utf-8').send('<!doctype html><html lang="fr"><meta charset="utf-8"><title>404</title><body><h1>Archive introuvable</h1><p><a href="/">Retour à l’accueil</a></p></body></html>');
  });

  app.use((err, req, res, _next) => {
    if (req.isCli) {
      res.status(500).setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send('Erreur interne du serveur du musée.\n');
    }
    if (req.path.startsWith('/api')) {
      return res.status(500).json({ error: 'Erreur interne du serveur.' });
    }
    return res.status(500).type('text/plain; charset=utf-8').send('Erreur interne du serveur.');
  });

  return { app, repo, curatorAI, gameService };
}
