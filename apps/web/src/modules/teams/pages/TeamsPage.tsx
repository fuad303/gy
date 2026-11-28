'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { teamsApi } from '../api/teams.api';
import { citiesApi, type City } from '@/shared/api/cities.api';
import { TeamCard } from '../components/TeamCard';
import { Button, Input, LoadingSpinner, Modal, Typography } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { QUERY_KEYS, invalidateQueries } from '@/shared/cache/invalidation';
import { createTeamSchema, type CreateTeamFormData } from '../zod/create-team.schema';

export function TeamsPage() {
  const t = useTranslations('teams');
  const queryClient = useQueryClient();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Fetch my teams
  const { data: teams = [], isLoading, error } = useQuery({
    queryKey: QUERY_KEYS.teams.myTeams,
    queryFn: () => teamsApi.getMyTeams(),
  });

  // Fetch cities for team creation
  const { data: cities = [] } = useQuery({
    queryKey: QUERY_KEYS.cities.list(),
    queryFn: () => citiesApi.getActiveCities(),
  });

  // Create team form
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateTeamFormData>({
    resolver: zodResolver(createTeamSchema),
  });

  // Create team mutation
  const createTeamMutation = useMutation({
    mutationFn: (data: CreateTeamFormData) => teamsApi.createTeam(data),
    onSuccess: () => {
      invalidateQueries.myTeams(queryClient);
      setIsCreateModalOpen(false);
      reset();
    },
  });

  const onSubmit = (data: CreateTeamFormData) => {
    createTeamMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div>
              <Typography variant="h1" className="mb-2">
                {t('myTeams')}
              </Typography>
              <Typography variant="body" className="text-gray-600">
                {t('manageYourTeams')}
              </Typography>
            </div>
            <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
              {t('createTeam')}
            </Button>
          </div>
        </div>
      </div>

      {/* Teams Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <LoadingSpinner size="lg" />
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <Typography variant="body" className="text-red-600">
              {t('errorLoadingTeams')}
            </Typography>
          </div>
        ) : teams.length === 0 ? (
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
              {t('noTeamsFound')}
            </Typography>
            <Typography variant="body" className="text-gray-600 mb-6">
              {t('createFirstTeam')}
            </Typography>
            <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
              {t('createTeam')}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {teams.map((team) => (
              <TeamCard key={team.id} team={team} showAvailabilityToggle />
            ))}
          </div>
        )}
      </div>

      {/* Create Team Modal */}
      <Modal
        open={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          reset();
        }}
        title={t('createTeam')}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              {t('teamName')}
            </label>
            <Input
              id="name"
              type="text"
              {...register('name')}
              placeholder={t('teamNamePlaceholder')}
              error={errors.name?.message}
            />
          </div>

          <div>
            <label htmlFor="cityId" className="block text-sm font-medium text-gray-700 mb-1">
              {t('city')}
            </label>
            <select
              id="cityId"
              {...register('cityId')}
              className="w-full h-[50px] px-4 border border-gray-300 rounded-[4px] bg-white text-gray-900 focus:outline-none focus:ring-2 focus:border-transparent"
              style={{
                '--tw-ring-color': colors.accent
              } as React.CSSProperties}
            >
              <option value="">{t('selectCity')}</option>
              {cities.map((city: City) => (
                <option key={city.id} value={city.id}>
                  {city.nameFa}
                </option>
              ))}
            </select>
            {errors.cityId && (
              <p className="mt-1 text-sm text-red-600">{errors.cityId.message}</p>
            )}
          </div>

          {createTeamMutation.isError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <Typography variant="caption" className="text-red-600">
                {t('createTeamError')}
              </Typography>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setIsCreateModalOpen(false);
                reset();
              }}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="flex-1"
              loading={createTeamMutation.isPending}
            >
              {t('create')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// Made with Bob