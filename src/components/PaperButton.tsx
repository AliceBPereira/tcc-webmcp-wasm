import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

type PaperButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary';
};

export function PaperButton({
  children,
  className,
  type = 'button',
  variant = 'primary',
  ...props
}: PaperButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'paper-button min-h-11 min-w-44 px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em]',
        variant === 'secondary' && 'paper-button--secondary',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
