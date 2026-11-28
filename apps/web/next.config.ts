import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts') // reads locale from NEXT_LOCALE cookie

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ['@tanstack/react-query'],
  },
}

export default withNextIntl(nextConfig)
