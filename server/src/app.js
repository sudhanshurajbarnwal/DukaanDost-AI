import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import assistantRoutes from './routes/assistantRoutes.js';
import commerceRoutes from './routes/commerceRoutes.js';
import shopRoutes from './routes/shopRoutes.js';

dotenv.config();

function getAllowedOrigins() {
  const origins = new Set();

  const rawClientUrls = process.env.CLIENT_URL || '';
  for (const entry of rawClientUrls.split(',')) {
    const trimmed = entry.trim().replace(/\/$/, '');
    if (trimmed) origins.add(trimmed);
  }

  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const cleanHost = host?.trim();
    if (cleanHost) {
      origins.add(cleanHost.startsWith('http') ? cleanHost : `https://${cleanHost}`);
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }

  return origins;
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  // Required behind Vercel/reverse proxies so express-rate-limit reads X-Forwarded-For safely.
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin.replace(/\/$/, ''))) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    })
  );
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'DukaanDost AI',
    });
  });

  app.use('/api/assistant', assistantRoutes);
  app.use('/api/shop', shopRoutes);
  app.use('/api', commerceRoutes);

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body', code: 'INVALID_JSON' });
    }
    console.error('Unhandled server error:', err?.message || 'Unknown error');
    return res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  return app;
}

export const app = createApp();
export default app;
