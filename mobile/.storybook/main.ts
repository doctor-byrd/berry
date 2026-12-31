import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import type { StorybookConfig } from '@storybook/react-vite';

import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
import { mergeConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
  stories: ['../src/stories/**/*.@(mdx|stories.@(js|jsx|ts|tsx))'],
  addons: [],
  framework: {
    name: getAbsolutePath('@storybook/react-vite'),
    options: {},
  },

  viteFinal: async (config) =>
    mergeConfig(config, {
      define: {
        global: 'window',
      },
      server: {
        fs: {
          allow: [
            // Resolves to /home/bird/Workspace/dev/berry (the Nx monorepo root)
            resolve(__dirname, '../..'),
          ],
        },
      },
      resolve: {
        extensions: [
          '.mjs',
          '.web.tsx',
          '.tsx',
          '.web.ts',
          '.ts',
          '.web.jsx',
          '.jsx',
          '.web.js',
          '.js',
          '.css',
          '.json',
          ...(config.resolve?.extensions ?? []),
        ],
        alias: {
          'react-native': 'react-native-web',
        },
      },
      plugins: [react(), nxViteTsPaths()],
    }),
};

function getAbsolutePath(value: string): any {
  return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));
}

export default config;

// To customize your Vite configuration you can use the viteFinal field.
// Check https://storybook.js.org/docs/react/builders/vite#configuration
// and https://nx.dev/recipes/storybook/custom-builder-configs
