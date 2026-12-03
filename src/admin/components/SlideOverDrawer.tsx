import React from 'react';
import { Drawer } from './uistacks';

interface SlideOverDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}

export function SlideOverDrawer({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-lg',
}: SlideOverDrawerProps) {
  return (
    <Drawer
      open={isOpen}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={footer}
      widthClass={width}
    >
      <div className="space-y-5">{children}</div>
    </Drawer>
  );
}
