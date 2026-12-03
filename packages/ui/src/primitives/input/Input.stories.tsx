import { useRef } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from '../button/Button.js';
import { Field } from './Field.js';
import { Input } from './Input.js';

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <circle cx="9" cy="9" r="5.75" stroke="currentColor" strokeWidth="1.75" />
      <path d="m13.5 13.5 3.25 3.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

const meta = {
  title: 'Primitives/Input',
  component: Input,
  tags: ['autodocs'],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FieldStates: Story = {
  render: () => (
    <div className="max-w-md space-y-5">
      <Field label="Search catalog" description="Filter by product name or SKU.">
        {(fieldProps) => (
          <Input
            {...fieldProps}
            type="search"
            placeholder="Headphones, keyboard..."
            startAdornment={<SearchIcon />}
          />
        )}
      </Field>

      <Field
        label="Promo code"
        description="Codes are case-insensitive."
        error="Promo code EXPIRED50 is no longer valid."
        required
      >
        {(fieldProps) => <Input {...fieldProps} defaultValue="EXPIRED50" />}
      </Field>

      <Field label="Disabled email">
        {(fieldProps) => <Input {...fieldProps} type="email" value="guest@minieshop.dev" disabled />}
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const searchInput = canvas.getByLabelText('Search catalog');
    await userEvent.type(searchInput, 'Wireless mouse');
    await expect(searchInput).toHaveValue('Wireless mouse');

    const promoInput = canvas.getByLabelText(/Promo code/);
    await expect(promoInput).toHaveAttribute('aria-invalid', 'true');
  },
};

function RefForwardingDemo() {
  const plainRef = useRef<HTMLInputElement>(null);
  const adornedRef = useRef<HTMLInputElement>(null);

  return (
    <div className="max-w-md space-y-4">
      <Field label="Plain ref input">
        {(fieldProps) => <Input {...fieldProps} ref={plainRef} placeholder="Focus target 1" />}
      </Field>
      <Field label="Adorned ref input">
        {(fieldProps) => (
          <Input
            {...fieldProps}
            ref={adornedRef}
            startAdornment={<SearchIcon />}
            placeholder="Focus target 2"
          />
        )}
      </Field>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            plainRef.current?.focus();
          }}
        >
          Focus plain
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            adornedRef.current?.focus();
          }}
        >
          Focus adorned
        </Button>
      </div>
    </div>
  );
}

export const RefForwarding: Story = {
  render: () => <RefForwardingDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Focus plain' }));
    await expect(canvas.getByLabelText('Plain ref input')).toHaveFocus();

    await userEvent.click(canvas.getByRole('button', { name: 'Focus adorned' }));
    await expect(canvas.getByLabelText('Adorned ref input')).toHaveFocus();
  },
};
