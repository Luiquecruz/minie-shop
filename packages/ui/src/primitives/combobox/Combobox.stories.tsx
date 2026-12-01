import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import * as Combobox from './index.js';

const CATALOG_SUGGESTIONS = [
  { id: '1', name: 'Mechanical Keyboard Pro', category: 'Peripherals' },
  { id: '2', name: 'Keycap Set PBT', category: 'Accessories' },
  { id: '3', name: 'Wireless Studio Headphones', category: 'Audio' },
  { id: '4', name: 'USB-C Dock 100W', category: 'Accessories' },
] as const;

function ComboboxDemo({ initialQuery = '', initialOpen = false }: { initialQuery?: string; initialOpen?: boolean }) {
  const [query, setQuery] = useState(initialQuery);
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = CATALOG_SUGGESTIONS.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="min-h-64 max-w-md space-y-3 p-4">
      <Combobox.Root
        itemsCount={filtered.length}
        isOpen={isOpen}
        resetKey={filtered.map((item) => item.id).join(',')}
        onOpenChange={setIsOpen}
        onSelectIndex={(index) => {
          const item = filtered[index];
          if (item) {
            setQuery(item.name);
            setSelected(item.name);
          }
        }}
      >
        <Combobox.Input
          aria-label="Search products"
          placeholder="Search products..."
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
        />
        <Combobox.Listbox aria-label="Product suggestions">
          {filtered.length === 0 ? (
            <Combobox.Empty>No matching products</Combobox.Empty>
          ) : (
            filtered.map((item, index) => (
              <Combobox.Option key={item.id} index={index}>
                <span>{item.name}</span>
                <span className="text-xs text-fg-muted">{item.category}</span>
              </Combobox.Option>
            ))
          )}
        </Combobox.Listbox>
        <Combobox.Status>
          {isOpen ? `${filtered.length} suggestions available` : ''}
        </Combobox.Status>
      </Combobox.Root>

      {selected && <p className="m-0 text-sm text-fg">Chosen: {selected}</p>}
    </div>
  );
}

const meta = {
  title: 'Interactive/Combobox',
  component: Combobox.Root,
  tags: ['autodocs'],
  args: {
    itemsCount: 0,
    isOpen: false,
    onOpenChange: () => {},
    onSelectIndex: () => {},
    children: null,
  },
} satisfies Meta<typeof Combobox.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Autocomplete: Story = {
  render: () => <ComboboxDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Search products' });

    await userEvent.type(input, 'Key');
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Product suggestions' })).toBeVisible(),
    );

    await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveFocus();
    await expect(input.getAttribute('aria-activedescendant')).toBeTruthy();

    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(canvas.getByText('Chosen: Keycap Set PBT')).toBeVisible();
    await expect(canvas.queryByRole('listbox')).toBeNull();

    // Clear query to restore all 4 options, then test ArrowUp/Home/End/Escape
    await userEvent.clear(input);
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('listbox')).toBeNull();

    // ArrowUp while closed opens at the last option
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Product suggestions' })).toBeVisible(),
    );
    const options = canvas.getAllByRole('option');
    await expect(options[3]).toHaveAttribute('aria-selected', 'true');

    // ArrowUp moves to previous option; Home jumps to first; End jumps to last
    await userEvent.keyboard('{ArrowUp}');
    await expect(options[2]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Home}');
    await expect(options[0]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{End}');
    await expect(options[3]).toHaveAttribute('aria-selected', 'true');

    // Escape closes the listbox
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('listbox')).toBeNull();

    // ArrowDown while closed opens at the first option, then hover + click selects an option
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Product suggestions' })).toBeVisible(),
    );
    const audioOption = canvas.getByRole('option', { name: /Wireless Studio Headphones/ });
    await userEvent.hover(audioOption);
    await expect(audioOption).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(audioOption);
    await expect(canvas.getByText('Chosen: Wireless Studio Headphones')).toBeVisible();
    await expect(canvas.queryByRole('listbox')).toBeNull();

    // Re-open and dismiss via outside pointer click
    await userEvent.clear(input);
    await waitFor(() =>
      expect(canvas.getByRole('listbox', { name: 'Product suggestions' })).toBeVisible(),
    );
    await userEvent.click(canvas.getByText('Chosen: Wireless Studio Headphones'));
    await expect(canvas.queryByRole('listbox')).toBeNull();
  },
};

export const OpenSuggestions: Story = {
  render: () => <ComboboxDemo initialQuery="Key" initialOpen />,
};
