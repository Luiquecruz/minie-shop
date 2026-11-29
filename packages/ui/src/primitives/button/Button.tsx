import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../utils/cn.js';
import { renderWithProps, type RenderProp } from '../../utils/renderProp.js';
import { Spinner } from '../spinner/Spinner.js';
import {
  BUTTON_BASE_CLASSES,
  BUTTON_VARIANT_CLASSES,
  type ButtonSize,
  type ButtonVariant,
} from './buttonStyles.js';

export type { ButtonSize, ButtonVariant };

/**
 * Computed DOM props passed to a polymorphic `Button` `render` prop.
 */
export interface ButtonRenderProps {
  className: string;
  'aria-busy'?: boolean;
  'aria-disabled'?: boolean;
  children?: ReactNode;
  [key: string]: unknown;
}

/**
 * Props for the `Button` action primitive.
 */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Optional ref forwarded to the native `<button>` element. */
  ref?: Ref<HTMLButtonElement>;
  /** Visual variant controlling emphasis and semantic contrast tokens. */
  variant?: ButtonVariant;
  /** Control height, horizontal padding, and font scale. */
  size?: ButtonSize;
  /** Displays an inline spinner, marks `aria-busy`, and prevents activation while true. */
  loading?: boolean;
  /** Screen-reader announcement appended while `loading` is true. */
  loadingLabel?: string;
  /** Expands the button to fill the full width of its container. */
  fullWidth?: boolean;
  /**
   * Optional polymorphic element or render callback (e.g. `render={<Link to="/cart" />}` or
   * `render={(props) => <a href="/cart" {...props} />}`).
   */
  render?: RenderProp<ButtonRenderProps>;
}

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 py-1.5 text-xs',
  md: 'min-h-10 px-4 py-2 text-sm',
  lg: 'min-h-11 px-5 py-2.5 text-base',
};

/**
 * Server-safe accessible button primitive supporting semantic variants, loading states,
 * and explicit `render`-prop link polymorphism.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel = 'Loading',
  fullWidth = false,
  disabled = false,
  type = 'button',
  render,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const classes = cn(
    BUTTON_BASE_CLASSES,
    BUTTON_VARIANT_CLASSES[variant],
    BUTTON_SIZE_CLASSES[size],
    fullWidth && 'w-full',
    className,
  );

  const content = (
    <>
      {loading && <Spinner size="sm" decorative />}
      {loading && <span className="sr-only">{loadingLabel}</span>}
      {children}
    </>
  );

  if (render) {
    const renderProps: ButtonRenderProps = {
      ...props,
      className: classes,
      'aria-busy': loading || undefined,
      'aria-disabled': isDisabled || undefined,
      tabIndex: isDisabled ? -1 : props.tabIndex,
      onClick: isDisabled
        ? (event: { preventDefault: () => void }) => {
            event.preventDefault();
          }
        : props.onClick,
      children: content,
    };
    return renderWithProps(render, renderProps, content);
  }

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={classes}
      {...props}
    >
      {content}
    </button>
  );
}
