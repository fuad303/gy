'use client'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { colors } from '@/design-system/tokens'

export function HeroBookingCard() {
  const t = useTranslations('hero')

  return (
    <div className="w-[330px] flex-shrink-0 self-end mb-16 opacity-0 animate-card-in">
      <div className="glass rounded-[6px] p-[22px]">
        <div className="flex justify-between items-start">
          <div>
            <div className="text-white font-semibold text-lg">Kabul Sports Complex</div>
            <div className="text-white/60 text-[13px] mt-1">Saturday, June 21</div>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-[4px]" style={{ backgroundColor: colors.successBg }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: colors.success }} />
            <span className="text-xs font-semibold" style={{ color: colors.successText }}>Available</span>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-end">
          <div>
            <div className="text-white/55 text-xs">Session time</div>
            <div className="text-white font-bold text-xl mt-0.5">08:00–09:00</div>
          </div>
          <div className="text-end">
            <div className="text-white/55 text-xs">AFN</div>
            <div className="font-display font-bold text-2xl" style={{ color: colors.accent }}>1,200</div>
          </div>
        </div>

        <Link
          href="/clubs"
          className="mt-4 w-full h-[46px] flex items-center justify-center font-bold text-[15px] rounded-[4px] hover:scale-[1.02] transition-transform"
          style={{ backgroundColor: colors.accent, color: colors.primary }}
        >
          Book Now
        </Link>
      </div>
    </div>
  )
}

// Made with Bob
