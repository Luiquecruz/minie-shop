import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Alert } from '@luiquecruz/ui/alert';
import { Badge } from '@luiquecruz/ui/badge';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { Container } from '@luiquecruz/ui/container';
import { Skeleton } from '@luiquecruz/ui/skeleton';
import * as Tabs from '@luiquecruz/ui/tabs';
import { cn } from '@luiquecruz/ui/tokens';
import { isNotFoundError } from '../../domain/errors';
import { useCartActions } from '../../hooks/useCart';
import { useFavorites } from '../../hooks/useFavorites';
import { useProductQuery } from '../../hooks/useProducts';
import { useI18n } from '../../i18n';
import AttributeIcon from '../../components/AttributeIcon/AttributeIcon';
import PriceBox from '../../components/PriceBox/PriceBox';
import ProductImage from '../../components/ProductImage/ProductImage';
import NotFoundPage from '../NotFoundPage/NotFoundPage';
import PdpRecommendationsSection from './components/PdpRecommendationsSection';

type DetailTab = 'description' | 'specs';

export function ProductDetailPage() {
  const { category: categoryParam, slug } = useParams<{
    category: string;
    slug: string;
  }>();
  const navigate = useNavigate();
  const { addToCart } = useCartActions();
  const { t } = useI18n();
  const {
    isFavorite,
    toggleFavorite,
    error: favoriteError,
    resetError: resetFavoriteError,
  } = useFavorites();

  const formatAttributeValue = (
    value: string | number | boolean,
    unit?: string,
  ): string => {
    if (typeof value === 'boolean') {
      return value ? t('filters.yes') : t('filters.no');
    }
    return unit ? `${value} ${unit}` : String(value);
  };

  const [tabSelection, setTabSelection] = useState<{
    productSlug: string | undefined;
    tab: DetailTab;
  }>({ productSlug: slug, tab: 'description' });
  const [addedNotice, setAddedNotice] = useState<string>('');
  const noticeTimerRef = useRef<number | null>(null);

  const activeTab: DetailTab =
    tabSelection.productSlug === slug ? tabSelection.tab : 'description';

  const productQuery = useProductQuery(slug);
  const product = productQuery.data;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!favoriteError) return;
    const timer = setTimeout(() => {
      resetFavoriteError();
    }, 4000);
    return () => clearTimeout(timer);
  }, [favoriteError, resetFavoriteError]);

  if (!slug) {
    return <NotFoundPage />;
  }

  if (productQuery.isPending) {
    return (
      <Container className="py-8 lg:py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          <div className="flex flex-col gap-4">
            <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
          <div className="flex flex-col gap-4">
            <Skeleton variant="text" className="h-5 w-1/3" />
            <Skeleton variant="text" className="h-10 w-4/5" />
            <Skeleton variant="text" className="h-8 w-1/2" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
        </div>
      </Container>
    );
  }

  if (productQuery.isError || !product) {
    const isNotFound = isNotFoundError(productQuery.error);

    if (isNotFound) {
      return <NotFoundPage />;
    }

    const errorMessage =
      productQuery.error instanceof Error
        ? productQuery.error.message
        : t('pdp.errorFallback');

    return (
      <Container
        className="flex min-h-[55vh] items-center justify-center py-12"
        role="alert"
      >
        <Helmet>
          <title>{`${t('pdp.errorTitle')} | Minie Shop`}</title>
          <meta name="description" content={t('pdp.errorFallback')} />
        </Helmet>
        <Card.Root className="flex max-w-md flex-col items-center gap-4 border-danger-border p-8 text-center">
          <div className="text-danger">
            <svg
              width="48"
              height="48"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
              />
            </svg>
          </div>
          <h2 className="m-0 text-xl font-bold text-fg-heading">
            {t('pdp.errorTitle')}
          </h2>
          <p className="text-sm text-fg-muted">{errorMessage}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Button
              variant="primary"
              onClick={() => {
                void productQuery.refetch();
              }}
              loading={productQuery.isFetching}
              loadingLabel={t('plp.retrying')}
            >
              {productQuery.isFetching ? t('plp.retrying') : t('plp.retry')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/')}>
              {t('pdp.backToCatalog')}
            </Button>
          </div>
        </Card.Root>
      </Container>
    );
  }

  // Canonicalize category segment for SEO / structured data consistency
  if (categoryParam && categoryParam !== product.category.slug) {
    return (
      <Navigate to={`/${product.category.slug}/${product.slug}`} replace />
    );
  }

  const {
    id,
    name,
    category,
    breadcrumbs,
    price,
    description,
    images,
    inStock,
    attributes,
  } = product;

  const favorited = isFavorite(id);
  const primaryImage = images[0] ?? null;

  const showAddedNotice = (message: string): void => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setAddedNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setAddedNotice('');
      noticeTimerRef.current = null;
    }, 3000);
  };

  const handleAddToCart = (): void => {
    addToCart(product);
    showAddedNotice(t('pdp.addedToCart', { name }));
  };

  const handleBuyNow = (): void => {
    addToCart(product);
    showAddedNotice(t('pdp.proceedingToCheckout', { name }));
  };

  return (
    <div className="pb-28">
      <Helmet>
        <title>{`${name} | Minie Shop`}</title>
        <meta
          name="description"
          content={
            description || t('pdp.metaDescriptionFallback', { name })
          }
        />
      </Helmet>

      {/* Floating alert notifications */}
      {addedNotice && (
        <Alert
          tone="success"
          role="alert"
          className="fixed right-6 top-20 z-[var(--z-toast)] max-w-md bg-surface shadow-card-lg animate-fade-in"
        >
          {addedNotice}
        </Alert>
      )}

      {favoriteError && (
        <Alert
          tone="danger"
          role="alert"
          className="fixed right-6 top-20 z-[var(--z-toast)] max-w-md bg-surface shadow-card-lg animate-fade-in"
        >
          {favoriteError.message}
        </Alert>
      )}

      <Container className="py-6 lg:py-8">
        {/* API Breadcrumbs */}
        <nav
          className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-fg-muted sm:text-sm"
          aria-label={t('pdp.breadcrumbAria')}
        >
          <Link
            to="/"
            className="text-fg-muted no-underline transition-colors hover:text-brand"
          >
            {t('pdp.breadcrumbCatalog')}
          </Link>
          {breadcrumbs.map((crumb) => (
            <Fragment key={crumb.slug}>
              <span aria-hidden="true">/</span>
              <Link
                to={`/?category=${encodeURIComponent(crumb.slug)}`}
                className="text-fg-muted no-underline transition-colors hover:text-brand"
              >
                {crumb.name}
              </Link>
            </Fragment>
          ))}
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-fg-heading" aria-current="page">
            {name}
          </span>
        </nav>

        {/* Main Product Layout: Left Gallery + Right Details */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          <section className="flex flex-col gap-3" aria-label={t('pdp.galleryAria')}>
            <div className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto lg:grid lg:grid-cols-1 lg:overflow-visible">
              {images.length > 0 ? (
                images.map((img, index) => (
                  <div
                    key={img.id}
                    className="relative w-full shrink-0 snap-center overflow-hidden rounded-2xl border border-border bg-surface shadow-card-sm"
                    data-index={index}
                  >
                    <ProductImage
                      image={img}
                      productName={name}
                      aspectRatio="4 / 3"
                      sizes="(max-width: 900px) 100vw, 50vw"
                      priority={index === 0}
                    />
                    {images.length > 1 && (
                      <span className="absolute bottom-3 right-3 rounded-full border border-border bg-surface/90 px-2.5 py-0.5 text-xs font-bold tabular-nums text-fg-heading backdrop-blur-sm">
                        {index + 1} / {images.length}
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <div
                  className="relative w-full overflow-hidden rounded-2xl border border-border bg-surface shadow-card-sm"
                  data-index={0}
                >
                  <ProductImage
                    image={null}
                    productName={name}
                    aspectRatio="4 / 3"
                    priority
                  />
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div
                className="flex items-center justify-center gap-1.5 text-xs font-medium text-fg-muted lg:hidden"
                aria-hidden="true"
              >
                <span>{t('pdp.swipeHint')}</span>
                <svg
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
                  />
                </svg>
              </div>
            )}
          </section>

          <section
            className="flex flex-col gap-6 lg:sticky lg:top-20"
            aria-label={t('pdp.detailsAria')}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <Badge tone="brand" className="px-3 py-1 font-bold uppercase tracking-wider">
                  {category.name}
                </Badge>
                <Button
                  variant="secondary"
                  size="sm"
                  className={cn(
                    favorited
                      ? 'border-danger-border bg-danger-bg text-danger-fg hover:bg-danger-bg'
                      : 'hover:border-danger-border hover:text-danger-fg',
                  )}
                  onClick={() => toggleFavorite(id)}
                  aria-pressed={favorited}
                  aria-label={
                    favorited
                      ? t('card.removeFavoriteAria', { name })
                      : t('card.addFavoriteAria', { name })
                  }
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill={favorited ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
                    />
                  </svg>
                  <span>{favorited ? t('pdp.saved') : t('pdp.save')}</span>
                </Button>
              </div>

              <h1 className="pdp-info__title m-0 text-2xl font-extrabold leading-tight tracking-tight text-fg-heading sm:text-3xl">
                {name}
              </h1>

              <div>
                {inStock ? (
                  <Badge tone="success" className="gap-2 px-3 py-1 font-bold">
                    <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                    {t('pdp.inStock')}
                  </Badge>
                ) : (
                  <Badge tone="danger" className="gap-2 px-3 py-1 font-bold">
                    <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
                    {t('pdp.outOfStock')}
                  </Badge>
                )}
              </div>
            </div>

            <Card.Root>
              <Card.Body>
                <PriceBox price={price} size="lg" />
              </Card.Body>
            </Card.Root>

            <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border bg-surface-subtle p-4 sm:grid-cols-3">
              <div className="flex items-center gap-2 text-xs font-medium text-fg">
                <svg
                  className="shrink-0 text-brand"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.25V3.75m0 3.75h3.75m-3.75 0a2.25 2.25 0 00-2.25 2.25v7.5"
                  />
                </svg>
                <span>{t('pdp.assuranceShipping')}</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-fg">
                <svg
                  className="shrink-0 text-brand"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
                  />
                </svg>
                <span>{t('pdp.assuranceWarranty')}</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-fg">
                <svg
                  className="shrink-0 text-brand"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                  />
                </svg>
                <span>{t('pdp.assuranceReturn')}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                variant="secondary"
                size="lg"
                onClick={handleAddToCart}
                disabled={!inStock}
              >
                <svg
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.144a.75.75 0 00-.712-.981H5.106m2.394 8.125L5.106 5.25m2.394 9l-1.026 3.078M16.5 21a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm-9 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z"
                  />
                </svg>
                {t('pdp.addToCart')}
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={handleBuyNow}
                disabled={!inStock}
              >
                <svg
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
                  />
                </svg>
                {t('pdp.buyNow')}
              </Button>
            </div>

            {/* Content Tabs */}
            <Card.Root>
              <Tabs.Root
                value={activeTab}
                onValueChange={(nextValue) => {
                  if (nextValue === 'description' || nextValue === 'specs') {
                    setTabSelection({ productSlug: slug, tab: nextValue });
                  }
                }}
              >
                <Tabs.List
                  className="flex w-full px-2 pt-2"
                  aria-label={t('pdp.tabsAria')}
                >
                  <Tabs.Trigger value="description">
                    {t('pdp.tabDescription')}
                  </Tabs.Trigger>
                  <Tabs.Trigger value="specs">
                    {t('pdp.tabSpecs')}
                  </Tabs.Trigger>
                </Tabs.List>

                <div className="p-5">
                  <Tabs.Panel value="description" className="flex flex-col gap-5 pt-0">
                    <p className="text-sm leading-relaxed text-fg">{description}</p>
                    {attributes.length > 0 && (
                      <dl className="m-0 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {attributes.map((attr) => (
                          <div
                            key={attr.code}
                            className="flex flex-col gap-1 rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5"
                          >
                            <dt className="flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
                              <AttributeIcon iconKey={attr.icon} size={15} />
                              <span>{attr.label}</span>
                            </dt>
                            <dd className="m-0 text-sm font-bold text-fg-heading">
                              {formatAttributeValue(attr.value, attr.unit)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </Tabs.Panel>

                  <Tabs.Panel value="specs" className="pt-0">
                    {attributes.length > 0 ? (
                      <dl className="m-0 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {attributes.map((attr) => (
                          <div
                            key={attr.code}
                            className="flex flex-col gap-1 rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5"
                          >
                            <dt className="flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
                              <AttributeIcon iconKey={attr.icon} size={15} />
                              <span>{attr.label}</span>
                            </dt>
                            <dd className="m-0 text-sm font-bold text-fg-heading">
                              {formatAttributeValue(attr.value, attr.unit)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="text-sm text-fg-muted">{t('pdp.noSpecs')}</p>
                    )}
                  </Tabs.Panel>
                </div>
              </Tabs.Root>
            </Card.Root>
          </section>
        </div>

        {/* Full-width recommendation carousels cleanly below the 2-column PDP grid */}
        <PdpRecommendationsSection key={product.slug} slug={product.slug} />
      </Container>

      {/* Floating Bottom Action Bar */}
      <aside
        className="pdp-floating-bar fixed inset-x-0 bottom-0 z-[var(--z-floating-bar)] border-t border-border bg-surface-nav shadow-floating backdrop-blur-md"
        aria-label={t('pdp.floatingBarAria')}
      >
        <Container className="flex items-center justify-between gap-4 py-3">
          <div className="hidden min-w-0 items-center gap-3 md:flex">
            <ProductImage
              image={primaryImage}
              productName={name}
              aspectRatio="1 / 1"
              sizes="48px"
              decorative
              className="h-12 w-12 shrink-0 rounded-xl border border-border"
            />
            <div className="flex min-w-0 flex-col">
              <span
                className="truncate text-sm font-bold text-fg-heading"
                title={name}
              >
                {name}
              </span>
              <span className="truncate text-xs text-fg-muted">
                {category.name}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <PriceBox price={price} size="sm" />
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              className="pdp-btn--secondary sm:min-h-10 sm:px-4 sm:text-sm"
              onClick={handleAddToCart}
              disabled={!inStock}
              aria-label={t('card.addToCartAria', { name })}
            >
              {t('pdp.addToCart')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="sm:min-h-10 sm:px-4 sm:text-sm"
              onClick={handleBuyNow}
              disabled={!inStock}
              aria-label={t('pdp.buyNowAria', { name })}
            >
              {t('pdp.buyNow')}
            </Button>
          </div>
        </Container>
      </aside>
    </div>
  );
}

export default ProductDetailPage;
