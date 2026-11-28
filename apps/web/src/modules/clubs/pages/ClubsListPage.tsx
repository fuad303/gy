'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { clubsApi } from '../api/clubs.api';
import { citiesApi, type City } from '@/shared/api/cities.api';
import { ClubCard } from '../components/ClubCard';
import { Input, LoadingSpinner, Typography } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { QUERY_KEYS } from '@/shared/cache/invalidation';

export function ClubsListPage() {
  const t = useTranslations('clubs');
  const [search, setSearch] = useState('');
  const [selectedCityId, setSelectedCityId] = useState<string>('');

  // Fetch cities for filter
  const { data: cities = [] } = useQuery({
    queryKey: QUERY_KEYS.cities.list(),
    queryFn: () => citiesApi.getActiveCities(),
  });

  // Fetch clubs with filters
  const { data: clubs = [], isLoading, error } = useQuery({
    queryKey: QUERY_KEYS.clubs.list(search, selectedCityId),
    queryFn: () => clubsApi.getApprovedClubs(search, selectedCityId),
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Typography variant="h1" className="mb-2">
            {t('browseClubs')}
          </Typography>
          <Typography variant="body" className="text-gray-600">
            {t('findPerfectVenue')}
          </Typography>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white rounded-lg shadow-sm p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Search Input */}
            <Input
              type="text"
              placeholder={t('searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full"
            />

            {/* City Filter */}
            <select
              value={selectedCityId}
              onChange={(e) => setSelectedCityId(e.target.value)}
              className="w-full h-[50px] px-4 border border-gray-300 rounded-[4px] bg-white text-gray-900 focus:outline-none focus:ring-2 focus:border-transparent"
              style={{
                '--tw-ring-color': colors.accent
              } as React.CSSProperties}
            >
              <option value="">{t('allCities')}</option>
              {cities.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.nameFa}
                </option>
              ))}
            </select>
          </div>

          {/* Results Count */}
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>
              {t('clubsFound', { count: clubs.length })}
            </span>
            {(search || selectedCityId) && (
              <button
                onClick={() => {
                  setSearch('');
                  setSelectedCityId('');
                }}
                className="hover:underline"
                style={{ color: colors.primary }}
              >
                {t('clearFilters')}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clubs Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <Typography variant="body" className="text-red-600">
              {t('errorLoadingClubs')}
            </Typography>
          </div>
        ) : clubs.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Typography variant="h3" className="mb-2">
              {t('noClubsFound')}
            </Typography>
            <Typography variant="body" className="text-gray-600">
              {t('tryDifferentFilters')}
            </Typography>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {clubs.map((club) => (
              <ClubCard key={club.id} club={club} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Made with Bob