import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Button } from './Button.js';

const meta = {
  title: 'Primitives/Button',
  component: Button,
  tags: ['autodocs'],
  args: {
    children: 'Add to Cart',
    onClick: fn(),
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="primary">
        Primary Action
      </Button>
      <Button {...args} variant="secondary">
        Secondary Action
      </Button>
      <Button {...args} variant="ghost">
        Ghost Action
      </Button>
      <Button {...args} variant="danger">
        Remove Item
      </Button>
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const primaryButton = canvas.getByRole('button', { name: 'Primary Action' });
    await userEvent.click(primaryButton);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

export const SizesAndStates: Story = {
  render: () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">Large</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button loading loadingLabel="Saving changes">
          Saving
        </Button>
        <Button disabled>Disabled</Button>
        <Button
          variant="secondary"
          render={(props) => (
            <a {...props} href="#cart">
              {props.children}
            </a>
          )}
        >
          Link via render prop
        </Button>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole('link', { name: 'Link via render prop' });
    await expect(link).toHaveAttribute('href', '#cart');
  },
};
