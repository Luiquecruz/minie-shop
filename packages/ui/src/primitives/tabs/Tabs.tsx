'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Keyboard activation strategy for `TabsRoot`.
 * - `'automatic'`: Arrow/Home/End keys immediately activate the newly focused tab.
 * - `'manual'`: Arrow/Home/End keys move focus only; Enter/Space activates the tab.
 */
export type TabsActivationMode = 'automatic' | 'manual';

interface TabsContextValue {
  baseId: string;
  activeValue: string;
  activationMode: TabsActivationMode;
  selectTab: (value: string) => void;
  listRef: React.RefObject<HTMLDivElement | null>;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(componentName: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error(`${componentName} must be rendered inside Tabs.Root.`);
  }
  return ctx;
}

/**
 * Props for `TabsRoot` (`Tabs.Root`).
 */
export interface TabsRootProps extends HTMLAttributes<HTMLDivElement> {
  /** Controlled active tab value. */
  value?: string;
  /** Initial active tab value for uncontrolled usage. */
  defaultValue?: string;
  /** Called whenever the active tab changes. */
  onValueChange?: (value: string) => void;
  /** Whether arrow-key navigation activates tabs automatically or requires Enter/Space. */
  activationMode?: TabsActivationMode;
  /** Compound tab children (`Tabs.List` and `Tabs.Panel`). */
  children: ReactNode;
}

/**
 * Props for `TabsList` (`Tabs.List`).
 */
export interface TabsListProps extends HTMLAttributes<HTMLDivElement> {
  /** Tab trigger buttons (`Tabs.Trigger`). */
  children: ReactNode;
}

/**
 * Props for `TabsTrigger` (`Tabs.Trigger`).
 */
export interface TabsTriggerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'id'> {
  /** Unique identifier matching a `Tabs.Panel` `value`. */
  value: string;
  /** Visible tab label. */
  children: ReactNode;
}

/**
 * Props for `TabsPanel` (`Tabs.Panel`).
 */
export interface TabsPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'id'> {
  /** Identifier matching the controlling `Tabs.Trigger` `value`. */
  value: string;
  /** Panel content rendered when active. */
  children: ReactNode;
}

function getTabId(baseId: string, value: string): string {
  return `${baseId}-tab-${encodeURIComponent(value)}`;
}

function getPanelId(baseId: string, value: string): string {
  return `${baseId}-panel-${encodeURIComponent(value)}`;
}

/**
 * WAI-ARIA APG Tabs root managing controlled/uncontrolled state, deterministic `aria-controls` /
 * `aria-labelledby` wiring, roving `tabIndex`, and horizontal arrow-key navigation.
 */
export function TabsRoot({
  value,
  defaultValue = '',
  onValueChange,
  activationMode = 'automatic',
  className,
  children,
  ...props
}: TabsRootProps) {
  const baseId = useId();
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const listRef = useRef<HTMLDivElement | null>(null);

  const isControlled = value !== undefined;
  const activeValue = isControlled ? value : uncontrolledValue;

  useEffect(() => {
    if (isControlled || uncontrolledValue !== '') {
      return;
    }
    const firstEnabledTab = listRef.current?.querySelector<HTMLButtonElement>(
      '[role="tab"]:not(:disabled)',
    );
    const firstValue = firstEnabledTab?.dataset.tabValue;
    if (firstValue !== undefined) {
      setUncontrolledValue(firstValue);
    }
  }, [isControlled, uncontrolledValue]);

  const selectTab = useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      onValueChange?.(nextValue);
    },
    [isControlled, onValueChange],
  );

  return (
    <TabsContext.Provider
      value={{
        baseId,
        activeValue,
        activationMode,
        selectTab,
        listRef,
      }}
    >
      <div className={cn('w-full', className)} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

/**
 * Horizontal `role="tablist"` container grouping `Tabs.Trigger` controls.
 */
export function TabsList({ className, children, ...props }: TabsListProps) {
  const { listRef } = useTabsContext('Tabs.List');

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-orientation="horizontal"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 border-b border-border',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Individual `role="tab"` trigger participating in roving `tabIndex` and
 * `ArrowLeft`, `ArrowRight`, `Home`, and `End` keyboard navigation.
 */
export function TabsTrigger({
  value,
  disabled = false,
  className,
  children,
  onClick,
  onKeyDown,
  ...props
}: TabsTriggerProps) {
  const { baseId, activeValue, activationMode, selectTab, listRef } =
    useTabsContext('Tabs.Trigger');
  const isSelected = activeValue === value;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) {
      return;
    }

    const listEl = listRef.current;
    if (!listEl) {
      return;
    }

    const enabledTabs = Array.from(
      listEl.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'),
    );
    if (enabledTabs.length === 0) {
      return;
    }

    const currentIndex = enabledTabs.findIndex((tab) => tab === event.currentTarget);
    if (currentIndex < 0) {
      return;
    }

    let nextIndex: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % enabledTabs.length;
        break;
      case 'ArrowLeft':
        nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = enabledTabs.length - 1;
        break;
      default:
        return;
    }

    const nextTab = enabledTabs[nextIndex];
    if (!nextTab) {
      return;
    }

    event.preventDefault();
    nextTab.focus();
    const nextValue = nextTab.dataset.tabValue;
    if (activationMode === 'automatic' && nextValue !== undefined) {
      selectTab(nextValue);
    }
  };

  return (
    <button
      {...props}
      type="button"
      role="tab"
      id={getTabId(baseId, value)}
      data-tab-value={value}
      aria-selected={isSelected}
      aria-controls={getPanelId(baseId, value)}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && !disabled) {
          selectTab(value);
        }
      }}
      onKeyDown={handleKeyDown}
      className={cn(
        'relative -mb-px inline-flex min-h-10 cursor-pointer items-center justify-center border-b-2 px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50',
        isSelected
          ? 'border-brand text-brand-fg'
          : 'border-transparent text-fg hover:text-fg-heading',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Associated `role="tabpanel"` rendered when its `value` matches the active tab.
 */
export function TabsPanel({ value, className, children, ...props }: TabsPanelProps) {
  const { baseId, activeValue } = useTabsContext('Tabs.Panel');
  const isSelected = activeValue === value;

  return (
    <div
      {...props}
      role="tabpanel"
      id={getPanelId(baseId, value)}
      aria-labelledby={getTabId(baseId, value)}
      hidden={!isSelected}
      tabIndex={isSelected ? 0 : undefined}
      className={cn(
        'pt-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        className,
      )}
    >
      {isSelected ? children : null}
    </div>
  );
}
