import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  variant?: 'default' | 'error';
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  variant = 'default',
}) => (
  <div className="card-surface px-6 py-12 flex flex-col items-center justify-center text-center">
    <div
      className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 border ${
        variant === 'error'
          ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400'
          : 'yellow-icon-badge'
      }`}
    >
      <Icon className="w-5 h-5" />
    </div>
    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
    <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mt-1.5 leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-5 flex items-center gap-2.5">{action}</div>}
  </div>
);
