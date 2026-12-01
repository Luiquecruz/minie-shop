import { createElement, type CSSProperties, type ReactElement, type Ref } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProps, type RenderProp } from './renderProp.js';

interface TestElementProps {
  className?: string;
  style?: CSSProperties;
  ref?: Ref<unknown>;
  onClick?: (event: { defaultPrevented: boolean; preventDefault: () => void }) => void;
  children?: unknown;
  href?: string;
}

describe('renderWithProps', () => {
  it('merges className via cn() and combines style objects with element precedence', () => {
    const el = renderWithProps(
      createElement('a', {
        href: '/cart',
        className: 'px-4 underline',
        style: { color: 'red', display: 'flex' },
      }),
      {
        className: 'px-2 font-medium',
        style: { color: 'blue', gap: '8px' },
      },
      'Cart',
    ) as ReactElement<TestElementProps>;

    expect(el.type).toBe('a');
    expect(el.props.href).toBe('/cart');
    expect(el.props.className).toBe('font-medium px-4 underline');
    expect(el.props.style).toEqual({ color: 'red', gap: '8px', display: 'flex' });
    expect(el.props.children).toBe('Cart');
  });

  it('prefers explicit element children over fallback children and handles omitted children', () => {
    const withOwnChildren = renderWithProps(
      <a href="/own">Element Label</a>,
      { className: 'base' },
      'Fallback Label',
    ) as ReactElement<TestElementProps>;
    expect(withOwnChildren.props.children).toBe('Element Label');

    const withoutChildren = renderWithProps(createElement('a', { href: '/empty' }), {
      className: 'base',
    }) as ReactElement<TestElementProps>;
    expect(withoutChildren.props.children).toBeUndefined();
  });

  it('composes callback refs (including React 19 cleanup functions) and object refs', () => {
    const cleanupFirst = vi.fn();
    const firstRef = vi.fn(() => cleanupFirst);
    const secondRef: { current: unknown } = { current: null };

    const el = renderWithProps(
      createElement('a', { href: '/refs', ref: secondRef as Ref<HTMLAnchorElement> }),
      { ref: firstRef },
      'Refs',
    ) as ReactElement<TestElementProps>;

    expect(typeof el.props.ref).toBe('function');
    const composedRef = el.props.ref as (node: unknown) => (() => void) | void;
    const fakeNode = { tagName: 'A' };
    const cleanup = composedRef(fakeNode);

    expect(firstRef).toHaveBeenCalledWith(fakeNode);
    expect(secondRef.current).toBe(fakeNode);
    expect(typeof cleanup).toBe('function');
    cleanup?.();
    expect(cleanupFirst).toHaveBeenCalledTimes(1);
  });

  it('passes through a single ref unchanged when only one ref is provided', () => {
    const baseRef: { current: unknown } = { current: null };
    const elementRef: { current: unknown } = { current: null };

    const withBaseOnly = renderWithProps(createElement('a', { href: '/base' }), {
      ref: baseRef,
    }) as ReactElement<TestElementProps>;
    expect(withBaseOnly.props.ref).toBe(baseRef);

    const withElementOnly = renderWithProps(
      createElement('a', { href: '/el', ref: elementRef as Ref<HTMLAnchorElement> }),
      {},
    ) as ReactElement<TestElementProps>;
    expect(withElementOnly.props.ref).toBe(elementRef);
  });

  it('composes event handlers with element handler running first and propagating defaultPrevented', () => {
    const callOrder: string[] = [];
    const seenDefaultPrevented: boolean[] = [];

    const el = renderWithProps(
      createElement('a', {
        href: '/event',
        onClick: (event: { preventDefault: () => void }) => {
          callOrder.push('override');
          event.preventDefault();
        },
      }),
      {
        onClick: (event: { defaultPrevented: boolean; preventDefault: () => void }) => {
          callOrder.push('base');
          seenDefaultPrevented.push(event.defaultPrevented);
        },
      },
      'Click',
    ) as ReactElement<TestElementProps>;

    const syntheticEvent = {
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    el.props.onClick?.(syntheticEvent);

    expect(callOrder).toEqual(['override', 'base']);
    expect(seenDefaultPrevented).toEqual([true]);
  });

  it('strips ref when invoking a render callback function', () => {
    const receivedProps: Record<string, unknown>[] = [];
    const callbackRef = vi.fn();

    const el = renderWithProps(
      (props) => {
        receivedProps.push(props as Record<string, unknown>);
        return <a href="/fn">{String((props as { label?: string }).label)}</a>;
      },
      { label: 'Callback', ref: callbackRef },
    ) as ReactElement<TestElementProps>;

    expect(el.props.href).toBe('/fn');
    const [firstReceived] = receivedProps;
    expect(firstReceived).toBeDefined();
    expect('ref' in (firstReceived ?? {})).toBe(false);
    expect(firstReceived?.label).toBe('Callback');
  });

  it('throws a TypeError when render is neither a function nor a valid React element', () => {
    const invalidRender = 'not-an-element' as unknown as RenderProp<Record<string, unknown>>;
    expect(() => renderWithProps(invalidRender, {})).toThrow(TypeError);
  });
});
