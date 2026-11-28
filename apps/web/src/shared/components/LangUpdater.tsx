'use client';

import { useEffect } from 'react';
import { useLocale } from 'next-intl';

/**
 * Client component that updates document.documentElement.lang and dir
 * based on the current next-intl locale.
 * Keeps the root layout as a Server Component while still supporting RTL.
 */
export function LangUpdater() {
  const locale = useLocale();

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'fa' || locale === 'ps' ? 'rtl' : 'ltr';
  }, [locale]);

  return null;
}
