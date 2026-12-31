import type { Meta, StoryObj } from "@storybook/react-vite";
import { WasmTest } from '../components/misc/WasmTest';

const meta = {
    title: 'React Components/Wasm Test',
    component: WasmTest,
    tags: ['autodocs'],
} satisfies Meta<typeof WasmTest>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        initialA: 10,
        initialB: 32,
    },
};

export const LargeNumbers: Story = {
    args: {
        initialA: 100000,
        initialB: 375000,
    }
}