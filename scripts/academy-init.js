import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const dbUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!dbUrl) {
    console.error('Missing DATABASE_URL (Supabase pooler string) in environment.');
    process.exit(1);
  }

  const sqlPath = path.resolve(__dirname, '../supabase/migrations/20261213_fluxora_academy.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = new pg.Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    await client.query(sql);
    console.log('Fluxora Academy migration applied cleanly.');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Migration error:', err.message);
  process.exit(1);
});
