import * as React from 'react';

declare module 'nativewind' {
  export function styled<T extends React.ElementType>(
    component: T,
    config?: Record<string, any>
  ): T extends React.ForwardRefExoticComponent<infer P>
    ? React.ForwardRefExoticComponent<
        P & {
          height?: number | string;
          width?: number | string;
        }
      >
    : T;
}
