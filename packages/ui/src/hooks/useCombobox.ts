'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

/**
 * Configuration options for `useCombobox`.
 */
export interface UseComboboxOptions {
  /** Total number of selectable options currently rendered in the listbox. */
  itemsCount: number;
  /** Controlled open state of the autocomplete listbox. */
  isOpen: boolean;
  /**
   * Optional identity key representing the current suggestion set (e.g. joined option IDs).
   * Whenever this key changes, any stale keyboard highlight is cleared so Enter cannot select
   * an unexpected asynchronously replaced suggestion.
   */
  resetKey?: string | number;
  /** Whether pressing ArrowDown/ArrowUp opens the popup when closed. */
  canOpenOnArrow?: boolean;
  /** Called when the combobox requests opening or closing the popup. */
  onOpenChange: (open: boolean) => void;
  /** Called when an option is selected by Enter or click. */
  onSelectIndex: (index: number) => void;
}

/**
 * WAI-ARIA APG attributes returned by `useCombobox().getInputProps`.
 */
export interface ComboboxInputProps {
  id: string;
  role: 'combobox';
  'aria-expanded': boolean;
  'aria-controls': string;
  'aria-autocomplete': 'list';
  'aria-activedescendant': string | undefined;
  autoComplete: 'off';
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * WAI-ARIA APG attributes returned by `useCombobox().getListboxProps`.
 */
export interface ComboboxListboxProps {
  id: string;
  role: 'listbox';
}

/**
 * WAI-ARIA APG attributes returned by `useCombobox().getOptionProps`.
 */
export interface ComboboxOptionProps {
  id: string;
  role: 'option';
  'aria-selected': boolean;
  onMouseDown: (event: MouseEvent<HTMLElement>) => void;
  onMouseEnter: () => void;
  onClick: () => void;
}

/**
 * Headless WAI-ARIA APG Editable Combobox with List Autocomplete hook (`ADR-0020`):
 * - Keeps DOM focus on the input at all times via `aria-activedescendant`.
 * - Guards Enter/Arrow handling against active IME composition (`event.nativeEvent.isComposing`).
 * - Supports ArrowDown, ArrowUp, Home, End, Enter, Escape, blur, and outside pointerdown dismissal.
 * - Scrolls highlighted options into view (`scrollIntoView({ block: 'nearest' })`).
 */
export function useCombobox({
  itemsCount,
  isOpen,
  resetKey,
  canOpenOnArrow = true,
  onOpenChange,
  onSelectIndex,
}: UseComboboxOptions) {
  const baseId = useId();
  const inputId = `${baseId}-input`;
  const listboxId = `${baseId}-listbox`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const optionNodesRef = useRef<Map<number, HTMLElement>>(new Map());

  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [prevResetSig, setPrevResetSig] = useState<string>(
    `${isOpen ? 'open' : 'closed'}|${itemsCount}|${String(resetKey ?? '')}`,
  );
  const [prevResetKey, setPrevResetKey] = useState<string | number | undefined>(resetKey);

  const resetSig = `${isOpen ? 'open' : 'closed'}|${itemsCount}|${String(resetKey ?? '')}`;
  if (prevResetSig !== resetSig) {
    const resetKeyChanged = prevResetKey !== resetKey;
    setPrevResetSig(resetSig);
    setPrevResetKey(resetKey);
    if (!isOpen || resetKeyChanged || highlightedIndex >= itemsCount) {
      setHighlightedIndex(-1);
    }
  }

  const getOptionId = useCallback(
    (index: number): string => `${baseId}-option-${index}`,
    [baseId],
  );

  const registerOptionRef = useCallback(
    (index: number) =>
      (node: HTMLElement | null): void => {
        if (node) {
          optionNodesRef.current.set(index, node);
        } else {
          optionNodesRef.current.delete(index);
        }
      },
    [],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setHighlightedIndex(-1);
        onOpenChange(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) {
      return;
    }
    const activeNode = optionNodesRef.current.get(highlightedIndex);
    if (activeNode && typeof activeNode.scrollIntoView === 'function') {
      activeNode.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, highlightedIndex]);

  const handleInputKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.nativeEvent.isComposing) {
        return;
      }

      switch (event.key) {
        case 'ArrowDown': {
          if (!isOpen) {
            if (!canOpenOnArrow) return;
            event.preventDefault();
            onOpenChange(true);
            if (itemsCount > 0) {
              setHighlightedIndex(0);
            }
            return;
          }
          if (itemsCount <= 0) return;
          event.preventDefault();
          setHighlightedIndex((prev) => (prev < 0 ? 0 : (prev + 1) % itemsCount));
          return;
        }
        case 'ArrowUp': {
          if (!isOpen) {
            if (!canOpenOnArrow) return;
            event.preventDefault();
            onOpenChange(true);
            if (itemsCount > 0) {
              setHighlightedIndex(itemsCount - 1);
            }
            return;
          }
          if (itemsCount <= 0) return;
          event.preventDefault();
          setHighlightedIndex((prev) => (prev <= 0 ? itemsCount - 1 : prev - 1));
          return;
        }
        case 'Home': {
          if (
            isOpen &&
            itemsCount > 0 &&
            !(event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)
          ) {
            event.preventDefault();
            setHighlightedIndex(0);
          }
          return;
        }
        case 'End': {
          if (
            isOpen &&
            itemsCount > 0 &&
            !(event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)
          ) {
            event.preventDefault();
            setHighlightedIndex(itemsCount - 1);
          }
          return;
        }
        case 'Escape': {
          if (isOpen) {
            event.preventDefault();
            event.stopPropagation();
            setHighlightedIndex(-1);
            onOpenChange(false);
          }
          return;
        }
        case 'Enter': {
          if (isOpen && highlightedIndex >= 0 && highlightedIndex < itemsCount) {
            event.preventDefault();
            const chosenIndex = highlightedIndex;
            setHighlightedIndex(-1);
            onOpenChange(false);
            onSelectIndex(chosenIndex);
          }
          return;
        }
        default:
          return;
      }
    },
    [
      isOpen,
      canOpenOnArrow,
      itemsCount,
      highlightedIndex,
      onOpenChange,
      onSelectIndex,
    ],
  );

  const handleContainerBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>): void => {
      const nextFocused = event.relatedTarget;
      if (
        containerRef.current &&
        (!(nextFocused instanceof Node) || !containerRef.current.contains(nextFocused))
      ) {
        setHighlightedIndex(-1);
        onOpenChange(false);
      }
    },
    [onOpenChange],
  );

  const activeOptionId =
    isOpen && highlightedIndex >= 0 && highlightedIndex < itemsCount
      ? getOptionId(highlightedIndex)
      : undefined;

  const getInputProps = useCallback(
    (hasPopupOptions: boolean): ComboboxInputProps => ({
      id: inputId,
      role: 'combobox',
      'aria-expanded': isOpen && hasPopupOptions,
      'aria-controls': listboxId,
      'aria-autocomplete': 'list',
      'aria-activedescendant': activeOptionId,
      autoComplete: 'off',
      onKeyDown: handleInputKeyDown,
    }),
    [inputId, isOpen, listboxId, activeOptionId, handleInputKeyDown],
  );

  const getListboxProps = useCallback(
    (): ComboboxListboxProps => ({
      id: listboxId,
      role: 'listbox',
    }),
    [listboxId],
  );

  const getOptionProps = useCallback(
    (index: number): ComboboxOptionProps => ({
      id: getOptionId(index),
      role: 'option',
      'aria-selected': highlightedIndex === index,
      onMouseDown: (event: MouseEvent<HTMLElement>) => {
        event.preventDefault();
      },
      onMouseEnter: () => {
        setHighlightedIndex(index);
      },
      onClick: () => {
        setHighlightedIndex(-1);
        onOpenChange(false);
        onSelectIndex(index);
      },
    }),
    [getOptionId, highlightedIndex, onOpenChange, onSelectIndex],
  );

  return {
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
  };
}
