'use client'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { HeroBookingCard } from '@/shared/components/HeroBookingCard'
import { clubsApi } from '@/modules/clubs/api/clubs.api'
import { QUERY_KEYS } from '@/shared/cache/invalidation'
import { colors } from '@/design-system/tokens'

interface Club {
  id: string
  name: string
  location: string
  images: string[]
  pricePerHour: number
  status: string
}

export function LandingPage() {
  const locale = useLocale()
  const tBrand = useTranslations('brand')
  const tHero = useTranslations('hero')
  const tHow = useTranslations('howItWorks')
  const tClubs = useTranslations('clubs')
  const tNav = useTranslations('nav')

  // Fetch featured clubs from API
  const { data: clubs, isLoading: clubsLoading } = useQuery({
    queryKey: QUERY_KEYS.clubs.list(),
    queryFn: () => clubsApi.getApprovedClubs(),
  })

  // Fetch platform stats from API
  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: QUERY_KEYS.clubs.stats,
    queryFn: clubsApi.getStats,
  })

  // Take first 3 clubs for featured section
  const featuredClubs = clubs?.slice(0, 3) || []

  // Format stats for display
  const stats = statsData ? [
    { num: statsData.clubsCount.toString(), plus: '+', label: locale === 'en' ? 'Clubs' : locale === 'fa' ? 'باشگاه' : 'کلبونه' },
    { num: statsData.usersCount.toLocaleString(), plus: '+', label: locale === 'en' ? 'Players' : locale === 'fa' ? 'بازیکنان' : 'لوبغاړي' },
    { num: statsData.bookingsCount.toLocaleString(), plus: '+', label: locale === 'en' ? 'Sessions Booked' : locale === 'fa' ? 'رزروها' : 'بکنګونه' },
    { num: statsData.citiesCount.toString(), plus: '', label: locale === 'en' ? 'Cities' : locale === 'fa' ? 'شهر' : 'ښارونه' },
  ] : []

  return (
    <div>
      {/* ── HERO ── */}
      <section
        className="relative overflow-hidden flex items-center"
        style={{ minHeight: 'calc(100vh - 72px)', background: colors.primary }}
      >
        {/* Background glows */}
        <div
          className="absolute animate-glow"
          style={{
            top: '-12%', insetInlineEnd: '8%',
            width: 520, height: 520,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(232,255,71,0.16), transparent 62%)',
          }}
        />
        <div
          className="absolute animate-glow [animation-delay:2s]"
          style={{
            bottom: '-18%', insetInlineEnd: '34%',
            width: 620, height: 620,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(120,170,220,0.18), transparent 62%)',
          }}
        />
        <div
          className="absolute"
          style={{
            insetInlineEnd: '18%', top: '50%',
            width: 340, height: 340,
            marginTop: -170,
            border: `1px solid ${colors.overlay.glass}`,
            borderRadius: '50%',
          }}
        />
        {/* Gradient overlay */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(to right, ${colors.overlay.heroLeft} 8%, rgba(13,27,42,0.45) 55%, ${colors.overlay.heroRight} 100%)`,
          }}
        />
        {/* Video placeholder label */}
        <div
          className="absolute bottom-6 font-mono-dm text-[11px] tracking-[0.15em] text-white/35"
          style={{ insetInlineEnd: 32 }}
        >
          [ FUTSAL · SLOW-MO LOOP ]
        </div>

        {/* Content */}
        <div className="relative max-w-[1440px] mx-auto px-20 w-full flex items-center gap-10">
          <div className="flex-1 max-w-[680px]">
            {/* Badge */}
            <div
              className="inline-block text-xs font-bold tracking-[0.12em] px-3.5 py-1.5 rounded-[4px] opacity-0 animate-fade-up delay-50"
              style={{ backgroundColor: colors.accent, color: colors.primary }}
            >
              {tHero('badge')}
            </div>

            {/* Heading */}
            <h1
              className="font-display mt-6 text-white leading-[0.98] tracking-tight"
              style={{ letterSpacing: '-0.02em' }}
            >
              <span className="block text-[84px] opacity-0 animate-fade-up delay-150">
                {tHero('heading1')}
              </span>
              <span className="block text-[84px] relative w-max max-w-full opacity-0 animate-fade-up delay-230">
                {tHero('heading2').replace('.', '')}
                <span style={{ color: colors.accent }}>.</span>
                <span
                  className="absolute bottom-1.5 h-[7px] w-full animate-draw-line"
                  style={{ insetInlineStart: 0, transformOrigin: 'left', backgroundColor: colors.accent }}
                />
              </span>
              <span className="block text-[52px] text-white/60 mt-1.5 opacity-0 animate-fade-up delay-310">
                {tHero('heading3')}
              </span>
            </h1>

            {/* Subtext */}
            <p className="mt-6 text-white/72 text-lg leading-relaxed max-w-[480px] opacity-0 animate-fade-up delay-420">
              {tHero('subtext')}
            </p>

            {/* CTAs */}
            <div className="mt-8 flex gap-3.5 flex-wrap opacity-0 animate-fade-up delay-520">
              <Link
                href="/clubs"
                className="h-[52px] px-6 font-bold text-base rounded-[4px] flex items-center gap-2 hover:scale-[1.03] hover:shadow-[0_6px_20px_rgba(232,255,71,0.35)] transition-all"
                style={{ backgroundColor: colors.accent, color: colors.primary }}
              >
                {tHero('ctaPrimary')}
              </Link>
              <Link
                href="/auth/register?role=club_owner"
                className="h-[52px] px-6 bg-transparent border text-white font-semibold text-base rounded-[4px] flex items-center hover:border-white transition-colors"
                style={{ borderColor: 'rgba(255,255,255,0.35)' }}
              >
                {tHero('ctaSecondary')}
              </Link>
            </div>

            {/* Social proof */}
            <div className="mt-9 flex items-center gap-3.5 opacity-0 animate-fade-up delay-620">
              <div className="flex">
                {['A','R','N'].map((l, i) => (
                  <span
                    key={l}
                    className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-[13px]"
                    style={{
                      background: i === 0 ? colors.accent : i === 1 ? colors.primaryLight : colors.white,
                      color: i === 0 ? colors.primary : i === 1 ? colors.white : colors.primary,
                      border: `2px solid ${colors.primary}`,
                      marginInlineStart: i > 0 ? '-12px' : 0,
                      zIndex: 3 - i,
                    }}
                  >
                    {l}
                  </span>
                ))}
              </div>
              <span className="text-white/62 text-sm">{tHero('socialProof')}</span>
            </div>
          </div>

          {/* Floating booking card */}
          <HeroBookingCard />
        </div>

        {/* Scroll indicator */}
        <div
          className="absolute bottom-5 flex flex-col items-center gap-2"
          style={{ insetInlineStart: '50%', transform: 'translateX(-50%)' }}
        >
          <span className="font-mono-dm text-[10px] tracking-[0.25em] text-white/45">SCROLL</span>
          <div className="w-px h-8 bg-white/18 relative overflow-hidden">
            <span className="absolute top-0 left-0 w-px h-3.5 animate-scroll-dot" style={{ backgroundColor: colors.accent }} />
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-24 px-20" style={{ backgroundColor: colors.surface }}>
        <div className="max-w-[1440px] mx-auto">
          <div className="mb-14">
            <h2 className="font-display text-5xl font-bold tracking-tight lime-underline w-max">
              {tHow('heading')}
            </h2>
          </div>
          <div className="grid grid-cols-3 gap-6">
            {[
              { num: '1', icon: '⌕', t: tHow('step1Title'), b: tHow('step1Body') },
              { num: '2', icon: '▤', t: tHow('step2Title'), b: tHow('step2Body') },
              { num: '3', icon: '⚑', t: tHow('step3Title'), b: tHow('step3Body') },
            ].map((step) => (
              <div
                key={step.num}
                className="relative border rounded-[4px] p-8 overflow-hidden"
                style={{ backgroundColor: colors.white, borderColor: colors.border }}
              >
                <span
                  className="font-display absolute top-[-18px] text-[140px] font-bold leading-none"
                  style={{ insetInlineEnd: 8, color: 'rgba(232,255,71,0.5)' }}
                >
                  {step.num}
                </span>
                <div className="relative">
                  <div className="w-[46px] h-[46px] border-[1.5px] rounded-[4px] flex items-center justify-center text-xl" style={{ borderColor: colors.primary }}>
                    {step.icon}
                  </div>
                  <h3 className="text-2xl font-semibold mt-5">{step.t}</h3>
                  <p className="text-[15px] leading-relaxed mt-2.5" style={{ color: colors.textMuted }}>{step.b}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURED CLUBS ── */}
      <section className="py-24 px-20 border-t" style={{ backgroundColor: colors.white, borderColor: colors.border }}>
        <div className="max-w-[1440px] mx-auto">
          <div className="flex justify-between items-end mb-10">
            <h2 className="font-display text-5xl font-bold tracking-tight lime-underline w-max">
              {tClubs('featuredClubs')}
            </h2>
            <Link href="/clubs" className="font-semibold text-[15px] border-b-2 pb-0.5" style={{ borderColor: colors.accent }}>
              {tClubs('viewAll')}
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-6">
            {clubsLoading ? (
              // Loading skeleton
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="border rounded-[4px] overflow-hidden animate-pulse" style={{ backgroundColor: colors.white, borderColor: colors.border }}>
                  <div className="aspect-video bg-gray-200" />
                  <div className="p-[18px]">
                    <div className="h-6 bg-gray-200 rounded w-3/4 mb-2" />
                    <div className="h-4 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              ))
            ) : featuredClubs.length > 0 ? (
              featuredClubs.map((club) => (
                <Link
                  key={club.id}
                  href={`/clubs/${club.id}`}
                  className="text-start border rounded-[4px] overflow-hidden block club-card"
                  style={{ backgroundColor: colors.white, borderColor: colors.border }}
                >
                  <div
                    className="aspect-video relative overflow-hidden"
                    style={{ background: `linear-gradient(135deg,${colors.primaryLight},${colors.primary})` }}
                  >
                    {club.images[0] ? (
                      <img src={club.images[0]} alt={club.name} className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <div
                          className="absolute inset-0"
                          style={{ backgroundImage: 'repeating-linear-gradient(115deg, rgba(255,255,255,0.04) 0 14px, transparent 14px 28px)' }}
                        />
                        <span
                          className="absolute bottom-2.5 font-mono-dm text-white/40 text-[10px]"
                          style={{ insetInlineStart: 12 }}
                        >
                          [court photo]
                        </span>
                      </>
                    )}
                  </div>
                  <div className="p-[18px]">
                    <div className="font-semibold text-lg">{club.name}</div>
                    <div className="text-[13px] mt-1" style={{ color: colors.textMuted }}>⚲ {club.location}</div>
                    <div className="flex justify-between items-center mt-4">
                      <span className="font-display font-bold text-lg">
                        {tClubs('viewDetails')}
                      </span>
                      <span className="text-sm" style={{ color: colors.success }}>
                        {club.status === 'APPROVED' ? '✓' : ''}
                      </span>
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="col-span-3 text-center py-12 text-gray-500">
                {locale === 'en' ? 'No clubs available yet' : locale === 'fa' ? 'هنوز باشگاهی موجود نیست' : 'تر اوسه کلب شتون نلري'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── MATCHMAKING HIGHLIGHT ── */}
      <section className="py-24 px-20 relative overflow-hidden" style={{ backgroundColor: colors.primary }}>
        <div
          className="absolute"
          style={{
            top: '-10%', insetInlineStart: '-5%',
            width: 420, height: 420,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(232,255,71,0.10), transparent 60%)',
          }}
        />
        <div className="max-w-[1440px] mx-auto relative grid grid-cols-2 gap-16 items-center">
          <div>
            <h2
              className="font-display text-[56px] font-bold text-white leading-[1.05] lime-underline w-max"
              style={{ letterSpacing: '-0.02em' }}
            >
              {locale === 'en' ? "Can't find a rival?" : locale === 'fa' ? 'رقیب پیدا نمی‌کنی؟' : 'سیال نه موندئ؟'}
            </h2>
            <p className="text-white/70 text-lg leading-relaxed mt-6 max-w-[440px]">
              {locale === 'en'
                ? 'Build your squad, mark yourselves available, and challenge other teams.'
                : locale === 'fa'
                ? 'تیم خود را بساز، آماده اعلام کن و با تیم‌های دیگر رقابت کن.'
                : 'خپل ټیم جوړ کړئ، چمتو اعلان کړئ، او د نورو ټیمونو سره سیالي وکړئ.'}
            </p>
            <div className="mt-7 flex flex-col gap-3.5">
              {[
                locale === 'en' ? 'Create your team in minutes' : locale === 'fa' ? 'تیم خود را در چند دقیقه بساز' : 'خپل ټیم د دقیقو کې جوړ کړئ',
                locale === 'en' ? 'Mark available & get found'  : locale === 'fa' ? 'آماده اعلام کن و پیدا شو'      : 'چمتو اعلان کړئ او ومومل شئ',
                locale === 'en' ? 'Challenge, chat, play'       : locale === 'fa' ? 'رقابت کن، چت کن، بازی کن'      : 'سیالي وکړئ، چت وکړئ، لوبه وکړئ',
              ].map((b) => (
                <div key={b} className="flex items-center gap-3 text-white/88 text-base">
                  <span className="font-bold" style={{ color: colors.accent }}>✓</span>
                  {b}
                </div>
              ))}
            </div>
            <Link
              href="/teams"
              className="mt-8 inline-flex h-[52px] items-center px-7 font-bold text-base rounded-[4px] hover:scale-[1.03] transition-transform"
              style={{ backgroundColor: colors.accent, color: colors.primary }}
            >
              {locale === 'en' ? 'Start Your Team' : locale === 'fa' ? 'شروع تیم' : 'ټیم پیل کړئ'}
            </Link>
          </div>

          {/* VS card */}
          <div className="flex items-center justify-center">
            <div className="flex-1 border rounded-[4px] p-6 text-center" style={{ backgroundColor: colors.overlay.darkCard, borderColor: colors.overlay.darkCardBorder }}>
              <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center font-bold text-xl" style={{ backgroundColor: colors.accent, color: colors.primary }}>SK</div>
              <div className="text-white font-semibold mt-3">Shaheen FC</div>
              <div className="text-white/50 text-[13px] mt-0.5">7 members</div>
            </div>
            <div className="font-display z-10 w-16 h-16 -mx-3.5 border-2 rounded-full flex items-center justify-center font-bold text-xl" style={{ backgroundColor: colors.primary, borderColor: colors.accent, color: colors.accent }}>VS</div>
            <div className="flex-1 border rounded-[4px] p-6 text-center" style={{ backgroundColor: colors.overlay.darkCard, borderColor: colors.overlay.darkCardBorder }}>
              <div className="w-14 h-14 rounded-full text-white mx-auto flex items-center justify-center font-bold text-xl" style={{ backgroundColor: colors.primaryLight }}>DE</div>
              <div className="text-white font-semibold mt-3">De Maiwand</div>
              <div className="text-white/50 text-[13px] mt-0.5">6 members</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="py-20 px-20" style={{ backgroundColor: colors.surface }}>
        <div className="max-w-[1440px] mx-auto grid grid-cols-4 gap-6">
          {statsLoading ? (
            // Loading skeleton for stats
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="stat-lime animate-pulse">
                <div className="h-14 bg-gray-200 rounded w-24 mb-2" />
                <div className="h-4 bg-gray-200 rounded w-32" />
              </div>
            ))
          ) : stats.length > 0 ? (
            stats.map((s) => (
              <div key={s.label} className="stat-lime">
                <div className="font-display text-[56px] font-bold leading-none tracking-tight">
                  {s.num}<span style={{ color: colors.accentDim }}>{s.plus}</span>
                </div>
                <div className="text-[15px] mt-2" style={{ color: colors.textMuted }}>{s.label}</div>
              </div>
            ))
          ) : null}
        </div>
      </section>

      {/* ── FOR CLUB OWNERS ── */}
      <section className="py-24 px-20" style={{ backgroundColor: colors.primary }}>
        <div className="max-w-[1440px] mx-auto grid grid-cols-2 gap-16 items-center">
          <div>
            <span className="font-mono-dm text-xs tracking-[0.15em]" style={{ color: colors.accent }}>
              {locale === 'en' ? 'FOR CLUB OWNERS' : locale === 'fa' ? 'برای صاحبان باشگاه' : 'د کلب مالکانو لپاره'}
            </span>
            <h2
              className="font-display text-5xl font-bold text-white mt-3.5 leading-[1.08]"
              style={{ letterSpacing: '-0.02em' }}
            >
              {locale === 'en' ? 'Manage your bookings effortlessly' : locale === 'fa' ? 'رزروهای خود را راحت مدیریت کن' : 'خپل بکنګونه اسانه اداره کړئ'}
            </h2>
            <p className="text-white/70 text-[17px] leading-relaxed mt-5 max-w-[420px]">
              {locale === 'en'
                ? 'Activate slots, track bookings, and get paid — all from one dashboard.'
                : locale === 'fa'
                ? 'وقت‌ها را فعال کن، رزروها را پیگیری کن و پول دریافت کن — همه از یک داشبورد.'
                : 'وختونه فعال کړئ، بکنګونه تعقیب کړئ، او تادیه ترلاسه کړئ — ټول یو ډشبورډ کې.'}
            </p>
            <Link
              href="/auth/register?role=club_owner"
              className="mt-7 inline-flex h-[50px] items-center px-6 bg-transparent border font-semibold text-[15px] rounded-[4px] hover:bg-[rgba(232,255,71,0.08)] transition-colors"
              style={{ borderColor: colors.accent, color: colors.accent }}
            >
              {tHero('ctaSecondary')} →
            </Link>
          </div>

          {/* Mini slot grid mockup */}
          <div className="border rounded-[6px] p-5" style={{ backgroundColor: colors.overlay.darkCard, borderColor: colors.overlay.darkCardBorder }}>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: '08:00', bg: colors.white, border: colors.accent, text: colors.primary },
                { label: '09:00', bg: colors.primary, border: 'transparent', text: colors.white },
                { label: '10:00', bg: colors.white, border: colors.accent, text: colors.primary },
                { label: '11:00', bg: 'rgba(245,158,11,0.2)', border: 'transparent', text: colors.warning },
                { label: '12:00', bg: colors.white, border: colors.accent, text: colors.primary },
                { label: '13:00', bg: colors.primary, border: 'transparent', text: colors.white },
                { label: '14:00', bg: 'rgba(255,255,255,0.1)', border: 'rgba(255,255,255,0.2)', text: 'rgba(255,255,255,0.3)' },
                { label: '15:00', bg: colors.white, border: colors.accent, text: colors.primary },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-[3px] p-2.5 text-xs font-medium"
                  style={{
                    backgroundColor: cell.bg,
                    borderLeft: cell.border !== 'transparent' ? `4px solid ${cell.border}` : undefined,
                    border: cell.border === 'rgba(255,255,255,0.2)' ? `1px dashed ${cell.border}` : undefined,
                    color: cell.text,
                  }}
                >
                  {cell.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="pt-16 pb-9 px-20 border-t-2" style={{ backgroundColor: colors.primary, borderColor: colors.accent }}>
        <div className="max-w-[1440px] mx-auto">
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-10">
            <div>
              <div className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rotate-45 inline-block" style={{ backgroundColor: colors.accent }} />
                {tBrand('name')}
              </div>
              <p className="text-white/55 text-sm mt-3 max-w-[240px]">{tBrand('tagline')}</p>
            </div>
            {[
              { title: locale === 'en' ? 'Product' : locale === 'fa' ? 'محصول' : 'محصول', links: [tNav('clubs'), tNav('teams'), tNav('myBookings')] },
              { title: locale === 'en' ? 'For Clubs' : locale === 'fa' ? 'برای باشگاه' : 'کلبونو لپاره', links: [tHero('ctaSecondary'), locale === 'en' ? 'Dashboard' : 'داشبورد'] },
              { title: locale === 'en' ? 'Legal' : locale === 'fa' ? 'حقوقی' : 'قانوني', links: [locale === 'en' ? 'Terms' : 'شرایط', locale === 'en' ? 'Privacy' : 'حریم'] },
              { title: locale === 'en' ? 'Contact' : locale === 'fa' ? 'تماس' : 'اړیکه', links: ['hello@maidan.af', 'Kabul, AF'] },
            ].map((col) => (
              <div key={col.title}>
                <div className="text-white font-semibold text-sm mb-3.5">{col.title}</div>
                <div className="flex flex-col gap-2.5 text-white/55 text-sm">
                  {col.links.map((l) => <span key={l}>{l}</span>)}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center mt-12 pt-6 border-t border-white/10 text-white/45 text-[13px]">
            <span>© 2026 {tBrand('name')}.</span>
            <span className="flex gap-2.5 items-center">
              Available in
              <span className="text-white/70 cursor-pointer">English</span> |
              <span className="text-white/70 cursor-pointer">دری</span> |
              <span className="text-white/70 cursor-pointer">پښتو</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

// Made with Bob
