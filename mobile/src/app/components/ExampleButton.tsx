import React from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';

export interface ExampleButtonProps extends Omit<PressableProps, 'children'> {
  label?: string;
  className?: string;
  textClassName?: string;
}

export function ExampleButton({
  label = 'Click Me',
  className = '',
  textClassName = '',
  ...props
}: ExampleButtonProps) {
  return (
    <Pressable
      className={`bg-[#61dafb] px-5 py-2.5 rounded-[5px] items-center justify-center active:opacity-80 ${className}`}
      {...props}
    >
      <Text className={`text-base text-black font-medium ${textClassName}`}>
        {label}
      </Text>
    </Pressable>
  );
}
