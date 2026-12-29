import { DEFAULT_JOBS } from '@/lib/data';
import { getDb, isDatabaseConfigured } from './index';
import { jobToOpportunityInsert } from './repositories/opportunities';
import { opportunities } from './schema';

async function main() {
  if (!isDatabaseConfigured()) {
    console.error('DATABASE_URL is not set. Add it to .env.local before running pnpm db:seed.');
    process.exit(1);
  }

  const db = getDb();
  for (const job of DEFAULT_JOBS) {
    const row = jobToOpportunityInsert({
      ...job,
      externalKey: job.externalKey ?? `seed:${job.id}`,
    });
    await db
      .insert(opportunities)
      .values(row)
      .onConflictDoNothing({ target: opportunities.externalKey });
  }

  console.log(`Seeded ${DEFAULT_JOBS.length} DriveRadar opportunities idempotently.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
