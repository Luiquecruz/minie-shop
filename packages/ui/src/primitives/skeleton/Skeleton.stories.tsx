import type { Meta, StoryObj } from '@storybook/react-vite';
import * as Card from '../card/index.js';
import { Skeleton } from './Skeleton.js';

const meta = {
  title: 'Primitives/Skeleton',
  component: Skeleton,
  tags: ['autodocs'],
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ShapesAndCard: Story = {
  render: () => (
    <div className="max-w-sm">
      <Card.Root>
        <Skeleton variant="rectangular" className="aspect-[4/3] w-full rounded-none" />
        <Card.Body className="space-y-3">
          <div className="flex items-center gap-3">
            <Skeleton variant="circle" className="h-9 w-9 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton variant="text" className="w-2/3" />
              <Skeleton variant="text" className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton variant="text" className="w-full" />
          <Skeleton variant="text" className="w-4/5" />
        </Card.Body>
      </Card.Root>
    </div>
  ),
};
