import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const ephemeralSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number.parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  rootDir: ROOT_DIR,
  dbPath: process.env.DB_PATH || path.join(ROOT_DIR, 'data', 'museum.sqlite'),
  sessionSecret: process.env.SESSION_SECRET || ephemeralSecret,
  eroom: {
    minDocumentBytes: 1200,
    minFragmentBytes: 480,
    ratioNum: 2,
    ratioDen: 3
  },
  memory: {
    maxClientMb: 300
  },
  ai: {
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    timeoutMs: 4500
  }
};
