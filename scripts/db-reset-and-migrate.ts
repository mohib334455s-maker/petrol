/**
 * Drop public schema and reapply drizzle migrations (dev/test only).
 */
import fs from 'fs';
import path from 'path';
import pg from 'pg';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL required');
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    console.log('Resetting public schema...');
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    const dir = path.join(process.cwd(), 'drizzle');
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    for (const file of files) {
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      console.log(`Applying ${file}...`);
      await client.query(sql);
    }
    console.log('Database reset complete.');
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
