import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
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

export const ExternalErrorSummaryMode: Story = {
  args: {
    id: 'cpf-field',
    label: 'CPF',
    description: 'Used for electronic invoice.',
    error: 'Enter a valid 11-digit CPF.',
    errorLiveMode: 'none',
    required: true,
  },
  render: (args) => (
    <div className="max-w-md">
      <Field {...args}>
        {(controlProps) => <Input {...controlProps} defaultValue="111.111.111-11" />}
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText(/CPF/);
    const errorEl = canvas.getByText('Enter a valid 11-digit CPF.');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAttribute('aria-describedby', 'cpf-field-description cpf-field-error');
    await expect(errorEl).toHaveAttribute('id', 'cpf-field-error');
    await expect(errorEl).not.toHaveAttribute('role', 'alert');
  },
};
