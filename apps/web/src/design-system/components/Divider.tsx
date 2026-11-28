'use client'
import { HTMLAttributes } from 'react'
import { cn } from '@/shared/utils/cn'
import { colors } from '../tokens'

type Orientation = 'horizontal' | 'vertical'

interface DividerProps extends HTMLAttributes<HTMLDivElement> {
  orientation?: Orientation
  color?: keyof typeof colors | string
}

const Divider = ({ orientation = 'horizontal', color, className, style, ...props }: DividerProps) => {
  const getColorValue = (): string | undefined => {
    if (!color) return undefined
    if (color in colors) {
      const colorValue = colors[color as keyof typeof colors]
      return typeof colorValue === 'string' ? colorValue : undefined
    }
    return color
  }

  const colorStyle = getColorValue() ? { backgroundColor: getColorValue() } : undefined

  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        'shrink-0',
        orientation === 'horizontal' ? 'h-px w-full' : 'w-px h-full',
        !color && 'bg-[#E5E7EB]',
        className
      )}
      style={{ ...colorStyle, ...style }}
      {...props}
    />
  )
}

export { Divider }
export type { DividerProps }

// Made with Bob
