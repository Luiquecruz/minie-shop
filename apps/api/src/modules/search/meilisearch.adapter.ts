import { Injectable, Optional } from '@nestjs/common';
import { z } from 'zod';
import { loadEnv, resolveMeiliApiKey } from '../../config/env.js';
import { buildProductsIndexSettings } from './meilisearch-settings.js';
import type {
  IndexableDocumentWithVectors,
  ReindexResult,
  SearchHitResult,
  SearchPort,
  SearchQueryInput,
  SearchSuggestHit,
} from './search.port.js';

const meiliTaskResponseSchema = z.object({
  taskUid: z.number().optional(),
  status: z.string().optional(),
  error: z.object({ message: z.string().nullish(), code: z.string().nullish() }).nullish(),
});

const meiliSearchHitSchema = z.object({
  id: z.string().optional(),
  slug: z.string().optional(),
  name: z.string().optional(),
  categoryNames: z.string().nullish(),
  categoryPath: z.array(z.string()).nullish(),
});

const meiliSearchResponseSchema = z.object({
  hits: z.array(meiliSearchHitSchema).default([]),
  estimatedTotalHits: z.number().nullish(),
});

const meiliDocumentsListResponseSchema = z.object({
  results: z.array(z.object({ id: z.string() })).default([]),
  total: z.number().optional(),
  limit: z.number().optional(),
  offset: z.number().optional(),
});

const meiliHealthResponseSchema = z.object({
  status: z.string().optional(),
});

function parseMeiliResponse<T>(schema: z.ZodType<T>, data: unknown, context: string): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Unexpected Meilisearch ${context} payload:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export interface MeilisearchAdapterConfig {
  host?: string;
  apiKey?: string;
  indexUid?: string;
}

@Injectable()
export class MeilisearchAdapter implements SearchPort {
  private readonly host: string;
  private readonly apiKey: string;
  private readonly indexUid: string;

  constructor(@Optional() config?: MeilisearchAdapterConfig) {
    const env = loadEnv();
    this.host = (config?.host ?? env.MEILI_HOST).replace(/\/+$/, '');
    this.apiKey = config?.apiKey ?? resolveMeiliApiKey(env);
    this.indexUid = config?.indexUid ?? env.MEILI_INDEX_PRODUCTS;
  }

  private async request(
    path: string,
    init?: RequestInit & { timeoutMs?: number },
  ): Promise<{ status: number; data: unknown }> {
    const timeoutMs = init?.timeoutMs ?? 5_000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.apiKey.length > 0) {
        headers.Authorization = `Bearer ${this.apiKey}`;
      }

      const res = await fetch(`${this.host}${path}`, {
        ...init,
        headers: {
          ...headers,
          ...(init?.headers as Record<string, string> | undefined),
        },
        signal: controller.signal,
      });

      const text = await res.text();
      const data: unknown = text.length > 0 ? (JSON.parse(text) as unknown) : {};
      return { status: res.status, data };
    } finally {
      clearTimeout(timer);
    }
  }

  private async waitForTask(taskUid: number, timeoutMs = 30_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const { status, data } = await this.request(`/tasks/${taskUid}`, {
        timeoutMs: Math.min(5_000, Math.max(500, deadline - Date.now())),
      });
      if (status !== 200) {
        throw new Error(`Meilisearch task status check failed (${status})`);
      }
      const task = parseMeiliResponse(meiliTaskResponseSchema, data, `task ${taskUid}`);
      if (task.status === 'succeeded') {
        return;
      }
      if (task.status === 'failed' || task.status === 'canceled') {
        throw new Error(
          `Meilisearch task ${taskUid} ${task.status}: ${task.error?.message ?? 'unknown error'}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out waiting for Meilisearch task ${taskUid}`);
  }

  private buildFilterArray(input: Pick<SearchQueryInput, 'category' | 'minPrice' | 'maxPrice' | 'inStock'>): string[] {
    const filters: string[] = [];
    if (input.category) {
      const escaped = input.category.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      filters.push(`categoryPath = "${escaped}"`);
    }
    if (input.minPrice !== undefined) {
      filters.push(`price >= ${Math.trunc(input.minPrice)}`);
    }
    if (input.maxPrice !== undefined) {
      filters.push(`price <= ${Math.trunc(input.maxPrice)}`);
    }
    if (input.inStock !== undefined) {
      filters.push(`inStock = ${input.inStock ? 'true' : 'false'}`);
    }
    return filters;
  }

  async search(input: SearchQueryInput): Promise<SearchHitResult> {
    const filter = this.buildFilterArray(input);
    const body: Record<string, unknown> = {
      q: input.q,
      limit: input.limit,
      offset: input.offset,
      attributesToRetrieve: ['id'],
      ...(filter.length > 0 ? { filter } : {}),
    };

    if (input.vector && input.hybrid) {
      body.vector = input.vector;
      body.hybrid = {
        embedder: input.hybrid.embedder,
        semanticRatio: input.hybrid.semanticRatio,
      };
    }

    const { status, data } = await this.request(`/indexes/${this.indexUid}/search`, {
      method: 'POST',
      body: JSON.stringify(body),
      timeoutMs: input.timeoutMs ?? 2_500,
    });

    if (status !== 200) {
      throw new Error(`Meilisearch search failed with status ${status}: ${JSON.stringify(data)}`);
    }

    const searchRes = parseMeiliResponse(meiliSearchResponseSchema, data, 'search');
    const ids = searchRes.hits
      .map((hit) => hit.id)
      .filter((id): id is string => typeof id === 'string');

    return {
      ids,
      estimatedTotal: Number(searchRes.estimatedTotalHits ?? ids.length),
    };
  }

  async suggest(q: string, limit: number, timeoutMs = 1_500): Promise<SearchSuggestHit[]> {
    const { status, data } = await this.request(`/indexes/${this.indexUid}/search`, {
      method: 'POST',
      body: JSON.stringify({
        q,
        limit,
        attributesToRetrieve: ['slug', 'name', 'categoryNames', 'categoryPath'],
      }),
      timeoutMs,
    });

    if (status !== 200) {
      throw new Error(`Meilisearch suggest failed with status ${status}`);
    }

    const searchRes = parseMeiliResponse(meiliSearchResponseSchema, data, 'suggest');
    return searchRes.hits
      .filter(
        (
          hit,
        ): hit is {
          slug: string;
          name: string;
          categoryNames?: string | null;
          categoryPath?: string[] | null;
        } => typeof hit.slug === 'string' && typeof hit.name === 'string',
      )
      .map((hit) => {
        const parts = (hit.categoryNames ?? '')
          .split('>')
          .map((s) => s.trim())
          .filter(Boolean);
        const pathParts = Array.isArray(hit.categoryPath)
          ? hit.categoryPath.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          : [];
        return {
          slug: hit.slug,
          name: hit.name,
          categoryName: parts[parts.length - 1] ?? '',
          categorySlug: pathParts[pathParts.length - 1] ?? '',
        };
      });
  }

  async upsertDocuments(
    docs: IndexableDocumentWithVectors[],
    options?: { waitForTask?: boolean; timeoutMs?: number },
  ): Promise<void> {
    if (docs.length === 0) {
      return;
    }

    const { status, data } = await this.request(`/indexes/${this.indexUid}/documents?primaryKey=id`, {
      method: 'POST',
      body: JSON.stringify(docs),
      timeoutMs: options?.timeoutMs ?? 15_000,
    });

    const task = status === 202 ? parseMeiliResponse(meiliTaskResponseSchema, data, 'upsert') : null;
    if (!task || task.taskUid === undefined) {
      throw new Error(`Meilisearch upsert failed (${status}): ${JSON.stringify(data)}`);
    }

    if (options?.waitForTask !== false) {
      await this.waitForTask(task.taskUid, options?.timeoutMs ?? 30_000);
    }
  }

  async deleteDocuments(
    ids: string[],
    options?: { waitForTask?: boolean; timeoutMs?: number },
  ): Promise<void> {
    if (ids.length === 0) {
      return;
    }

    const { status, data } = await this.request(`/indexes/${this.indexUid}/documents/delete-batch`, {
      method: 'POST',
      body: JSON.stringify(ids),
      timeoutMs: options?.timeoutMs ?? 15_000,
    });

    const task = status === 202 ? parseMeiliResponse(meiliTaskResponseSchema, data, 'delete') : null;
    if (!task || task.taskUid === undefined) {
      throw new Error(`Meilisearch delete failed (${status}): ${JSON.stringify(data)}`);
    }

    if (options?.waitForTask !== false) {
      await this.waitForTask(task.taskUid, options?.timeoutMs ?? 30_000);
    }
  }

  async reindex(
    batchIterator: AsyncIterable<IndexableDocumentWithVectors[]>,
    options?: { embedderName?: string; embedderDimensions?: number; timeoutMs?: number },
  ): Promise<ReindexResult> {
    const timeoutMs = options?.timeoutMs ?? 60_000;
    const tempIndexUid = `${this.indexUid}_reindex_${Date.now()}`;

    // 1. Create temporary index
    const createRes = await this.request('/indexes', {
      method: 'POST',
      body: JSON.stringify({ uid: tempIndexUid, primaryKey: 'id' }),
      timeoutMs,
    });
    const createTask =
      createRes.status === 202
        ? parseMeiliResponse(meiliTaskResponseSchema, createRes.data, 'create index')
        : null;
    if (!createTask || createTask.taskUid === undefined) {
      throw new Error(
        `Failed to create temp index "${tempIndexUid}": ${JSON.stringify(createRes.data)}`,
      );
    }
    await this.waitForTask(createTask.taskUid, timeoutMs);

    try {
      // 2. Apply identical settings to temporary index
      const settings = buildProductsIndexSettings({
        embedderName: options?.embedderName,
        embedderDimensions: options?.embedderDimensions,
      });
      const settingsRes = await this.request(`/indexes/${tempIndexUid}/settings`, {
        method: 'PATCH',
        body: JSON.stringify(settings),
        timeoutMs,
      });
      const settingsTask =
        settingsRes.status === 202
          ? parseMeiliResponse(meiliTaskResponseSchema, settingsRes.data, 'update settings')
          : null;
      if (!settingsTask || settingsTask.taskUid === undefined) {
        throw new Error(
          `Failed to apply settings to temp index: ${JSON.stringify(settingsRes.data)}`,
        );
      }
      await this.waitForTask(settingsTask.taskUid, timeoutMs);

      // 3. Stream batches into temporary index
      let indexedCount = 0;
      for await (const batch of batchIterator) {
        if (batch.length === 0) {
          continue;
        }
        const addRes = await this.request(`/indexes/${tempIndexUid}/documents?primaryKey=id`, {
          method: 'POST',
          body: JSON.stringify(batch),
          timeoutMs,
        });
        const addTask =
          addRes.status === 202
            ? parseMeiliResponse(meiliTaskResponseSchema, addRes.data, 'add batch')
            : null;
        if (!addTask || addTask.taskUid === undefined) {
          throw new Error(`Failed to add batch to temp index: ${JSON.stringify(addRes.data)}`);
        }
        await this.waitForTask(addTask.taskUid, timeoutMs);
        indexedCount += batch.length;
      }

      // 4. Ensure target index exists before atomic swap
      const targetCheck = await this.request(`/indexes/${this.indexUid}`, { timeoutMs });
      if (targetCheck.status === 404) {
        const createTarget = await this.request('/indexes', {
          method: 'POST',
          body: JSON.stringify({ uid: this.indexUid, primaryKey: 'id' }),
          timeoutMs,
        });
        if (createTarget.status === 202) {
          const targetTask = parseMeiliResponse(
            meiliTaskResponseSchema,
            createTarget.data,
            'create target index',
          );
          if (targetTask.taskUid !== undefined) {
            await this.waitForTask(targetTask.taskUid, timeoutMs);
          }
        }
      }

      // 5. Atomic swap
      const swapRes = await this.request('/swap-indexes', {
        method: 'POST',
        body: JSON.stringify([{ indexes: [this.indexUid, tempIndexUid] }]),
        timeoutMs,
      });
      const swapTask =
        swapRes.status === 202
          ? parseMeiliResponse(meiliTaskResponseSchema, swapRes.data, 'swap indexes')
          : null;
      if (!swapTask || swapTask.taskUid === undefined) {
        throw new Error(`Failed to swap indexes: ${JSON.stringify(swapRes.data)}`);
      }
      await this.waitForTask(swapTask.taskUid, timeoutMs);

      // 6. Delete swapped-out temporary index
      const deleteRes = await this.request(`/indexes/${tempIndexUid}`, {
        method: 'DELETE',
        timeoutMs,
      });
      if (deleteRes.status === 202) {
        const deleteTask = parseMeiliResponse(
          meiliTaskResponseSchema,
          deleteRes.data,
          'delete temp index',
        );
        if (deleteTask.taskUid !== undefined) {
          await this.waitForTask(deleteTask.taskUid, timeoutMs);
        }
      }

      return {
        indexedCount,
        tempIndexUid,
        targetIndexUid: this.indexUid,
      };
    } catch (error) {
      // Best-effort cleanup of temp index on failure
      await this.request(`/indexes/${tempIndexUid}`, { method: 'DELETE', timeoutMs: 5_000 }).catch(
        () => undefined,
      );
      throw error;
    }
  }

  async getDocumentIds(): Promise<string[]> {
    const ids: string[] = [];
    const limit = 1000;
    let offset = 0;

    while (true) {
      const { status, data } = await this.request(
        `/indexes/${this.indexUid}/documents?fields=id&limit=${limit}&offset=${offset}`,
        { timeoutMs: 10_000 },
      );

      if (status === 404) {
        return [];
      }
      if (status !== 200) {
        throw new Error(`Failed to list Meilisearch documents (${status})`);
      }

      const listRes = parseMeiliResponse(
        meiliDocumentsListResponseSchema,
        data,
        'list documents',
      );
      const batch = listRes.results;
      for (const doc of batch) {
        ids.push(doc.id);
      }

      if (batch.length < limit) {
        break;
      }
      offset += limit;
    }

    return ids;
  }

  async health(timeoutMs = 1_500): Promise<boolean> {
    try {
      const { status, data } = await this.request('/health', { timeoutMs });
      if (status !== 200) {
        return false;
      }
      const parsed = meiliHealthResponseSchema.safeParse(data);
      return parsed.success && parsed.data.status === 'available';
    } catch {
      return false;
    }
  }
}
