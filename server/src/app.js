import express from 'express';
import cors from 'cors';
import { createAuthRouter } from './routes/auth.js';
import { createCustomerRouter } from './routes/customer.js';
import { createOwnerRouter } from './routes/owner.js';

/**
 * Create the Express application with an injected SQLite database instance.
 */
export function createApp(db) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'boxperk-api' });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/customer', createCustomerRouter(db));
  app.use('/api/owner', createOwnerRouter(db));

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
