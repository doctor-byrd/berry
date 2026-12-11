import { ComponentType } from 'react';
import { cssInterop } from 'nativewind';

export function styled<P extends object>(
  Component: ComponentType<P>,
  mapping: Record<string, unknown> = { className: 'style' },
): ComponentType<P> {
  cssInterop(Component, mapping as never);
  return Component;
}
