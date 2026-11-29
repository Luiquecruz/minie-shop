import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button.js';
import * as Card from '../card/index.js';
import * as Carousel from './index.js';

const ITEMS = [
  { id: '1', title: 'Mechanical Keyboard', price: 'R$ 499,00' },
  { id: '2', title: 'Wireless Mouse Pro', price: 'R$ 299,00' },
  { id: '3', title: 'Studio Headphones', price: 'R$ 899,00' },
  { id: '4', title: '4K Monitor Lightbar', price: 'R$ 249,00' },
  { id: '5', title: 'Ergonomic Wrist Rest', price: 'R$ 129,00' },
  { id: '6', title: 'USB-C Hub 100W', price: 'R$ 319,00' },
] as const;

const meta = {
  title: 'Interactive/Carousel',
  component: Carousel.Root,
  tags: ['autodocs'],
  args: {
    children: null,
  },
} satisfies Meta<typeof Carousel.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const HorizontalTrack: Story = {
  render: () => (
    <div className="max-w-2xl">
      <Carousel.Root>
        <Carousel.Header>
          <Carousel.Title>Recommended for you</Carousel.Title>
          <Carousel.Controls alwaysShow />
        </Carousel.Header>
        <Carousel.Track>
          {ITEMS.map((item, index) => (
            <Carousel.Slide
              key={item.id}
              aria-label={`${index + 1} of ${ITEMS.length}`}
              className="w-[240px]"
            >
              <Card.Root elevation="sm">
                <Card.Body className="space-y-2">
                  <p className="m-0 text-sm font-semibold text-fg-heading">{item.title}</p>
                  <p className="m-0 text-xs font-medium text-fg-muted">{item.price}</p>
                  <Button variant="secondary" size="sm" fullWidth>
                    View item
                  </Button>
                </Card.Body>
              </Card.Root>
            </Carousel.Slide>
          ))}
        </Carousel.Track>
      </Carousel.Root>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const prevBtn = canvas.getByRole('button', { name: 'Previous items' });
    const nextBtn = canvas.getByRole('button', { name: 'Next items' });

    await expect(prevBtn).toBeDisabled();
    await expect(nextBtn).toBeEnabled();

    await userEvent.click(nextBtn);
    await waitFor(() => expect(prevBtn).toBeEnabled());
  },
};
