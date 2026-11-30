import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'dev_only_jwt_secret_change_in_prod',
  codeHmacSecret: process.env.CODE_HMAC_SECRET || 'dev_only_hmac_secret_change_in_prod',
  dbPath: process.env.DB_PATH || path.resolve(__dirname, '../data/loyalty.db'),
  maxFailedAttempts: Number(process.env.MAX_FAILED_CODE_ATTEMPTS || 5),
  lockoutMinutes: Number(process.env.LOCKOUT_MINUTES || 15),
};
