import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import * as Tabs from './index.js';

const meta = {
  title: 'Interactive/Tabs',
  component: Tabs.Root,
  tags: ['autodocs'],
  args: {
    defaultValue: 'description',
    children: null,
  },
} satisfies Meta<typeof Tabs.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AutomaticActivation: Story = {
  render: () => (
    <div className="max-w-xl">
      <Tabs.Root defaultValue="description">
        <Tabs.List aria-label="Product details">
          <Tabs.Trigger value="description">Description</Tabs.Trigger>
          <Tabs.Trigger value="specs">Technical Specs</Tabs.Trigger>
          <Tabs.Trigger value="reviews" disabled>
            Reviews (Coming Soon)
          </Tabs.Trigger>
          <Tabs.Trigger value="shipping">Shipping</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Panel value="description">
          <p className="m-0 text-sm text-fg">
            Engineered with low-latency wireless connectivity and hot-swappable tactile switches.
          </p>
        </Tabs.Panel>
        <Tabs.Panel value="specs">
          <p className="m-0 text-sm text-fg">
            Battery: 4000mAh · Polling rate: 1000Hz · Weight: 680g · Layout: ABNT2 / ANSI.
          </p>
        </Tabs.Panel>
        <Tabs.Panel value="reviews">
          <p className="m-0 text-sm text-fg">Reviews panel.</p>
        </Tabs.Panel>
        <Tabs.Panel value="shipping">
          <p className="m-0 text-sm text-fg">
            Ships within 24 hours with tracked express delivery nationwide.
          </p>
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const descTab = canvas.getByRole('tab', { name: 'Description' });
    const specsTab = canvas.getByRole('tab', { name: 'Technical Specs' });
    const shippingTab = canvas.getByRole('tab', { name: 'Shipping' });

    descTab.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(specsTab).toHaveFocus();
    await expect(specsTab).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByText(/Battery: 4000mAh/)).toBeVisible();

    // Skips disabled Reviews tab directly to Shipping
    await userEvent.keyboard('{ArrowRight}');
    await expect(shippingTab).toHaveFocus();
    await expect(shippingTab).toHaveAttribute('aria-selected', 'true');

    // ArrowLeft skips disabled Reviews tab back to Technical Specs
    await userEvent.keyboard('{ArrowLeft}');
    await expect(specsTab).toHaveFocus();
    await expect(specsTab).toHaveAttribute('aria-selected', 'true');

    // End jumps to the last enabled tab (Shipping)
    await userEvent.keyboard('{End}');
    await expect(shippingTab).toHaveFocus();
    await expect(shippingTab).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Home}');
    await expect(descTab).toHaveFocus();
    await expect(descTab).toHaveAttribute('aria-selected', 'true');
  },
};

export const ManualActivation: Story = {
  render: () => (
    <div className="max-w-xl">
      <Tabs.Root defaultValue="overview" activationMode="manual">
        <Tabs.List aria-label="Account sections">
          <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
          <Tabs.Trigger value="security">Security</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Panel value="overview">
          <p className="m-0 text-sm text-fg">Account overview summary.</p>
        </Tabs.Panel>
        <Tabs.Panel value="security">
          <p className="m-0 text-sm text-fg">Active sessions and CSRF security status.</p>
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const overviewTab = canvas.getByRole('tab', { name: 'Overview' });
    const securityTab = canvas.getByRole('tab', { name: 'Security' });

    overviewTab.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(securityTab).toHaveFocus();
    await expect(overviewTab).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Enter}');
    await expect(securityTab).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByText(/Active sessions/)).toBeVisible();
  },
};
