'use client'
import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '@/shared/utils/cn'
import { colors, fonts, fontSizes } from '../tokens'

type Variant = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'body' | 'caption' | 'overline'
type Weight = 'normal' | 'medium' | 'semibold' | 'bold'
type Align = 'left' | 'center' | 'right'

interface TypographyProps extends HTMLAttributes<HTMLElement> {
  variant?: Variant
  weight?: Weight
  align?: Align
  color?: keyof typeof colors | string
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'div'
}

const variantStyles: Record<Variant, string> = {
  h1: 'text-[84px] font-bold leading-[1.08] tracking-[-0.02em]',
  h2: 'text-[56px] font-bold leading-[1.08] tracking-[-0.02em]',
  h3: 'text-[48px] font-bold leading-tight',
  h4: 'text-[34px] font-semibold leading-tight',
  h5: 'text-[24px] font-semibold leading-snug',
  h6: 'text-[20px] font-semibold leading-snug',
  body: 'text-[15px] leading-relaxed',
  caption: 'text-[13px] leading-normal',
  overline: 'text-[12px] uppercase tracking-[0.15em] font-medium',
}

const variantElements: Record<Variant, 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span'> = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  body: 'p',
  caption: 'span',
  overline: 'span',
}

const weightStyles: Record<Weight, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
}

const alignStyles: Record<Align, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}

const Typography = forwardRef<HTMLElement, TypographyProps>(
  ({ variant = 'body', weight, align, color, as, className, style, children, ...props }, ref) => {
    const Component = as || variantElements[variant]
    
    const getColorValue = (): string | undefined => {
      if (!color) return undefined
      if (color in colors) {
        const colorValue = colors[color as keyof typeof colors]
        return typeof colorValue === 'string' ? colorValue : undefined
      }
      return color
    }

    const colorStyle = getColorValue() ? { color: getColorValue() } : undefined

    return (
      <Component
        ref={ref as any}
        className={cn(
          variantStyles[variant],
          weight && weightStyles[weight],
          align && alignStyles[align],
          className
        )}
        style={{ ...colorStyle, ...style }}
        {...props}
      >
        {children}
      </Component>
    )
  }
)
Typography.displayName = 'Typography'

export { Typography }
export type { TypographyProps }

// Made with Bob
