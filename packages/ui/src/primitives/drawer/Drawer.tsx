'use client';

import {
  createContext,
  useContext,
  useId,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { useNativeModalDialog } from '../../hooks/useNativeModalDialog.js';
import { cn } from '../../utils/cn.js';
import { IconButton, type IconButtonProps } from '../icon-button/IconButton.js';

/**
 * Edge of the viewport from which `DrawerRoot` slides in.
 */
export type DrawerSide = 'right' | 'left';

/**
 * Width presets supported by `DrawerRoot`.
 */
export type DrawerSize = 'sm' | 'md' | 'lg';

interface DrawerContextValue {
  titleId: string;
  onClose: () => void;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

function useDrawerContext(componentName: string): DrawerContextValue {
  const ctx = useContext(DrawerContext);
  if (!ctx) {
    throw new Error(`${componentName} must be rendered inside Drawer.Root.`);
  }
  return ctx;
}

/**
 * Props for `DrawerRoot` (`Drawer.Root`).
 */
export interface DrawerRootProps {
  /** Controls whether the native modal `<dialog>` drawer is open. */
  open: boolean;
  /** Called when the drawer requests to close (Escape, backdrop click, or close button). */
  onOpenChange: (open: boolean) => void;
  /** Viewport edge where the drawer anchors. */
  side?: DrawerSide;
  /** Maximum horizontal width preset of the drawer panel. */
  size?: DrawerSize;
  /** Closes the drawer when clicking the backdrop outside the panel. */
  closeOnBackdropClick?: boolean;
  /** Accessible name fallback when `Drawer.Title` is omitted. */
  'aria-label'?: string;
  /** Optional class overrides for the drawer panel. */
  className?: string;
  /** Optional class overrides for the native `<dialog>` element. */
  dialogClassName?: string;
  /** Drawer compound children (`Drawer.Header`, `Drawer.Body`, `Drawer.Footer`). */
  children: ReactNode;
}

/**
 * Props for `DrawerHeader` (`Drawer.Header`).
 */
export interface DrawerHeaderProps extends HTMLAttributes<HTMLDivElement> {
  /** Header content rendered at the top of the drawer. */
  children: ReactNode;
}

/**
 * Props for `DrawerTitle` (`Drawer.Title`).
 */
export interface DrawerTitleProps extends Omit<HTMLAttributes<HTMLHeadingElement>, 'id'> {
  /** Visible drawer heading automatically wired to `<dialog aria-labelledby>`. */
  children: ReactNode;
}

/**
 * Props for `DrawerBody` (`Drawer.Body`).
 */
export interface DrawerBodyProps extends HTMLAttributes<HTMLDivElement> {
  /** Scrollable primary content of the drawer. */
  children: ReactNode;
}

/**
 * Props for `DrawerFooter` (`Drawer.Footer`).
 */
export interface DrawerFooterProps extends HTMLAttributes<HTMLDivElement> {
  /** Sticky bottom actions or summary content inside the drawer. */
  children: ReactNode;
}

/**
 * Props for `DrawerClose` (`Drawer.Close`).
 */
export interface DrawerCloseProps extends Omit<IconButtonProps, 'aria-label' | 'children'> {
  /** Accessible label for the close button. */
  'aria-label'?: string;
  /** Optional custom icon overriding the default close SVG. */
  children?: ReactNode;
}

const SIZE_CLASSES: Record<DrawerSize, string> = {
  sm: 'max-w-[360px]',
  md: 'max-w-[440px]',
  lg: 'max-w-[560px]',
};

/**
 * Native `<dialog>.showModal()` right- or left-aligned slide-over drawer with Top Layer backdrop,
 * pure-CSS scroll containment, drag-safe backdrop dismissal, and clean non-landmark sections.
 */
export function DrawerRoot({
  open,
  onOpenChange,
  side = 'right',
  size = 'md',
  closeOnBackdropClick = true,
  'aria-label': ariaLabel,
  className,
  dialogClassName,
  children,
}: DrawerRootProps) {
  const titleId = `${useId()}-title`;

  const {
    dialogRef,
    panelRef,
    handleClose,
    handleCancel,
    handleKeyDown,
    handlePointerDown,
    handlePointerUp,
    handlePointerCancel,
  } = useNativeModalDialog({
    open,
    onOpenChange,
    closeOnBackdropClick,
  });

  if (!open) {
    return null;
  }

  return (
    <DrawerContext.Provider
      value={{
        titleId,
        onClose: () => onOpenChange(false),
      }}
    >
      <dialog
        ref={dialogRef}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : titleId}
        onClose={handleClose}
        onCancel={handleCancel}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className={cn(
          'ui-dialog fixed inset-0 z-[var(--z-drawer)] m-0 h-dvh max-h-dvh w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-inherit open:flex',
          side === 'right' ? 'open:justify-end' : 'open:justify-start',
          dialogClassName,
        )}
      >
        <div
          ref={panelRef}
          className={cn(
            'relative flex h-full w-full flex-col overflow-hidden bg-surface text-fg shadow-card-lg motion-reduce:animate-none',
            side === 'right'
              ? 'border-l border-border animate-slide-in-right'
              : 'border-r border-border animate-slide-in-left',
            SIZE_CLASSES[size],
            className,
          )}
        >
          {children}
        </div>
      </dialog>
    </DrawerContext.Provider>
  );
}

/**
 * Non-landmark top header row inside `Drawer.Root`.
 */
export function DrawerHeader({ className, children, ...props }: DrawerHeaderProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-6 py-5',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Accessible drawer heading automatically wired to `<dialog aria-labelledby>`.
 */
export function DrawerTitle({ className, children, ...props }: DrawerTitleProps) {
  const { titleId } = useDrawerContext('Drawer.Title');
  return (
    <h2
      {...props}
      id={titleId}
      className={cn('m-0 text-xl font-extrabold tracking-tight text-fg-heading', className)}
    >
      {children}
    </h2>
  );
}

/**
 * Scrollable primary body container inside `Drawer.Root`.
 */
export function DrawerBody({ className, children, ...props }: DrawerBodyProps) {
  return (
    <div className={cn('flex-1 overflow-y-auto px-6 py-5', className)} {...props}>
      {children}
    </div>
  );
}

/**
 * Non-landmark footer region inside `Drawer.Root`.
 */
export function DrawerFooter({ className, children, ...props }: DrawerFooterProps) {
  return (
    <div
      className={cn('shrink-0 border-t border-border bg-surface-subtle px-6 py-5', className)}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Accessible close `IconButton` wired to `Drawer.Root`'s close handler.
 */
export function DrawerClose({
  'aria-label': ariaLabel = 'Close drawer',
  variant = 'secondary',
  size = 'sm',
  onClick,
  children,
  ...props
}: DrawerCloseProps) {
  const { onClose } = useDrawerContext('Drawer.Close');
  return (
    <IconButton
      aria-label={ariaLabel}
      variant={variant}
      size={size}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          onClose();
        }
      }}
      {...props}
    >
      {children ?? (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
          <path
            d="m6 6 8 8m0-8-8 8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      )}
    </IconButton>
  );
}
