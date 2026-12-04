import crypto from 'node:crypto';
import { config } from '../config.js';
import { createRateLimiter, parseCookies, signToken, verifyToken } from '../utils/security.js';

export const aiRateLimiter = createRateLimiter({ windowMs: 60_000, max: 25, maxEntries: 1500 });
export const mutationRateLimiter = createRateLimiter({ windowMs: 60_000, max: 60, maxEntries: 1500 });

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  if (!req.isCli) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    );
  }
  next();
}

export function attachCookies(req, _res, next) {
  req.cookies = parseCookies(req.headers.cookie);
  next();
}

export function attachPlayerSession(repo) {
  return function playerSessionMiddleware(req, res, next) {
    if (req.isCli) {
      req.player = repo.getOrCreatePlayer('cli_guest');
      return next();
    }

    const rawCookie = req.cookies?.ndc_player;
    let playerId = rawCookie ? verifyToken(rawCookie, config.sessionSecret) : null;

    if (!playerId || !/^[a-zA-Z0-9_-]{8,64}$/.test(playerId)) {
      playerId = `vis_${crypto.randomBytes(12).toString('hex')}`;
      const signed = signToken(playerId, config.sessionSecret);
      res.append(
        'Set-Cookie',
        `ndc_player=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
      );
    }

    req.player = repo.getOrCreatePlayer(playerId);
    next();
  };
}
