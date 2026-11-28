'use client'
import { HTMLAttributes } from 'react'
import { cn } from '@/shared/utils/cn'
import { colors } from '../tokens'

type Status = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
type Size = 'sm' | 'md' | 'lg'

interface StatusIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  status: Status
  size?: Size
  label?: string
  showDot?: boolean
}

const statusStyles: Record<Status, { bg: string; text: string; dot: string }> = {
  success: {
    bg: 'bg-[rgba(34,197,94,0.16)]',
    text: 'text-[#22C55E]',
    dot: 'bg-[#22C55E]',
  },
  warning: {
    bg: 'bg-[rgba(245,158,11,0.16)]',
    text: 'text-[#F59E0B]',
    dot: 'bg-[#F59E0B]',
  },
  danger: {
    bg: 'bg-[rgba(239,68,68,0.16)]',
    text: 'text-[#EF4444]',
    dot: 'bg-[#EF4444]',
  },
  info: {
    bg: 'bg-[rgba(13,27,42,0.08)]',
    text: 'text-[#0D1B2A]',
    dot: 'bg-[#0D1B2A]',
  },
  neutral: {
    bg: 'bg-[#F4F4F0]',
    text: 'text-[#6B7280]',
    dot: 'bg-[#6B7280]',
  },
}

const sizeStyles: Record<Size, { container: string; dot: string; text: string }> = {
  sm: {
    container: 'h-6 px-2 gap-1.5',
    dot: 'w-1.5 h-1.5',
    text: 'text-xs',
  },
  md: {
    container: 'h-7 px-2.5 gap-2',
    dot: 'w-2 h-2',
    text: 'text-sm',
  },
  lg: {
    container: 'h-8 px-3 gap-2',
    dot: 'w-2.5 h-2.5',
    text: 'text-base',
  },
}

const StatusIndicator = ({
  status,
  size = 'md',
  label,
  showDot = true,
  className,
  ...props
}: StatusIndicatorProps) => {
  const styles = statusStyles[status]
  const sizes = sizeStyles[size]

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full font-medium',
        styles.bg,
        styles.text,
        sizes.container,
        sizes.text,
        className
      )}
      {...props}
    >
      {showDot && <span className={cn('rounded-full', styles.dot, sizes.dot)} />}
      {label && <span>{label}</span>}
    </div>
  )
}

export { StatusIndicator }
export type { StatusIndicatorProps, Status }

// Made with Bob
