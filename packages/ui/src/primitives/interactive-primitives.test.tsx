import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CarouselControls,
  CarouselHeader,
  CarouselRoot,
  CarouselSlide,
  CarouselTitle,
  CarouselTrack,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxListbox,
  ComboboxOption,
  ComboboxRoot,
  ComboboxStatus,
  DialogBody,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  DrawerBody,
  DrawerClose,
  DrawerFooter,
  DrawerHeader,
  DrawerRoot,
  DrawerTitle,
  Dropdown,
  TabsList,
  TabsPanel,
  TabsRoot,
  TabsTrigger,
} from '../index.js';
import * as Carousel from './carousel/index.js';
import * as Combobox from './combobox/index.js';
import * as Dialog from './dialog/index.js';
import * as Drawer from './drawer/index.js';
import * as Tabs from './tabs/index.js';

describe('Interactive APG primitives SSR-safety & compound namespace exports', () => {
  it('exposes consistent subpath ESM compound aliases matching root named exports', () => {
    expect(Dialog.Root).toBe(DialogRoot);
    expect(Dialog.Header).toBe(DialogHeader);
    expect(Dialog.Title).toBe(DialogTitle);
    expect(Dialog.Description).toBe(DialogDescription);
    expect(Dialog.Body).toBe(DialogBody);
    expect(Dialog.Footer).toBe(DialogFooter);
    expect(Dialog.Close).toBe(DialogClose);

    expect(Drawer.Root).toBe(DrawerRoot);
    expect(Drawer.Header).toBe(DrawerHeader);
    expect(Drawer.Title).toBe(DrawerTitle);
    expect(Drawer.Body).toBe(DrawerBody);
    expect(Drawer.Footer).toBe(DrawerFooter);
    expect(Drawer.Close).toBe(DrawerClose);

    expect(Tabs.Root).toBe(TabsRoot);
    expect(Tabs.List).toBe(TabsList);
    expect(Tabs.Trigger).toBe(TabsTrigger);
    expect(Tabs.Panel).toBe(TabsPanel);

    expect(Combobox.Root).toBe(ComboboxRoot);
    expect(Combobox.Input).toBe(ComboboxInput);
    expect(Combobox.Listbox).toBe(ComboboxListbox);
    expect(Combobox.Option).toBe(ComboboxOption);
    expect(Combobox.Empty).toBe(ComboboxEmpty);
    expect(Combobox.Status).toBe(ComboboxStatus);

    expect(Carousel.Root).toBe(CarouselRoot);
    expect(Carousel.Header).toBe(CarouselHeader);
    expect(Carousel.Title).toBe(CarouselTitle);
    expect(Carousel.Controls).toBe(CarouselControls);
    expect(Carousel.Track).toBe(CarouselTrack);
    expect(Carousel.Slide).toBe(CarouselSlide);
  });

  it('renders Dialog and Drawer safely in Node SSR without window/document access', () => {
    const closedDialog = renderToStaticMarkup(
      <Dialog.Root open={false} onOpenChange={() => {}}>
        <Dialog.Title>Confirm</Dialog.Title>
      </Dialog.Root>,
    );
    expect(closedDialog).toBe('');

    const openDialog = renderToStaticMarkup(
      <Dialog.Root open onOpenChange={() => {}}>
        <Dialog.Header>
          <Dialog.Title>Remove item</Dialog.Title>
          <Dialog.Close />
        </Dialog.Header>
        <Dialog.Body>
          <Dialog.Description>Are you sure?</Dialog.Description>
        </Dialog.Body>
        <Dialog.Footer>Done</Dialog.Footer>
      </Dialog.Root>,
    );
    expect(openDialog).toContain('<dialog');
    expect(openDialog).toContain('Remove item');
    expect(openDialog).not.toContain('role="dialog"');
    expect(openDialog).not.toContain('<header');
    expect(openDialog).not.toContain('<footer');

    const openDrawer = renderToStaticMarkup(
      <Drawer.Root open side="right" onOpenChange={() => {}}>
        <Drawer.Header>
          <Drawer.Title>Cart</Drawer.Title>
          <Drawer.Close />
        </Drawer.Header>
        <Drawer.Body>2 items</Drawer.Body>
        <Drawer.Footer>Subtotal</Drawer.Footer>
      </Drawer.Root>,
    );
    expect(openDrawer).toContain('<dialog');
    expect(openDrawer).toContain('animate-slide-in-right');
  });

  it('renders Tabs, Dropdown, Combobox, and Carousel cleanly in Node SSR', () => {
    const tabsHtml = renderToStaticMarkup(
      <Tabs.Root defaultValue="desc">
        <Tabs.List aria-label="Product sections">
          <Tabs.Trigger value="desc">Description</Tabs.Trigger>
          <Tabs.Trigger value="specs">Specs</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Panel value="desc">Full description</Tabs.Panel>
        <Tabs.Panel value="specs">Technical specs</Tabs.Panel>
      </Tabs.Root>,
    );
    expect(tabsHtml).toContain('role="tablist"');
    expect(tabsHtml).toContain('aria-selected="true"');
    expect(tabsHtml).toContain('Full description');

    const dropdownHtml = renderToStaticMarkup(
      <Dropdown
        ariaLabel="Sort catalog"
        value="relevance"
        options={[
          { value: 'relevance', label: 'Relevance' },
          { value: 'price_asc', label: 'Price: Low to High' },
        ]}
      />,
    );
    expect(dropdownHtml).toContain('aria-haspopup="listbox"');
    expect(dropdownHtml).toContain('Relevance');

    const comboboxHtml = renderToStaticMarkup(
      <Combobox.Root
        itemsCount={1}
        isOpen
        onOpenChange={() => {}}
        onSelectIndex={() => {}}
      >
        <Combobox.Input aria-label="Search products" defaultValue="key" />
        <Combobox.Listbox aria-label="Suggestions">
          <Combobox.Option index={0}>Mechanical Keyboard</Combobox.Option>
        </Combobox.Listbox>
        <Combobox.Status>1 suggestion available</Combobox.Status>
      </Combobox.Root>,
    );
    expect(comboboxHtml).toContain('role="combobox"');
    expect(comboboxHtml).toContain('role="listbox"');
    expect(comboboxHtml).toContain('Mechanical Keyboard');

    const carouselHtml = renderToStaticMarkup(
      <Carousel.Root>
        <Carousel.Header>
          <Carousel.Title>Recommended for you</Carousel.Title>
          <Carousel.Controls alwaysShow />
        </Carousel.Header>
        <Carousel.Track>
          <Carousel.Slide aria-label="1 of 2">Slide 1</Carousel.Slide>
          <Carousel.Slide aria-label="2 of 2">Slide 2</Carousel.Slide>
        </Carousel.Track>
      </Carousel.Root>,
    );
    expect(carouselHtml).toContain('aria-roledescription="carousel"');
    expect(carouselHtml).toContain('aria-roledescription="slide"');
    expect(carouselHtml).toContain('overscroll-x-contain');
  });
});
