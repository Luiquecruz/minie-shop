import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../utils/cn.js';
import { renderWithProps, type RenderProp } from '../../utils/renderProp.js';
import type { ButtonRenderProps } from '../button/Button.js';
import {
  BUTTON_BASE_CLASSES,
  BUTTON_VARIANT_CLASSES,
  type ButtonSize,
  type ButtonVariant,
} from '../button/buttonStyles.js';
import { Spinner } from '../spinner/Spinner.js';

/**
 * Props for the `IconButton` square icon-only action primitive.
 * Enforces a required `aria-label` at the TypeScript type level for screen-reader accessibility.
 */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  /** Optional ref forwarded to the native `<button>` element. */
  ref?: Ref<HTMLButtonElement>;
  /** Required accessible name describing the icon button's action. */
  'aria-label': string;
  /** Visual variant controlling emphasis and semantic contrast tokens. */
  variant?: ButtonVariant;
  /** Square button dimensions (`sm` >= 32px, `md` >= 40px, `lg` >= 44px). */
  size?: ButtonSize;
  /** Displays a decorative spinner, marks `aria-busy`, and disables interaction. */
  loading?: boolean;
  /** Decorative inline SVG icon rendered inside the button. */
  children: ReactNode;
  /** Optional polymorphic element or render callback. */
  render?: RenderProp<ButtonRenderProps>;
}

const ICON_BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-8 min-w-8 p-1.5',
  md: 'min-h-10 min-w-10 p-2',
  lg: 'min-h-11 min-w-11 p-2.5',
};

/**
 * Accessible square icon-only button primitive requiring an explicit `aria-label`.
 */
export function IconButton({
  'aria-label': ariaLabel,
  variant = 'ghost',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  render,
  className,
  children,
  ...props
}: IconButtonProps) {
  const isDisabled = disabled || loading;
  const classes = cn(
    BUTTON_BASE_CLASSES,
    BUTTON_VARIANT_CLASSES[variant],
    ICON_BUTTON_SIZE_CLASSES[size],
    className,
  );
  const content = loading ? <Spinner size="sm" decorative /> : children;

  if (render) {
    const renderProps: ButtonRenderProps = {
      ...props,
      'aria-label': ariaLabel,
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
      aria-label={ariaLabel}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={classes}
      {...props}
    >
      {content}
    </button>
  );
}
