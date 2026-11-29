import type { Meta, StoryObj } from '@storybook/react-vite';
import { Container } from './Container.js';

const meta = {
  title: 'Primitives/Container',
  component: Container,
  tags: ['autodocs'],
  args: {
    children: null,
  },
} satisfies Meta<typeof Container>;

export default meta;
type Story = StoryObj<typeof meta>;

export const StorefrontBoundary: Story = {
  render: () => (
    <Container>
      <div className="rounded-xl border border-dashed border-brand-border bg-brand-subtle p-6 text-center text-sm font-medium text-fg-heading">
        Canonical 1280px (`max-w-storefront`) container boundary
      </div>
    </Container>
  ),
};
