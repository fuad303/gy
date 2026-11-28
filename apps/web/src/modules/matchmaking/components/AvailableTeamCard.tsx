'use client';

import { Card, Typography, Badge, Button } from '@/design-system';
import { colors } from '@/design-system/tokens';
import type { Team } from '@/modules/teams/types';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matchmakingApi } from '../api/matchmaking.api';
import { invalidateQueries } from '@/shared/cache/invalidation';

interface AvailableTeamCardProps {
  team: Team;
  myTeamId: string;
  onChallengeSent?: () => void;
}

export function AvailableTeamCard({ team, myTeamId, onChallengeSent }: AvailableTeamCardProps) {
  const t = useTranslations('matchmaking');
  const queryClient = useQueryClient();

  const sendChallengeMutation = useMutation({
    mutationFn: () =>
      matchmakingApi.sendRequest({
        requestingTeamId: myTeamId,
        targetTeamId: team.id,
      }),
    onSuccess: () => {
      invalidateQueries.matchRequests(queryClient);
      invalidateQueries.availableTeams(queryClient);
      onChallengeSent?.();
    },
  });

  const handleChallenge = () => {
    sendChallengeMutation.mutate();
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
        <div className="absolute top-2 right-2">
          <Badge variant="available">{t('available')}</Badge>
        </div>
      </div>

      {/* Team Info */}
      <div className="p-4 space-y-3">
        <Typography variant="h3" className="line-clamp-1">
          {team.name}
        </Typography>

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

        <Button
          variant="primary"
          size="sm"
          className="w-full"
          onClick={handleChallenge}
          loading={sendChallengeMutation.isPending}
        >
          {t('sendChallenge')}
        </Button>

        {sendChallengeMutation.isError && (
          <Typography variant="caption" className="text-red-600 text-center">
            {t('challengeError')}
          </Typography>
        )}
      </div>
    </Card>
  );
}

// Made with Bob