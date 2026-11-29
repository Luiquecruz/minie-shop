import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { IconButton } from './IconButton.js';

function HeartIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
      <path
        d="M10 16.5s-6-3.6-6-8.2A3.3 3.3 0 0 1 10 6a3.3 3.3 0 0 1 6 2.3c0 4.6-6 8.2-6 8.2Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const meta = {
  title: 'Primitives/IconButton',
  component: IconButton,
  tags: ['autodocs'],
  args: {
    'aria-label': 'Save to favorites',
    children: <HeartIcon />,
    onClick: fn(),
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const VariantsAndSizes: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <IconButton {...args} variant="primary" size="sm" aria-label="Favorite small">
        <HeartIcon />
      </IconButton>
      <IconButton {...args} variant="secondary" size="md" aria-label="Favorite medium">
        <HeartIcon />
      </IconButton>
      <IconButton {...args} variant="ghost" size="lg" aria-label="Favorite large">
        <HeartIcon />
      </IconButton>
      <IconButton {...args} variant="danger" size="md" aria-label="Remove favorite">
        <HeartIcon />
      </IconButton>
      <IconButton {...args} variant="secondary" loading aria-label="Updating favorite">
        <HeartIcon />
      </IconButton>
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const btn = canvas.getByRole('button', { name: 'Favorite medium' });
    await userEvent.click(btn);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};
