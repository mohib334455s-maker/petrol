/**
 * Apply Phase A schema deltas when drizzle-kit push is non-interactive.
 * Run: tsx --env-file=.env scripts/apply-phase-a-schema.ts
 */
import pg from 'pg';

const sql = `
ALTER TABLE companies ADD COLUMN IF NOT EXISTS key varchar(20) UNIQUE;

ALTER TABLE customers ADD COLUMN IF NOT EXISTS company_id integer REFERENCES companies(id);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS credit_limit numeric(18,2);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'active';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);

UPDATE customers SET company_id = 1 WHERE company_id IS NULL;

ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS company_id integer REFERENCES companies(id);
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'active';
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS created_by integer REFERENCES users(id);

UPDATE suppliers SET company_id = 1 WHERE company_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS customers_code_company_uidx ON customers (company_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS suppliers_code_company_uidx ON suppliers (company_id, code);

UPDATE companies SET key = 'arya' WHERE id = 1 AND key IS NULL;
UPDATE companies SET key = 'turkmen' WHERE id = 2 AND key IS NULL;
`;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL required');
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
    console.log('Phase A schema deltas applied.');
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
