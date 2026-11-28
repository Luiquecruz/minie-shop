import type { Preview } from '@storybook/react-vite';
import './storybook.css';

const preview: Preview = {
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'Global theme applied via html[data-theme="light" | "dark"]',
      toolbar: {
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  parameters: {
    layout: 'padded',
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      // Fail Storybook Vitest browser runs on any WCAG 2.1 AA violation.
      test: 'error',
    },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';

      if (typeof document !== 'undefined') {
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
      }

      return (
        <div
          data-theme={theme}
          className="min-h-full bg-bg text-fg antialiased"
          style={{ colorScheme: theme }}
        >
          <Story />
        </div>
      );
    },
  ],
};

export default preview;
