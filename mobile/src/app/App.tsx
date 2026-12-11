import React from 'react';
import { ExpoRoot } from 'expo-router';

type ExpoRequireContext = Parameters<typeof ExpoRoot>[0]['context'];

export function App() {
  const ctx = (
    require as unknown as { context: (dir: string) => ExpoRequireContext }
  ).context('.');
  return <ExpoRoot context={ctx} />;
}

export default App;
