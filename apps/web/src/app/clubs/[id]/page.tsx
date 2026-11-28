'use client'
import { use, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'
import { clubsApi } from '@/modules/clubs/api/clubs.api'
import { slotsApi, type Slot } from '@/modules/clubs/api/slots.api'
import { bookingsApi, type PaymentMethod } from '@/modules/bookings/api/bookings.api'
import { getAfghanDateString, formatAfghanTime } from '@/shared/utils/afghan-time'
import { LoadingSpinner } from '@/design-system'
import { QUERY_KEYS } from '@/shared/cache/invalidation'
import { useConfirm } from '@/shared/hooks/useConfirm'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function ClubDetailPage({ params }: PageProps) {
  const { id: clubId } = use(params)
  const locale = useLocale()
  const router = useRouter()
  const tSlots = useTranslations('slots')
  const tClubs = useTranslations('clubs')
  const queryClient = useQueryClient()
  const { confirm } = useConfirm()
  
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)
  const [selectedDate, setSelectedDate] = useState(() => getAfghanDateString())
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('IN_PERSON')

  // Fetch club details
  const { data: club, isLoading: clubLoading, error: clubError } = useQuery({
    queryKey: ['clubs', clubId],
    queryFn: () => clubsApi.getClubById(clubId),
  })

  // Fetch slots for selected date
  const { data: slots = [], isLoading: slotsLoading } = useQuery({
    queryKey: ['clubs', clubId, 'slots', selectedDate],
    queryFn: () => slotsApi.getSlotsByDate(clubId, selectedDate),
    enabled: !!clubId,
  })

  // Create booking mutation
  const createBookingMutation = useMutation({
    mutationFn: bookingsApi.createBooking,
    onSuccess: async (data) => {
      // Invalidate queries
      await queryClient.invalidateQueries({ queryKey: ['clubs', clubId, 'slots'] })
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookings.myBookings })
      
      if (data.checkoutUrl) {
        // Redirect to payment gateway for online payment
        window.location.href = data.checkoutUrl
      } else {
        // Show success message for in-person payment
        await confirm({
          title: tSlots('bookingSuccess'),
          message: tSlots('bookingSuccessMessage'),
          confirmText: tSlots('viewBookings'),
          cancelText: tSlots('stayHere'),
        })
        router.push('/bookings')
      }
    },
    onError: (error: any) => {
      alert(error.response?.data?.message || tSlots('bookingFailedMessage'))
    },
  })

  const handleBooking = async () => {
    if (!selectedSlot) return

    const confirmed = await confirm({
      title: tSlots('confirmBooking'),
      message: `${tSlots('confirmBookingMessage')} ${formatAfghanTime(selectedSlot.startUtc)}?`,
      confirmText: tSlots('confirm'),
      cancelText: tSlots('cancel'),
    })

    if (confirmed) {
      createBookingMutation.mutate({
        slotId: selectedSlot.id,
        paymentMethod,
        gateway: paymentMethod === 'ONLINE' ? 'hesabpay' : undefined,
      })
    }
  }

  // Group slots by hour for display
  const slotsByHour = slots.reduce((acc, slot) => {
    const hour = formatAfghanTime(slot.startUtc)
    if (!acc[hour]) acc[hour] = []
    acc[hour].push(slot)
    return acc
  }, {} as Record<string, Slot[]>)

  const hours = Object.keys(slotsByHour).sort()

  const getSlotStyle = (slot: Slot) => {
    if (selectedSlot?.id === slot.id) return 'bg-[#E8FF47] text-[#0D1B2A] border-[#E8FF47] font-bold'
    if (slot.status === 'BOOKED') return 'bg-[#F4F4F0] text-[#9CA3AF] border-[#E5E7EB] cursor-not-allowed'
    if (slot.status === 'LOCKED') return 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D] cursor-not-allowed'
    if (slot.status === 'INACTIVE') return 'bg-[#F4F4F0] text-[#9CA3AF] border-[#E5E7EB] cursor-not-allowed'
    return 'bg-white text-[#0D1B2A] border-[#E5E7EB] hover:border-[#0D1B2A] cursor-pointer'
  }

  if (clubLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-72px)]">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (clubError || !club) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-72px)] gap-4">
        <p className="text-[#6B7280]">{tClubs('clubNotFound')}</p>
        <button
          onClick={() => router.push('/clubs')}
          className="px-4 py-2 bg-[#E8FF47] text-[#0D1B2A] font-bold rounded-[4px]"
        >
          {tClubs('backToClubs')}
        </button>
      </div>
    )
  }

  return (
    <div className="bg-[#F4F4F0] min-h-[calc(100vh-72px)]">
      {/* Hero banner */}
      <div
        className="h-[280px] relative"
        style={{ background: 'linear-gradient(135deg, #1A3A5C, #0D1B2A)' }}
      >
        <div className="absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(115deg, rgba(255,255,255,0.03) 0 16px, transparent 16px 32px)' }} />
        {club.images && club.images.length > 0 ? (
          <img
            src={club.images[0]}
            alt={club.name}
            className="w-full h-full object-cover opacity-40"
          />
        ) : (
          <div className="absolute bottom-5 max-w-[1440px] w-full mx-auto px-20" style={{ insetInlineStart: '50%', transform: 'translateX(-50%)' }}>
            <span className="font-mono-dm text-[10px] text-white/40 tracking-[0.2em]">[court photo]</span>
          </div>
        )}
      </div>

      <div className="max-w-[1440px] mx-auto px-20 py-8 grid grid-cols-[1fr_380px] gap-8 items-start">
        {/* Left: info */}
        <div>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="font-display text-4xl font-bold tracking-tight">{club.name}</h1>
              <div className="flex gap-4 mt-2 text-sm text-[#6B7280]">
                <span>⚲ {club.city?.nameFa || club.location}</span>
              </div>
            </div>
          </div>

          <p className="mt-5 text-[#6B7280] text-[15px] leading-relaxed">{club.description}</p>

          {/* Slot Calendar */}
          <div className="mt-8 bg-white border border-[#E5E7EB] rounded-[4px] p-6">
            <div className="flex justify-between items-center mb-5">
              <h2 className="font-semibold text-lg">{tClubs('selectSlot')}</h2>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value)
                  setSelectedSlot(null)
                }}
                min={getAfghanDateString()}
                className="px-3 py-1.5 border border-[#E5E7EB] rounded-[4px] text-sm"
              />
            </div>
            
            {slotsLoading ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner />
              </div>
            ) : hours.length === 0 ? (
              <p className="text-center text-[#6B7280] py-8">{tSlots('noSlotsAvailable')}</p>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2.5">
                  {hours.map((hour) => {
                    const hourSlots = slotsByHour[hour]
                    const slot = hourSlots[0] // Take first available slot for this hour
                    return (
                      <button
                        key={hour}
                        disabled={slot.status !== 'AVAILABLE'}
                        onClick={() => slot.status === 'AVAILABLE' && setSelectedSlot(slot)}
                        className={`py-3 rounded-[4px] border text-sm font-medium transition-all ${getSlotStyle(slot)}`}
                      >
                        {hour}
                      </button>
                    )
                  })}
                </div>
                <div className="flex gap-4 mt-4 text-xs text-[#6B7280]">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-white border border-[#22C55E]" /> {tSlots('available')}</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#F4F4F0]" /> {tSlots('booked')}</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#FEF3C7]" /> {tSlots('locked')}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: booking summary */}
        <div className="sticky top-[88px] bg-white border border-[#E5E7EB] rounded-[4px] p-6">
          <h3 className="font-semibold text-lg mb-4">{tClubs('bookingSummary')}</h3>
          <div className="space-y-3.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6B7280]">{tClubs('selectedTime')}</span>
              <span className="font-medium">
                {selectedSlot ? formatAfghanTime(selectedSlot.startUtc) : '—'}
              </span>
            </div>
            <div className="border-t border-[#E5E7EB] pt-3.5 flex justify-between font-semibold">
              <span>{tSlots('pricePerSlot')}</span>
              <span>AFN {selectedSlot ? Number(selectedSlot.priceAfn).toLocaleString() : '—'}</span>
            </div>
          </div>

          {/* Payment method */}
          <div className="mt-5 space-y-2.5">
            {[
              { id: 'IN_PERSON' as PaymentMethod, label: tClubs('cashOnSite') },
              { id: 'ONLINE' as PaymentMethod, label: tClubs('mMoney') },
            ].map((m) => (
              <label key={m.id} className="flex items-center gap-3 p-3 border border-[#E5E7EB] rounded-[4px] cursor-pointer hover:border-[#0D1B2A] transition-colors">
                <input
                  type="radio"
                  name="pay"
                  value={m.id}
                  checked={paymentMethod === m.id}
                  onChange={() => setPaymentMethod(m.id)}
                  className="accent-[#E8FF47]"
                />
                <span className="text-[15px]">{m.label}</span>
              </label>
            ))}
          </div>

          <button
            disabled={!selectedSlot || createBookingMutation.isPending}
            onClick={handleBooking}
            className="mt-5 w-full h-12 bg-[#E8FF47] text-[#0D1B2A] font-bold rounded-[4px] disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.02] transition-transform"
          >
            {createBookingMutation.isPending ? (
              <LoadingSpinner size="sm" />
            ) : (
              tSlots('confirmBooking')
            )}
          </button>
          <p className="mt-3 text-center text-[12px] text-[#6B7280]">{tClubs('refundNote')}</p>
        </div>
      </div>
    </div>
  )
}

// Made with Bob
