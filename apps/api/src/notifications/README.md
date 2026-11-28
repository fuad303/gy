# Notifications Module - Phase 11 Implementation

## Overview

The Notifications module provides a comprehensive multi-channel notification system for the Futsal Booking Platform. It delivers notifications via three channels:
- **SSE (Server-Sent Events)**: Real-time in-app notifications
- **FCM (Firebase Cloud Messaging)**: Push notifications to mobile devices
- **SMS**: Critical event notifications via Afghan SMS gateway

## Architecture

```
NotificationsService (orchestrator)
    ├── NotificationsRepo → NotificationsDb (Prisma)
    ├── SseService (real-time in-app)
    ├── FcmService (push notifications)
    └── SmsService (SMS gateway)

Event Listeners (subscribe to domain events)
    ├── BookingListener
    ├── ClubListener
    ├── TeamListener
    ├── MatchListener
    └── UserListener
```

### Key Principles

1. **Multi-Channel Fanout**: Notifications are sent to all available channels simultaneously
2. **Failure Isolation**: Failure in one channel does NOT block other channels
3. **Event-Driven**: Modules emit domain events; listeners trigger notifications
4. **Persistence**: All notifications are stored in the database for history
5. **No Blocking**: Notification failures never block domain operations

## Module Structure

```
notifications/
├── notifications.module.ts          # Module definition
├── notifications.service.ts         # Main orchestrator service
├── notifications.controller.ts      # HTTP endpoints
├── sse.service.ts                   # SSE connection management
├── repo/
│   ├── notifications.repo.ts        # Repository interface
│   └── notifications.db.ts          # Prisma implementation
├── gateways/
│   ├── fcm.interface.ts             # FCM gateway interface
│   ├── fcm.service.ts               # Firebase Admin SDK implementation
│   ├── sms.interface.ts             # SMS gateway interface
│   └── sms.service.ts               # Afghan SMS gateway implementation
└── listeners/
    ├── booking.listener.ts          # Booking event handlers
    ├── club.listener.ts             # Club event handlers
    ├── team.listener.ts             # Team event handlers
    ├── match.listener.ts            # Match event handlers
    └── user.listener.ts             # User event handlers
```

## API Endpoints

### SSE Stream
```
GET /notifications/stream
```
Establishes an SSE connection for real-time notifications. Connection stays alive with keep-alive pings every 30 seconds.

### Get Notification History
```
GET /notifications?limit=50&offset=0&unreadOnly=false
```
Returns paginated notification history for the authenticated user.

### Get Unread Count
```
GET /notifications/unread-count
```
Returns the count of unread notifications.

### Mark as Read
```
PATCH /notifications/:id/read
```
Marks a specific notification as read.

### Mark All as Read
```
PATCH /notifications/read-all
```
Marks all notifications as read for the authenticated user.

## Domain Events

The module listens to the following domain events:

### Booking Events
- `booking.confirmed` → Notify player and club owner
- `booking.pending_payment` → Notify club owner about in-person payment
- `booking.cancelled` → Notify both parties
- `payment.received` → Notify club owner about online payment
- `payment.inperson.confirmed` → Notify player

### Club Events
- `club.registration.requested` → Notify club owner
- `club.status.changed` → Notify club owner (approved/rejected/blocked)
- `club.unblocked` → Notify club owner
- `slot.released` → Notify club owner

### Team Events
- `team.invitation.sent` → Notify invited player
- `team.invitation.responded` → Notify team creator
- `team.blocked` → Notify team creator
- `team.unblocked` → Notify team creator

### Match Events
- `match.request.sent` → Notify target team creator (with SMS)
- `match.request.responded` → Notify requesting team creator (with SMS if accepted)
- `match.requests.cancelled` → Notify affected team creators

### User Events
- `user.blocked` → Notify user (with SMS)
- `user.unblocked` → Notify user

## Environment Variables

```env
# Firebase (FCM push notifications)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com

# SMS Gateway
SMS_GATEWAY_URL=https://sms.gateway.af/api
SMS_GATEWAY_KEY=your-api-key
```

## Usage Example

### Emitting Events from Other Modules

```typescript
// In bookings.service.ts
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class BookingsService {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  async confirmBooking(bookingId: string) {
    // ... business logic ...

    // Emit event — notifications module will handle it
    this.eventEmitter.emit('booking.confirmed', {
      bookingId: booking.id,
      playerId: booking.playerId,
      clubOwnerId: club.ownerId,
      clubName: club.name,
      slotDate: '2026-07-05',
      slotTime: '18:00',
    });
  }
}
```

### Frontend SSE Connection

```typescript
// React/Next.js example
const eventSource = new EventSource('/api/notifications/stream', {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
});

eventSource.onmessage = (event) => {
  const notification = JSON.parse(event.data);
  if (notification.type === 'notification') {
    // Display notification in UI
    showToast(notification.data.title, notification.data.body);
  }
};

eventSource.onerror = () => {
  // Reconnect logic
};
```

## Testing

Tests are located in `__tests__/` directory (to be implemented).

## Dependencies

- `firebase-admin`: ^14.1.0 - Firebase Admin SDK for FCM
- `axios`: ^1.18.1 - HTTP client for SMS gateway
- `@nestjs/event-emitter`: ^3.0.1 - Event-driven architecture
- `rxjs`: ^7.8.2 - Reactive programming for SSE

## Database Schema

The `notifications` table already exists in the database:

```prisma
model Notification {
  id        String           @id @default(uuid())
  userId    String
  type      NotificationType
  title     String
  body      String
  isRead    Boolean          @default(false)
  metadata  Json             @default("{}")
  createdAt DateTime         @default(now())
  
  user User @relation(fields: [userId], references: [id])
  
  @@index([userId, isRead])
  @@map("notifications")
}
```

## Notification Types

All notification types are defined in the Prisma schema:

```prisma
enum NotificationType {
  CLUB_REGISTERED
  CLUB_APPROVED
  CLUB_REJECTED
  CLUB_BLOCKED
  CLUB_UNBLOCKED
  BOOKING_CONFIRMED
  BOOKING_INPERSON_PENDING
  BOOKING_INPERSON_CONFIRMED
  BOOKING_CANCELLED
  TEAM_INVITE_SENT
  TEAM_INVITE_ACCEPTED
  TEAM_INVITE_REJECTED
  TEAM_BLOCKED
  TEAM_UNBLOCKED
  MATCH_REQUEST_SENT
  MATCH_REQUEST_ACCEPTED
  MATCH_REQUEST_REJECTED
  USER_BLOCKED
  USER_UNBLOCKED
  CLUB_REGISTRATION_REQUESTED
}
```

## Performance Considerations

1. **SSE Connections**: Each active user maintains one SSE connection. The service tracks all connections in memory.
2. **FCM Batching**: Multiple notifications to the same user are batched when possible.
3. **SMS Rate Limiting**: SMS is only sent for critical events to avoid costs.
4. **Database Writes**: All notifications are persisted asynchronously to avoid blocking.

## Future Enhancements

- [ ] Notification preferences per user (opt-out of certain types)
- [ ] Email notifications for critical events
- [ ] Notification templates with i18n support
- [ ] Notification scheduling/delayed delivery
- [ ] Read receipts and delivery tracking
- [ ] Notification grouping/threading

## Made with Bob
Phase 11 - Notification System Implementation