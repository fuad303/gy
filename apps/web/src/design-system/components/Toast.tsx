'use client'
import { cn } from '@/shared/utils/cn'

type ToastVariant = 'success' | 'error' | 'info'

interface ToastProps {
  variant?: ToastVariant
  message: string
  className?: string
}

const styles: Record<ToastVariant, { bar: string; icon: string }> = {
  success: { bar: 'bg-[#22C55E]', icon: '✓' },
  error:   { bar: 'bg-[#EF4444]', icon: '✕' },
  info:    { bar: 'bg-[#E8FF47]',  icon: 'i' },
}

export function Toast({ variant = 'info', message, className }: ToastProps) {
  const s = styles[variant]
  return (
    <div
      className={cn(
        'flex items-center gap-3 bg-[#0D1B2A] text-white px-4 py-3 rounded-[4px] shadow-xl animate-toast-in min-w-[280px]',
        className
      )}
    >
      <span
        className={cn('w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-[#0D1B2A] flex-shrink-0', s.bar)}
      >
        {s.icon}
      </span>
      <span className="text-sm font-medium">{message}</span>
    </div>
  )
}
