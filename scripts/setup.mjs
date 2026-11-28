#!/usr/bin/env node
/**
 * Maidan — one-shot local environment setup.
 *
 * Works on macOS, Linux, and Windows. Ensures:
 *   1. Node.js >= 20 and pnpm
 *   2. PostgreSQL on localhost:5432 with role `maidan` + database `maidan`
 *   3. Redis on localhost:6379
 *   4. pnpm install, .env files, prisma migrations
 *
 * Usage:  node scripts/setup.mjs        (or: pnpm setup)
 */

import { execSync, spawnSync } from 'node:child_process';
import { existsSync, copyFileSync, mkdirSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const IS_LINUX = process.platform === 'linux';

const DB_URL = 'postgresql://maidan:maidan_dev_2024@localhost:5432/maidan';
const PG_ROLE = 'maidan';
const PG_PASS = 'maidan_dev_2024';
const PG_DB = 'maidan';

// ── helpers ────────────────────────────────────────────────────────────────

const c = {
  info: (m) => console.log(`\n\x1b[36m▶ ${m}\x1b[0m`),
  ok: (m) => console.log(`  \x1b[32m✓\x1b[0m ${m}`),
  warn: (m) => console.log(`  \x1b[33m!\x1b[0m ${m}`),
  err: (m) => console.log(`  \x1b[31m✗\x1b[0m ${m}`),
};

function run(cmd, opts = {}) {
  const r = spawnSync(cmd, {
    shell: true,
    stdio: opts.quiet ? 'pipe' : 'inherit',
    cwd: ROOT,
    env: process.env,
    ...opts,
  });
  return r.status === 0;
}

function tryRun(cmd) {
  return run(cmd, { quiet: true });
}

function capture(cmd) {
  const r = spawnSync(cmd, { shell: true, cwd: ROOT, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}` };
}

function which(bin) {
  const cmd = IS_WIN ? `where ${bin}` : `command -v ${bin}`;
  return tryRun(cmd);
}

function portOpen(port, host = '127.0.0.1', timeoutMs = 1500) {
  return new Promise((resolve) => {
    const s = net.createConnection({ port, host });
    const done = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(timeoutMs);
    s.once('connect', () => done(true));
    s.once('timeout', () => done(false));
    s.once('error', () => done(false));
  });
}

function needSudo() {
  return !IS_WIN && !IS_MAC; // mac brew doesn't need sudo; linux apt does
}

function sudo(cmd) {
  return needSudo() ? `sudo ${cmd}` : cmd;
}

async function ensurePort(port, label) {
  if (await portOpen(port)) {
    c.ok(`${label} already listening on :${port}`);
    return true;
  }
  return false;
}

// ── 1. Node.js ─────────────────────────────────────────────────────────────

function ensureNode() {
  c.info('Checking Node.js');
  const major = parseInt(process.versions.node.split('.')[0], 10);
  if (major < 20) {
    c.err(`Node ${process.version} found — need >= 20. Install from https://nodejs.org and re-run.`);
    process.exit(1);
  }
  c.ok(`Node ${process.version}`);
}

// ── 2. pnpm ────────────────────────────────────────────────────────────────

function ensurePnpm() {
  c.info('Checking pnpm');
  if (which('pnpm')) { c.ok('pnpm installed'); return; }
  c.warn('pnpm not found — installing via corepack');
  run('corepack enable');
  if (!run('corepack prepare pnpm@11.6.0 --activate')) {
    run('npm install -g pnpm');
  }
  if (!which('pnpm')) {
    c.err('Could not install pnpm. Install manually: npm i -g pnpm');
    process.exit(1);
  }
  c.ok('pnpm installed');
}

// ── 3. PostgreSQL ──────────────────────────────────────────────────────────

function installPostgres() {
  if (IS_MAC) {
    if (!which('brew')) { c.err('Homebrew not found — install from https://brew.sh first.'); process.exit(1); }
    run('brew install postgresql@17');
    run('brew services start postgresql@17');
  } else if (IS_LINUX) {
    if (which('apt-get')) {
      run(`${sudo('apt-get update')} && ${sudo('apt-get install -y postgresql')}`);
      run(`${sudo('systemctl enable --now postgresql')} || ${sudo('service postgresql start')}`);
    } else if (which('dnf')) {
      run(`${sudo('dnf install -y postgresql-server postgresql')}`);
      run(`${sudo('postgresql-setup --initdb')} && ${sudo('systemctl enable --now postgresql')}`);
    } else if (which('pacman')) {
      run(`${sudo('pacman -S --noconfirm postgresql')}`);
      run(`${sudo('systemctl enable --now postgresql')}`);
    } else {
      c.err('No supported package manager found (apt/dnf/pacman). Install PostgreSQL manually.');
      process.exit(1);
    }
  } else if (IS_WIN) {
    c.warn('Windows: installing PostgreSQL via winget (interactive installer may appear)');
    run('winget install -e --id PostgreSQL.PostgreSQL.17 --accept-package-agreements --accept-source-agreements');
    c.warn('If the installer asked for a postgres superuser password, remember it — needed below.');
  }
}

async function provisionDatabase() {
  c.info('Provisioning PostgreSQL database');

  const postgresUrl = DB_URL.replace(/\/maidan$/, '/postgres');
  const roleExists = capture(`psql "${postgresUrl}" -tAc "SELECT 1 FROM pg_roles WHERE rolname='${PG_ROLE}'"`).out.trim() === '1';
  const dbExists = capture(`psql "${DB_URL}" -tAc "SELECT 1 FROM pg_database WHERE datname='${PG_DB}'"`).out.trim() === '1';

  if (roleExists) {
    c.ok(`role '${PG_ROLE}' exists`);
  } else {
    // Try superuser paths to create the role
    const stmt = `CREATE ROLE ${PG_ROLE} LOGIN PASSWORD '${PG_PASS}'`;
    const res = IS_WIN
      ? capture(`psql -U postgres -d postgres -c "${stmt}"`)
      : IS_MAC
        ? capture(`psql -d postgres -c "${stmt}"`)
        : capture(`${sudo('sudo -u postgres psql -d postgres -c')} "${stmt}"`);
    res.ok || /already exists/i.test(res.out)
      ? c.ok(`role '${PG_ROLE}' ready`)
      : c.warn(`role '${PG_ROLE}' could not be created — create it manually or check DATABASE_URL`);
  }

  if (dbExists) {
    c.ok(`database '${PG_DB}' exists`);
  } else {
    const stmt = `CREATE DATABASE ${PG_DB} OWNER ${PG_ROLE}`;
    const res = IS_WIN
      ? capture(`psql -U postgres -d postgres -c "${stmt}"`)
      : IS_MAC
        ? capture(`psql -d postgres -c "${stmt}"`)
        : capture(`${sudo('sudo -u postgres psql -d postgres -c')} "${stmt}"`);
    res.ok || /already exists/i.test(res.out)
      ? c.ok(`database '${PG_DB}' ready`)
      : c.warn(`database '${PG_DB}' could not be created — create it manually or check DATABASE_URL`);
  }

  if (tryRun(`psql "${DB_URL}" -c "select 1"`)) {
    c.ok('Database connection verified');
  } else {
    c.warn(`Could not verify connection as '${PG_ROLE}'. Check apps/api/.env DATABASE_URL.`);
  }
}

async function ensurePostgres() {
  c.info('Checking PostgreSQL');
  if (await ensurePort(5432, 'PostgreSQL')) {
    await provisionDatabase();
    return;
  }
  c.warn('PostgreSQL not detected — installing');
  installPostgres();

  // wait for it to come up
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    if (await portOpen(5432)) break;
  }
  if (!(await ensurePort(5432, 'PostgreSQL'))) {
    c.err('PostgreSQL did not come up on :5432. Start it manually and re-run this script.');
    process.exit(1);
  }
  await provisionDatabase();
}

// ── 4. Redis ───────────────────────────────────────────────────────────────

function redisPrefixDir() {
  return IS_WIN ? path.join(process.env.LOCALAPPDATA || ROOT, 'maidan-redis') : path.join(process.env.HOME, '.local', 'maidan-redis');
}

async function startRedisDaemon(binaryDir) {
  const dataDir = path.join(redisPrefixDir(), 'data');
  mkdirSync(dataDir, { recursive: true });
  const exe = IS_WIN ? 'redis-server.exe' : 'redis-server';
  const bin = path.join(binaryDir, exe);
  if (!existsSync(bin)) return false;

  const args = IS_WIN
    ? ['--port', '6379', '--dir', dataDir, '--save', '""', '--appendonly', 'no']
    : ['--daemonize', 'yes', '--dir', dataDir, '--port', '6379', '--save', "''", '--appendonly', 'no'];

  const r = spawnSync(bin, args, { stdio: 'ignore' });
  return r.status === 0 || (await ensurePort(6379, 'Redis'));
}

function installRedis() {
  if (IS_MAC) {
    if (which('brew')) {
      run('brew install redis');
      run('brew services start redis');
      return true;
    }
  } else if (IS_LINUX) {
    if (which('apt-get')) {
      if (run(`${sudo('apt-get update')} && ${sudo('apt-get install -y redis-server')}`)) {
        run(`${sudo('systemctl enable --now redis-server')} || ${sudo('service redis-server start')}`);
        return true;
      }
    } else if (which('dnf')) {
      if (run(`${sudo('dnf install -y redis')}`)) {
        run(`${sudo('systemctl enable --now redis')}`);
        return true;
      }
    } else if (which('pacman')) {
      if (run(`${sudo('pacman -S --noconfirm redis')}`)) {
        run(`${sudo('systemctl enable --now redis')}`);
        return true;
      }
    }
    // No sudo / package manager failed → compile from source into ~/.local
    c.warn('Package install unavailable — compiling Redis from source');
    return compileRedis();
  } else if (IS_WIN) {
    c.warn('Windows: trying winget for Redis (Memurai/Redis ports may be used)');
    run('winget install -e --id Memurai.MemuraiDeveloper --accept-package-agreements --accept-source-agreements');
    run('winget install -e --id Redis.Redis --accept-package-agreements --accept-source-agreements');
    return false; // verify via port check afterwards
  }
  return false;
}

function compileRedis() {
  const prefix = redisPrefixDir();
  const srcDir = path.join(process.env.HOME, '.local', 'src');
  mkdirSync(srcDir, { recursive: true });
  const tarball = path.join(srcDir, 'redis-7.2.11.tar.gz');
  const src = path.join(srcDir, 'redis-7.2.11');

  if (!existsSync(path.join(prefix, 'bin', 'redis-server'))) {
    if (!existsSync(tarball)) {
      if (!run(`curl -fsSL https://download.redis.io/releases/redis-7.2.11.tar.gz -o "${tarball}"`)) {
        c.err('Failed to download Redis source.');
        return false;
      }
    }
    run(`tar xzf "${tarball}" -C "${srcDir}"`);
    if (!run(`make -C "${src}" -j${osCores()} && make -C "${src}" install PREFIX="${prefix}"`)) {
      c.err('Redis compile failed (need gcc + make).');
      return false;
    }
  }
  return startRedisDaemon(path.join(prefix, 'bin'));
}

function osCores() {
  try { return spawnSync('nproc', { shell: true }).stdout?.toString().trim() || '4'; }
  catch { return '4'; }
}

async function ensureRedis() {
  c.info('Checking Redis');
  if (await ensurePort(6379, 'Redis')) return;

  if (IS_WIN) {
    c.warn('No Redis on :6379 — install Memurai or Redis via winget, or run Redis in WSL.');
    process.exit(1);
  }

  const redisBin =
    (IS_MAC && '/opt/homebrew/bin/redis-server') ||
    (IS_LINUX && (which('redis-server') ? 'redis-server' : null)) ||
    null;

  if (redisBin && existsSync(redisBin)) {
    c.warn('Redis installed but not running — starting it');
    run(IS_MAC ? 'brew services start redis' : `${sudo('systemctl enable --now redis-server')} || ${sudo('service redis-server start')}`);
  } else if (!installRedis()) {
    c.err('Could not provision Redis. Install it manually (brew/apt) and re-run.');
    process.exit(1);
  }

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await portOpen(6379)) break;
  }
  if (!(await ensurePort(6379, 'Redis'))) {
    c.err('Redis did not come up on :6379.');
    process.exit(1);
  }
  c.ok('Redis running on :6379');
}

// ── 5. App setup ───────────────────────────────────────────────────────────

function ensureEnvFiles() {
  c.info('Setting up env files');
  const pairs = [
    ['apps/api/.env.example', 'apps/api/.env'],
    ['apps/web/.env.example', 'apps/web/.env'],
  ];
  for (const [from, to] of pairs) {
    const src = path.join(ROOT, from);
    const dst = path.join(ROOT, to);
    if (existsSync(dst)) { c.ok(`${to} exists`); continue; }
    if (existsSync(src)) {
      copyFileSync(src, dst);
      c.ok(`created ${to} — fill in secrets`);
    } else {
      c.warn(`${from} missing — create ${to} manually`);
    }
  }
}

function installDeps() {
  c.info('Installing dependencies (pnpm install)');
  if (!run('pnpm install')) {
    c.err('pnpm install failed.');
    process.exit(1);
  }
}

function runMigrations() {
  c.info('Running database migrations');
  if (!run('pnpm --filter maidan-api migrate:deploy')) {
    c.err('Migration failed — check DATABASE_URL in apps/api/.env');
    process.exit(1);
  }
  c.ok('Migrations applied');
}

// ── main ───────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n\x1b[1m=== Maidan setup ===\x1b[0m');
  ensureNode();
  ensurePnpm();
  await ensurePostgres();
  await ensureRedis();
  ensureEnvFiles();
  installDeps();
  runMigrations();

  c.ok('Setup complete! Start the apps with:');
  console.log('  pnpm dev:api     # http://localhost:3000');
  console.log('  pnpm dev:web     # http://localhost:3001');
  console.log('  pnpm dev:admin   # http://localhost:3002');
  if (!IS_WIN && IS_LINUX) {
    c.warn('Redis was started as a user process — it will not survive reboot.');
    console.log(`  Restart it with: ${redisPrefixDir()}/bin/redis-server --daemonize yes --port 6379`);
  }
}

main().catch((e) => { c.err(e.message); process.exit(1); });
