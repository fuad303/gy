import { cn } from '@/shared/utils/cn'

interface AvatarProps {
  initials: string
  size?: 'sm' | 'md' | 'lg'
  color?: string
  className?: string
}

const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg' }

export function Avatar({ initials, size = 'md', color = '#0D1B2A', className }: AvatarProps) {
  return (
    <span
      style={{ background: color }}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-bold text-white flex-shrink-0',
        sizes[size],
        className
      )}
    >
      {initials}
    </span>
  )
}
