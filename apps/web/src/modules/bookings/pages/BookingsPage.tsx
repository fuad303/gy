'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { bookingsApi } from '../api/bookings.api';
import { BookingCard } from '../components/BookingCard';
import { LoadingSpinner, Typography } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { QUERY_KEYS } from '@/shared/cache/invalidation';
import { useState } from 'react';

export function BookingsPage() {
  const t = useTranslations('bookings');
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('all');

  const { data: bookings = [], isLoading, error } = useQuery({
    queryKey: QUERY_KEYS.bookings.myBookings,
    queryFn: () => bookingsApi.getMyBookings(),
  });

  const filterBookings = () => {
    const now = new Date();
    
    if (filter === 'upcoming') {
      return bookings.filter(b => {
        if (!b.slot?.startUtc) return false;
        return new Date(b.slot.startUtc) > now && b.paymentStatus !== 'CANCELLED';
      });
    }
    
    if (filter === 'past') {
      return bookings.filter(b => {
        if (!b.slot?.startUtc) return false;
        return new Date(b.slot.startUtc) <= now || b.paymentStatus === 'CANCELLED';
      });
    }
    
    return bookings;
  };

  const filteredBookings = filterBookings();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Typography variant="h1" className="mb-2">
            {t('myBookings')}
          </Typography>
          <Typography variant="body" className="text-gray-600">
            {t('manageYourBookings')}
          </Typography>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-3">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === 'all'
                ? 'text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
            }`}
            style={filter === 'all' ? { backgroundColor: colors.primary } : undefined}
          >
            {t('allBookings')} ({bookings.length})
          </button>
          <button
            onClick={() => setFilter('upcoming')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === 'upcoming'
                ? 'text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
            }`}
            style={filter === 'upcoming' ? { backgroundColor: colors.primary } : undefined}
          >
            {t('upcoming')} (
            {
              bookings.filter(
                b =>
                  b.slot?.startUtc &&
                  new Date(b.slot.startUtc) > new Date() &&
                  b.paymentStatus !== 'CANCELLED',
              ).length
            }
            )
          </button>
          <button
            onClick={() => setFilter('past')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === 'past'
                ? 'text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
            }`}
            style={filter === 'past' ? { backgroundColor: colors.primary } : undefined}
          >
            {t('past')} (
            {
              bookings.filter(
                b =>
                  b.slot?.startUtc &&
                  (new Date(b.slot.startUtc) <= new Date() || b.paymentStatus === 'CANCELLED'),
              ).length
            }
            )
          </button>
        </div>
      </div>

      {/* Bookings List */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <Typography variant="body" className="text-red-600">
              {t('errorLoadingBookings')}
            </Typography>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <svg
              className="w-16 h-16 mx-auto mb-4 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
            <Typography variant="h3" className="mb-2">
              {t('noBookingsFound')}
            </Typography>
            <Typography variant="body" className="text-gray-600 mb-6">
              {t('startBookingNow')}
            </Typography>
            <a
              href="/clubs"
              className="inline-block px-6 py-3 font-bold rounded-lg hover:scale-105 transition-transform"
              style={{ backgroundColor: colors.accent, color: colors.primary }}
            >
              {t('browseClubs')}
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Made with Bob