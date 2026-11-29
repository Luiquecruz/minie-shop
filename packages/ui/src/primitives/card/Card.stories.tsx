import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '../badge/Badge.js';
import { Button } from '../button/Button.js';
import * as Card from './index.js';

const meta = {
  title: 'Primitives/Card',
  component: Card.Root,
  tags: ['autodocs'],
  args: {
    elevation: 'sm',
    children: null,
  },
} satisfies Meta<typeof Card.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Compound: Story = {
  render: () => (
    <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
      <Card.Root elevation="sm">
        <Card.Header className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-fg-heading">Order Summary</h2>
          <Badge tone="success" size="sm">
            Verified
          </Badge>
        </Card.Header>
        <Card.Body className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-semibold text-fg-heading">R$ 349,00</span>
          </div>
          <div className="flex justify-between">
            <span>Shipping</span>
            <span className="font-semibold text-success-fg">Free</span>
          </div>
        </Card.Body>
        <Card.Footer>
          <span className="text-sm font-bold text-fg-heading">Total: R$ 349,00</span>
          <Button size="sm">Checkout</Button>
        </Card.Footer>
      </Card.Root>

      <Card.Root elevation="md" interactive>
        <Card.Header>
          <h2 className="text-base font-bold text-fg-heading">Interactive Card</h2>
        </Card.Header>
        <Card.Body className="text-sm">
          Elevated card surface using two-tier CSS <code className="font-mono text-xs">light-dark()</code>{' '}
          shadow tokens.
        </Card.Body>
      </Card.Root>
    </div>
  ),
};
