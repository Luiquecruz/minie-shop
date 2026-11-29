import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAYWRIGHT_DOCKER_IMAGE = 'mcr.microsoft.com/playwright:v1.65.1-noble';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(packageDir, '../..');
const staticIndex = resolve(packageDir, 'storybook-static/index.json');

const args = process.argv.slice(2);
const updateSnapshots = args.includes('--update') || args.includes('-u');
const forceRebuild = args.includes('--rebuild');
const passthroughArgs = args.filter(
  (arg) => arg !== '--' && arg !== '--update' && arg !== '-u' && arg !== '--rebuild',
);

function runOrExit(command, commandArgs, cwd) {
  const result = spawnSync(command, commandArgs, {
    cwd,
    stdio: 'inherit',
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }

  if (typeof result.status === 'number' && result.status !== 0) {
    process.exit(result.status);
  }
}

if (updateSnapshots || forceRebuild || !existsSync(staticIndex)) {
  runOrExit('pnpm', ['run', 'build-storybook'], packageDir);
}

const playwrightArgs = [
  'test',
  '-c',
  'playwright.visual.config.ts',
  ...(updateSnapshots ? ['--update-snapshots'] : []),
  ...passthroughArgs,
];

if (process.env.VISUAL_NATIVE === '1' && process.platform === 'linux') {
  runOrExit('pnpm', ['exec', 'playwright', ...playwrightArgs], packageDir);
  process.exit(0);
}

const dockerCheck = spawnSync('docker', ['info'], { stdio: 'ignore' });
if (dockerCheck.status !== 0) {
  process.stderr.write(
    [
      'Visual regression snapshots require Linux Chromium rendering so local baselines match Ubuntu CI byte-for-byte.',
      `Start Docker Desktop (or Colima) and re-run to execute inside ${PLAYWRIGHT_DOCKER_IMAGE}.`,
    ].join('\n') + '\n',
  );
  process.exit(1);
}

runOrExit(
  'docker',
  [
    'run',
    '--rm',
    '--ipc=host',
    '--platform',
    'linux/amd64',
    '-v',
    `${repoRoot}:/work`,
    '-w',
    '/work/packages/ui',
    PLAYWRIGHT_DOCKER_IMAGE,
    'node',
    'node_modules/@playwright/test/cli.js',
    ...playwrightArgs,
  ],
  repoRoot,
);
