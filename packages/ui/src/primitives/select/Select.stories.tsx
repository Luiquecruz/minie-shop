import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Field } from '../input/Field.js';
import { Select } from './Select.js';

const meta = {
  title: 'Primitives/Select',
  component: Select,
  tags: ['autodocs'],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <div className="max-w-sm space-y-5">
      <Field label="Currency" description="Prices recalculate authoritatively on the server.">
        {(fieldProps) => (
          <Select {...fieldProps} defaultValue="BRL">
            <option value="BRL">BRL (R$)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
          </Select>
        )}
      </Field>

      <Field label="Shipping method" error="Please choose a shipping method." required>
        {(fieldProps) => (
          <Select {...fieldProps} defaultValue="">
            <option value="" disabled>
              Select an option
            </option>
            <option value="standard">Standard (5-7 days)</option>
            <option value="express">Express (1-2 days)</option>
          </Select>
        )}
      </Field>

      <Field label="Disabled select">
        {(fieldProps) => (
          <Select {...fieldProps} defaultValue="en" disabled>
            <option value="en">English (EN)</option>
          </Select>
        )}
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const currencySelect = canvas.getByLabelText('Currency');
    await userEvent.selectOptions(currencySelect, 'USD');
    await expect(currencySelect).toHaveValue('USD');
  },
};
