'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from 'react';

export interface UseNativeModalDialogOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closeOnBackdropClick: boolean;
}

/**
 * Coordinates React controlled `open` state with native `<dialog>.showModal()`,
 * drag-safe primary-pointer backdrop light dismissal, `<form method="dialog">` `close` sync,
 * Escape `cancel` interception, and trigger focus restoration.
 */
export function useNativeModalDialog({
  open,
  onOpenChange,
  closeOnBackdropClick,
}: UseNativeModalDialogOptions) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const activeBackdropPointerIdRef = useRef<number | null>(null);
  const openRef = useRef(open);
  const closingFromEffectRef = useRef(false);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) {
      return;
    }

    if (document.activeElement instanceof HTMLElement) {
      previouslyFocusedRef.current = document.activeElement;
    }

    if (!dialog.open && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }

    return () => {
      activeBackdropPointerIdRef.current = null;
      if (dialog.open && typeof dialog.close === 'function') {
        closingFromEffectRef.current = true;
        dialog.close();
        closingFromEffectRef.current = false;
      }
      if ('returnValue' in dialog) {
        dialog.returnValue = '';
      }
      const previous = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (previous && previous.isConnected && document.activeElement !== previous) {
        previous.focus();
      }
    };
  }, [open]);

  const isPointerOutsidePanel = useCallback((event: ReactPointerEvent<HTMLDialogElement>): boolean => {
    const panel = panelRef.current;
    if (!panel) {
      return false;
    }
    const rect = panel.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    }
    return event.target instanceof Node && !panel.contains(event.target);
  }, []);

  const handleClose = useCallback(
    (event: SyntheticEvent<HTMLDialogElement>) => {
      activeBackdropPointerIdRef.current = null;
      event.currentTarget.returnValue = '';
      if (!closingFromEffectRef.current && openRef.current) {
        onOpenChange(false);
      }
    },
    [onOpenChange],
  );

  const handleCancel = useCallback(
    (event: SyntheticEvent<HTMLDialogElement>) => {
      event.preventDefault();
      onOpenChange(false);
    },
    [onOpenChange],
  );

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDialogElement>) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        onOpenChange(false);
      }
    },
    [onOpenChange],
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDialogElement>) => {
      const isPrimaryInput =
        event.isPrimary && (event.pointerType !== 'mouse' || event.button === 0);
      if (closeOnBackdropClick && isPrimaryInput && isPointerOutsidePanel(event)) {
        activeBackdropPointerIdRef.current = event.pointerId;
      } else if (activeBackdropPointerIdRef.current === event.pointerId) {
        activeBackdropPointerIdRef.current = null;
      }
    },
    [closeOnBackdropClick, isPointerOutsidePanel],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDialogElement>) => {
      if (activeBackdropPointerIdRef.current !== event.pointerId) {
        return;
      }
      activeBackdropPointerIdRef.current = null;
      if (closeOnBackdropClick && isPointerOutsidePanel(event)) {
        onOpenChange(false);
      }
    },
    [closeOnBackdropClick, isPointerOutsidePanel, onOpenChange],
  );

  const handlePointerCancel = useCallback((event: ReactPointerEvent<HTMLDialogElement>) => {
    if (activeBackdropPointerIdRef.current === event.pointerId) {
      activeBackdropPointerIdRef.current = null;
    }
  }, []);

  return {
    dialogRef,
    panelRef,
    handleClose,
    handleCancel,
    handleKeyDown,
    handlePointerDown,
    handlePointerUp,
    handlePointerCancel,
  };
}
