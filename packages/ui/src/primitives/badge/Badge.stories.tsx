import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge.js';

const meta = {
  title: 'Primitives/Badge',
  component: Badge,
  tags: ['autodocs'],
  args: {
    children: 'Featured',
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <Badge tone="brand">Brand</Badge>
        <Badge tone="neutral">Neutral</Badge>
        <Badge tone="success">In Stock</Badge>
        <Badge tone="warning">Low Stock</Badge>
        <Badge tone="danger">Out of Stock</Badge>
        <Badge tone="info">New Arrival</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Badge tone="brand" size="sm">
          Small Pill
        </Badge>
        <Badge tone="success" size="md">
          Medium Pill
        </Badge>
      </div>
    </div>
  ),
};
