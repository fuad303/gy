import { ReactNode, ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700',
  danger: 'bg-red-600 text-white hover:bg-red-500',
  secondary: 'bg-slate-200 text-slate-800 hover:bg-slate-300',
  success: 'bg-emerald-600 text-white hover:bg-emerald-500',
};

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`px-3 py-1.5 rounded text-sm font-medium disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white border border-slate-200 rounded-lg p-4 ${className}`}>
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'green' | 'red' | 'amber' | 'blue' }) {
  const tones = {
    gray: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-100 text-emerald-700',
    red: 'bg-red-100 text-red-700',
    amber: 'bg-amber-100 text-amber-700',
    blue: 'bg-sky-100 text-sky-700',
  };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function statusTone(status: string): 'gray' | 'green' | 'red' | 'amber' | 'blue' {
  switch (status) {
    case 'APPROVED': case 'ACTIVE': case 'PAID': case 'ACCEPTED': case 'SETTLED':
      return 'green';
    case 'PENDING': case 'PENDING_APPROVAL': case 'LOCKED':
      return 'amber';
    case 'REJECTED': case 'BLOCKED': case 'CANCELLED': case 'REFUNDED':
      return 'red';
    default:
      return status === 'AVAILABLE' ? 'blue' : 'gray';
  }
}
