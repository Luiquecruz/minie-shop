import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from '../button/Button.js';
import * as Dialog from './index.js';

function DialogDemo({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);

  return (
    <div className="p-4">
      <Button onClick={() => setOpen(true)}>Open confirmation dialog</Button>
      <Dialog.Root open={open} onOpenChange={setOpen} size="sm">
        <Dialog.Header>
          <div className="space-y-1">
            <Dialog.Title>Remove saved item?</Dialog.Title>
            <Dialog.Description>
              This removes the product from your favorites list on all devices.
            </Dialog.Description>
          </div>
          <Dialog.Close aria-label="Close confirmation dialog" />
        </Dialog.Header>
        <Dialog.Body>
          <p className="m-0 text-sm text-fg">
            You can always add this product back from the catalog or product detail page.
          </p>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => setOpen(false)}>
            Remove item
          </Button>
        </Dialog.Footer>
      </Dialog.Root>
    </div>
  );
}

const meta = {
  title: 'Interactive/Dialog',
  component: Dialog.Root,
  tags: ['autodocs'],
  args: {
    open: false,
    onOpenChange: () => {},
    children: null,
  },
} satisfies Meta<typeof Dialog.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  render: () => <DialogDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Open confirmation dialog' });
    await userEvent.click(trigger);

    const dialog = canvas.getByRole('dialog', { name: 'Remove saved item?' });
    await expect(dialog).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('dialog')).toBeNull();
    await expect(trigger).toHaveFocus();
  },
};

export const OpenPreview: Story = {
  render: () => <DialogDemo initialOpen />,
};
