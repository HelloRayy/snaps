import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends ComponentProps<'div'> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  variant?: 'surface' | 'subtle' | 'raised';
}

const PAD_MAP = {
  none: '',
  sm: 'p-3.5',
  md: 'p-5',
  lg: 'p-6',
} as const;

const BG_MAP = {
  surface: 'bg-surface',
  subtle: 'bg-subtle',
  raised: 'bg-raised',
} as const;

export function Card({
  padding = 'md',
  variant = 'surface',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[var(--r-card,20px)] shadow-[var(--shadow-card)] text-fg transition-colors',
        BG_MAP[variant],
        PAD_MAP[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps extends Omit<ComponentProps<'div'>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export function CardHeader({ title, description, action, className, ...props }: CardHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4 mb-4', className)} {...props}>
      <div className="min-w-0">
        <h3 className="text-[15px] font-medium leading-6 tracking-[-0.01em] text-fg truncate">
          {title}
        </h3>
        {description && (
          <p className="mt-0.5 text-[13px] leading-5 text-fg-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
