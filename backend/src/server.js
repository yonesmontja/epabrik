const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { getDb } = require('./db/database');
const { seedIfEmpty } = require('./db/seed');
const { attachUser } = require('./middleware/auth');
const { createApiRouter } = require('./routes/api');
const { startAutomationScheduler, stopAutomationScheduler } = require('./services/automationEngine');

function createApp() {
  const db = getDb();
  seedIfEmpty(db);

  const app = express();
  // Trust reverse proxy headers from Cloudflare Tunnel (CF-Connecting-IP, X-Forwarded-Proto, X-Forwarded-For)
  app.set('trust proxy', true);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.use(
    cors(
      allowedOrigins.length
        ? {
            origin: (origin, cb) => {
              if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
              return cb(new Error('Origin tidak diizinkan oleh kebijakan CORS.'));
            },
            credentials: true,
          }
        : undefined
    )
  );
  app.use(express.json({ limit: '25mb' }));
  app.use(attachUser);

  // Serve uploaded/extracted WhatsApp media assets (photos/videos) persistently
  const waMediaDir = path.join(__dirname, '..', 'data', 'wa_media');
  fs.mkdirSync(waMediaDir, { recursive: true });
  app.use('/wa-media', express.static(waMediaDir));

  // REST API routes
  app.use('/api', createApiRouter());

  // Serve built React SPA if present
  const webDistDir = path.join(__dirname, '..', '..', 'web', 'dist');
  if (fs.existsSync(webDistDir)) {
    app.use(express.static(webDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/wa-media')) return next();
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({
        error:
          'Ukuran file/kiriman melebihi batas 25 MB per permintaan. Untuk ekspor WhatsApp .zip besar (hingga 2 GB+), aplikasi mengekstrak teks chat di browser secara otomatis sehingga hanya teks ringan yang dikirim ke server.',
      });
    }
    console.error('[MARTEN API Error]', err);
    res.status(500).json({ error: 'Terjadi kesalahan internal server.', detail: err.message });
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 4000);
  const HOST = process.env.HOST || '0.0.0.0';
  const PUBLIC_URL = process.env.PUBLIC_URL || '';
  const app = createApp();
  if (process.env.MARTEN_DISABLE_SCHEDULER !== '1') {
    startAutomationScheduler(getDb(), { tickMs: 60000, runInitialBootPass: true });
  }
  const server = app.listen(PORT, HOST, () => {
    const autoCount = (() => {
      try {
        return getDb().prepare('SELECT COUNT(*) AS cnt FROM automation_jobs').get().cnt;
      } catch {
        return 0;
      }
    })();
    console.log(`[MARTEN KPG] Server aktif di http://${HOST}:${PORT}${PUBLIC_URL ? ` (Publik: ${PUBLIC_URL})` : ''}`);
    console.log(`[MARTEN KPG] Background Automation Scheduler aktif (${autoCount} automations).`);
  });
  process.on('SIGTERM', () => {
    stopAutomationScheduler();
    server.close();
  });
}

module.exports = { createApp };
