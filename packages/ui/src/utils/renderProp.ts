import {
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { cn } from './cn.js';

/**
 * Explicit polymorphic render prop accepting either a React element (e.g. `<Link to="/cart" />`)
 * or a render callback receiving the computed primitive props.
 */
export type RenderProp<TProps extends object> =
  | ReactElement<Record<string, unknown>>
  | ((props: TProps) => ReactElement);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCssProperties(value: unknown): value is CSSProperties {
  return isRecord(value);
}

function assignRef(ref: unknown, node: unknown): (() => void) | void {
  if (typeof ref === 'function') {
    const cleanup = (ref as (instance: unknown) => unknown)(node);
    return typeof cleanup === 'function' ? (cleanup as () => void) : undefined;
  }
  if (isRecord(ref) && 'current' in ref) {
    (ref as { current: unknown }).current = node;
  }
  return undefined;
}

function composeRefs(firstRef: unknown, secondRef: unknown): Ref<unknown> | undefined {
  if (!firstRef && !secondRef) {
    return undefined;
  }
  if (!firstRef) {
    return secondRef as Ref<unknown>;
  }
  if (!secondRef) {
    return firstRef as Ref<unknown>;
  }
  return (node: unknown) => {
    const cleanupFirst = assignRef(firstRef, node);
    const cleanupSecond = assignRef(secondRef, node);
    if (cleanupFirst || cleanupSecond) {
      return () => {
        cleanupFirst?.();
        cleanupSecond?.();
      };
    }
    return undefined;
  };
}

function composeEventHandlers(
  baseHandler: unknown,
  overrideHandler: unknown,
): ((...args: unknown[]) => void) | undefined {
  if (typeof baseHandler !== 'function' && typeof overrideHandler !== 'function') {
    return undefined;
  }
  if (typeof baseHandler !== 'function') {
    return overrideHandler as (...args: unknown[]) => void;
  }
  if (typeof overrideHandler !== 'function') {
    return baseHandler as (...args: unknown[]) => void;
  }
  return (...args: unknown[]) => {
    (overrideHandler as (...callArgs: unknown[]) => void)(...args);
    (baseHandler as (...callArgs: unknown[]) => void)(...args);
  };
}

/**
 * Renders a polymorphic element using an explicit `render` prop while cleanly merging
 * `className`, `style`, and event handlers without relying on `asChild` or `as` generics.
 */
export function renderWithProps<TProps extends object>(
  render: RenderProp<TProps>,
  props: TProps,
  children?: ReactNode,
): ReactElement {
  if (typeof render === 'function') {
    if ('ref' in props) {
      const { ref: _omittedRef, ...callbackProps } = props as Record<string, unknown>;
      return render(callbackProps as TProps);
    }
    return render(props);
  }

  if (!isValidElement(render)) {
    throw new TypeError('Invalid render prop: expected a React element or render function.');
  }

  const baseProps = props as Record<string, unknown>;
  const elementProps = isRecord(render.props) ? render.props : {};
  const mergedProps: Record<string, unknown> = { ...baseProps, ...elementProps };

  const baseClassName = typeof baseProps.className === 'string' ? baseProps.className : undefined;
  const elementClassName =
    typeof elementProps.className === 'string' ? elementProps.className : undefined;
  const combinedClassName = cn(baseClassName, elementClassName);
  if (combinedClassName) {
    mergedProps.className = combinedClassName;
  }

  if (isCssProperties(baseProps.style) || isCssProperties(elementProps.style)) {
    mergedProps.style = {
      ...(isCssProperties(baseProps.style) ? baseProps.style : {}),
      ...(isCssProperties(elementProps.style) ? elementProps.style : {}),
    };
  }

  const composedRef = composeRefs(baseProps.ref, elementProps.ref);
  if (composedRef !== undefined) {
    mergedProps.ref = composedRef;
  }

  for (const key of Object.keys(baseProps)) {
    if (/^on[A-Z]/.test(key) && key in elementProps) {
      const composed = composeEventHandlers(baseProps[key], elementProps[key]);
      if (composed) {
        mergedProps[key] = composed;
      }
    }
  }

  const resolvedChildren = elementProps.children !== undefined ? elementProps.children : children;
  if (resolvedChildren !== undefined) {
    return cloneElement(render, mergedProps, resolvedChildren as ReactNode);
  }

  return cloneElement(render, mergedProps);
}
