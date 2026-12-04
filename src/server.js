import { config } from './config.js';
import { createApp } from './app.js';

const { app, repo } = createApp({ dbPath: config.dbPath });

const server = app.listen(config.port, () => {
  console.log(`◈ Le musée des réussites de l’Humanité prêt sur http://localhost:${config.port}`);
  console.log(`  Mode terminal : curl -sL --max-time 10 http://localhost:${config.port}/`);
});

function shutdown() {
  server.close(() => {
    repo.db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
