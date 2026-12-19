import * as dotenv from 'dotenv';
import * as path from 'path';
import { spawn } from 'child_process';
import { waitForPortOpen } from '@nx/node/utils';

module.exports = async function () {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
  process.env.ENVIRONMENT = process.env.ENVIRONMENT || 'development';

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  // Adjust 'dist/server/main.js' if your webpack outputPath is 'dist/apps/server/main.js'
  const mainPath = path.resolve(__dirname, '../../../dist/server/main.js');

  const serverProcess = spawn('node', [mainPath], {
    stdio: 'inherit',
    env: { ...process.env, PORT: String(port) },
  });

  (globalThis as any).__SERVER_PROCESS__ = serverProcess;

  await waitForPortOpen(port, { host: '127.0.0.1' });
};
