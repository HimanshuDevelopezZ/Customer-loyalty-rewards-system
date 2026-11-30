import { config } from './config.js';
import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';

const db = getDb();
seedDatabase(db);

const app = createApp(db);

app.listen(config.port, () => {
  console.log(`BoxPerk API listening on http://localhost:${config.port}`);
});
