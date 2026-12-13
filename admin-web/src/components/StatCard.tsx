import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  loading?: boolean;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  loading = false,
  onClick,
}) => {
  const Component: any = onClick ? 'button' : 'div';
  return (
    <Component
      onClick={onClick}
      className={`bg-white border border-[#DDE1E5] rounded-lg p-4 text-left transition-colors ${
        onClick ? 'hover:border-[#C9CFD6] cursor-pointer' : ''
      }`}
    >
      <div className="text-[13px] font-medium text-[#667085]">{title}</div>
      <div className="mt-2 text-2xl font-semibold text-[#18232B] tabular-nums tracking-tight">
        {loading ? '—' : value}
      </div>
      {subtitle && (
        <div className="mt-1 text-xs text-[#667085]">{subtitle}</div>
      )}
    </Component>
  );
};
