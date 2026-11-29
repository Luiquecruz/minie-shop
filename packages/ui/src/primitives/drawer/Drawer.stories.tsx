import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Badge } from '../badge/Badge.js';
import { Button } from '../button/Button.js';
import * as Drawer from './index.js';

function DrawerDemo({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);

  return (
    <div className="p-4">
      <Button onClick={() => setOpen(true)}>Open cart drawer</Button>
      <Drawer.Root open={open} onOpenChange={setOpen} side="right" size="md">
        <Drawer.Header>
          <div className="flex items-center gap-2.5">
            <Drawer.Title>Shopping Cart</Drawer.Title>
            <Badge tone="brand" size="sm">
              2
            </Badge>
          </div>
          <Drawer.Close aria-label="Close shopping cart" />
        </Drawer.Header>
        <Drawer.Body className="space-y-4">
          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <p className="m-0 text-sm font-semibold text-fg-heading">Wireless Mechanical Keyboard</p>
            <p className="mt-1 mb-0 text-xs text-fg-muted">Qty 1 · R$ 499,00</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-subtle p-4">
            <p className="m-0 text-sm font-semibold text-fg-heading">Noise-Cancelling Headphones</p>
            <p className="mt-1 mb-0 text-xs text-fg-muted">Qty 1 · R$ 899,00</p>
          </div>
        </Drawer.Body>
        <Drawer.Footer className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-fg">Subtotal</span>
            <span className="text-base font-extrabold text-fg-heading">R$ 1.398,00</span>
          </div>
          <Button fullWidth onClick={() => setOpen(false)}>
            View Full Cart
          </Button>
        </Drawer.Footer>
      </Drawer.Root>
    </div>
  );
}

const meta = {
  title: 'Interactive/Drawer',
  component: Drawer.Root,
  tags: ['autodocs'],
  args: {
    open: false,
    onOpenChange: () => {},
    children: null,
  },
} satisfies Meta<typeof Drawer.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  render: () => <DrawerDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Open cart drawer' });
    await userEvent.click(trigger);

    const drawer = canvas.getByRole('dialog', { name: 'Shopping Cart' });
    await expect(drawer).toBeVisible();

    const closeButton = canvas.getByRole('button', { name: 'Close shopping cart' });
    await userEvent.click(closeButton);
    await expect(canvas.queryByRole('dialog')).toBeNull();
    await expect(trigger).toHaveFocus();
  },
};

export const OpenPreview: Story = {
  render: () => <DrawerDemo initialOpen />,
};
