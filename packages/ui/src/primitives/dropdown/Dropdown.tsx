'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Option item rendered inside `Dropdown`.
 */
export interface DropdownOption<T extends string | number = string> {
  /** Stable option value emitted via `onChange`. */
  value: T;
  /** Visible option label (also used for keyboard typeahead matching). */
  label: string;
  /** Prevents selecting or focusing this option when true. */
  disabled?: boolean;
}

/**
 * Trigger size presets supported by `Dropdown`.
 */
export type DropdownSize = 'sm' | 'md' | 'lg';

/**
 * Horizontal popup alignment relative to the trigger button.
 */
export type DropdownAlign = 'left' | 'right';

/**
 * Props for the generic WAI-ARIA APG `Dropdown` listbox primitive.
 */
export interface DropdownProps<T extends string | number = string> {
  /** Listbox options available for selection. */
  options?: DropdownOption<T>[];
  /** Currently selected option value. */
  value: T;
  /** Called when the user selects an option via pointer or keyboard. */
  onChange?: (value: T) => void;
  /** Fallback text shown when `value` matches no option. */
  placeholder?: string;
  /** Visual size preset of the trigger button. */
  size?: DropdownSize;
  /** Popup horizontal alignment (`left` or `right`). */
  align?: DropdownAlign;
  /** Disables opening the dropdown. */
  disabled?: boolean;
  /** Optional container class overrides. */
  className?: string;
  /** Accessible name applied to the trigger button and listbox popup. */
  ariaLabel?: string;
}

const TRIGGER_SIZE_CLASSES: Record<DropdownSize, string> = {
  sm: 'min-h-8 px-2.5 py-1.5 text-xs rounded-lg',
  md: 'min-h-10 px-3 py-2 text-sm rounded-xl',
  lg: 'min-h-11 px-4 py-2.5 text-base rounded-xl',
};

function findNextEnabledIndex<T extends string | number>(
  options: DropdownOption<T>[],
  startIndex: number,
  direction: 1 | -1,
): number {
  const count = options.length;
  if (count === 0) return -1;
  for (let step = 0; step < count; step += 1) {
    const idx = (startIndex + direction * step + count) % count;
    if (!options[idx]?.disabled) {
      return idx;
    }
  }
  return -1;
}

/**
 * Generic accessible custom Dropdown (WAI-ARIA APG collapsible listbox button pattern)
 * supporting ArrowDown/ArrowUp, Home/End, single-character typeahead, Enter/Space selection,
 * Escape and outside pointer dismissal, and trigger focus restoration.
 */
export function Dropdown<T extends string | number = string>({
  options = [],
  value,
  onChange,
  placeholder = 'Select',
  size = 'md',
  align = 'right',
  disabled = false,
  className = '',
  ariaLabel = 'Selector',
}: DropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const visibleLabel = selectedOption ? selectedOption.label : placeholder;
  const triggerAriaLabel = ariaLabel ? `${ariaLabel}: ${visibleLabel}` : undefined;
  const hasEnabledOptions = options.some((opt) => !opt.disabled);
  const isMenuOpen = isOpen && !disabled && hasEnabledOptions;

  const firstEnabledIndex = findNextEnabledIndex(options, 0, 1);
  const effectiveFocusedIndex = !isMenuOpen
    ? -1
    : focusedIndex >= 0 && focusedIndex < options.length && !options[focusedIndex]?.disabled
      ? focusedIndex
      : firstEnabledIndex;

  const focusOptionAt = useCallback((index: number): void => {
    if (index < 0) return;
    setFocusedIndex(index);
    optionRefs.current[index]?.focus();
  }, []);

  const openMenuAt = useCallback(
    (preferredIndex: number): void => {
      if (disabled || !hasEnabledOptions) return;
      const clamped = Math.max(0, Math.min(options.length - 1, preferredIndex));
      const target = options[clamped]?.disabled
        ? findNextEnabledIndex(options, clamped, 1)
        : clamped;
      if (target < 0) return;
      setFocusedIndex(target);
      setIsOpen(true);
    },
    [disabled, hasEnabledOptions, options],
  );

  const closeMenu = useCallback((restoreFocus: boolean): void => {
    setIsOpen(false);
    setFocusedIndex(-1);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const optionIdentityKey = options.map((opt) => `${String(opt.value)}:${opt.disabled ? '1' : '0'}`).join('\0');

  useEffect(() => {
    optionRefs.current.length = options.length;
    if (!isMenuOpen) return;
    if (effectiveFocusedIndex >= 0) {
      optionRefs.current[effectiveFocusedIndex]?.focus();
    }
  }, [isMenuOpen, effectiveFocusedIndex, options.length, optionIdentityKey]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event: PointerEvent): void => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        closeMenu(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [isMenuOpen, closeMenu]);

  const handleSelect = (option: DropdownOption<T>): void => {
    if (option.disabled) return;
    onChange?.(option.value);
    closeMenu(true);
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (disabled || !hasEnabledOptions) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openMenuAt(selectedIndex >= 0 ? selectedIndex : 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      openMenuAt(
        selectedIndex >= 0 ? selectedIndex : findNextEnabledIndex(options, options.length - 1, -1),
      );
    } else if (event.key === 'Home' && isMenuOpen) {
      event.preventDefault();
      focusOptionAt(findNextEnabledIndex(options, 0, 1));
    } else if (event.key === 'End' && isMenuOpen) {
      event.preventDefault();
      focusOptionAt(findNextEnabledIndex(options, options.length - 1, -1));
    } else if (event.key === 'Escape' && isMenuOpen) {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const handleOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ): void => {
    if (!hasEnabledOptions) return;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusOptionAt(findNextEnabledIndex(options, (index + 1) % options.length, 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusOptionAt(
          findNextEnabledIndex(options, (index - 1 + options.length) % options.length, -1),
        );
        break;
      case 'Home':
        event.preventDefault();
        focusOptionAt(findNextEnabledIndex(options, 0, 1));
        break;
      case 'End':
        event.preventDefault();
        focusOptionAt(findNextEnabledIndex(options, options.length - 1, -1));
        break;
      case 'Escape':
        event.preventDefault();
        closeMenu(true);
        break;
      case 'Tab':
        closeMenu(false);
        break;
      default: {
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const char = event.key.toLowerCase();
          for (let step = 1; step <= options.length; step += 1) {
            const candidateIdx = (index + step) % options.length;
            const candidate = options[candidateIdx];
            if (
              candidate &&
              !candidate.disabled &&
              candidate.label.trim().toLowerCase().startsWith(char)
            ) {
              event.preventDefault();
              focusOptionAt(candidateIdx);
              break;
            }
          }
        }
        break;
      }
    }
  };

  const handleTriggerClick = (): void => {
    if (isMenuOpen) {
      closeMenu(false);
    } else {
      openMenuAt(selectedIndex >= 0 ? selectedIndex : 0);
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn('relative inline-block select-none text-left', className)}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={cn(
          'inline-flex cursor-pointer items-center justify-between gap-2 border border-border bg-surface font-semibold text-fg-heading shadow-card-sm transition-colors hover:not-disabled:bg-surface-chip focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-55',
          TRIGGER_SIZE_CLASSES[size],
          isMenuOpen && 'border-brand ring-2 ring-brand-subtle',
        )}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isMenuOpen}
        aria-controls={isMenuOpen ? listboxId : undefined}
        aria-label={triggerAriaLabel}
      >
        <span className="flex items-center gap-1.5 whitespace-nowrap">{visibleLabel}</span>
        <svg
          className={cn(
            'h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200 motion-reduce:transition-none',
            isMenuOpen && 'rotate-180 text-brand-fg',
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isMenuOpen && (
        <div
          id={listboxId}
          className={cn(
            'absolute top-[calc(100%+6px)] z-[var(--z-dropdown)] flex max-h-72 min-w-full w-max max-w-72 flex-col gap-0.5 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-card-lg animate-fade-in motion-reduce:animate-none',
            align === 'left' ? 'left-0 right-auto' : 'right-0',
          )}
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <button
                key={String(option.value)}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                type="button"
                disabled={option.disabled}
                className={cn(
                  'flex min-h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-45',
                  isSelected
                    ? 'bg-brand-subtle font-semibold text-brand-fg hover:not-disabled:bg-brand-subtle-hover'
                    : 'text-fg-heading hover:not-disabled:bg-surface-chip',
                )}
                role="option"
                aria-selected={isSelected}
                aria-disabled={option.disabled || undefined}
                tabIndex={effectiveFocusedIndex === index ? 0 : -1}
                onClick={() => handleSelect(option)}
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
              >
                <span className="flex-1 whitespace-nowrap">{option.label}</span>
                {isSelected && (
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-brand-fg"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
