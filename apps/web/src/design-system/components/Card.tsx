import { cn } from '@/shared/utils/cn'
import { HTMLAttributes } from 'react'
import { colors } from '../tokens'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'dark' | 'glass'
  hover?: boolean
}

const variants = {
  default: `bg-white border border-[${colors.border}]`,
  dark:    `bg-[${colors.overlay.darkCard}] border border-[${colors.overlay.darkCardBorder}]`,
  glass:   'glass',
}

export function Card({ variant = 'default', hover, className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[4px]',
        variants[variant],
        hover && 'club-card',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
