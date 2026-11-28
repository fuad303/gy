'use client';

import { Card, Typography, Badge, Button } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { formatAfghanTime, formatAfghanDate } from '@/shared/utils/afghan-time';
import type { Booking } from '../types';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bookingsApi } from '../api/bookings.api';
import { QUERY_KEYS, invalidateQueries } from '@/shared/cache/invalidation';
import { useConfirm } from '@/shared/hooks/useConfirm';

interface BookingCardProps {
  booking: Booking;
}

export function BookingCard({ booking }: BookingCardProps) {
  const t = useTranslations('bookings');
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();

  const cancelMutation = useMutation({
    mutationFn: () => bookingsApi.cancelBooking(booking.id),
    onSuccess: () => {
      invalidateQueries.myBookings(queryClient);
      invalidateQueries.clubSlots(queryClient, booking.slot?.clubId || '');
    },
  });

  const handleCancel = async () => {
    const confirmed = await confirm({
      title: t('cancelBookingTitle'),
      message: t('cancelBookingMessage'),
      confirmText: t('confirmCancel'),
      cancelText: t('keepBooking'),
    });

    if (confirmed) {
      cancelMutation.mutate();
    }
  };

  const getStatusBadge = () => {
    if (booking.paymentStatus === 'CANCELLED') {
      return <Badge variant="cancelled">{t('cancelled')}</Badge>;
    }
    if (booking.paymentStatus === 'PAID') {
      return <Badge variant="available">{t('confirmed')}</Badge>;
    }
    if (booking.paymentStatus === 'PENDING') {
      return <Badge variant="pending">{t('pending')}</Badge>;
    }
    return <Badge variant="default">{booking.paymentStatus}</Badge>;
  };

  // Only allow cancellation for PENDING or IN_PERSON bookings (not PAID)
  const canCancel =
    booking.paymentStatus !== 'CANCELLED' &&
    booking.paymentStatus !== 'REFUNDED' &&
    booking.paymentStatus !== 'PAID';

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <Typography variant="h3" className="mb-1">
            {booking.slot?.club?.name || t('unknownClub')}
          </Typography>
          <div className="flex items-center gap-2 text-gray-500 text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span>{booking.slot?.club?.location || t('unknownLocation')}</span>
          </div>
        </div>
        {getStatusBadge()}
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-3 text-sm">
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <span className="font-medium">{formatAfghanDate(booking.slot?.startUtc || '')}</span>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>
            {formatAfghanTime(booking.slot?.startUtc || '')} - {formatAfghanTime(booking.slot?.endUtc || '')}
          </span>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
          <span>
            {booking.paymentMethod === 'ONLINE' ? t('onlinePayment') : t('inPersonPayment')}
          </span>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-4 mb-4">
        <div className="flex justify-between items-center">
          <Typography variant="body" className="text-gray-600">
            {t('total')}
          </Typography>
          <Typography variant="h3" style={{ color: colors.primary }}>
            AFN {parseFloat(booking.totalAfn).toLocaleString()}
          </Typography>
        </div>
      </div>

      {canCancel && (
        <Button
          variant="danger"
          size="sm"
          className="w-full"
          onClick={handleCancel}
          loading={cancelMutation.isPending}
        >
          {t('cancelBooking')}
        </Button>
      )}
    </Card>
  );
}

// Made with Bob