import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  asChild?: boolean;
}

const buttonClassName = (
  variant: ButtonProps['variant'],
  size: ButtonProps['size'],
  className?: string
) =>
  cn(
    'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50',
    {
      'bg-[var(--accent)] text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]':
        variant === 'default',
      'bg-[var(--danger)] text-white hover:brightness-110': variant === 'destructive',
      'border border-[var(--border)] bg-[var(--card-bg)] text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]':
        variant === 'outline',
      'bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-105': variant === 'secondary',
      'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]':
        variant === 'ghost',
      'text-[var(--accent)] underline-offset-4 hover:underline': variant === 'link',
      'h-10 px-4 py-2': size === 'default',
      'h-9 px-3': size === 'sm',
      'h-11 px-6': size === 'lg',
      'h-10 w-10': size === 'icon',
    },
    className
  );

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', asChild, children, ...props }, ref) => {
    const classes = buttonClassName(variant, size, className);
    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children as React.ReactElement<{ className?: string }>, {
        className: cn(classes, (children as React.ReactElement<{ className?: string }>).props.className),
      });
    }
    return (
      <button className={classes} ref={ref} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button };
