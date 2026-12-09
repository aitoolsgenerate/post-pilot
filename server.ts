import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { config } from './server/config.ts';
import { attachUser } from './server/middleware.ts';
import { authRouter, handleFacebookCallback } from './server/routes/auth.ts';
import { businessRouter } from './server/routes/business.ts';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(attachUser);

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'postpilot', mode: config.nodeEnv });
  });

  // Facebook OAuth callback routes (handle both with and without trailing slash)
  app.get(['/auth/facebook/callback', '/auth/facebook/callback/'], handleFacebookCallback);

  // API routers
  app.use(authRouter);
  app.use(businessRouter);

  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`PostPilot server listening on http://0.0.0.0:${config.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PostPilot server:', err);
  process.exit(1);
});
