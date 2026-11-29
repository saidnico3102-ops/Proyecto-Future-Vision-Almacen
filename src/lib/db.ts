import { Pool } from 'pg';

// Una sola conexión compartida (pool). En desarrollo, Next recarga los
// archivos al guardar; guardamos el pool en globalThis para no crear uno
// nuevo cada vez.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

export const db =
  globalForDb.pgPool ??
  new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.pgPool = db;