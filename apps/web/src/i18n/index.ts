/**
 * i18n constants — shared between server config and client components
 */

export const locales = ['en', 'fa', 'ps'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';

/** Cookie name used to persist the user's chosen locale */
export const LOCALE_COOKIE = 'NEXT_LOCALE';
