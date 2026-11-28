'use client';

import { Card, Typography, Badge, Button } from '@/design-system';
import type { Club } from '../types';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface ClubCardProps {
  club: Club;
}

export function ClubCard({ club }: ClubCardProps) {
  const router = useRouter();
  const t = useTranslations('clubs');

  const handleViewDetails = () => {
    router.push(`/clubs/${club.id}`);
  };

  const primaryImage = club.images[0] || '/placeholder-club.jpg';

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer" onClick={handleViewDetails}>
      {/* Club Image */}
      <div className="relative h-48 w-full bg-gray-200">
        <img
          src={primaryImage}
          alt={club.name}
          className="w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.src = '/placeholder-club.jpg';
          }}
        />
        {club.images.length > 1 && (
          <div className="absolute bottom-2 right-2 bg-black/60 text-white px-2 py-1 rounded text-xs">
            +{club.images.length - 1} {t('morePhotos')}
          </div>
        )}
      </div>

      {/* Club Info */}
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <Typography variant="h3" className="flex-1 line-clamp-1">
            {club.name}
          </Typography>
          <Badge variant="available">
            {t('approved')}
          </Badge>
        </div>

        <Typography variant="body" className="text-gray-600 line-clamp-2">
          {club.description}
        </Typography>

        <div className="flex items-center gap-2 text-gray-500">
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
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
          <Typography variant="caption" className="line-clamp-1">
            {club.location}
          </Typography>
        </div>

        <Button variant="primary" size="sm" className="w-full" onClick={handleViewDetails}>
          {t('viewDetails')}
        </Button>
      </div>
    </Card>
  );
}

// Made with Bob