import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';
import { defaultLocale, locales, LOCALE_COOKIE, type Locale } from './index';

/**
 * next-intl server configuration — "i18n without routing" pattern.
 * No [locale] segment needed. Locale is read from a cookie set by
 * the LanguageSwitcher component on the client.
 */
export default getRequestConfig(async () => {
  // Read locale from cookie, fall back to default
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value as Locale | undefined;
  const locale: Locale =
    cookieLocale && locales.includes(cookieLocale) ? cookieLocale : defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
