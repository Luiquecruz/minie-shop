import type { Meta, StoryObj } from '@storybook/react-vite';
import { TokenShowcase } from './TokenShowcase.js';

const meta = {
  title: 'Foundations/Tokens',
  component: TokenShowcase,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Living showcase of `@luiquecruz/ui` CSS-first `light-dark()` semantic tokens, status scales, adaptive skeletons, elevation shadows, and typography.',
      },
    },
  },
} satisfies Meta<typeof TokenShowcase>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = {
  args: {
    section: 'colors',
  },
};

export const StatusScales: Story = {
  args: {
    section: 'status',
  },
};

export const Skeletons: Story = {
  args: {
    section: 'skeletons',
  },
};

export const ElevationAndLayout: Story = {
  args: {
    section: 'elevation',
  },
};

export const Typography: Story = {
  args: {
    section: 'typography',
  },
};
