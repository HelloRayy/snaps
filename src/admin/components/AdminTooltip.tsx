import type { ReactNode } from 'react';
import { Tooltip } from './uistacks';

interface AdminTooltipProps {
  content: ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  variant?: string;
  children: ReactNode;
}

export function AdminTooltip({ content, placement = 'top', children }: AdminTooltipProps) {
  return (
    <Tooltip content={content} placement={placement}>
      <span className="inline-flex">{children}</span>
    </Tooltip>
  );
}
