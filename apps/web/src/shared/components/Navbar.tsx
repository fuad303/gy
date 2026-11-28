'use client'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { LanguageSwitcher } from './LanguageSwitcher'

export function Navbar() {
  const t = useTranslations('nav')
  const brand = useTranslations('brand')

  const navLinkBase =
    'px-3 py-2 rounded-[3px] text-sm font-medium transition-colors'
  const navLinkActive = 'text-white bg-white/10'
  const navLinkDefault = 'text-white/70 hover:text-white hover:bg-white/08'

  const langBtnBase = 'px-3 py-1.5 text-sm font-medium rounded-[3px] transition-colors'
  const langBtnActive = 'bg-[#E8FF47] text-[#0D1B2A]'
  const langBtnDefault = 'text-white/70 hover:text-white'

  return (
    <nav
      style={{ background: 'rgba(13,27,42,0.92)', backdropFilter: 'blur(12px)' }}
      className="sticky top-0 z-50 h-[72px] flex items-center gap-8 px-12 border-b border-white/[0.08]"
    >
      {/* Logo */}
      <Link href="/" className="font-display text-2xl font-bold text-white tracking-tight flex items-center gap-2">
        <span className="w-2.5 h-2.5 bg-[#E8FF47] rotate-45 inline-block" />
        {brand('name')}
      </Link>

      {/* Nav links */}
      <div className="flex gap-1 ms-6">
        <Link href="/" className={`${navLinkBase} ${navLinkDefault}`}>{t('home')}</Link>
        <Link href="/clubs" className={`${navLinkBase} ${navLinkDefault}`}>{t('clubs')}</Link>
        <Link href="/bookings" className={`${navLinkBase} ${navLinkDefault}`}>{t('myBookings')}</Link>
        <Link href="/teams" className={`${navLinkBase} ${navLinkDefault}`}>{t('teams')}</Link>
      </div>

      {/* Right side */}
      <div className="ms-auto flex items-center gap-2.5">
        {/* Language switcher */}
        <LanguageSwitcher />

        <Link
          href="/auth/login"
          className="px-4 py-2 text-white/85 font-medium text-sm rounded-[4px] hover:bg-white/08 transition-colors"
        >
          {t('login')}
        </Link>
        <Link
          href="/auth/register"
          className="px-4 py-2 bg-[#E8FF47] text-[#0D1B2A] font-bold text-sm rounded-[4px] hover:scale-[1.03] transition-transform"
        >
          {t('register')}
        </Link>
      </div>
    </nav>
  )
}
