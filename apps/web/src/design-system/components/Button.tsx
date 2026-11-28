'use client'
import { forwardRef, ButtonHTMLAttributes } from 'react'
import { cn } from '@/shared/utils/cn'
import { colors, radii, transitions } from '../tokens'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline-lime' | 'outline-white'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

const base =
  'inline-flex items-center justify-center gap-2 font-semibold rounded-[4px] transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none'

const variants: Record<Variant, string> = {
  primary:
    `bg-[${colors.accent}] text-[${colors.primary}] hover:scale-[1.03] hover:shadow-[0_6px_20px_rgba(232,255,71,0.35)] active:scale-100`,
  secondary:
    `bg-[${colors.primary}] text-white hover:bg-[${colors.primaryLight}]`,
  ghost:
    `bg-transparent text-[${colors.primary}] hover:bg-[${colors.border}]`,
  danger:
    `bg-[${colors.danger}] text-white hover:bg-red-600`,
  'outline-lime':
    `bg-transparent border border-[${colors.accent}] text-[${colors.accent}] hover:bg-[rgba(232,255,71,0.08)]`,
  'outline-white':
    'bg-transparent border border-[rgba(255,255,255,0.35)] text-white hover:border-white',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-[50px] px-6 text-[15px]',
  lg: 'h-[52px] px-7 text-base',
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, className, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-[spin_0.7s_linear_infinite]" />
      )}
      {children}
    </button>
  )
)
Button.displayName = 'Button'

export { Button }
export type { ButtonProps }
