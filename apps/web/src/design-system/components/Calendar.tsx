'use client'
import { useState, HTMLAttributes } from 'react'
import { toZonedTime, fromZonedTime, format } from 'date-fns-tz'
import { cn } from '@/shared/utils/cn'
import { colors } from '../tokens'

const KABUL_TZ = 'Asia/Kabul'

interface CalendarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  selectedDate?: Date
  onSelect?: (date: Date) => void
  minDate?: Date
  maxDate?: Date
  disabledDates?: Date[]
}

const Calendar = ({
  selectedDate,
  onSelect,
  minDate,
  maxDate,
  disabledDates = [],
  className,
  ...props
}: CalendarProps) => {
  const [currentMonth, setCurrentMonth] = useState(selectedDate || new Date())

  const getDaysInMonth = (date: Date) => {
    // Use format() from date-fns-tz — timezone-aware, safe in SSR
    const zonedDate = toZonedTime(date, KABUL_TZ)
    const year = parseInt(format(zonedDate, 'yyyy', { timeZone: KABUL_TZ }))
    const month = parseInt(format(zonedDate, 'M', { timeZone: KABUL_TZ })) - 1 // 0-indexed
    
    // Create first day of month in Kabul timezone
    const firstDayStr = `${year}-${String(month + 1).padStart(2, '0')}-01T00:00:00`
    const firstDay = fromZonedTime(firstDayStr, KABUL_TZ)
    
    // Create first day of next month, then subtract to get last day of current month
    const nextMonth = month === 11 ? 1 : month + 2
    const nextYear = month === 11 ? year + 1 : year
    const nextMonthStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00`
    const nextMonthFirstDay = fromZonedTime(nextMonthStr, KABUL_TZ)
    const lastDay = new Date(nextMonthFirstDay.getTime() - 24 * 60 * 60 * 1000)
    
    // Get days in month using format() on the last day
    const daysInMonth = parseInt(format(toZonedTime(lastDay, KABUL_TZ), 'd', { timeZone: KABUL_TZ }))
    // Get starting day of week using format() on first day (0 = Sunday)
    const startingDayOfWeek = parseInt(format(toZonedTime(firstDay, KABUL_TZ), 'i', { timeZone: KABUL_TZ })) % 7

    return { daysInMonth, startingDayOfWeek, year, month }
  }

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentMonth)

  const isDateDisabled = (date: Date) => {
    if (minDate && date < minDate) return true
    if (maxDate && date > maxDate) return true
    
    // Compare using format() strings instead of raw getDate()/getMonth()
    const dateStr = format(toZonedTime(date, KABUL_TZ), 'yyyy-MM-dd', { timeZone: KABUL_TZ })
    return disabledDates.some((d) => {
      const dStr = format(toZonedTime(d, KABUL_TZ), 'yyyy-MM-dd', { timeZone: KABUL_TZ })
      return dateStr === dStr
    })
  }

  const isDateSelected = (date: Date) => {
    if (!selectedDate) return false
    
    // Compare using format() strings instead of raw getDate()/getMonth()
    const dateStr = format(toZonedTime(date, KABUL_TZ), 'yyyy-MM-dd', { timeZone: KABUL_TZ })
    const selectedStr = format(toZonedTime(selectedDate, KABUL_TZ), 'yyyy-MM-dd', { timeZone: KABUL_TZ })
    
    return dateStr === selectedStr
  }

  const handleDateClick = (day: number) => {
    // Create date in Kabul timezone
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00`
    const date = fromZonedTime(dateStr, KABUL_TZ)
    
    if (!isDateDisabled(date) && onSelect) {
      onSelect(date)
    }
  }

  const goToPreviousMonth = () => {
    // Explicit month arithmetic to avoid "month 0" bug
    const prevYear = month === 0 ? year - 1 : year
    const prevMonth = month === 0 ? 12 : month // 1-indexed for string formatting
    const prevMonthStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01T00:00:00`
    setCurrentMonth(fromZonedTime(prevMonthStr, KABUL_TZ))
  }

  const goToNextMonth = () => {
    const nextMonthStr = `${year}-${String(month + 2).padStart(2, '0')}-01T00:00:00`
    setCurrentMonth(fromZonedTime(nextMonthStr, KABUL_TZ))
  }

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ]

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div className={cn('bg-white border border-[#E5E7EB] rounded-[4px] p-4', className)} {...props}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={goToPreviousMonth}
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#F4F4F0] transition-colors"
          aria-label="Previous month"
        >
          ←
        </button>
        <div className="font-semibold text-[15px]">
          {monthNames[month]} {year}
        </div>
        <button
          type="button"
          onClick={goToNextMonth}
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#F4F4F0] transition-colors"
          aria-label="Next month"
        >
          →
        </button>
      </div>

      {/* Day names */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {dayNames.map((day) => (
          <div key={day} className="text-center text-xs text-[#6B7280] font-medium py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Empty cells for days before month starts */}
        {Array.from({ length: startingDayOfWeek }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}

        {/* Days of the month */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00`
          const date = fromZonedTime(dateStr, KABUL_TZ)
          const disabled = isDateDisabled(date)
          const selected = isDateSelected(date)

          return (
            <button
              key={day}
              type="button"
              onClick={() => handleDateClick(day)}
              disabled={disabled}
              className={cn(
                'w-9 h-9 flex items-center justify-center rounded text-sm transition-colors',
                selected && 'bg-[#E8FF47] text-[#0D1B2A] font-semibold',
                !selected && !disabled && 'hover:bg-[#F4F4F0]',
                disabled && 'text-[#9CA3AF] cursor-not-allowed opacity-50'
              )}
            >
              {day}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export { Calendar }
export type { CalendarProps }

// Made with Bob
