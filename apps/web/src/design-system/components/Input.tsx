'use client'
import { forwardRef, InputHTMLAttributes } from 'react'
import { cn } from '@/shared/utils/cn'
import { colors, radii, fontSizes } from '../tokens'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className={`text-sm font-medium text-[${colors.textPrimary}]`}>
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'w-full h-12 px-3.5 rounded-[4px] border font-[inherit] text-[15px] outline-none transition-colors',
            `border-[${colors.border}] bg-white text-[${colors.textPrimary}] placeholder:text-[${colors.textSubtle}]`,
            `focus:border-[${colors.primary}] focus:ring-1 focus:ring-[${colors.primary}]`,
            error && `border-[${colors.danger}] focus:border-[${colors.danger}] focus:ring-[${colors.danger}]`,
            className
          )}
          {...props}
        />
        {error && <span className={`text-xs text-[${colors.danger}]`}>{error}</span>}
      </div>
    )
  }
)
Input.displayName = 'Input'

export { Input }
