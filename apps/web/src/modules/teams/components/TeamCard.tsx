'use client';

import { Card, Typography, Badge, Button } from '@/design-system';
import { colors } from '@/design-system/tokens';
import type { Team } from '../types';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { teamsApi } from '../api/teams.api';
import { QUERY_KEYS, invalidateQueries } from '@/shared/cache/invalidation';

interface TeamCardProps {
  team: Team;
  showAvailabilityToggle?: boolean;
}

export function TeamCard({ team, showAvailabilityToggle = false }: TeamCardProps) {
  const t = useTranslations('teams');
  const router = useRouter();
  const queryClient = useQueryClient();

  const toggleAvailabilityMutation = useMutation({
    mutationFn: (availability: 'AVAILABLE' | 'UNAVAILABLE') =>
      teamsApi.setAvailability(team.id, { availability }),
    onSuccess: () => {
      invalidateQueries.myTeams(queryClient);
      invalidateQueries.availableTeams(queryClient);
    },
  });

  const handleToggleAvailability = () => {
    const newAvailability = team.availability === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    toggleAvailabilityMutation.mutate(newAvailability);
  };

  const handleViewDetails = () => {
    router.push(`/teams/${team.id}`);
  };

  const primaryImage = team.images[0] || '/placeholder-team.jpg';
  const memberCount = team._count?.members || team.members?.length || 0;

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      {/* Team Image */}
      <div
        className="relative h-48 w-full bg-gradient-to-br"
        style={{
          backgroundImage: `linear-gradient(to bottom right, ${colors.primary}, ${colors.primaryLight})`
        }}
      >
        {team.images.length > 0 ? (
          <img
            src={primaryImage}
            alt={team.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.src = '/placeholder-team.jpg';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg className="w-16 h-16 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </div>
        )}
        {team.images.length > 1 && (
          <div className="absolute bottom-2 right-2 bg-black/60 text-white px-2 py-1 rounded text-xs">
            +{team.images.length - 1} {t('morePhotos')}
          </div>
        )}
      </div>

      {/* Team Info */}
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <Typography variant="h3" className="flex-1 line-clamp-1">
            {team.name}
          </Typography>
          {team.availability === 'AVAILABLE' ? (
            <Badge variant="available">{t('available')}</Badge>
          ) : (
            <Badge variant="default">{t('unavailable')}</Badge>
          )}
        </div>

        <div className="flex items-center gap-4 text-sm text-gray-600">
          <div className="flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
            <span>
              {memberCount} {t('members')}
            </span>
          </div>

          {team.city && (
            <div className="flex items-center gap-1">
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
              <span>{team.city.nameFa}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="primary" size="sm" className="flex-1" onClick={handleViewDetails}>
            {t('viewDetails')}
          </Button>

          {showAvailabilityToggle && (
            <Button
              variant={team.availability === 'AVAILABLE' ? 'secondary' : 'primary'}
              size="sm"
              className="flex-1"
              onClick={handleToggleAvailability}
              loading={toggleAvailabilityMutation.isPending}
            >
              {team.availability === 'AVAILABLE' ? t('setUnavailable') : t('setAvailable')}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

// Made with Bob