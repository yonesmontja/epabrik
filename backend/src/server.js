const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { getDb } = require('./db/database');
const { seedIfEmpty } = require('./db/seed');
const { attachUser } = require('./middleware/auth');
const { createApiRouter } = require('./routes/api');

function createApp() {
  const db = getDb();
  seedIfEmpty(db);

  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(cors());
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
    console.error('[MARTEN API Error]', err);
    res.status(500).json({ error: 'Terjadi kesalahan internal server.', detail: err.message });
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 4000);
  const HOST = process.env.HOST || '0.0.0.0';
  const app = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`[MARTEN KPG] Server aktif di http://${HOST}:${PORT}`);
  });
}

module.exports = { createApp };
