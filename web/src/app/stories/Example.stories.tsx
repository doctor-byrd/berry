import type { Meta, StoryObj } from '@storybook/react';
import { ExampleButton } from '../components/ExampleButton';

const meta: Meta<typeof ExampleButton> = {
  title: 'Web Components/Example Button',
  component: ExampleButton,
  argTypes: {
    onClick: { action: 'clicked' },
  },
};

export default meta;
type Story = StoryObj<typeof ExampleButton>;

export const Default: Story = {
  args: {
    label: 'Click Me',
    onClick: () => alert('React rendering works fine!'),
  },
};
