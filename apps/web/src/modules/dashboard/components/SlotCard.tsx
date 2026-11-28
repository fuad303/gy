'use client';

import { useTranslations } from 'next-intl';
import { Button, Card, Typography, Badge } from '@/design-system';
import { formatAfghanTime, formatAfghanDate } from '@/shared/utils/afghan-time';
import type { Slot } from '../types';

interface SlotCardProps {
  slot: Slot;
  onDeactivate: (slotId: string) => void;
  isDeactivating?: boolean;
}

export function SlotCard({ slot, onDeactivate, isDeactivating = false }: SlotCardProps) {
  const t = useTranslations('dashboard');

  const getStatusBadge = () => {
    switch (slot.status) {
      case 'AVAILABLE':
        return <Badge variant="available">{t('available')}</Badge>;
      case 'BOOKED':
        return <Badge variant="booked">{t('booked')}</Badge>;
      case 'LOCKED':
        return <Badge variant="pending">{t('locked')}</Badge>;
      case 'INACTIVE':
        return <Badge variant="cancelled">{t('inactive')}</Badge>;
      default:
        return <Badge variant="default">{slot.status}</Badge>;
    }
  };

  const canDeactivate = slot.status === 'AVAILABLE';

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <Typography variant="h4" className="mb-1">
            {formatAfghanDate(slot.startUtc)}
          </Typography>
          <Typography variant="body" className="text-gray-600">
            {formatAfghanTime(slot.startUtc)} - {formatAfghanTime(slot.endUtc)}
          </Typography>
        </div>
        {getStatusBadge()}
      </div>

      <div className="flex items-center justify-between">
        <Typography variant="body" className="font-medium">
          {slot.priceAfn} AFN/hr
        </Typography>

        {canDeactivate && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onDeactivate(slot.id)}
            disabled={isDeactivating}
          >
            {isDeactivating ? t('deactivating') : t('deactivate')}
          </Button>
        )}
      </div>
    </Card>
  );
}

// Made with Bob