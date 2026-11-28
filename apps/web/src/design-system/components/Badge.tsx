import { cn } from '@/shared/utils/cn'
import { colors } from '../tokens'

type BadgeVariant = 'available' | 'booked' | 'pending' | 'blocked' | 'cancelled' | 'lime' | 'default'

interface BadgeProps {
  variant?: BadgeVariant
  pulse?: boolean
  className?: string
  children: React.ReactNode
}

const variants: Record<BadgeVariant, string> = {
  available: `bg-[${colors.successBg}] text-[${colors.successText}]`,
  booked:    `bg-[${colors.border}] text-[${colors.textMuted}]`,
  pending:   'bg-[rgba(245,158,11,0.15)] text-[#F59E0B]',
  blocked:   'bg-[rgba(239,68,68,0.12)] text-[#EF4444]',
  cancelled: `bg-[${colors.border}] text-[${colors.textMuted}] line-through`,
  lime:      `bg-[${colors.accent}] text-[${colors.primary}]`,
  default:   `bg-[${colors.surface}] text-[${colors.textMuted}]`,
}

const dots: Partial<Record<BadgeVariant, string>> = {
  available: `bg-[${colors.success}]`,
  pending:   `bg-[${colors.warning}]`,
  blocked:   `bg-[${colors.danger}]`,
}

export function Badge({ variant = 'default', pulse, className, children }: BadgeProps) {
  const dotColor = dots[variant]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-semibold',
        variants[variant],
        className
      )}
    >
      {dotColor && (
        <span
          className={cn('w-2 h-2 rounded-full', dotColor, pulse && 'animate-pulse-dot')}
        />
      )}
      {children}
    </span>
  )
}
