import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Alert,
  Badge,
  Button,
  CardBody,
  CardFooter,
  CardHeader,
  CardRoot,
  Container,
  Field,
  IconButton,
  Input,
  Select,
  Skeleton,
  Spinner,
  VisuallyHidden,
  renderWithProps,
} from '../index.js';
import * as Card from './card/index.js';

describe('Core primitives SSR / RSC rendering contract', () => {
  it('renders Button variants, default type="button", loading state, and polymorphic render prop', () => {
    const defaultHtml = renderToStaticMarkup(<Button>Add to Cart</Button>);
    expect(defaultHtml).toContain('type="button"');
    expect(defaultHtml).toContain('Add to Cart');

    const loadingHtml = renderToStaticMarkup(
      <Button loading loadingLabel="Adding item">
        Add to Cart
      </Button>,
    );
    expect(loadingHtml).toContain('disabled=""');
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain('Adding item');

    const linkElementHtml = renderToStaticMarkup(
      <Button
        variant="secondary"
        render={<a href="/cart" className="custom-link">View Cart</a>}
      >
        Ignored fallback
      </Button>,
    );
    expect(linkElementHtml).toContain('<a ');
    expect(linkElementHtml).toContain('href="/cart"');
    expect(linkElementHtml).toContain('custom-link');
    expect(linkElementHtml).toContain('View Cart');
    expect(linkElementHtml).not.toContain('type="button"');

    const linkCallbackHtml = renderToStaticMarkup(
      <Button
        disabled
        render={(props) => (
          <a {...props} href="/checkout">
            {props.children}
          </a>
        )}
      >
        Checkout
      </Button>,
    );
    expect(linkCallbackHtml).toContain('aria-disabled="true"');
    expect(linkCallbackHtml).toContain('tabindex="-1"');
  });

  it('merges styles and composes handlers cleanly in renderWithProps', () => {
    const calls: string[] = [];
    const element = renderWithProps(
      <a
        href="#top"
        className="extra"
        style={{ opacity: 0.9 }}
        onClick={() => {
          calls.push('override');
        }}
      >
        Back to top
      </a>,
      {
        className: 'base',
        style: { color: 'inherit' },
        onClick: () => {
          calls.push('base');
        },
      },
    );
    const props = element.props as {
      className: string;
      style: Record<string, unknown>;
      onClick: () => void;
    };
    expect(props.className).toBe('base extra');
    expect(props.style).toEqual({ color: 'inherit', opacity: 0.9 });
    props.onClick();
    expect(calls).toEqual(['override', 'base']);
  });

  it('renders IconButton with required aria-label and square target sizing', () => {
    const html = renderToStaticMarkup(
      <IconButton aria-label="Close drawer" variant="ghost" size="sm">
        <span aria-hidden="true">X</span>
      </IconButton>,
    );
    expect(html).toContain('aria-label="Close drawer"');
    expect(html).toContain('type="button"');
    expect(html).toContain('min-h-8');
    expect(html).toContain('min-w-8');
  });

  it('renders Badge tones and Alert semantic roles with optional dismiss button', () => {
    const badgeHtml = renderToStaticMarkup(<Badge tone="success">In stock</Badge>);
    expect(badgeHtml).toContain('In stock');
    expect(badgeHtml).toContain('text-success-fg');

    const statusAlertHtml = renderToStaticMarkup(
      <Alert tone="info" title="Shipping update">
        Free shipping unlocked.
      </Alert>,
    );
    expect(statusAlertHtml).toContain('role="status"');
    expect(statusAlertHtml).toContain('Shipping update');

    const dangerAlertHtml = renderToStaticMarkup(
      <Alert tone="danger" onDismiss={() => {}} dismissLabel="Close error">
        Coupon expired.
      </Alert>,
    );
    expect(dangerAlertHtml).toContain('role="alert"');
    expect(dangerAlertHtml).toContain('aria-label="Close error"');
  });

  it('exposes RSC-safe Card compound aliases matching root named exports', () => {
    expect(Card.Root).toBe(CardRoot);
    expect(Card.Header).toBe(CardHeader);
    expect(Card.Body).toBe(CardBody);
    expect(Card.Footer).toBe(CardFooter);

    const cardHtml = renderToStaticMarkup(
      <Card.Root elevation="md" interactive>
        <Card.Header>Summary</Card.Header>
        <Card.Body>Total items: 2</Card.Body>
        <Card.Footer>Checkout</Card.Footer>
      </Card.Root>,
    );
    expect(cardHtml).toContain('Summary');
    expect(cardHtml).toContain('Total items: 2');
    expect(cardHtml).toContain('Checkout');
  });

  it('wires Field label htmlFor, aria-describedby, and aria-invalid to Input and Select', () => {
    const html = renderToStaticMarkup(
      <Field
        id="promo-code"
        label="Promo code"
        description="Enter MINIE10 for 10% off."
        error="Code not recognized."
        required
      >
        {(controlProps) => <Input {...controlProps} placeholder="MINIE10" />}
      </Field>,
    );
    expect(html).toContain('for="promo-code"');
    expect(html).toContain('id="promo-code"');
    expect(html).toContain('aria-describedby="promo-code-description promo-code-error"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');

    const selectHtml = renderToStaticMarkup(
      <Select aria-label="Currency" defaultValue="BRL">
        <option value="BRL">BRL (R$)</option>
        <option value="USD">USD ($)</option>
      </Select>,
    );
    expect(selectHtml).toContain('<select');
    expect(selectHtml).toContain('appearance-none');
  });

  it('omits role="alert" on Field error when errorLiveMode="none" while keeping aria links', () => {
    const html = renderToStaticMarkup(
      <Field
        id="cpf-input"
        label="CPF"
        description="Required for invoice."
        error="Enter a valid CPF."
        errorLiveMode="none"
      >
        {(controlProps) => <Input {...controlProps} ref={() => {}} />}
      </Field>,
    );

    expect(html).toContain('id="cpf-input-error"');
    expect(html).toContain('aria-describedby="cpf-input-description cpf-input-error"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).not.toContain('role="alert"');

    const selectWithRefHtml = renderToStaticMarkup(
      <Select aria-label="State" ref={() => {}} defaultValue="SP">
        <option value="SP">SP</option>
      </Select>,
    );
    expect(selectWithRefHtml).toContain('<select');
  });

  it('renders Skeleton, Spinner, Container, and VisuallyHidden safely on the server', () => {
    const skeletonHtml = renderToStaticMarkup(
      <Skeleton variant="circle" className="h-10 w-10" />,
    );
    expect(skeletonHtml).toContain('skeleton-shimmer');
    expect(skeletonHtml).toContain('aria-hidden="true"');

    const spinnerHtml = renderToStaticMarkup(<Spinner label="Loading products" />);
    expect(spinnerHtml).toContain('role="status"');
    expect(spinnerHtml).toContain('Loading products');

    const containerHtml = renderToStaticMarkup(<Container>Catalog</Container>);
    expect(containerHtml).toContain('max-w-storefront');

    const hiddenHtml = renderToStaticMarkup(
      <VisuallyHidden focusable>Skip to main content</VisuallyHidden>,
    );
    expect(hiddenHtml).toContain('sr-only');
    expect(hiddenHtml).toContain('focus-within:not-sr-only');
  });
});
