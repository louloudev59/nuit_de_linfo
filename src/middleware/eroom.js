import zlib from 'node:zlib';
import { config } from '../config.js';
import { signToken, verifyToken } from '../utils/security.js';

function encodePayload(text, acceptEncoding = '') {
  const raw = Buffer.from(text, 'utf8');
  const enc = String(acceptEncoding).toLowerCase();

  if (enc.includes('br')) {
    return {
      buffer: zlib.brotliCompressSync(raw, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 }
      }),
      encoding: 'br',
      rawBytes: raw.byteLength
    };
  }
  if (enc.includes('gzip')) {
    return {
      buffer: zlib.gzipSync(raw, { level: 7 }),
      encoding: 'gzip',
      rawBytes: raw.byteLength
    };
  }
  return {
    buffer: raw,
    encoding: null,
    rawBytes: raw.byteLength
  };
}

function readEroomState(req) {
  if (req.query?.eroom === 'reset') {
    return { step: 0, prevBytes: 0, totalBytes: 0, history: [] };
  }
  const cookieVal = req.cookies?.ndc_eroom;
  if (!cookieVal) {
    return { step: 0, prevBytes: 0, totalBytes: 0, history: [] };
  }
  const verified = verifyToken(cookieVal, config.sessionSecret);
  if (!verified) {
    return { step: 0, prevBytes: 0, totalBytes: 0, history: [] };
  }
  try {
    const parsed = JSON.parse(verified);
    if (!parsed || typeof parsed !== 'object') {
      return { step: 0, prevBytes: 0, totalBytes: 0, history: [] };
    }
    return {
      step: Number.isFinite(parsed.step) ? parsed.step : 0,
      prevBytes: Number.isFinite(parsed.prevBytes) ? parsed.prevBytes : 0,
      totalBytes: Number.isFinite(parsed.totalBytes) ? parsed.totalBytes : 0,
      history: Array.isArray(parsed.history) ? parsed.history.slice(-8) : []
    };
  } catch {
    return { step: 0, prevBytes: 0, totalBytes: 0, history: [] };
  }
}

export function attachEroom(req, res, next) {
  const isFragment = req.headers['x-eroom-mode'] === 'fragment' || req.query?.fragment === '1';
  const minBytes = isFragment ? config.eroom.minFragmentBytes : config.eroom.minDocumentBytes;
  const state = req.isCli ? { step: 0, prevBytes: 0, totalBytes: 0, history: [] } : readEroomState(req);
  const nextStep = state.step + 1;

  const maxAllowedBytes =
    state.step >= 1 && state.prevBytes > 0
      ? Math.max(minBytes, Math.floor((state.prevBytes * config.eroom.ratioNum) / config.eroom.ratioDen))
      : null;

  req.eroom = {
    step: nextStep,
    prevBytes: state.prevBytes,
    totalBytesBefore: state.totalBytes,
    maxAllowedBytes,
    minBytes,
    isFragment,
    history: state.history
  };

  res.sendEroom = function sendEroom(renderTierFn) {
    const acceptEnc = req.headers['accept-encoding'] || '';
    let startTier = 1;
    if (nextStep === 2) startTier = 2;
    else if (nextStep === 3) startTier = 3;
    else if (nextStep === 4) startTier = 4;
    else if (nextStep >= 5) startTier = 5;

    let chosenTier = startTier;
    let html = '';
    let encoded = null;

    for (let tier = startTier; tier <= 6; tier += 1) {
      chosenTier = tier;
      html = renderTierFn({
        tier,
        isFragment,
        maxAllowedBytes,
        minBytes,
        step: nextStep,
        prevBytes: state.prevBytes,
        totalBytesBefore: state.totalBytes,
        history: state.history
      });
      encoded = encodePayload(html, acceptEnc);
      if (!maxAllowedBytes || encoded.buffer.byteLength <= maxAllowedBytes) {
        break;
      }
    }

    const currentBytes = encoded.buffer.byteLength;
    const nextTotal = state.totalBytes + currentBytes;
    const nextTarget = Math.max(minBytes, Math.floor((currentBytes * config.eroom.ratioNum) / config.eroom.ratioDen));
    const ratioVsPrev =
      state.prevBytes > 0 ? Number(((currentBytes / state.prevBytes) * 100).toFixed(1)) : 100;

    const updatedHistory = [
      ...state.history,
      {
        step: nextStep,
        path: req.path,
        bytes: currentBytes,
        rawBytes: encoded.rawBytes,
        tier: chosenTier,
        ratio: ratioVsPrev
      }
    ].slice(-8);

    const cookiePayload = JSON.stringify({
      step: nextStep,
      prevBytes: currentBytes,
      totalBytes: nextTotal,
      history: updatedHistory
    });

    if (!req.isCli) {
      const signed = signToken(cookiePayload, config.sessionSecret);
      res.append(
        'Set-Cookie',
        `ndc_eroom=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`
      );
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Vary', 'Accept-Encoding, User-Agent, X-EROOM-Mode');
    res.setHeader('Cache-Control', 'no-store');
    if (encoded.encoding) {
      res.setHeader('Content-Encoding', encoded.encoding);
    }
    res.setHeader('Content-Length', String(currentBytes));
    res.setHeader('X-EROOM-Step', String(nextStep));
    res.setHeader('X-EROOM-Tier', String(chosenTier));
    res.setHeader('X-EROOM-Bytes', String(currentBytes));
    res.setHeader('X-EROOM-Raw-Bytes', String(encoded.rawBytes));
    res.setHeader('X-EROOM-Prev-Bytes', String(state.prevBytes));
    res.setHeader('X-EROOM-Max-Next', String(nextTarget));
    res.setHeader('X-EROOM-Session-Total', String(nextTotal));
    res.setHeader('X-EROOM-Min-Threshold', String(minBytes));

    return res.status(200).send(encoded.buffer);
  };

  next();
}
