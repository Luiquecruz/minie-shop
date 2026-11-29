import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../button/Button.js';
import { VisuallyHidden } from './VisuallyHidden.js';

const meta = {
  title: 'Primitives/VisuallyHidden',
  component: VisuallyHidden,
  tags: ['autodocs'],
  args: {
    children: 'Screen reader only context',
  },
} satisfies Meta<typeof VisuallyHidden>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Button variant="secondary">
        Edit <VisuallyHidden>shipping address</VisuallyHidden>
      </Button>
      <span className="text-sm text-fg">
        The button announces &ldquo;Edit shipping address&rdquo; to screen readers.
      </span>
    </div>
  ),
};
