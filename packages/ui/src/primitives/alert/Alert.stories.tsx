import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Button } from '../button/Button.js';
import { Alert } from './Alert.js';

const meta = {
  title: 'Primitives/Alert',
  component: Alert,
  tags: ['autodocs'],
  args: {
    tone: 'info',
    title: 'Shipping Notice',
    children: 'Orders above R$ 250 qualify for free express shipping.',
  },
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  args: {
    onDismiss: fn(),
  },
  render: (args) => (
    <div className="max-w-2xl space-y-3">
      <Alert tone="info" title="Shipping unlocked">
        Orders above R$ 250 qualify for complimentary express delivery.
      </Alert>
      <Alert tone="success" title="Promo applied">
        Code MINIE10 applied a 10% discount to your subtotal.
      </Alert>
      <Alert tone="warning" title="Limited inventory">
        Only 2 units remain in stock for this variant.
      </Alert>
      <Alert
        tone="danger"
        title="Unable to sync cart"
        onDismiss={args.onDismiss}
        dismissLabel="Dismiss error alert"
        action={
          <Button variant="secondary" size="sm">
            Retry sync
          </Button>
        }
      >
        The pricing service did not respond in time. Please try again.
      </Alert>
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const dismissButton = canvas.getByRole('button', { name: 'Dismiss error alert' });
    await userEvent.click(dismissButton);
    await expect(args.onDismiss).toHaveBeenCalledTimes(1);
  },
};
