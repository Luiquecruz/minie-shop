'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { useNativeModalDialog } from '../../hooks/useNativeModalDialog.js';
import { cn } from '../../utils/cn.js';
import { IconButton, type IconButtonProps } from '../icon-button/IconButton.js';

/**
 * Width presets supported by `DialogRoot`.
 */
export type DialogSize = 'sm' | 'md' | 'lg';

interface DialogContextValue {
  titleId: string;
  descriptionId: string;
  registerDescription: () => () => void;
  onClose: () => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

function useDialogContext(componentName: string): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error(`${componentName} must be rendered inside Dialog.Root.`);
  }
  return ctx;
}

/**
 * Props for `DialogRoot` (`Dialog.Root`).
 */
export interface DialogRootProps {
  /** Controls whether the native modal `<dialog>` is open. */
  open: boolean;
  /** Called when the dialog requests to close (Escape, backdrop click, or close button). */
  onOpenChange: (open: boolean) => void;
  /** Maximum modal width preset. */
  size?: DialogSize;
  /** Closes the dialog when clicking the backdrop outside the modal panel. */
  closeOnBackdropClick?: boolean;
  /** Accessible name fallback when `Dialog.Title` is omitted. */
  'aria-label'?: string;
  /** Optional class overrides for the inner dialog panel. */
  className?: string;
  /** Optional class overrides for the native `<dialog>` element. */
  dialogClassName?: string;
  /** Dialog compound children (`Dialog.Header`, `Dialog.Body`, `Dialog.Footer`). */
  children: ReactNode;
}

/**
 * Props for `DialogHeader` (`Dialog.Header`).
 */
export interface DialogHeaderProps extends HTMLAttributes<HTMLDivElement> {
  /** Header content (typically `Dialog.Title` and `Dialog.Close`). */
  children: ReactNode;
}

/**
 * Props for `DialogTitle` (`Dialog.Title`).
 */
export interface DialogTitleProps extends Omit<HTMLAttributes<HTMLHeadingElement>, 'id'> {
  /** Visible dialog heading automatically wired to `<dialog aria-labelledby>`. */
  children: ReactNode;
}

/**
 * Props for `DialogDescription` (`Dialog.Description`).
 */
export interface DialogDescriptionProps extends Omit<HTMLAttributes<HTMLParagraphElement>, 'id'> {
  /** Optional supporting copy wired to `<dialog aria-describedby>`. */
  children: ReactNode;
}

/**
 * Props for `DialogBody` (`Dialog.Body`).
 */
export interface DialogBodyProps extends HTMLAttributes<HTMLDivElement> {
  /** Scrollable dialog body content. */
  children: ReactNode;
}

/**
 * Props for `DialogFooter` (`Dialog.Footer`).
 */
export interface DialogFooterProps extends HTMLAttributes<HTMLDivElement> {
  /** Action buttons rendered at the bottom of the dialog. */
  children: ReactNode;
}

/**
 * Props for `DialogClose` (`Dialog.Close`).
 */
export interface DialogCloseProps extends Omit<IconButtonProps, 'aria-label' | 'children'> {
  /** Accessible label for the close button. */
  'aria-label'?: string;
  /** Optional custom icon overriding the default close SVG. */
  children?: ReactNode;
}

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

/**
 * Native `<dialog>.showModal()` centered modal primitive with Top Layer backdrop,
 * pure-CSS scroll containment (`overscroll-behavior: contain`), drag-safe light dismiss,
 * and automatic focus restoration.
 */
export function DialogRoot({
  open,
  onOpenChange,
  size = 'md',
  closeOnBackdropClick = true,
  'aria-label': ariaLabel,
  className,
  dialogClassName,
  children,
}: DialogRootProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;
  const [descriptionCount, setDescriptionCount] = useState(0);

  const registerDescription = useCallback(() => {
    setDescriptionCount((count) => count + 1);
    return () => {
      setDescriptionCount((count) => Math.max(0, count - 1));
    };
  }, []);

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
    <DialogContext.Provider
      value={{
        titleId,
        descriptionId,
        registerDescription,
        onClose: () => onOpenChange(false),
      }}
    >
      <dialog
        ref={dialogRef}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : titleId}
        aria-describedby={descriptionCount > 0 ? descriptionId : undefined}
        onClose={handleClose}
        onCancel={handleCancel}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className={cn(
          'ui-dialog fixed inset-0 z-[var(--z-drawer)] m-0 h-dvh max-h-dvh w-screen max-w-none overflow-hidden border-0 bg-transparent p-4 text-inherit open:flex open:items-center open:justify-center',
          dialogClassName,
        )}
      >
        <div
          ref={panelRef}
          className={cn(
            'relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-fg shadow-card-lg animate-fade-in motion-reduce:animate-none',
            SIZE_CLASSES[size],
            className,
          )}
        >
          {children}
        </div>
      </dialog>
    </DialogContext.Provider>
  );
}

/**
 * Non-landmark header row inside `Dialog.Root` (avoids colliding with page `<header>`).
 */
export function DialogHeader({ className, children, ...props }: DialogHeaderProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-4',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Accessible modal heading automatically linked to `<dialog aria-labelledby>`.
 */
export function DialogTitle({ className, children, ...props }: DialogTitleProps) {
  const { titleId } = useDialogContext('Dialog.Title');
  return (
    <h2
      {...props}
      id={titleId}
      className={cn('m-0 text-lg font-bold tracking-tight text-fg-heading', className)}
    >
      {children}
    </h2>
  );
}

/**
 * Supporting description text linked to `<dialog aria-describedby>`.
 */
export function DialogDescription({ className, children, ...props }: DialogDescriptionProps) {
  const { descriptionId, registerDescription } = useDialogContext('Dialog.Description');
  useEffect(() => registerDescription(), [registerDescription]);
  return (
    <p {...props} id={descriptionId} className={cn('m-0 text-sm text-fg', className)}>
      {children}
    </p>
  );
}

/**
 * Scrollable primary body container inside `Dialog.Root`.
 */
export function DialogBody({ className, children, ...props }: DialogBodyProps) {
  return (
    <div className={cn('flex-1 overflow-y-auto px-6 py-5', className)} {...props}>
      {children}
    </div>
  );
}

/**
 * Non-landmark action footer inside `Dialog.Root` (avoids colliding with page `<footer>`).
 */
export function DialogFooter({ className, children, ...props }: DialogFooterProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-border bg-surface-subtle px-6 py-4',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Accessible close `IconButton` wired to `Dialog.Root`'s close handler.
 */
export function DialogClose({
  'aria-label': ariaLabel = 'Close dialog',
  variant = 'ghost',
  size = 'sm',
  onClick,
  children,
  ...props
}: DialogCloseProps) {
  const { onClose } = useDialogContext('Dialog.Close');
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
