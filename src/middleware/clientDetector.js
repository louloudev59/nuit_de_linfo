const CLI_USER_AGENT_RE = /\b(curl|wget|httpie|libcurl|fetch|lynx|w3m)\b/i;

export function detectClient(req, _res, next) {
  const ua = String(req.headers['user-agent'] || '');
  const accept = String(req.headers.accept || '');
  const format = String(req.query?.format || '').toLowerCase();

  if (format === 'web') {
    req.isCli = false;
  } else if (format === 'cli' || format === 'text' || format === 'ansi') {
    req.isCli = true;
  } else if (CLI_USER_AGENT_RE.test(ua)) {
    req.isCli = true;
  } else if (accept.includes('text/plain') && !accept.includes('text/html')) {
    req.isCli = true;
  } else {
    req.isCli = false;
  }

  req.noColor =
    req.query?.color === '0' ||
    req.query?.noColor === '1' ||
    String(req.headers['x-no-color'] || '') === '1';

  next();
}
