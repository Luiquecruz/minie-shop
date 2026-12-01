'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { cn } from '../../utils/cn.js';
import { IconButton } from '../icon-button/IconButton.js';

interface CarouselContextValue {
  headingId: string;
  trackRef: React.RefObject<HTMLDivElement | null>;
  prevBtnRef: React.RefObject<HTMLButtonElement | null>;
  nextBtnRef: React.RefObject<HTMLButtonElement | null>;
  showControls: boolean;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  scrollByDirection: (direction: -1 | 1) => void;
  syncBoundaryState: () => void;
  handleTrackFocusCapture: (event: FocusEvent<HTMLDivElement>) => void;
}

const CarouselContext = createContext<CarouselContextValue | null>(null);

function useCarouselContext(componentName: string): CarouselContextValue {
  const ctx = useContext(CarouselContext);
  if (!ctx) {
    throw new Error(`${componentName} must be rendered inside Carousel.Root.`);
  }
  return ctx;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isTrackRtl(track: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }
  return window.getComputedStyle(track).direction === 'rtl';
}

/**
 * Props for `CarouselRoot` (`Carousel.Root`).
 */
export interface CarouselRootProps extends HTMLAttributes<HTMLElement> {
  /** Accessible name when `Carousel.Title` is omitted. */
  'aria-label'?: string;
  /** Compound carousel children (`Carousel.Header`, `Carousel.Track`, `Carousel.Controls`). */
  children: ReactNode;
}

/**
 * Props for `CarouselHeader` (`Carousel.Header`).
 */
export interface CarouselHeaderProps extends HTMLAttributes<HTMLDivElement> {
  /** Header row containing `Carousel.Title` and `Carousel.Controls`. */
  children: ReactNode;
}

/**
 * Props for `CarouselTitle` (`Carousel.Title`).
 */
export interface CarouselTitleProps extends Omit<HTMLAttributes<HTMLHeadingElement>, 'id'> {
  /** Visible carousel heading linked to `<section aria-labelledby>`. */
  children: ReactNode;
}

/**
 * Props for `CarouselControls` (`Carousel.Controls`).
 */
export interface CarouselControlsProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name for the Previous arrow button. */
  previousLabel?: string;
  /** Accessible name for the Next arrow button. */
  nextLabel?: string;
  /** Always keep controls rendered even when track fits without overflow. */
  alwaysShow?: boolean;
}

/**
 * Props for `CarouselTrack` (`Carousel.Track`).
 */
export interface CarouselTrackProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible label describing the track of slides. */
  'aria-label'?: string;
  /** `Carousel.Slide` items rendered inside the horizontal scroll-snap track. */
  children: ReactNode;
}

/**
 * Props for `CarouselSlide` (`Carousel.Slide`).
 */
export interface CarouselSlideProps extends HTMLAttributes<HTMLDivElement> {
  /** Slide position label (e.g. `"1 of 4"`). */
  'aria-label'?: string;
  /** Slide content. */
  children: ReactNode;
}

/**
 * Accessible horizontal scroll-snap carousel root (`aria-roledescription="carousel"`)
 * with `overscroll-behavior-x: contain`, `prefers-reduced-motion` awareness,
 * boundary arrow disabling with automatic focus redirection, and horizontal-only focus-into-view.
 */
export function CarouselRoot({
  'aria-label': ariaLabel,
  className,
  children,
  ...props
}: CarouselRootProps) {
  const headingId = `${useId()}-heading`;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const prevBtnRef = useRef<HTMLButtonElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusRedirectRef = useRef<'prev' | 'next' | null>(null);

  const [showControls, setShowControls] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const syncBoundaryState = useCallback((): void => {
    const track = trackRef.current;
    if (!track) {
      pendingFocusRedirectRef.current = null;
      setShowControls(false);
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth);
    const hasOverflow = maxScrollLeft > 2;
    const isRtl = isTrackRtl(track);
    const logicalScrollLeft = isRtl
      ? Math.max(0, Math.min(maxScrollLeft, -track.scrollLeft))
      : Math.max(0, Math.min(maxScrollLeft, track.scrollLeft));

    const nextCanScrollPrev = hasOverflow && logicalScrollLeft > 2;
    const nextCanScrollNext = hasOverflow && logicalScrollLeft < maxScrollLeft - 2;

    if (typeof document !== 'undefined') {
      if (
        document.activeElement === prevBtnRef.current &&
        !nextCanScrollPrev &&
        nextCanScrollNext
      ) {
        pendingFocusRedirectRef.current = 'next';
      } else if (
        document.activeElement === nextBtnRef.current &&
        !nextCanScrollNext &&
        nextCanScrollPrev
      ) {
        pendingFocusRedirectRef.current = 'prev';
      }
    }

    setShowControls(hasOverflow);
    setCanScrollPrev(nextCanScrollPrev);
    setCanScrollNext(nextCanScrollNext);
  }, []);

  useEffect(() => {
    syncBoundaryState();

    const track = trackRef.current;
    window.addEventListener('resize', syncBoundaryState);

    if (!track || typeof ResizeObserver === 'undefined') {
      return () => {
        window.removeEventListener('resize', syncBoundaryState);
      };
    }

    const observer = new ResizeObserver(() => {
      syncBoundaryState();
    });
    observer.observe(track);
    for (const child of Array.from(track.children)) {
      observer.observe(child);
    }

    return () => {
      window.removeEventListener('resize', syncBoundaryState);
      observer.disconnect();
    };
  }, [syncBoundaryState, children]);

  useEffect(() => {
    const redirectTarget = pendingFocusRedirectRef.current;
    if (!redirectTarget || !showControls) {
      return;
    }

    if (redirectTarget === 'next' && !canScrollPrev && canScrollNext) {
      pendingFocusRedirectRef.current = null;
      nextBtnRef.current?.focus();
    } else if (redirectTarget === 'prev' && !canScrollNext && canScrollPrev) {
      pendingFocusRedirectRef.current = null;
      prevBtnRef.current?.focus();
    }
  }, [canScrollPrev, canScrollNext, showControls]);

  const scrollByDirection = useCallback(
    (direction: -1 | 1): void => {
      const track = trackRef.current;
      if (!track) return;

      const firstSlide = track.firstElementChild as HTMLElement | null;
      const computedGap =
        typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
          ? Number.parseFloat(window.getComputedStyle(track).columnGap || '16') || 16
          : 16;

      const slideWidth = firstSlide ? firstSlide.getBoundingClientRect().width : 0;
      const visibleStep = Math.max(track.clientWidth * 0.85, slideWidth + computedGap);
      const step = visibleStep > 0 ? visibleStep : 320;

      const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth);
      const isRtl = isTrackRtl(track);
      const currentLogical = isRtl
        ? Math.max(0, Math.min(maxScrollLeft, -track.scrollLeft))
        : Math.max(0, Math.min(maxScrollLeft, track.scrollLeft));
      const targetLogical = Math.max(0, Math.min(maxScrollLeft, currentLogical + direction * step));
      const targetLeft = isRtl ? -targetLogical : targetLogical;
      const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

      if (typeof track.scrollTo === 'function') {
        track.scrollTo({ left: targetLeft, behavior });
      } else {
        track.scrollLeft = targetLeft;
      }

      if (behavior === 'auto' || typeof track.scrollTo !== 'function') {
        track.scrollLeft = targetLeft;
        syncBoundaryState();
      }
    },
    [syncBoundaryState],
  );

  const handleTrackFocusCapture = useCallback((event: FocusEvent<HTMLDivElement>): void => {
    const track = trackRef.current;
    const target = event.target instanceof Element ? event.target : null;
    if (!track || !target || target === track) return;

    const slide = target.closest<HTMLElement>('[data-carousel-slide="true"]');
    if (!slide || !track.contains(slide)) return;

    const trackRect = track.getBoundingClientRect();
    const slideRect = slide.getBoundingClientRect();
    if (trackRect.width <= 0 || slideRect.width <= 0) return;

    const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth);
    const isRtl = isTrackRtl(track);
    const minScrollBound = isRtl ? -maxScrollLeft : 0;
    const maxScrollBound = isRtl ? 0 : maxScrollLeft;

    let nextScrollLeft: number | null = null;
    if (slideRect.left < trackRect.left) {
      nextScrollLeft = Math.max(
        minScrollBound,
        Math.min(maxScrollBound, track.scrollLeft - (trackRect.left - slideRect.left) - 8),
      );
    } else if (slideRect.right > trackRect.right) {
      nextScrollLeft = Math.max(
        minScrollBound,
        Math.min(maxScrollBound, track.scrollLeft + (slideRect.right - trackRect.right) + 8),
      );
    }

    if (nextScrollLeft === null) return;

    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (typeof track.scrollTo === 'function') {
      track.scrollTo({ left: nextScrollLeft, behavior });
    } else {
      track.scrollLeft = nextScrollLeft;
    }
  }, []);

  return (
    <CarouselContext.Provider
      value={{
        headingId,
        trackRef,
        prevBtnRef,
        nextBtnRef,
        showControls,
        canScrollPrev,
        canScrollNext,
        scrollByDirection,
        syncBoundaryState,
        handleTrackFocusCapture,
      }}
    >
      <section
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : headingId}
        className={cn('flex w-full flex-col gap-4', className)}
        {...props}
      >
        {children}
      </section>
    </CarouselContext.Provider>
  );
}

/**
 * Header row aligning `Carousel.Title` and `Carousel.Controls`.
 */
export function CarouselHeader({ className, children, ...props }: CarouselHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between gap-4', className)} {...props}>
      {children}
    </div>
  );
}

/**
 * Carousel section heading automatically wired to `<section aria-labelledby>`.
 */
export function CarouselTitle({ className, children, ...props }: CarouselTitleProps) {
  const { headingId } = useCarouselContext('Carousel.Title');
  return (
    <h2
      {...props}
      id={headingId}
      className={cn('m-0 text-xl font-extrabold tracking-tight text-fg-heading', className)}
    >
      {children}
    </h2>
  );
}

/**
 * Accessible Previous/Next navigation buttons with boundary disabling and automatic focus redirection.
 */
export function CarouselControls({
  previousLabel = 'Previous items',
  nextLabel = 'Next items',
  alwaysShow = false,
  className,
  ...props
}: CarouselControlsProps) {
  const {
    prevBtnRef,
    nextBtnRef,
    showControls,
    canScrollPrev,
    canScrollNext,
    scrollByDirection,
  } = useCarouselContext('Carousel.Controls');

  if (!alwaysShow && !showControls) {
    return null;
  }

  return (
    <div className={cn('flex items-center gap-2', className)} {...props}>
      <IconButton
        ref={prevBtnRef}
        variant="secondary"
        size="sm"
        aria-label={previousLabel}
        disabled={!canScrollPrev}
        className="touch-manipulation"
        onClick={() => scrollByDirection(-1)}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path
            d="M12.5 5 7.5 10l5 5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </IconButton>
      <IconButton
        ref={nextBtnRef}
        variant="secondary"
        size="sm"
        aria-label={nextLabel}
        disabled={!canScrollNext}
        className="touch-manipulation"
        onClick={() => scrollByDirection(1)}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path
            d="m7.5 5 5 5-5 5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </IconButton>
    </div>
  );
}

/**
 * Horizontal native scroll-snap track (`overscroll-x-contain` only so vertical page scroll stays smooth).
 */
export function CarouselTrack({
  'aria-label': ariaLabel = 'Slides',
  className,
  children,
  onScroll,
  onFocusCapture,
  ...props
}: CarouselTrackProps) {
  const { trackRef, syncBoundaryState, handleTrackFocusCapture } =
    useCarouselContext('Carousel.Track');

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      onScroll={(event) => {
        syncBoundaryState();
        onScroll?.(event);
      }}
      onFocusCapture={(event) => {
        handleTrackFocusCapture(event);
        onFocusCapture?.(event);
      }}
      className={cn(
        'scrollbar-none flex touch-manipulation snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Individual carousel slide (`role="group"`, `aria-roledescription="slide"`, `snap-start`).
 */
export function CarouselSlide({ className, children, ...props }: CarouselSlideProps) {
  return (
    <div
      data-carousel-slide="true"
      role="group"
      aria-roledescription="slide"
      className={cn('shrink-0 snap-start', className)}
      {...props}
    >
      {children}
    </div>
  );
}
