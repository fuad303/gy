'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { teamsApi } from '@/modules/teams/api/teams.api';
import { matchmakingApi } from '../api/matchmaking.api';
import { AvailableTeamCard } from '../components/AvailableTeamCard';
import { MatchRequestCard } from '../components/MatchRequestCard';
import { Button, LoadingSpinner, Typography, Modal } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { QUERY_KEYS } from '@/shared/cache/invalidation';
import { useAuth } from '@/shared/context/AuthContext';

export function MatchmakingPage() {
  const t = useTranslations('matchmaking');
  const { user } = useAuth();
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isTeamSelectorOpen, setIsTeamSelectorOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'find' | 'requests'>('find');

  // Fetch user's teams
  const { data: myTeams = [], isLoading: teamsLoading } = useQuery({
    queryKey: QUERY_KEYS.teams.myTeams,
    queryFn: () => teamsApi.getMyTeams(),
  });

  // Fetch available teams for matchmaking (excluding selected team)
  const { data: availableTeams = [], isLoading: availableLoading } = useQuery({
    queryKey: QUERY_KEYS.teams.available(selectedTeamId),
    queryFn: () => teamsApi.getAvailableTeams(selectedTeamId || undefined),
    enabled: !!selectedTeamId,
  });

  // Fetch match requests
  const { data: matchRequests = [], isLoading: requestsLoading } = useQuery({
    queryKey: QUERY_KEYS.matchmaking.requests(),
    queryFn: () => matchmakingApi.getMyRequests(),
  });

  const availableMyTeams = myTeams.filter((team) => team.availability === 'AVAILABLE');
  
  // Extract team IDs for the MatchRequestCard component
  const userTeamIds = myTeams.map((team) => team.id);

  // Backend already excludes the selected team, no need for client-side filtering
  const filteredAvailableTeams = availableTeams;

  const handleTeamSelect = (teamId: string) => {
    setSelectedTeamId(teamId);
    setIsTeamSelectorOpen(false);
  };

  const selectedTeam = myTeams.find((team) => team.id === selectedTeamId);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Typography variant="h1" className="mb-2">
            {t('pageTitle')}
          </Typography>
          <Typography variant="body" className="text-gray-600">
            {t('pageSubtitle')}
          </Typography>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-8">
            <button
              onClick={() => setActiveTab('find')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'find'
                  ? 'border-transparent text-gray-500 hover:text-gray-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
              style={activeTab === 'find' ? { borderColor: colors.accent, color: colors.primary } : undefined}
            >
              {t('findTeams')}
            </button>
            <button
              onClick={() => setActiveTab('requests')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'requests'
                  ? 'border-transparent text-gray-500 hover:text-gray-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
              style={activeTab === 'requests' ? { borderColor: colors.accent, color: colors.primary } : undefined}
            >
              {t('myRequests')}
              {matchRequests.filter((r) => r.status === 'PENDING').length > 0 && (
                <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                  {matchRequests.filter((r) => r.status === 'PENDING').length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'find' ? (
          <>
            {/* Team Selector */}
            {teamsLoading ? (
              <div className="flex items-center justify-center py-20">
                <LoadingSpinner size="lg" />
              </div>
            ) : availableMyTeams.length === 0 ? (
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
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <Typography variant="h3" className="mb-2">
                  {t('noAvailableTeams')}
                </Typography>
                <Typography variant="body" className="text-gray-600 mb-6">
                  {t('setTeamAvailable')}
                </Typography>
              </div>
            ) : !selectedTeamId ? (
              <div className="bg-white rounded-lg shadow-sm p-8 text-center">
                <Typography variant="h3" className="mb-4">
                  {t('selectYourTeam')}
                </Typography>
                <Button variant="primary" onClick={() => setIsTeamSelectorOpen(true)}>
                  {t('chooseTeam')}
                </Button>
              </div>
            ) : (
              <>
                {/* Selected Team Display */}
                <div className="bg-white rounded-lg shadow-sm p-4 mb-6 flex items-center justify-between">
                  <div>
                    <Typography variant="caption" className="text-gray-600 mb-1">
                      {t('challengingAs')}
                    </Typography>
                    <Typography variant="h4">{selectedTeam?.name}</Typography>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setIsTeamSelectorOpen(true)}>
                    {t('changeTeam')}
                  </Button>
                </div>

                {/* Available Teams Grid */}
                {availableLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <LoadingSpinner size="lg" />
                  </div>
                ) : filteredAvailableTeams.length === 0 ? (
                  <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                    <Typography variant="h3" className="mb-2">
                      {t('noOpponents')}
                    </Typography>
                    <Typography variant="body" className="text-gray-600">
                      {t('checkBackLater')}
                    </Typography>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredAvailableTeams.map((team) => (
                      <AvailableTeamCard key={team.id} team={team} myTeamId={selectedTeamId} />
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {/* Match Requests */}
            {requestsLoading ? (
              <div className="flex items-center justify-center py-20">
                <LoadingSpinner size="lg" />
              </div>
            ) : matchRequests.length === 0 ? (
              <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                <Typography variant="h3" className="mb-2">
                  {t('noRequests')}
                </Typography>
                <Typography variant="body" className="text-gray-600">
                  {t('sendChallengeToStart')}
                </Typography>
              </div>
            ) : (
              <div className="space-y-4">
                {matchRequests.map((request) => (
                  <MatchRequestCard
                    key={request.id}
                    request={request}
                    currentUserId={user?.id || ''}
                    userTeamIds={userTeamIds}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Team Selector Modal */}
      <Modal
        open={isTeamSelectorOpen}
        onClose={() => setIsTeamSelectorOpen(false)}
        title={t('selectYourTeam')}
      >
        <div className="space-y-3">
          {availableMyTeams.map((team) => (
            <button
              key={team.id}
              onClick={() => handleTeamSelect(team.id)}
              className={`w-full p-4 rounded-lg border-2 transition-colors text-left ${
                selectedTeamId === team.id
                  ? ''
                  : 'border-gray-200 hover:border-gray-300'
              }`}
              style={selectedTeamId === team.id ? {
                borderColor: colors.accent,
                backgroundColor: `${colors.accent}1A`
              } : undefined}
            >
              <Typography variant="body" className="font-medium">
                {team.name}
              </Typography>
              {team.city && (
                <Typography variant="caption" className="text-gray-600">
                  {team.city.nameFa}
                </Typography>
              )}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}

// Made with Bob