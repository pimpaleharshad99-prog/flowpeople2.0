import fs from 'node:fs';
import path from 'node:path';
import { getPgPool, closePgConnections } from '../server/supabase.js';

async function run() {
  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20261212_fluxora_vault.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  const pool = getPgPool();

  console.log('Running Fluxora Vault SQL migration against Supabase PostgreSQL...');
  await pool.query(sql);

  const tables = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'vault_%' ORDER BY table_name"
  );
  const cats = await pool.query('SELECT count(*)::int AS cnt FROM public.vault_categories');
  const admins = await pool.query('SELECT email, role, is_active FROM public.vault_profiles');
  const buckets = await pool.query("SELECT id, public, file_size_limit FROM storage.buckets WHERE id = 'vault-files'");

  console.log('Vault tables:', tables.rows.map((r) => r.table_name));
  console.log('Seeded categories:', cats.rows[0].cnt);
  console.log('Vault admin profiles:', admins.rows);
  console.log('Storage bucket:', buckets.rows[0]);

  await closePgConnections();
}

run().catch(async (err) => {
  console.error('Migration failed:', err.message);
  await closePgConnections();
  process.exit(1);
});
