'use client';

import {
  createContext,
  useContext,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { useCombobox, type UseComboboxOptions } from '../../hooks/useCombobox.js';
import { cn } from '../../utils/cn.js';

type ComboboxController = ReturnType<typeof useCombobox> & {
  isOpen: boolean;
  itemsCount: number;
};

const ComboboxContext = createContext<ComboboxController | null>(null);

function useComboboxContext(componentName: string): ComboboxController {
  const ctx = useContext(ComboboxContext);
  if (!ctx) {
    throw new Error(`${componentName} must be rendered inside Combobox.Root.`);
  }
  return ctx;
}

/**
 * Props for `ComboboxRoot` (`Combobox.Root`).
 */
export interface ComboboxRootProps extends UseComboboxOptions {
  /** Optional wrapper class overrides. */
  className?: string;
  /** Compound combobox children (`Combobox.Input`, `Combobox.Listbox`, `Combobox.Status`). */
  children: ReactNode;
}

/**
 * Props for `ComboboxInput` (`Combobox.Input`).
 */
export interface ComboboxInputComponentProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    'role' | 'aria-expanded' | 'aria-controls' | 'aria-autocomplete' | 'aria-activedescendant'
  > {
  /** Overrides whether popup options are currently present for `aria-expanded`. */
  hasPopupOptions?: boolean;
}

/**
 * Props for `ComboboxListbox` (`Combobox.Listbox`).
 */
export interface ComboboxListboxComponentProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible label for the suggestions listbox. */
  'aria-label': string;
  /** `Combobox.Option` or `Combobox.Empty` children. */
  children: ReactNode;
}

/**
 * Props for `ComboboxOption` (`Combobox.Option`).
 */
export interface ComboboxOptionComponentProps extends HTMLAttributes<HTMLDivElement> {
  /** Zero-based index corresponding to `itemsCount` and `onSelectIndex`. */
  index: number;
  /** Option label or rich content. */
  children: ReactNode;
}

/**
 * Props for `ComboboxEmpty` (`Combobox.Empty`).
 */
export interface ComboboxEmptyProps extends HTMLAttributes<HTMLDivElement> {
  /** Empty-state text shown when no options match. */
  children: ReactNode;
}

/**
 * Props for `ComboboxStatus` (`Combobox.Status`).
 */
export interface ComboboxStatusProps extends HTMLAttributes<HTMLParagraphElement> {
  /** Polite screen-reader status text (e.g. "4 suggestions available"). */
  children: ReactNode;
}

/**
 * WAI-ARIA APG Combobox compound root wired directly to `useCombobox`.
 */
export function ComboboxRoot({
  itemsCount,
  isOpen,
  resetKey,
  canOpenOnArrow = true,
  onOpenChange,
  onSelectIndex,
  className,
  children,
}: ComboboxRootProps) {
  const {
    containerRef,
    inputId,
    listboxId,
    highlightedIndex,
    setHighlightedIndex,
    registerOptionRef,
    handleContainerBlur,
    getInputProps,
    getListboxProps,
    getOptionProps,
  } = useCombobox({
    itemsCount,
    isOpen,
    resetKey,
    canOpenOnArrow,
    onOpenChange,
    onSelectIndex,
  });

  return (
    <ComboboxContext.Provider
      value={{
        containerRef,
        inputId,
        listboxId,
        highlightedIndex,
        setHighlightedIndex,
        registerOptionRef,
        handleContainerBlur,
        getInputProps,
        getListboxProps,
        getOptionProps,
        isOpen,
        itemsCount,
      }}
    >
      <div
        ref={containerRef}
        onBlur={handleContainerBlur}
        className={cn('relative w-full', className)}
      >
        {children}
      </div>
    </ComboboxContext.Provider>
  );
}

/**
 * Editable combobox `<input>` keeping DOM focus while navigating options via `aria-activedescendant`.
 */
export function ComboboxInput({
  hasPopupOptions,
  onKeyDown,
  className,
  ...props
}: ComboboxInputComponentProps) {
  const { getInputProps, itemsCount } = useComboboxContext('Combobox.Input');
  const inputProps = getInputProps(hasPopupOptions ?? itemsCount > 0);

  return (
    <input
      {...props}
      {...inputProps}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented) {
          inputProps.onKeyDown(event);
        }
      }}
      className={cn(
        'min-h-10 w-full rounded-xl border border-border bg-surface-input px-3.5 py-2 text-sm text-fg-heading placeholder:text-fg-muted transition-colors focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-55',
        className,
      )}
    />
  );
}

/**
 * Popup `role="listbox"` rendered when `Combobox.Root` `isOpen` is true.
 */
export function ComboboxListbox({
  className,
  children,
  ...props
}: ComboboxListboxComponentProps) {
  const { isOpen, getListboxProps } = useComboboxContext('Combobox.Listbox');
  if (!isOpen) {
    return null;
  }

  return (
    <div
      {...getListboxProps()}
      className={cn(
        'absolute left-0 right-0 top-[calc(100%+6px)] z-[var(--z-dropdown)] flex max-h-80 flex-col gap-0.5 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-card-lg animate-fade-in motion-reduce:animate-none',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Selectable `role="option"` item inside `Combobox.Listbox`.
 */
export function ComboboxOption({
  index,
  className,
  children,
  onClick,
  onMouseDown,
  onMouseEnter,
  ...props
}: ComboboxOptionComponentProps) {
  const { highlightedIndex, getOptionProps, registerOptionRef } =
    useComboboxContext('Combobox.Option');
  const optionProps = getOptionProps(index);
  const isHighlighted = highlightedIndex === index;

  return (
    <div
      ref={registerOptionRef(index)}
      {...props}
      id={optionProps.id}
      role="option"
      aria-selected={optionProps['aria-selected']}
      tabIndex={-1}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        optionProps.onMouseDown(event);
      }}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        optionProps.onMouseEnter();
      }}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          optionProps.onClick();
        }
      }}
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
      }}
      className={cn(
        'flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
        isHighlighted
          ? 'bg-brand-subtle font-semibold text-brand-fg'
          : 'text-fg-heading hover:bg-surface-chip',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Non-interactive empty state row inside `Combobox.Listbox`.
 */
export function ComboboxEmpty({ className, children, ...props }: ComboboxEmptyProps) {
  return (
    <div
      role="presentation"
      className={cn('px-3 py-3 text-center text-sm text-fg-muted', className)}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Visually hidden polite live region for combobox suggestion count announcements.
 */
export function ComboboxStatus({ className, children, ...props }: ComboboxStatusProps) {
  return (
    <p
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn('sr-only', className)}
      {...props}
    >
      {children}
    </p>
  );
}
