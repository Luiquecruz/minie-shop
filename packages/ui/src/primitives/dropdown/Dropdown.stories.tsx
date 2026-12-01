import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Dropdown, type DropdownOption } from './Dropdown.js';

const SORT_OPTIONS: DropdownOption<string>[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'rating', label: 'Top Rated', disabled: true },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

function DropdownDemo() {
  const [sort, setSort] = useState('relevance');
  return (
    <div className="flex min-h-64 items-start gap-4 p-4">
      <Dropdown
        ariaLabel="Sort catalog"
        align="left"
        value={sort}
        options={SORT_OPTIONS}
        onChange={setSort}
      />
      <span className="pt-2 text-sm text-fg">Selected: {sort}</span>
    </div>
  );
}

const meta = {
  title: 'Interactive/Dropdown',
  component: Dropdown,
  tags: ['autodocs'],
  args: {
    value: 'relevance',
    options: SORT_OPTIONS,
    ariaLabel: 'Sort catalog',
  },
} satisfies Meta<typeof Dropdown>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => <DropdownDemo />,
};

export const Interactive: Story = {
  render: () => <DropdownDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: /Sort catalog/ });

    trigger.focus();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Sort catalog' })).toBeVisible(),
    );

    // Move from Relevance -> Newest Arrivals -> skips disabled Top Rated -> Price: Low to High
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(trigger).toHaveFocus();
    await expect(canvas.getByText('Selected: price_asc')).toBeVisible();

    // Open again and dismiss with Escape restoring focus to trigger
    await userEvent.click(trigger);
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Sort catalog' })).toBeVisible(),
    );
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(trigger).toHaveFocus();

    // Open with ArrowUp, test Home/End/ArrowUp/typeahead, then close with Tab
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Sort catalog' })).toBeVisible(),
    );
    await userEvent.keyboard('{Home}');
    await expect(canvas.getByRole('option', { name: 'Relevance' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(canvas.getByRole('option', { name: 'Price: High to Low' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(canvas.getByRole('option', { name: 'Price: Low to High' })).toHaveFocus();
    await userEvent.keyboard('n');
    await expect(canvas.getByRole('option', { name: 'Newest Arrivals' })).toHaveFocus();
    await userEvent.keyboard('{Tab}');
    await expect(canvas.queryByRole('listbox')).toBeNull();

    // Toggle open and close with consecutive trigger clicks
    await userEvent.click(trigger);
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Sort catalog' })).toBeVisible(),
    );
    await userEvent.click(trigger);
    await expect(canvas.queryByRole('listbox')).toBeNull();

    // Open and dismiss via outside pointer click
    await userEvent.click(trigger);
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Sort catalog' })).toBeVisible(),
    );
    await userEvent.click(canvas.getByText('Selected: price_asc'));
    await expect(canvas.queryByRole('listbox')).toBeNull();
  },
};
