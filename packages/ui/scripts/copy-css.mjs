import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcTokensDir = resolve(packageDir, 'src/tokens');
const distTokensDir = resolve(packageDir, 'dist/tokens');

mkdirSync(distTokensDir, { recursive: true });

for (const cssFile of ['tokens.css', 'styles.css']) {
  copyFileSync(resolve(srcTokensDir, cssFile), resolve(distTokensDir, cssFile));
}

const SERVER_SAFE_MODULES = [
  'dist/index.js',
  'dist/tokens/index.js',
  'dist/utils/cn.js',
  'dist/utils/renderProp.js',
  'dist/primitives/alert/Alert.js',
  'dist/primitives/badge/Badge.js',
  'dist/primitives/button/Button.js',
  'dist/primitives/button/buttonStyles.js',
  'dist/primitives/card/Card.js',
  'dist/primitives/container/Container.js',
  'dist/primitives/icon-button/IconButton.js',
  'dist/primitives/input/Input.js',
  'dist/primitives/input/Field.js',
  'dist/primitives/select/Select.js',
  'dist/primitives/skeleton/Skeleton.js',
  'dist/primitives/spinner/Spinner.js',
  'dist/primitives/visually-hidden/VisuallyHidden.js',
];

const CLIENT_ONLY_MODULES = [
  'dist/hooks/useCombobox.js',
  'dist/hooks/useNativeModalDialog.js',
  'dist/primitives/carousel/Carousel.js',
  'dist/primitives/combobox/Combobox.js',
  'dist/primitives/dialog/Dialog.js',
  'dist/primitives/drawer/Drawer.js',
  'dist/primitives/dropdown/Dropdown.js',
  'dist/primitives/tabs/Tabs.js',
];

function startsWithUseClient(source) {
  const firstLine = source.trimStart().split('\n')[0]?.trim() ?? '';
  return firstLine === '"use client";' || firstLine === "'use client';";
}

for (const relPath of SERVER_SAFE_MODULES) {
  const fullPath = resolve(packageDir, relPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Expected compiled module ${relPath} to exist after tsc build.`);
  }
  const contents = readFileSync(fullPath, 'utf8');
  if (startsWithUseClient(contents)) {
    throw new Error(
      `RSC contract violation: Server-safe module ${relPath} must never emit a top-level "use client" directive.`,
    );
  }
}

for (const relPath of CLIENT_ONLY_MODULES) {
  const fullPath = resolve(packageDir, relPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Expected compiled client module ${relPath} to exist after tsc build.`);
  }
  const contents = readFileSync(fullPath, 'utf8');
  if (!startsWithUseClient(contents)) {
    throw new Error(
      `RSC contract violation: Interactive client module ${relPath} must preserve a line-1 "use client" directive in dist/.`,
    );
  }
}
