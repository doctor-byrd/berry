// server-e2e/src/support/global-teardown.ts
/* eslint-disable */
module.exports = async function () {
  const serverProcess = (globalThis as any).__SERVER_PROCESS__;
  if (serverProcess) {
    serverProcess.kill();
  }
};
