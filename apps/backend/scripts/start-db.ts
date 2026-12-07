/**
 * scripts/start-db.ts
 *
 * Starts the embedded PostgreSQL instance for local development.
 * Run with: npm run db:start
 *
 * Uses embedded-postgres which bundles real PostgreSQL binaries —
 * no Docker or system-level PostgreSQL installation required.
 *
 * Config:
 *   - port: 5433 (avoids conflicts with any system postgres on 5432)
 *   - user: postgres
 *   - password: personascreator_dev
 *   - database: personascreator
 *   - persistent: true (data survives restarts)
 *   - databaseDir: ../../data/db (workspace root /data/db)
 */
import EmbeddedPostgres from 'embedded-postgres';
import * as path from 'path';
import * as fs from 'fs';

const dataDir = path.resolve(__dirname, '../../../data/db');
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'personascreator_dev',
  port: 5433,
  persistent: true,
  authMethod: 'password',
  autoRehydrateSymlinks: true,
});

async function main() {
  if (fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('[db] Existing cluster found — skipping initdb.');
    // Remove a stale postmaster.pid left over from an unclean shutdown
    const pidFile = path.join(dataDir, 'postmaster.pid');
    if (fs.existsSync(pidFile)) {
      const pid = parseInt(fs.readFileSync(pidFile, 'utf8').split('\n')[0], 10);
      let alive = false;
      try { process.kill(pid, 0); alive = true; } catch {}
      if (!alive) {
        fs.unlinkSync(pidFile);
        console.log('[db] Removed stale postmaster.pid.');
      }
    }
  } else {
    console.log('[db] Initialising embedded PostgreSQL...');
    await pg.initialise();
  }

  console.log('[db] Starting embedded PostgreSQL on port 5433...');
  await pg.start();

  console.log('[db] Creating database "personascreator" if it does not exist...');
  try {
    await pg.createDatabase('personascreator');
    console.log('[db] Database "personascreator" created.');
  } catch (err: any) {
    // createDatabase throws if the database already exists — that is fine
    if (err.message && err.message.includes('already exists')) {
      console.log('[db] Database "personascreator" already exists — skipping.');
    } else {
      throw err;
    }
  }

  console.log('[db] PostgreSQL is running.');
  console.log('[db] CONNECTION: postgresql://postgres:personascreator_dev@localhost:5433/personascreator');
  console.log('[db] Press Ctrl+C to stop.\n');

  // Keep the process alive until Ctrl+C
  process.on('SIGINT', async () => {
    console.log('\n[db] Stopping embedded PostgreSQL...');
    await pg.stop();
    console.log('[db] Stopped.');
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('[db] Fatal error:', err);
  process.exit(1);
});
