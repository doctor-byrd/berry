import * as React from 'react';

declare module 'nativewind' {
  export function styled<T extends React.ElementType>(
    component: T,
    config?: Record<string, any>
  ): T;
}
