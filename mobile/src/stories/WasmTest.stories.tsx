import type { Meta, StoryObj } from '@storybook/react-vite';
import { WasmTest } from '../components/misc/WasmTest';

const meta = {
    title: 'React Components/Wasm Test',
    component: WasmTest,
    tags: ['autodocs'],
} satisfies Meta<typeof WasmTest>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultPrecision26Digits: Story = {
    args: {
        initialA: '10000000000000000000000000',
        initialB: '32',
        initialDecimals: 18,
        initialSymbol: 'ETH',
        initialSplitCount: 3,
    },
};

export const UsdcTransferSplit: Story = {
    args: {
        initialA: '1500000',
        initialB: '2500000',
        initialDecimals: 6,
        initialSymbol: 'USDC',
        initialSplitCount: 3,
    },
};
