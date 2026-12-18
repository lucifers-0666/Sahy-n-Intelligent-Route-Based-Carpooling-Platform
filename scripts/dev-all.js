/**
 * Sahyān Unified One-Command Launcher
 * Starts Backend (Express + Socket.IO), Admin Web (Vite/React), and Flutter Frontend together.
 *
 * Usage:
 *   node scripts/dev-all.js              -> Backend + Admin Web + Flutter (connected device/emulator)
 *   node scripts/dev-all.js --web        -> Backend + Admin Web + Flutter Web (Chrome)
 *   node scripts/dev-all.js --panels     -> Backend + Admin Web only
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const repoRoot = path.resolve(__dirname, '..');
const args = new Set(process.argv.slice(2));
const panelsOnly = args.has('--panels');
const flutterWeb = args.has('--web');
const dryRun = args.has('--dry-run');

const COLORS = {
  backend: '\x1b[36m', // Cyan
  admin: '\x1b[35m',   // Magenta
  flutter: '\x1b[32m', // Green
  system: '\x1b[33m',  // Yellow
  reset: '\x1b[0m',
};

const children = [];
let shuttingDown = false;

function logSystem(msg) {
  console.log(`${COLORS.system}[sahyan]${COLORS.reset} ${msg}`);
}

function prefixStream(stream, label, color) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.trim().length > 0) {
        console.log(`${color}[${label}]${COLORS.reset} ${line}`);
      }
    }
  });
  stream.on('end', () => {
    if (buffer.trim().length > 0) {
      console.log(`${color}[${label}]${COLORS.reset} ${buffer}`);
    }
  });
}

function spawnService(label, command, cmdArgs, cwd) {
  const child = spawn(command, cmdArgs, {
    cwd,
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  children.push({ label, child });
  const color = COLORS[label] || COLORS.system;
  prefixStream(child.stdout, label, color);
  prefixStream(child.stderr, label, color);
  child.on('exit', (code) => {
    if (!shuttingDown) {
      logSystem(`${label} exited with code ${code ?? 0}`);
    }
  });
  return child;
}

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logSystem(`Received ${signal}. Stopping all Sahyān services...`);
  for (const { child } of children) {
    if (!child.pid) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(0), 600);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (!fs.existsSync(path.join(repoRoot, 'backend', 'node_modules'))) {
  console.error('Missing backend/node_modules. Run: npm run install:all');
  process.exit(1);
}
if (!fs.existsSync(path.join(repoRoot, 'admin-web', 'node_modules'))) {
  console.error('Missing admin-web/node_modules. Run: npm run install:all');
  process.exit(1);
}

if (dryRun) {
  logSystem('Dry-run OK: backend, admin-web, and scripts/run_frontend.ps1 are ready.');
  process.exit(0);
}

logSystem('Starting Sahyān Backend API (http://127.0.0.1:5000)...');
spawnService('backend', 'npm', ['run', 'dev'], path.join(repoRoot, 'backend'));

logSystem('Starting Sahyān Admin Web Console (http://localhost:3000)...');
spawnService('admin', 'npm', ['run', 'dev'], path.join(repoRoot, 'admin-web'));

if (!panelsOnly) {
  const psArgs = ['-ExecutionPolicy', 'Bypass', '-File', path.join(repoRoot, 'scripts', 'run_frontend.ps1')];
  if (flutterWeb) {
    psArgs.push('-d', 'chrome');
  }
  logSystem(
    flutterWeb
      ? 'Starting Sahyān Flutter Web (Chrome)...'
      : 'Starting Sahyān Flutter App (connected device/emulator)...'
  );
  spawnService('flutter', 'powershell', psArgs, repoRoot);
}
