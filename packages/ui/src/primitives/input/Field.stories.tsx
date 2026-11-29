import type { Meta, StoryObj } from '@storybook/react-vite';
import { Field } from './Field.js';
import { Input } from './Input.js';

const meta = {
  title: 'Primitives/Field',
  component: Field,
  tags: ['autodocs'],
  args: {
    label: 'Order note',
    description: 'Optional delivery instructions for the courier.',
    children: null,
  },
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="max-w-md">
      <Field {...args}>
        {(controlProps) => <Input {...controlProps} placeholder="Leave at reception desk" />}
      </Field>
    </div>
  ),
};

export const WithError: Story = {
  args: {
    label: 'Coupon code',
    required: true,
    error: 'Please enter a valid promo code.',
  },
  render: (args) => (
    <div className="max-w-md">
      <Field {...args}>
        {(controlProps) => <Input {...controlProps} defaultValue="INVALID" />}
      </Field>
    </div>
  ),
};
