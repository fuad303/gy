'use client';

import { useTranslations } from 'next-intl';
import { Button, Card, Typography, Badge } from '@/design-system';
import type { Booking } from '../types';

interface DashboardBookingCardProps {
  booking: Booking;
  onConfirmPayment: (bookingId: string) => void;
  onCancel: (bookingId: string) => void;
  isConfirming?: boolean;
  isCancelling?: boolean;
}

export function DashboardBookingCard({
  booking,
  onConfirmPayment,
  onCancel,
  isConfirming = false,
  isCancelling = false,
}: DashboardBookingCardProps) {
  const t = useTranslations('dashboard');

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      timeZone: 'Asia/Kabul',
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kabul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getStatusBadge = () => {
    if (booking.cancelledAt) {
      return <Badge variant="cancelled">{t('cancelled')}</Badge>;
    }
    if (booking.paymentStatus === 'PENDING' && booking.paymentMethod === 'IN_PERSON') {
      return <Badge variant="pending">{t('awaitingPayment')}</Badge>;
    }
    if (booking.paymentStatus === 'PAID') {
      return <Badge variant="available">{t('confirmed')}</Badge>;
    }
    return <Badge variant="default">{booking.paymentStatus}</Badge>;
  };

  const canConfirmPayment =
    booking.paymentMethod === 'IN_PERSON' &&
    booking.paymentStatus === 'PENDING' &&
    !booking.cancelledAt;

  const canCancel = !booking.cancelledAt;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <Typography variant="h4" className="mb-1">
            {booking.player?.fullName || t('unknownPlayer')}
          </Typography>
          <Typography variant="caption" className="text-gray-600">
            {booking.player?.email}
          </Typography>
        </div>
        {getStatusBadge()}
      </div>

      <div className="space-y-2 mb-4">
        {booking.slot && (
          <>
            <div className="flex items-center gap-2 text-sm">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <span>{formatDate(booking.slot.startUtc)}</span>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>
                {formatTime(booking.slot.startUtc)} - {formatTime(booking.slot.endUtc)}
              </span>
            </div>
          </>
        )}

        <div className="flex items-center gap-2 text-sm">
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
          <span className="font-medium">
            {booking.totalAfn} AFN
          </span>
          <span className="text-gray-500">
            ({booking.paymentMethod === 'IN_PERSON' ? t('inPerson') : t('online')})
          </span>
        </div>
      </div>

      {(canConfirmPayment || canCancel) && (
        <div className="flex gap-2">
          {canConfirmPayment && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onConfirmPayment(booking.id)}
              disabled={isConfirming}
              className="flex-1"
            >
              {isConfirming ? t('confirming') : t('confirmPayment')}
            </Button>
          )}
          {canCancel && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCancel(booking.id)}
              disabled={isCancelling}
            >
              {isCancelling ? t('cancelling') : t('cancel')}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

// Made with Bob