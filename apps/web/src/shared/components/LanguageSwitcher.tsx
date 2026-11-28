'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { locales, type Locale, LOCALE_COOKIE } from '@/i18n';

/**
 * Language switcher — "i18n without routing" pattern.
 * Sets the NEXT_LOCALE cookie and does a hard reload so the server
 * re-reads the cookie and returns the new locale's messages.
 * No [locale] URL segments needed.
 */
export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const router = useRouter();

  const switchLanguage = (newLocale: Locale) => {
    if (newLocale === locale) return;

    // Set the cookie — max-age 1 year, SameSite=Lax
    document.cookie = `${LOCALE_COOKIE}=${newLocale}; max-age=31536000; path=/; SameSite=Lax`;

    // Refresh the current page so next-intl server config picks up the new cookie
    router.refresh();
  };

  const langBtnBase = 'px-3 py-1.5 text-sm font-medium rounded-[3px] transition-colors';
  const langBtnActive = 'bg-[#E8FF47] text-[#0D1B2A]';
  const langBtnDefault = 'text-white/70 hover:text-white';

  return (
    <div className="flex gap-0.5 bg-white/[0.07] p-[3px] rounded-[4px]">
      <button
        onClick={() => switchLanguage('en')}
        className={`${langBtnBase} ${locale === 'en' ? langBtnActive : langBtnDefault}`}
        aria-label="Switch to English"
      >
        EN
      </button>
      <button
        onClick={() => switchLanguage('fa')}
        className={`${langBtnBase} ${locale === 'fa' ? langBtnActive : langBtnDefault}`}
        aria-label="Switch to Dari"
      >
        دری
      </button>
      <button
        onClick={() => switchLanguage('ps')}
        className={`${langBtnBase} ${locale === 'ps' ? langBtnActive : langBtnDefault}`}
        aria-label="Switch to Pashto"
      >
        پښتو
      </button>
    </div>
  );
}
