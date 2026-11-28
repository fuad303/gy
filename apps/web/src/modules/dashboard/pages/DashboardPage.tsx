'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { dashboardApi } from '../api/dashboard.api';
import { DashboardBookingCard } from '../components/DashboardBookingCard';
import { SlotCard } from '../components/SlotCard';
import { Button, Card, Typography, LoadingSpinner, Modal, Input } from '@/design-system';
import { QUERY_KEYS } from '@/shared/cache/invalidation';
import { useConfirm } from '@/shared/hooks/useConfirm';
import { createSlotSchema, type CreateSlotFormData } from '../zod/create-slot.schema';
import { getAfghanDateString } from '@/shared/utils/afghan-time';

type TabType = 'slots' | 'bookings';

export function DashboardPage() {
  const t = useTranslations('dashboard');
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  
  const [activeTab, setActiveTab] = useState<TabType>('slots');
  const [isCreateSlotModalOpen, setIsCreateSlotModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => {
    // Always use Afghanistan timezone for date selection
    return getAfghanDateString();
  });

  // Fetch club data
  const { data: club, isLoading: clubLoading } = useQuery({
    queryKey: QUERY_KEYS.clubs.myClubs,
    queryFn: dashboardApi.getMyClub,
  });

  // Fetch slots for selected date
  const { data: slots = [], isLoading: slotsLoading } = useQuery({
    queryKey: ['dashboard', 'slots', club?.id, selectedDate],
    queryFn: () => dashboardApi.getSlotsByDate(club!.id, selectedDate),
    enabled: !!club?.id,
  });

  // Fetch bookings
  const { data: bookings = [], isLoading: bookingsLoading } = useQuery({
    queryKey: ['dashboard', 'bookings', club?.id],
    queryFn: () => dashboardApi.getClubBookings(club!.id),
    enabled: !!club?.id,
  });

  // Create slot form
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateSlotFormData>({
    resolver: zodResolver(createSlotSchema),
  });

  // Mutations
  const createSlotMutation = useMutation({
    mutationFn: (data: CreateSlotFormData) =>
      dashboardApi.activateSlot(club!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'slots'] });
      setIsCreateSlotModalOpen(false);
      reset();
    },
  });

  const deactivateSlotMutation = useMutation({
    mutationFn: dashboardApi.deactivateSlot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'slots'] });
    },
  });

  const confirmPaymentMutation = useMutation({
    mutationFn: dashboardApi.confirmInPersonPayment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'bookings'] });
    },
  });

  const cancelBookingMutation = useMutation({
    mutationFn: dashboardApi.cancelBooking,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'bookings'] });
    },
  });

  // Handlers
  const handleCreateSlot = (data: CreateSlotFormData) => {
    createSlotMutation.mutate(data);
  };

  const handleDeactivateSlot = async (slotId: string) => {
    const confirmed = await confirm({
      title: t('confirmDeactivate'),
      message: t('confirmDeactivateMessage'),
    });
    if (confirmed) {
      deactivateSlotMutation.mutate(slotId);
    }
  };

  const handleConfirmPayment = async (bookingId: string) => {
    const confirmed = await confirm({
      title: t('confirmPaymentTitle'),
      message: t('confirmPaymentMessage'),
    });
    if (confirmed) {
      confirmPaymentMutation.mutate(bookingId);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    const confirmed = await confirm({
      title: t('confirmCancelTitle'),
      message: t('confirmCancelMessage'),
    });
    if (confirmed) {
      cancelBookingMutation.mutate(bookingId);
    }
  };

  if (clubLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!club) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Typography variant="h2" className="mb-4">
          {t('noClub')}
        </Typography>
        <Typography variant="body" className="text-gray-600 mb-6">
          {t('noClubMessage')}
        </Typography>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <Typography variant="h1" className="mb-2">
            {club.name}
          </Typography>
          <Typography variant="body" className="text-gray-600">
            {club.location}
          </Typography>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-6 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('slots')}
            className={`pb-3 px-4 font-medium transition-colors ${
              activeTab === 'slots'
                ? 'border-b-2 border-yellow-500 text-yellow-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('slotsTab')}
          </button>
          <button
            onClick={() => setActiveTab('bookings')}
            className={`pb-3 px-4 font-medium transition-colors ${
              activeTab === 'bookings'
                ? 'border-b-2 border-yellow-500 text-yellow-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('bookingsTab')}
          </button>
        </div>

        {/* Slots Tab */}
        {activeTab === 'slots' && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-48"
                />
              </div>
              <Button
                variant="primary"
                onClick={() => setIsCreateSlotModalOpen(true)}
              >
                {t('createSlot')}
              </Button>
            </div>

            {slotsLoading ? (
              <div className="flex justify-center py-12">
                <LoadingSpinner size="lg" />
              </div>
            ) : slots.length === 0 ? (
              <Card className="p-12 text-center">
                <Typography variant="h3" className="mb-2">
                  {t('noSlots')}
                </Typography>
                <Typography variant="body" className="text-gray-600">
                  {t('noSlotsMessage')}
                </Typography>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {slots.map((slot) => (
                  <SlotCard
                    key={slot.id}
                    slot={slot}
                    onDeactivate={handleDeactivateSlot}
                    isDeactivating={deactivateSlotMutation.isPending}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bookings Tab */}
        {activeTab === 'bookings' && (
          <div>
            {bookingsLoading ? (
              <div className="flex justify-center py-12">
                <LoadingSpinner size="lg" />
              </div>
            ) : bookings.length === 0 ? (
              <Card className="p-12 text-center">
                <Typography variant="h3" className="mb-2">
                  {t('noBookings')}
                </Typography>
                <Typography variant="body" className="text-gray-600">
                  {t('noBookingsMessage')}
                </Typography>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {bookings.map((booking) => (
                  <DashboardBookingCard
                    key={booking.id}
                    booking={booking}
                    onConfirmPayment={handleConfirmPayment}
                    onCancel={handleCancelBooking}
                    isConfirming={confirmPaymentMutation.isPending}
                    isCancelling={cancelBookingMutation.isPending}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Slot Modal */}
      <Modal
        open={isCreateSlotModalOpen}
        onClose={() => setIsCreateSlotModalOpen(false)}
        title={t('createSlot')}
      >
        <form onSubmit={handleSubmit(handleCreateSlot)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              {t('date')}
            </label>
            <Input
              type="date"
              {...register('date')}
              error={errors.date?.message}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              {t('startHour')}
            </label>
            <select
              {...register('startHour', { valueAsNumber: true })}
              className="w-full h-[50px] px-4 border border-gray-300 rounded-[4px] bg-white text-gray-900 focus:outline-none focus:ring-2 focus:border-transparent"
            >
              <option value="">{t('selectHour')}</option>
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i}>
                  {i.toString().padStart(2, '0')}:00 - {(i + 1).toString().padStart(2, '0')}:00
                </option>
              ))}
            </select>
            {errors.startHour && (
              <p className="mt-1 text-sm text-red-600">{errors.startHour.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              {t('priceAfn')}
            </label>
            <Input
              type="text"
              {...register('priceAfn')}
              placeholder="1200"
              error={errors.priceAfn?.message}
            />
            <p className="mt-1 text-xs text-gray-500">{t('priceAfnHint')}</p>
          </div>

          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsCreateSlotModalOpen(false)}
              className="flex-1"
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createSlotMutation.isPending}
              className="flex-1"
            >
              {createSlotMutation.isPending ? t('creating') : t('create')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// Made with Bob