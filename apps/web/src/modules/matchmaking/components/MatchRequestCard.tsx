'use client';

import { Card, Typography, Badge, Button } from '@/design-system';
import type { MatchRequest } from '../types';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matchmakingApi } from '../api/matchmaking.api';
import { invalidateQueries } from '@/shared/cache/invalidation';
import { useRouter } from 'next/navigation';

interface MatchRequestCardProps {
  request: MatchRequest;
  currentUserId: string;
  userTeamIds: string[];
}

export function MatchRequestCard({ request, currentUserId, userTeamIds }: MatchRequestCardProps) {
  const t = useTranslations('matchmaking');
  const queryClient = useQueryClient();
  const router = useRouter();

  const isTargetTeam = userTeamIds.includes(request.targetTeamId);
  const canRespond = isTargetTeam && request.status === 'PENDING';

  const respondMutation = useMutation({
    mutationFn: (accept: boolean) =>
      matchmakingApi.respondToRequest(request.id, { accept }),
    onSuccess: (data) => {
      invalidateQueries.matchRequests(queryClient);
      invalidateQueries.myTeams(queryClient);
      invalidateQueries.availableTeams(queryClient);
      
      // If accepted, redirect to chat
      if (data.status === 'ACCEPTED') {
        router.push(`/chat/${request.id}`);
      }
    },
  });

  const handleAccept = () => {
    respondMutation.mutate(true);
  };

  const handleReject = () => {
    respondMutation.mutate(false);
  };

  const getStatusBadge = () => {
    switch (request.status) {
      case 'PENDING':
        return <Badge variant="default">{t('statusPending')}</Badge>;
      case 'ACCEPTED':
        return <Badge variant="available">{t('statusAccepted')}</Badge>;
      case 'REJECTED':
        return <Badge variant="default">{t('statusRejected')}</Badge>;
      case 'CANCELLED':
        return <Badge variant="default">{t('statusCancelled')}</Badge>;
      default:
        return null;
    }
  };

  const requestingTeam = request.requestingTeam;
  const targetTeam = request.targetTeam;

  return (
    <Card className="p-4">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <Typography variant="h4" className="mb-1">
              {isTargetTeam ? t('incomingChallenge') : t('outgoingChallenge')}
            </Typography>
            <Typography variant="caption" className="text-gray-600">
              {new Date(request.createdAt).toLocaleDateString('en-US', {
                timeZone: 'Asia/Kabul',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Typography>
          </div>
          {getStatusBadge()}
        </div>

        {/* Teams */}
        <div className="flex items-center gap-3">
          <div className="flex-1 text-center">
            <Typography variant="body" className="font-medium">
              {requestingTeam?.name || t('unknownTeam')}
            </Typography>
            {requestingTeam?.city && (
              <Typography variant="caption" className="text-gray-600">
                {requestingTeam.city.nameFa}
              </Typography>
            )}
          </div>

          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[#E8FF47]">
            <Typography variant="h3" className="text-[#0A2540]">
              VS
            </Typography>
          </div>

          <div className="flex-1 text-center">
            <Typography variant="body" className="font-medium">
              {targetTeam?.name || t('unknownTeam')}
            </Typography>
            {targetTeam?.city && (
              <Typography variant="caption" className="text-gray-600">
                {targetTeam.city.nameFa}
              </Typography>
            )}
          </div>
        </div>

        {/* Actions */}
        {canRespond && (
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={handleReject}
              loading={respondMutation.isPending}
            >
              {t('reject')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              onClick={handleAccept}
              loading={respondMutation.isPending}
            >
              {t('accept')}
            </Button>
          </div>
        )}

        {request.status === 'ACCEPTED' && (
          <Button
            variant="primary"
            size="sm"
            className="w-full"
            onClick={() => router.push(`/chat/${request.id}`)}
          >
            {t('openChat')}
          </Button>
        )}

        {respondMutation.isError && (
          <Typography variant="caption" className="text-red-600 text-center">
            {t('respondError')}
          </Typography>
        )}
      </div>
    </Card>
  );
}

// Made with Bob