import React from 'react';

export interface ExampleButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
}

export function ExampleButton({
  label = 'Click Me',
  className = '',
  type = 'button',
  ...props
}: ExampleButtonProps) {
  return (
    <button
      type={type}
      className={`bg-[#61dafb] px-5 py-2.5 rounded-[5px] inline-flex items-center justify-center text-base text-black font-medium cursor-pointer active:opacity-80 ${className}`}
      {...props}
    >
      {label}
    </button>
  );
}
