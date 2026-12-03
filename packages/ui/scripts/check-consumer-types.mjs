import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = resolve(packageDir, '../..');
const distIndexDts = resolve(packageDir, 'dist/index.d.ts');

if (!existsSync(distIndexDts)) {
  throw new Error(
    'Missing packages/ui/dist/index.d.ts. Run `pnpm --filter @luiquecruz/ui build` first.',
  );
}

const ts59Bin = resolve(repoRoot, 'packages/contracts/node_modules/.bin/tsc');
const ts70Bin = resolve(packageDir, 'node_modules/.bin/tsc');

for (const [label, bin] of [
  ['TypeScript 5.9', ts59Bin],
  ['TypeScript 7.0', ts70Bin],
]) {
  if (!existsSync(bin)) {
    throw new Error(`Expected ${label} compiler binary at ${bin}.`);
  }
}

const tempDir = mkdtempSync(resolve(tmpdir(), 'luiquecruz-ui-type-compat-'));

function runTsc(label, bin, tsconfigPath) {
  const versionRes = spawnSync(bin, ['--version'], { encoding: 'utf8' });
  if (versionRes.status !== 0) {
    throw new Error(`Failed to read ${label} version: ${versionRes.stderr}`);
  }
  const version = versionRes.stdout.trim();

  const checkRes = spawnSync(bin, ['-p', tsconfigPath, '--noEmit'], {
    cwd: tempDir,
    encoding: 'utf8',
  });
  if (checkRes.status !== 0) {
    process.stderr.write(checkRes.stdout);
    process.stderr.write(checkRes.stderr);
    throw new Error(`${label} (${version}) failed consumer type check for ${tsconfigPath}`);
  }
  process.stdout.write(`✓ ${label} (${version}) passed ${basename(tsconfigPath)}\n`);
}

try {
  const scopeDir = resolve(tempDir, 'node_modules/@luiquecruz');
  const typesDir = resolve(tempDir, 'node_modules/@types');
  mkdirSync(scopeDir, { recursive: true });
  mkdirSync(typesDir, { recursive: true });

  symlinkSync(packageDir, resolve(scopeDir, 'ui'), 'dir');
  symlinkSync(
    resolve(packageDir, 'node_modules/react'),
    resolve(tempDir, 'node_modules/react'),
    'dir',
  );
  symlinkSync(
    resolve(packageDir, 'node_modules/react-dom'),
    resolve(tempDir, 'node_modules/react-dom'),
    'dir',
  );
  symlinkSync(
    resolve(packageDir, 'node_modules/@types/react'),
    resolve(typesDir, 'react'),
    'dir',
  );
  symlinkSync(
    resolve(packageDir, 'node_modules/@types/react-dom'),
    resolve(typesDir, 'react-dom'),
    'dir',
  );

  const consumerSource = `
import { useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Container,
  Dropdown,
  Field,
  IconButton,
  Input,
  Select,
  Skeleton,
  Spinner,
  VisuallyHidden,
  cn,
  useCombobox,
} from '@luiquecruz/ui';
import * as Card from '@luiquecruz/ui/card';
import * as Carousel from '@luiquecruz/ui/carousel';
import * as Combobox from '@luiquecruz/ui/combobox';
import * as Dialog from '@luiquecruz/ui/dialog';
import * as Drawer from '@luiquecruz/ui/drawer';
import * as Tabs from '@luiquecruz/ui/tabs';
import { SEMANTIC_COLOR_TOKENS, cn as tokenCn } from '@luiquecruz/ui/tokens';

export function ConsumerSmokeCheck() {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<'newest' | 'price'>('newest');

  const combobox = useCombobox({
    itemsCount: 2,
    isOpen: open,
    resetKey: sort,
    onOpenChange: setOpen,
    onSelectIndex: () => {},
  });

  return (
    <Container className={cn(tokenCn('py-4'), SEMANTIC_COLOR_TOKENS.brand.default)}>
      <Alert tone="info" title="Notice">
        Ready
      </Alert>
      <Badge tone="brand">New</Badge>
      <Button ref={buttonRef} variant="primary" size="md">
        Action
      </Button>
      <Button render={(props) => <a href="/" {...props} />}>Link Action</Button>
      <IconButton aria-label="Close">
        <span />
      </IconButton>
      <Card.Root>
        <Card.Header>Header</Card.Header>
        <Card.Body>
          <Field label="Email" error="Required" errorLiveMode="none">
            {(props) => <Input {...props} ref={inputRef} type="email" />}
          </Field>
          <Select ref={selectRef} aria-label="Currency">
            <option value="USD">USD</option>
          </Select>
          <Skeleton variant="text" />
          <Spinner size="sm" decorative />
          <VisuallyHidden>Hidden</VisuallyHidden>
        </Card.Body>
        <Card.Footer>Footer</Card.Footer>
      </Card.Root>
      <Dropdown<'newest' | 'price'>
        ariaLabel="Sort"
        value={sort}
        onChange={setSort}
        options={[
          { value: 'newest', label: 'Newest' },
          { value: 'price', label: 'Price' },
        ]}
      />
      <Tabs.Root defaultValue="a">
        <Tabs.List aria-label="Sections">
          <Tabs.Trigger value="a">A</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Panel value="a">Panel A</Tabs.Panel>
      </Tabs.Root>
      <Combobox.Root
        itemsCount={1}
        isOpen={open}
        onOpenChange={setOpen}
        onSelectIndex={() => {}}
      >
        <Combobox.Input aria-label="Search" />
        <Combobox.Listbox aria-label="Results">
          <Combobox.Option index={0}>Item 1</Combobox.Option>
        </Combobox.Listbox>
        <Combobox.Status>{combobox.highlightedIndex}</Combobox.Status>
      </Combobox.Root>
      <Carousel.Root>
        <Carousel.Header>
          <Carousel.Title>Items</Carousel.Title>
          <Carousel.Controls />
        </Carousel.Header>
        <Carousel.Track>
          <Carousel.Slide>Slide 1</Carousel.Slide>
        </Carousel.Track>
      </Carousel.Root>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Header>
          <Dialog.Title>Confirm</Dialog.Title>
          <Dialog.Close />
        </Dialog.Header>
        <Dialog.Body>
          <Dialog.Description>Proceed?</Dialog.Description>
        </Dialog.Body>
      </Dialog.Root>
      <Drawer.Root open={open} onOpenChange={setOpen}>
        <Drawer.Header>
          <Drawer.Title>Cart</Drawer.Title>
          <Drawer.Close />
        </Drawer.Header>
        <Drawer.Body>Items</Drawer.Body>
      </Drawer.Root>
    </Container>
  );
}
`;

  writeFileSync(resolve(tempDir, 'consumer.tsx'), consumerSource, 'utf8');

  const nodeNextConfig = resolve(tempDir, 'tsconfig.nodenext.json');
  writeFileSync(
    nodeNextConfig,
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2023',
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: false,
          noEmit: true,
          lib: ['ES2023', 'DOM', 'DOM.Iterable'],
          types: [],
        },
        include: ['consumer.tsx'],
      },
      null,
      2,
    ),
    'utf8',
  );

  const bundlerConfig = resolve(tempDir, 'tsconfig.bundler.json');
  writeFileSync(
    bundlerConfig,
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2023',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: false,
          noEmit: true,
          lib: ['ES2023', 'DOM', 'DOM.Iterable'],
          types: [],
        },
        include: ['consumer.tsx'],
      },
      null,
      2,
    ),
    'utf8',
  );

  runTsc('TypeScript 5.9', ts59Bin, nodeNextConfig);
  runTsc('TypeScript 5.9', ts59Bin, bundlerConfig);
  runTsc('TypeScript 7.0', ts70Bin, nodeNextConfig);
  runTsc('TypeScript 7.0', ts70Bin, bundlerConfig);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
