import { useEffect, useId, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert } from '@luiquecruz/ui/alert';
import { Button } from '@luiquecruz/ui/button';
import * as Card from '@luiquecruz/ui/card';
import { IconButton } from '@luiquecruz/ui/icon-button';
import { Input } from '@luiquecruz/ui/input';
import { cn } from '@luiquecruz/ui/tokens';
import { useDevChaos } from '../../hooks/useDevChaos';

/**
 * Development-only floating control for toggling API Chaos headers
 * (`chaos.delay`, `chaos.fail`, `chaos.status` in localStorage) and invalidating
 * React Query cache. Loaded strictly under `import.meta.env.DEV` so production
 * builds contain zero chaos UI or strings.
 */
export function ApiDebugFab() {
  const [isOpen, setIsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const { config, setChaosValue, resetChaos } = useDevChaos();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const delayInputId = useId();
  const failInputId = useId();
  const statusInputId = useId();
  const queryClient = useQueryClient();

  const hasActiveChaos =
    config.delay.length > 0 ||
    config.fail.length > 0 ||
    config.status.length > 0;

  const closeAndRestoreFocus = (): void => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        if (containerRef.current?.contains(document.activeElement)) {
          closeAndRestoreFocus();
        } else {
          setIsOpen(false);
        }
      }
    };

    const handleClickOutside = (e: MouseEvent): void => {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const showNotice = (message: string): void => {
    setNotice(message);
    setTimeout(() => setNotice(''), 2500);
  };

  const handleInvalidateAll = (): void => {
    void queryClient.invalidateQueries();
    showNotice('Cache invalidated');
  };

  return (
    <div
      ref={containerRef}
      className="fixed bottom-5 left-5 z-[var(--z-fab)] flex flex-col items-start gap-2.5"
    >
      {isOpen && (
        <section
          id={popoverId}
          aria-label="Dev Chaos Controls"
        >
          <Card.Root
            elevation="lg"
            className="w-80 max-w-[calc(100vw-2.5rem)] p-4 animate-fade-in"
          >
            <div className="mb-3 flex items-center justify-between border-b border-border-subtle pb-2.5">
              <span className="text-sm font-bold text-fg-heading">
                Dev Chaos Controls
              </span>
              <IconButton
                ref={closeButtonRef}
                variant="secondary"
                size="sm"
                className="min-h-7 min-w-7 rounded-lg p-1"
                onClick={closeAndRestoreFocus}
                aria-label="Close chaos controls"
              >
                <svg
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </IconButton>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={delayInputId}
                  className="text-xs font-semibold text-fg-heading"
                >
                  Artificial Delay (ms or min-max)
                </label>
                <Input
                  id={delayInputId}
                  size="sm"
                  type="text"
                  value={config.delay}
                  placeholder="e.g. 800 or 200-800"
                  onChange={(e) => setChaosValue('delay', e.target.value)}
                  className="rounded-lg px-2.5"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-subtle px-2.5 py-2">
                <label
                  htmlFor={failInputId}
                  className="cursor-pointer text-xs font-semibold text-fg-heading"
                >
                  Force Failure (x-chaos-fail=1)
                </label>
                <input
                  id={failInputId}
                  type="checkbox"
                  checked={config.fail === '1'}
                  onChange={(e) =>
                    setChaosValue('fail', e.target.checked ? '1' : '')
                  }
                  className="h-4 w-4 cursor-pointer accent-brand"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={statusInputId}
                  className="text-xs font-semibold text-fg-heading"
                >
                  Forced HTTP Status (400-599)
                </label>
                <Input
                  id={statusInputId}
                  size="sm"
                  type="text"
                  value={config.status}
                  placeholder="e.g. 503 or 429"
                  onChange={(e) => setChaosValue('status', e.target.value)}
                  className="rounded-lg px-2.5"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-border-subtle pt-3">
              <Button
                variant="primary"
                size="sm"
                className="flex-1 rounded-lg"
                onClick={handleInvalidateAll}
              >
                Invalidate Cache
              </Button>
              {hasActiveChaos && (
                <Button
                  variant="danger"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => {
                    resetChaos();
                    showNotice('Chaos cleared');
                  }}
                >
                  Reset Chaos
                </Button>
              )}
            </div>

            {notice && (
              <Alert tone="info" role="status" className="mt-2.5 py-1.5 text-xs">
                {notice}
              </Alert>
            )}
          </Card.Root>
        </section>
      )}

      <Button
        ref={triggerRef}
        variant="secondary"
        size="sm"
        className={cn(
          'rounded-full px-3.5 py-2 font-bold shadow-card-md',
          hasActiveChaos && 'border-warning-border bg-warning-bg text-warning-fg',
        )}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls={popoverId}
        aria-label="Dev Chaos Controls"
        title="Dev Chaos Controls"
      >
        <svg
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
          />
        </svg>
        <span>Chaos Dev</span>
        {hasActiveChaos && (
          <span
            className="h-2 w-2 rounded-full bg-warning"
            aria-hidden="true"
          />
        )}
      </Button>
    </div>
  );
}

export default ApiDebugFab;
