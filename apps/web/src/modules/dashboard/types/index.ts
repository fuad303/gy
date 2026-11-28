// Re-export types from other modules
export type { Club } from '@/modules/clubs/types';
export type { PaymentMethod, PaymentStatus } from '@/modules/bookings/types';
import type { Booking as BaseBooking } from '@/modules/bookings/types';

// Slot types
export type SlotStatus = 'AVAILABLE' | 'BOOKED' | 'LOCKED' | 'INACTIVE';

export interface Slot {
  id: string;
  clubId: string;
  startUtc: string; // ISO 8601 datetime in UTC
  endUtc: string; // ISO 8601 datetime in UTC
  priceAfn: number; // AFN as number (Decimal from backend)
  status: SlotStatus;
  createdAt: string;
  updatedAt: string;
}

// Extended Booking type with player info for dashboard
export interface Booking extends BaseBooking {
  player?: {
    id: string;
    fullName: string;
    email: string;
  };
}

// Made with Bob