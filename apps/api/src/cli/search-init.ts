import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { buildProductsIndexSettings } from '../modules/search/index.js';

const SEARCH_KEY_UID = '11111111-1111-4111-8111-111111110001';
const WORKER_KEY_UID = '11111111-1111-4111-8111-111111110002';

const meiliTaskResponseSchema = z.object({
  taskUid: z.number().optional(),
  uid: z.number().optional(),
  status: z.string().optional(),
  error: z.object({ message: z.string().nullish(), code: z.string().nullish() }).nullish(),
});

const meiliKeyResponseSchema = z.object({
  uid: z.string(),
  key: z.string(),
  name: z.string().nullable(),
  actions: z.array(z.string()),
  indexes: z.array(z.string()),
});

function parseMeiliPayload<T>(schema: z.ZodType<T>, data: unknown, context: string): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Unexpected Meilisearch ${context} payload:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

async function meiliFetch(
  baseUrl: string,
  masterKey: string,
  path: string,
  init?: RequestInit,
): Promise<{ status: number; data: unknown }> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${masterKey}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  const data: unknown = text.length > 0 ? (JSON.parse(text) as unknown) : {};
  return { status: res.status, data };
}

async function waitForTask(
  baseUrl: string,
  masterKey: string,
  taskUid: number,
  timeoutMs = 30_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { status, data } = await meiliFetch(baseUrl, masterKey, `/tasks/${taskUid}`);
    if (status !== 200) {
      throw new Error(`Meilisearch task status check failed (${status})`);
    }
    const task = parseMeiliPayload(meiliTaskResponseSchema, data, `task ${taskUid}`);
    if (task.status === 'succeeded') {
      return;
    }
    if (task.status === 'failed' || task.status === 'canceled') {
      throw new Error(
        `Meilisearch task ${taskUid} ${task.status}: ${task.error?.message ?? 'unknown error'}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for Meilisearch task ${taskUid}`);
}

async function ensureScopedKey(
  baseUrl: string,
  masterKey: string,
  spec: {
    uid: string;
    name: string;
    description: string;
    actions: string[];
    indexes: string[];
  },
): Promise<string> {
  const existing = await meiliFetch(baseUrl, masterKey, `/keys/${spec.uid}`);
  if (existing.status === 200) {
    const existingKey = parseMeiliPayload(meiliKeyResponseSchema, existing.data, `key ${spec.uid}`);
    if (existingKey.key) {
      return existingKey.key;
    }
  }

  const created = await meiliFetch(baseUrl, masterKey, '/keys', {
    method: 'POST',
    body: JSON.stringify({
      uid: spec.uid,
      name: spec.name,
      description: spec.description,
      actions: spec.actions,
      indexes: spec.indexes,
      expiresAt: null,
    }),
  });

  if (created.status !== 201) {
    throw new Error(
      `Failed to create Meilisearch key "${spec.name}" (status ${created.status}): ${JSON.stringify(created.data)}`,
    );
  }
  const createdKey = parseMeiliPayload(meiliKeyResponseSchema, created.data, `create key ${spec.name}`);
  if (!createdKey.key) {
    throw new Error(`Meilisearch key "${spec.name}" returned empty key`);
  }
  return createdKey.key;
}

async function run(): Promise<void> {
  const baseUrl = (process.env.MEILI_HOST ?? 'http://localhost:7700').replace(/\/+$/, '');
  const masterKey = process.env.MEILI_MASTER_KEY;
  if (!masterKey || masterKey.trim().length === 0) {
    throw new Error('MEILI_MASTER_KEY is required to run search:init');
  }

  const indexUid = process.env.MEILI_INDEX_PRODUCTS ?? 'products';
  const keysDir = process.env.MEILI_KEYS_DIR;
  const embedderDimsRaw = process.env.EMBEDDINGS_DIMENSIONS;
  const embedderDimensions =
    embedderDimsRaw && /^\d+$/.test(embedderDimsRaw) ? Number(embedderDimsRaw) : undefined;
  const embedderName = process.env.MEILI_EMBEDDER_NAME ?? 'semantic';

  // 1. Ensure index exists with primaryKey='id'
  const indexCheck = await meiliFetch(baseUrl, masterKey, `/indexes/${indexUid}`);
  if (indexCheck.status === 404) {
    console.log(`[search:init] Creating index "${indexUid}" (primaryKey=id)...`);
    const created = await meiliFetch(baseUrl, masterKey, '/indexes', {
      method: 'POST',
      body: JSON.stringify({ uid: indexUid, primaryKey: 'id' }),
    });
    const createdTask =
      created.status === 202
        ? parseMeiliPayload(meiliTaskResponseSchema, created.data, `create index ${indexUid}`)
        : null;
    if (!createdTask || createdTask.taskUid === undefined) {
      throw new Error(`Failed to create index "${indexUid}": ${JSON.stringify(created.data)}`);
    }
    await waitForTask(baseUrl, masterKey, createdTask.taskUid);
  } else if (indexCheck.status !== 200) {
    throw new Error(`Unexpected response checking index "${indexUid}": ${indexCheck.status}`);
  }

  // 2. Apply index settings (idempotent)
  const settings = buildProductsIndexSettings({
    embedderName,
    embedderDimensions,
  });

  console.log(`[search:init] Applying settings to index "${indexUid}"...`);
  const settingsRes = await meiliFetch(baseUrl, masterKey, `/indexes/${indexUid}/settings`, {
    method: 'PATCH',
    body: JSON.stringify(settings),
  });
  const settingsTask =
    settingsRes.status === 202
      ? parseMeiliPayload(meiliTaskResponseSchema, settingsRes.data, `settings ${indexUid}`)
      : null;
  if (!settingsTask || settingsTask.taskUid === undefined) {
    throw new Error(`Failed to update settings: ${JSON.stringify(settingsRes.data)}`);
  }
  await waitForTask(baseUrl, masterKey, settingsTask.taskUid);

  // 3. Ensure least-privilege API keys (search-only for api, write-on-products for worker)
  const searchKey = await ensureScopedKey(baseUrl, masterKey, {
    uid: SEARCH_KEY_UID,
    name: 'minieshop-api-search-only',
    description: 'Search-only key for API service on products index',
    actions: ['search'],
    indexes: [indexUid],
  });

  const workerKey = await ensureScopedKey(baseUrl, masterKey, {
    uid: WORKER_KEY_UID,
    name: 'minieshop-worker-products-write',
    description: 'Index write key for worker service on products index',
    actions: ['documents.add', 'documents.get', 'documents.delete', 'tasks.get', 'indexes.get'],
    indexes: [indexUid],
  });

  if (keysDir && keysDir.trim().length > 0) {
    await mkdir(keysDir, { recursive: true });
    await writeFile(join(keysDir, 'search.key'), `${searchKey}\n`, { mode: 0o644 });
    await writeFile(join(keysDir, 'worker.key'), `${workerKey}\n`, { mode: 0o644 });
  }

  console.log(
    JSON.stringify({
      initialized: true,
      host: baseUrl,
      indexUid,
      embedder: embedderDimensions ? { name: embedderName, dimensions: embedderDimensions } : null,
      searchKeyPrefix: `${searchKey.slice(0, 8)}...`,
      workerKeyPrefix: `${workerKey.slice(0, 8)}...`,
    }),
  );
}

run().catch((error: unknown) => {
  console.error('[search:init] Failed:', error);
  process.exitCode = 1;
});
