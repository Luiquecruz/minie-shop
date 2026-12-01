import { useEffect } from 'react';
import type { ProductCardDTO } from '@minieshop/contracts/catalog/client';
import { Alert } from '@luiquecruz/ui/alert';
import * as Card from '@luiquecruz/ui/card';
import * as Carousel from '@luiquecruz/ui/carousel';
import { Skeleton } from '@luiquecruz/ui/skeleton';
import { useI18n } from '../../i18n';
import ProductCard from '../ProductCard/ProductCard';

export interface RecommendationCarouselProps {
  title: string;
  items: ProductCardDTO[];
  isLoading?: boolean;
  isError?: boolean;
  errorCode?: string | null;
  showErrorDebug?: boolean;
  skeletonCount?: number;
  onAddToCart?: (product: ProductCardDTO) => void;
  onFavoriteError?: (error: Error) => void;
  testId?: string;
}

/**
 * Reusable accessible horizontal recommendation carousel (`R05.4`) composing
 * `@luiquecruz/ui/carousel`, `@luiquecruz/ui/skeleton`, and `@luiquecruz/ui/alert`.
 * - Zero-CLS loading skeleton and silent collapse on empty results or production errors.
 */
export function RecommendationCarousel({
  title,
  items,
  isLoading = false,
  isError = false,
  errorCode = null,
  showErrorDebug = false,
  skeletonCount = 4,
  onAddToCart,
  onFavoriteError,
  testId,
}: RecommendationCarouselProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (isError) {
      console.warn(
        `[RecommendationCarousel] Failed to load "${title}"${
          errorCode ? ` (${errorCode})` : ''
        }`,
      );
    }
  }, [isError, title, errorCode]);

  if (isError && items.length === 0) {
    if (!showErrorDebug) {
      return null;
    }
    return (
      <Alert
        tone="warning"
        className="w-fit py-1.5 font-mono text-xs"
        data-testid={testId ? `${testId}-dev-error` : 'recs-dev-error'}
      >
        {t('recommendations.devErrorBadge', {
          code: errorCode ?? 'UNKNOWN',
        })}
      </Alert>
    );
  }

  if (isLoading && items.length === 0) {
    return (
      <Carousel.Root
        className="rec-carousel"
        aria-roledescription={t('recommendations.carouselRoleDescription')}
        aria-busy="true"
        data-testid={testId}
      >
        <Carousel.Header>
          <Carousel.Title>{title}</Carousel.Title>
        </Carousel.Header>

        <div
          className="rec-carousel__track scrollbar-none flex gap-4 overflow-x-auto pb-2"
          aria-label={t('recommendations.loadingAria', { title })}
        >
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <div
              key={index}
              className="rec-carousel__slide w-[260px] shrink-0 sm:w-[280px]"
              aria-hidden="true"
            >
              <Card.Root className="rec-skeleton-card">
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <Card.Body className="flex flex-col gap-3 p-4">
                  <Skeleton variant="text" className="h-3.5 w-1/3" />
                  <Skeleton variant="text" className="h-5 w-4/5" />
                  <Skeleton variant="text" className="w-full" />
                  <Skeleton variant="text" className="w-2/5" />
                </Card.Body>
              </Card.Root>
            </div>
          ))}
        </div>
      </Carousel.Root>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <Carousel.Root
      className="rec-carousel"
      aria-roledescription={t('recommendations.carouselRoleDescription')}
      data-testid={testId}
    >
      <Carousel.Header>
        <Carousel.Title>{title}</Carousel.Title>
        <Carousel.Controls
          previousLabel={t('recommendations.previousAria', { title })}
          nextLabel={t('recommendations.nextAria', { title })}
        />
      </Carousel.Header>

      <Carousel.Track className="rec-carousel__track">
        {items.map((product, index) => (
          <Carousel.Slide
            key={product.id}
            aria-label={`${index + 1} / ${items.length}`}
            className="rec-carousel__slide w-[260px] sm:w-[280px]"
          >
            <ProductCard
              product={product}
              onAddToCart={onAddToCart}
              onFavoriteError={onFavoriteError}
            />
          </Carousel.Slide>
        ))}
      </Carousel.Track>
    </Carousel.Root>
  );
}

export default RecommendationCarousel;
