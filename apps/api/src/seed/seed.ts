import 'reflect-metadata';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service.js';
import {
  attributeDefinitions,
  categories,
  categoryComplements,
  exchangeRates,
  productPrices,
  productRelations,
  products,
  productVariants,
  stockItems,
  storeSettings,
} from '../database/schema/index.js';
import { CatalogService } from '../modules/catalog/index.js';
import { MediaService, S3StorageAdapter } from '../modules/media/index.js';
import { PasswordService, RbacSeedService } from '../modules/identity/index.js';
import { OutboxService } from '../modules/platform/index.js';

const fixtureCategorySchema = z.object({
  slug: z.string(),
  name: z.string(),
  parentSlug: z.string().nullable(),
  sortOrder: z.number(),
});

const fixtureAttributeDefinitionSchema = z.object({
  code: z.string(),
  label: z.string(),
  dataType: z.enum(['string', 'number', 'boolean', 'enum']),
  unit: z.string().nullable(),
  isFilterable: z.boolean(),
  showOnCard: z.boolean(),
  iconKey: z.string().nullable(),
  sortOrder: z.number(),
});

const fixtureVariantSchema = z.object({
  sku: z.string(),
  name: z.string(),
  attributes: z.record(z.string(), z.string()),
  priceCents: z.number().nullable(),
  isDefault: z.boolean(),
  sortOrder: z.number(),
  stock: z.number(),
});

const fixtureProductSchema = z.object({
  legacyId: z.number(),
  slug: z.string(),
  sku: z.string(),
  name: z.string(),
  description: z.string(),
  categorySlug: z.string(),
  regularPriceCents: z.number(),
  specialPriceCents: z.number().nullable(),
  currency: z.string(),
  ratingAverage: z.string(),
  ratingCount: z.number(),
  attributes: z.record(z.string(), z.unknown()),
  imageFile: z.string().nullable(),
  variants: z.array(fixtureVariantSchema),
});

const catalogFixtureSchema = z.object({
  categories: z.array(fixtureCategorySchema),
  attributeDefinitions: z.array(fixtureAttributeDefinitionSchema),
  products: z.array(fixtureProductSchema),
});

export type CatalogFixture = z.infer<typeof catalogFixtureSchema>;

const categoryComplementsFixtureSchema = z.object({
  complements: z.array(
    z.object({
      categorySlug: z.string(),
      complementCategorySlug: z.string(),
      position: z.number(),
    }),
  ),
});

const manualRelationsFixtureSchema = z.object({
  relations: z.array(
    z.object({
      productSlug: z.string(),
      relatedProductSlug: z.string(),
      type: z.enum(['related', 'upsell', 'cross_sell']),
      position: z.number(),
    }),
  ),
});

function parseSeedJson<T>(schema: z.ZodType<T>, raw: string, filename: string): T {
  const parsed = schema.safeParse(JSON.parse(raw) as unknown);
  if (!parsed.success) {
    throw new Error(`Invalid seed fixture "${filename}":\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export interface SeedSummary {
  categoriesCount: number;
  attributesCount: number;
  productsCount: number;
  variantsCount: number;
  imagesUploaded: number;
  imagesDeduplicated: number;
  productsWithoutImage: number;
  categoryComplementsCount: number;
  manualRelationsCount: number;
}

export async function runSeed(options?: {
  databaseService?: DatabaseService;
  mediaService?: MediaService;
  fixtureDir?: string;
}): Promise<SeedSummary> {
  const ownsDb = !options?.databaseService;
  const databaseService = options?.databaseService ?? new DatabaseService();
  const storageAdapter = new S3StorageAdapter();
  const mediaService = options?.mediaService ?? new MediaService(databaseService, storageAdapter);
  const catalogService = new CatalogService(databaseService, mediaService);
  const fixtureDir = options?.fixtureDir ?? resolve(process.cwd(), 'seed');

  const rawFixture = await readFile(resolve(fixtureDir, 'catalog-fixture.json'), 'utf8');
  const fixture = parseSeedJson(catalogFixtureSchema, rawFixture, 'catalog-fixture.json');

  let variantsCount = 0;
  let imagesUploaded = 0;
  let imagesDeduplicated = 0;
  let productsWithoutImage = 0;

  try {
    const categoryIdBySlug = new Map<string, string>();

    // 1. Upsert root categories first, then child categories
    const roots = fixture.categories.filter((c) => c.parentSlug === null);
    const children = fixture.categories.filter((c) => c.parentSlug !== null);

    for (const cat of [...roots, ...children]) {
      const parentId = cat.parentSlug ? (categoryIdBySlug.get(cat.parentSlug) ?? null) : null;
      const [row] = await databaseService.db
        .insert(categories)
        .values({
          slug: cat.slug,
          name: cat.name,
          parentId,
          sortOrder: cat.sortOrder,
        })
        .onConflictDoUpdate({
          target: categories.slug,
          set: {
            name: cat.name,
            parentId,
            sortOrder: cat.sortOrder,
            updatedAt: new Date(),
          },
        })
        .returning({ id: categories.id, slug: categories.slug });

      if (row) {
        categoryIdBySlug.set(row.slug, row.id);
      }
    }

    // 2. Upsert attribute definitions
    for (const attr of fixture.attributeDefinitions) {
      await databaseService.db
        .insert(attributeDefinitions)
        .values({
          code: attr.code,
          label: attr.label,
          dataType: attr.dataType,
          unit: attr.unit,
          isFilterable: attr.isFilterable,
          showOnCard: attr.showOnCard,
          iconKey: attr.iconKey,
          sortOrder: attr.sortOrder,
        })
        .onConflictDoUpdate({
          target: attributeDefinitions.code,
          set: {
            label: attr.label,
            dataType: attr.dataType,
            unit: attr.unit,
            isFilterable: attr.isFilterable,
            showOnCard: attr.showOnCard,
            iconKey: attr.iconKey,
            sortOrder: attr.sortOrder,
            updatedAt: new Date(),
          },
        });
    }

    // 3. Upsert products, variants, stock_items, in_stock projection, and media
    for (const item of fixture.products) {
      const categoryId = categoryIdBySlug.get(item.categorySlug);
      if (!categoryId) {
        throw new Error(`Missing categoryId for slug "${item.categorySlug}"`);
      }

      const [productRow] = await databaseService.db
        .insert(products)
        .values({
          categoryId,
          slug: item.slug,
          sku: item.sku,
          name: item.name,
          description: item.description,
          regularPriceCents: item.regularPriceCents,
          specialPriceCents: item.specialPriceCents,
          currency: item.currency,
          inStock: false,
          ratingAverage: item.ratingAverage,
          ratingCount: item.ratingCount,
          attributes: item.attributes,
        })
        .onConflictDoUpdate({
          target: products.slug,
          set: {
            categoryId,
            sku: item.sku,
            name: item.name,
            description: item.description,
            regularPriceCents: item.regularPriceCents,
            specialPriceCents: item.specialPriceCents,
            currency: item.currency,
            ratingAverage: item.ratingAverage,
            ratingCount: item.ratingCount,
            attributes: item.attributes,
            updatedAt: new Date(),
          },
        })
        .returning({ id: products.id });

      if (!productRow) {
        throw new Error(`Failed to upsert product "${item.slug}"`);
      }

      let hasAvailableStock = false;

      for (const variant of item.variants) {
        variantsCount += 1;
        const [variantRow] = await databaseService.db
          .insert(productVariants)
          .values({
            productId: productRow.id,
            sku: variant.sku,
            name: variant.name,
            attributes: variant.attributes,
            priceCents: variant.priceCents,
            isDefault: variant.isDefault,
            sortOrder: variant.sortOrder,
          })
          .onConflictDoUpdate({
            target: productVariants.sku,
            set: {
              productId: productRow.id,
              name: variant.name,
              attributes: variant.attributes,
              priceCents: variant.priceCents,
              isDefault: variant.isDefault,
              sortOrder: variant.sortOrder,
              updatedAt: new Date(),
            },
          })
          .returning({ id: productVariants.id });

        if (!variantRow) {
          throw new Error(`Failed to upsert variant "${variant.sku}"`);
        }

        const [stockRow] = await databaseService.db
          .insert(stockItems)
          .values({
            variantId: variantRow.id,
            quantity: variant.stock,
            reserved: 0,
          })
          .onConflictDoUpdate({
            target: stockItems.variantId,
            set: {
              quantity: variant.stock,
              updatedAt: new Date(),
            },
          })
          .returning({ quantity: stockItems.quantity, reserved: stockItems.reserved });

        if (stockRow && stockRow.quantity - stockRow.reserved > 0) {
          hasAvailableStock = true;
        }
      }

      // Project in_stock flag into catalog.products
      await databaseService.db
        .update(products)
        .set({ inStock: hasAvailableStock, updatedAt: new Date() })
        .where(eq(products.id, productRow.id));

      // Upload image via MediaService and link ownership in CatalogService (ADR-0006)
      if (item.imageFile) {
        const imageBuffer = await readFile(resolve(fixtureDir, 'images', item.imageFile));
        const mediaResult = await mediaService.register({
          productId: productRow.id,
          buffer: imageBuffer,
        });

        await catalogService.linkProductImage({
          productId: productRow.id,
          mediaAssetId: mediaResult.assetId,
          altText: item.name,
          isPrimary: true,
          position: 0,
        });

        if (mediaResult.deduplicated) {
          imagesDeduplicated += 1;
        } else {
          imagesUploaded += 1;
        }
      } else {
        productsWithoutImage += 1;
      }
    }

    // 4. Upsert default platform store_settings
    const defaultSettings = [
      {
        key: 'default_currency',
        value: 'BRL',
        description: 'Default storefront currency code (ISO-4217)',
      },
      {
        key: 'supported_currencies',
        value: ['BRL', 'USD', 'EUR'],
        description: 'Supported storefront currencies',
      },
    ];

    for (const setting of defaultSettings) {
      await databaseService.db
        .insert(storeSettings)
        .values(setting)
        .onConflictDoUpdate({
          target: storeSettings.key,
          set: {
            value: sql`excluded.value`,
            description: sql`excluded.description`,
            updatedAt: new Date(),
          },
        });
    }

    // 4.1 Upsert server-side exchange rates fallback table (Phase 6.1)
    const defaultRates = [
      { currency: 'BRL', rateFromBrl: '1.000000' },
      { currency: 'USD', rateFromBrl: '0.200000' },
      { currency: 'EUR', rateFromBrl: '0.185000' },
    ];
    for (const rate of defaultRates) {
      await databaseService.db
        .insert(exchangeRates)
        .values(rate)
        .onConflictDoUpdate({
          target: exchangeRates.currency,
          set: {
            rateFromBrl: sql`excluded.rate_from_brl`,
            updatedAt: new Date(),
          },
        });
    }

    // 4.2 Upsert explicit multi-currency overrides for flagship products (Phase 6.1)
    const seededProductsForPricing = await databaseService.db
      .select({ id: products.id, slug: products.slug })
      .from(products);
    const pricingProductIdBySlug = new Map(seededProductsForPricing.map((p) => [p.slug, p.id]));

    const explicitPriceOverrides: Array<{
      slug: string;
      currency: 'USD' | 'EUR';
      regularPriceCents: number;
      specialPriceCents: number | null;
    }> = [
      {
        slug: 'fone-de-ouvido-bluetooth-over-ear-pro',
        currency: 'USD',
        regularPriceCents: 11_990,
        specialPriceCents: 8_990,
      },
      {
        slug: 'fone-de-ouvido-bluetooth-over-ear-pro',
        currency: 'EUR',
        regularPriceCents: 10_990,
        specialPriceCents: 8_490,
      },
      {
        slug: 'teclado-mecanico-rgb-compacto-65',
        currency: 'USD',
        regularPriceCents: 9_990,
        specialPriceCents: 7_490,
      },
      {
        slug: 'teclado-mecanico-rgb-compacto-65',
        currency: 'EUR',
        regularPriceCents: 9_290,
        specialPriceCents: 6_990,
      },
    ];

    for (const override of explicitPriceOverrides) {
      const productId = pricingProductIdBySlug.get(override.slug);
      if (!productId) {
        continue;
      }
      await databaseService.db
        .insert(productPrices)
        .values({
          productId,
          currency: override.currency,
          regularPriceCents: override.regularPriceCents,
          specialPriceCents: override.specialPriceCents,
        })
        .onConflictDoUpdate({
          target: [productPrices.productId, productPrices.currency],
          set: {
            regularPriceCents: override.regularPriceCents,
            specialPriceCents: override.specialPriceCents,
            updatedAt: new Date(),
          },
        });
    }

    // 4.5 Upsert category complements from versioned JSON (R02)
    const rawComplements = await readFile(resolve(fixtureDir, 'category-complements.json'), 'utf8');
    const complementsFixture = parseSeedJson(
      categoryComplementsFixtureSchema,
      rawComplements,
      'category-complements.json',
    );

    let categoryComplementsCount = 0;
    for (const rule of complementsFixture.complements) {
      const categoryId = categoryIdBySlug.get(rule.categorySlug);
      const complementCategoryId = categoryIdBySlug.get(rule.complementCategorySlug);
      if (!categoryId || !complementCategoryId) {
        throw new Error(
          `Missing category for complement rule "${rule.categorySlug}" -> "${rule.complementCategorySlug}"`,
        );
      }
      await databaseService.db
        .insert(categoryComplements)
        .values({
          categoryId,
          complementCategoryId,
          position: rule.position,
        })
        .onConflictDoUpdate({
          target: [categoryComplements.categoryId, categoryComplements.complementCategoryId],
          set: {
            position: rule.position,
            updatedAt: new Date(),
          },
        });
      categoryComplementsCount += 1;
    }

    // 4.6 Upsert curated manual relations from versioned JSON (R03)
    const rawManualRelations = await readFile(resolve(fixtureDir, 'manual-relations.json'), 'utf8');
    const manualRelationsFixture = parseSeedJson(
      manualRelationsFixtureSchema,
      rawManualRelations,
      'manual-relations.json',
    );

    const seededProductsForMap = await databaseService.db
      .select({ id: products.id, slug: products.slug })
      .from(products);
    const productIdBySlug = new Map(seededProductsForMap.map((p) => [p.slug, p.id]));

    let manualRelationsCount = 0;
    for (const rel of manualRelationsFixture.relations) {
      const productId = productIdBySlug.get(rel.productSlug);
      const relatedProductId = productIdBySlug.get(rel.relatedProductSlug);
      if (!productId || !relatedProductId) {
        throw new Error(
          `Missing product for manual relation "${rel.productSlug}" -> "${rel.relatedProductSlug}"`,
        );
      }

      await databaseService.db
        .insert(productRelations)
        .values({
          productId,
          relatedProductId,
          type: rel.type,
          source: 'manual',
          method: 'manual',
          score: null,
          position: rel.position,
        })
        .onConflictDoUpdate({
          target: [
            productRelations.productId,
            productRelations.relatedProductId,
            productRelations.type,
          ],
          set: {
            source: 'manual',
            method: 'manual',
            score: null,
            position: rel.position,
            updatedAt: new Date(),
          },
        });
      manualRelationsCount += 1;
    }

    // 4.7 Seed RBAC permissions, default roles & initial admin if no staff exists (I04)
    const rbacSeedService = new RbacSeedService(databaseService, new PasswordService());
    await rbacSeedService.seedInitialAdminIfEmpty();

    // 5. Enqueue product.changed events in batch for outbox consumers (S05 / R03)
    const outboxService = new OutboxService(databaseService);
    const seededProductRows = seededProductsForMap;
    if (seededProductRows.length > 0) {
      await databaseService.db.transaction(async (tx) => {
        await outboxService.enqueueBatch(
          tx,
          seededProductRows.map((row) => ({
            eventType: 'product.changed' as const,
            aggregateType: 'product' as const,
            aggregateId: row.id,
            payload: { productId: row.id, cascade: false },
          })),
        );
      });
    }

    return {
      categoriesCount: fixture.categories.length,
      attributesCount: fixture.attributeDefinitions.length,
      productsCount: fixture.products.length,
      variantsCount,
      imagesUploaded,
      imagesDeduplicated,
      productsWithoutImage,
      categoryComplementsCount,
      manualRelationsCount,
    };
  } finally {
    if (ownsDb) {
      await databaseService.onModuleDestroy();
    }
  }
}

const isDirectRun =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runSeed()
    .then((summary) => {
      console.log('[seed] Completed:', JSON.stringify(summary));
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[seed] Failed: ${message}`);
      process.exit(1);
    });
}
