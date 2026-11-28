# Requirements Document

## Introduction

The Futsal Booking Platform is a web application targeting Afghanistan that enables players to discover and book hourly futsal court sessions online, eliminating the need to call or physically visit a futsal hall. The platform serves three distinct roles: Players who browse clubs and make bookings, Club Owners who manage their courts and time slots, and Admins who oversee the platform via a separate internal dashboard. The platform supports Afghan Afghani (AFN) as its sole currency, integrates with local payment gateways (HesabPay and ePay), and fully supports English, Dari, and Pashto with RTL layout.

---

## Glossary

- **Player**: A registered user who browses clubs, books time slots, creates or joins teams, and participates in matchmaking.
- **Club_Owner**: A registered user who owns a futsal club, manages its time slots, and confirms in-person payments. Requires Admin approval before going live.
- **Admin**: A platform operator who manages all users, clubs, teams, bookings, and platform configuration via a separate internal dashboard.
- **Platform**: The Futsal Booking web application and its backend services.
- **Club**: A futsal venue registered and managed by a Club_Owner on the Platform.
- **Slot**: A one-hour bookable time block within a Club's daily schedule, manually activated or deactivated by the Club_Owner.
- **Booking**: A confirmed or pending reservation of a Slot by a Player.
- **Team**: A group of Players created by a Player, optionally paying a creation fee.
- **Match_Request**: An invitation sent by one Team to another Team to arrange a game.
- **Chat_Room**: A real-time messaging space created between two Teams upon acceptance of a Match_Request.
- **Platform_Config**: The set of configurable platform-wide settings managed by the Admin, including fee percentages and feature toggles.
- **Notification**: An in-app, push (FCM), or SMS message sent to affected users upon platform events.
- **HesabPay**: An Afghan online payment gateway integrated into the Platform.
- **ePay**: A second Afghan online payment gateway integrated into the Platform.
- **AFN**: Afghan Afghani — the sole currency used on the Platform.
- **OTP**: One-time password sent to a user's email for authentication.
- **SSE**: Server-Sent Events — used for real-time in-app notification streaming.
- **FCM**: Firebase Cloud Messaging — used for push notifications.
- **Redis_Lock**: A distributed lock used to prevent concurrent bookings of the same Slot.
- **Storage_Service**: The abstracted file storage layer (local or S3) used for image uploads.
- **Booking_Cut**: A configurable percentage of a Booking's total taken by the Platform as revenue.
- **Team_Creation_Fee**: A configurable one-time AFN fee charged when a Player creates a Team.
- **Matchmaking_Fee**: A configurable one-time AFN fee charged to the requesting Team when sending a Match_Request.

---

## Requirements

### Requirement 1: User Registration and Authentication

**User Story:** As a visitor, I want to register and log in securely, so that I can access the platform's features based on my role.

#### Acceptance Criteria

1. THE Platform SHALL support registration via email with OTP verification and via Google OAuth for the Player and Club_Owner roles.
2. WHEN a visitor submits a registration form with a valid email address, THE Platform SHALL send a one-time password to that email address within 60 seconds.
3. WHEN a visitor submits the correct OTP within 10 minutes of issuance, THE Platform SHALL create the user account and issue a JWT access token valid for 15 minutes and a refresh token valid for 7 days.
4. IF a visitor submits an OTP that has expired or is incorrect, THEN THE Platform SHALL return an error message indicating the reason and allow the visitor to request a new OTP, up to a maximum of 5 attempts within the 10-minute window before locking OTP verification for that email.
5. WHEN a visitor authenticates via Google OAuth, THE Platform SHALL create or retrieve the user account linked to the verified Google identity and issue a JWT access token valid for 15 minutes and a refresh token valid for 7 days.
6. WHEN a visitor registers as a Club_Owner, THE Platform SHALL set the account status to PENDING_APPROVAL and prevent login until an Admin approves the account, returning an error message indicating the account is awaiting approval on any login attempt.
7. WHEN a user's JWT access token expires, THE Platform SHALL accept the refresh token to issue a new access token without requiring re-authentication.
8. IF a user presents an invalid or expired refresh token, THEN THE Platform SHALL invalidate the token and return an Unauthorized response.
9. THE Platform SHALL store all user passwords using a one-way cryptographic hash and SHALL NOT store plaintext passwords.
10. IF a visitor attempts to register with an email address already associated with an existing account, THEN THE Platform SHALL reject the registration and return an error message indicating the email is already in use.
11. IF a visitor requests more than 3 OTPs for the same email address within a 60-minute window, THEN THE Platform SHALL reject further OTP requests for that email for the remainder of that window and return an error indicating the limit has been reached.

---

### Requirement 2: Club Owner Registration and Admin Approval

**User Story:** As a Club_Owner, I want to register my club and wait for platform approval, so that my club is verified before accepting bookings.

#### Acceptance Criteria

1. WHEN a Club_Owner submits a club registration request with a name (1–100 characters), a location (1–200 characters), and a contact number (7–15 digits), THE Platform SHALL create the Club with status PENDING_APPROVAL.
2. IF a Club_Owner submits a club registration request with missing or invalid required fields, THEN THE Platform SHALL reject the request and return an error identifying the invalid fields.
3. WHILE a Club has status PENDING_APPROVAL, THE Platform SHALL prevent the Club from appearing in Player search results or accepting bookings.
4. WHEN an Admin approves a Club registration, THE Platform SHALL set the Club status to APPROVED and notify the Club_Owner via in-app notification, FCM push notification, and SMS.
5. WHEN an Admin rejects a Club registration with a reason of 1–500 characters, THE Platform SHALL set the Club status to REJECTED and notify the Club_Owner via in-app notification, FCM push notification, and SMS including the rejection reason.
6. WHEN an Admin blocks an APPROVED Club, THE Platform SHALL set the Club status to BLOCKED, prevent new bookings on that Club's Slots, and leave already-confirmed Bookings unchanged.
7. WHEN an Admin unblocks a BLOCKED Club, THE Platform SHALL restore the Club status to APPROVED and permit new bookings on that Club's Slots.
8. IF a Player attempts to book a Slot at a BLOCKED or PENDING_APPROVAL Club, THEN THE Platform SHALL return an error indicating the Club is unavailable.

---

### Requirement 3: Club Management by Club Owner

**User Story:** As a Club_Owner, I want to manage my club's profile, images, and time slots, so that Players have accurate information when booking.

#### Acceptance Criteria

1. WHILE a Club has status APPROVED, THE Club_Owner SHALL be able to update their Club's name, location, description, phone number, and email address.
2. WHEN a Club_Owner uploads images for their Club, THE Platform SHALL accept a maximum of 5 images per Club and store them via the Storage_Service.
3. IF a Club_Owner attempts to upload more than 5 images for a Club, THEN THE Platform SHALL reject the request and return an error stating the maximum image count has been reached.
4. THE Club_Owner SHALL be able to activate or deactivate individual Slots identified by a calendar date (YYYY-MM-DD) and an hour (0–23) on a per-day basis.
5. WHEN a Club_Owner activates a Slot for a specific date and hour that is in the future, THE Platform SHALL make that Slot available for Player booking.
6. IF a Club_Owner attempts to activate a Slot for a date and hour that is in the past, THEN THE Platform SHALL reject the request and return an error indicating past slots cannot be activated.
7. IF a Club_Owner attempts to activate a Slot that is already in AVAILABLE status, THEN THE Platform SHALL reject the request and return an error indicating the Slot is already active.
8. WHEN a Club_Owner deactivates an active Slot that has no confirmed or pending Booking, THE Platform SHALL set that Slot to INACTIVE immediately.
9. IF a Club_Owner attempts to deactivate a Slot that has a confirmed or pending Booking, THEN THE Platform SHALL reject the deactivation and return an error indicating an active Booking exists on the Slot.
10. WHEN a Booking's session end time is reached, THE Platform SHALL automatically set the associated Slot to AVAILABLE status.

---

### Requirement 4: Club Discovery and Slot Browsing

**User Story:** As a Player, I want to browse available clubs and view their time slots on a calendar, so that I can find and book a court that suits my schedule.

#### Acceptance Criteria

1. THE Platform SHALL display a list of all APPROVED, non-blocked Clubs to authenticated Players, searchable by Club name and filterable by location.
2. WHEN a Player selects a Club, THE Platform SHALL display the Club's name, location, description, contact details, images, price per slot in AFN, and a calendar view of Slot statuses for the next 30 days.
3. WHILE viewing the Club calendar, THE Platform SHALL show each Slot as AVAILABLE (selectable), BOOKED (not selectable), or INACTIVE (not selectable).
4. THE Platform SHALL display all monetary amounts in AFN throughout the Club discovery and booking interface.
5. WHEN a Player selects an AVAILABLE Slot, THE Platform SHALL display a booking confirmation screen showing the Club name, Slot date, Slot hour, and price in AFN before proceeding to payment selection.
6. IF a Club has no activated Slots for a given calendar day, THEN THE Platform SHALL display that day as having no available times without error.

---

### Requirement 5: Booking Creation and Payment

**User Story:** As a Player, I want to book a futsal court slot and pay either online or in person, so that I can secure my preferred time at a club.

#### Acceptance Criteria

1. WHEN a Player initiates a booking for an AVAILABLE Slot, THE Platform SHALL acquire a distributed lock on that Slot with a 5-minute TTL before proceeding to payment.
2. IF the lock on a Slot cannot be acquired because a lock already exists, THEN THE Platform SHALL return a conflict error indicating the Slot is currently being processed and advise the Player to try again.
3. WHEN a Player selects online payment, THE Platform SHALL redirect the Player to the chosen payment gateway (HesabPay or ePay) to complete payment.
4. WHEN an online payment is confirmed by the payment gateway, THE Platform SHALL mark the Booking as CONFIRMED, persist it to the database, release the lock, and emit a booking.confirmed event.
5. IF an online payment fails or exceeds 5 minutes without confirmation, THEN THE Platform SHALL mark the Booking as FAILED, release the lock, and restore the Slot to AVAILABLE.
6. WHEN a Player selects in-person payment, THE Platform SHALL create the Booking with status PENDING_PAYMENT, set the Slot to RESERVED, and emit a booking.pending_payment event to notify the Club_Owner.
7. WHEN a Club_Owner marks an in-person Booking as paid, THE Platform SHALL update the Booking status to CONFIRMED and emit a booking.confirmed event.
8. IF a Club_Owner has not marked an in-person PENDING_PAYMENT Booking as paid within 24 hours of creation, THEN THE Platform SHALL automatically cancel the Booking, release the Slot to AVAILABLE, and emit a booking.cancelled event.
9. IF the Platform_Config key `booking_cut_active` is true, THEN THE Platform SHALL calculate the Booking_Cut as the Booking total multiplied by `booking_cut_percent` (valid range 0.01–100.00) and record it separately from the Club_Owner's portion.
10. IF the Platform_Config key `booking_cut_active` is false, THEN THE Platform SHALL record the full Booking amount as the Club_Owner's portion with no deduction.
11. THE Platform SHALL record all Booking amounts and Booking_Cut values as Decimal values in AFN with a valid range of 0.01 to 999,999,999.99.

---

### Requirement 6: Booking Cancellation and Refunds

**User Story:** As a Player or Club_Owner, I want to cancel a booking with a clear refund policy, so that both parties understand their financial obligations upon cancellation.

#### Acceptance Criteria

1. WHEN a Player cancels a CONFIRMED Booking made via online payment within 24 hours of booking creation, THE Platform SHALL instruct the Club_Owner to refund the Club_Owner's portion (total paid minus any Booking_Cut) via the original payment gateway and emit a booking.cancelled event.
2. IF a Booking_Cut was collected on a Booking, THEN THE Platform SHALL retain the Booking_Cut as non-refundable regardless of who initiates the cancellation.
3. WHEN a CONFIRMED or PENDING_PAYMENT Booking is cancelled, THE Platform SHALL release the associated Slot back to AVAILABLE status and emit a booking.cancelled event.
4. WHEN a Club_Owner cancels a CONFIRMED Booking, THE Platform SHALL process the same refund and slot-release flow as a Player-initiated cancellation and emit a booking.cancelled event identifying the Club_Owner as the cancelling party.
5. WHEN a Booking with in-person payment status PENDING_PAYMENT is cancelled, THE Platform SHALL release the Slot to AVAILABLE without initiating any financial transaction.
6. WHEN a cancellation event occurs, THE Platform SHALL record the cancellation with a UTC timestamp and the identity of the cancelling party.

---

### Requirement 7: In-Person Payment Tracking

**User Story:** As an Admin, I want to track all in-person payment bookings, so that I can monitor amounts owed and platform revenue.

#### Acceptance Criteria

1. THE Admin_Dashboard SHALL display a list of all Bookings with payment method CASH, showing the Club name, Player username, Slot date and time, Slot price in AFN owed by the Player to the Club_Owner, and payment status (PENDING_PAYMENT or CONFIRMED), sorted by creation date descending.
2. IF there are no in-person payment Bookings, THEN THE Admin_Dashboard SHALL display an empty state message rather than an error.
3. WHEN a Club_Owner marks an in-person Booking as paid, THE Platform SHALL update the payment status of that record in the Admin_Dashboard to CONFIRMED.
4. WHERE `booking_cut_active` is true, THE Admin_Dashboard SHALL display the Booking_Cut amount in AFN owed to the Platform for each in-person Booking alongside the Club_Owner's portion.
5. WHERE `booking_cut_active` is false, THE Admin_Dashboard SHALL display the Booking_Cut column as not applicable for that Booking.

---

### Requirement 8: Team Creation and Management

**User Story:** As a Player, I want to create and manage a team, so that I can organize with other players and participate in matchmaking.

#### Acceptance Criteria

1. WHEN a Player initiates Team creation and `team_creation_fee_active` is true, THE Platform SHALL charge the Player the `team_creation_fee_afn` amount (minimum 0.01 AFN) via the payment gateway before creating the Team.
2. IF the payment for Team creation fails, THEN THE Platform SHALL cancel the Team creation and return an error; the Player's balance SHALL remain unchanged.
3. WHERE `team_creation_fee_active` is false, THE Platform SHALL create the Team at no cost to the Player.
4. WHEN a Team is created, THE Platform SHALL designate the creating Player as the Team creator and set the Team's availability status to UNAVAILABLE by default.
5. WHEN a Team creator searches for Players by username with a query of 1–50 characters, THE Platform SHALL return matching Players eligible to receive invitations.
6. WHEN a Player receives a Team invitation, THE Platform SHALL notify the invited Player via in-app notification and FCM push notification.
7. WHEN an invited Player accepts a Team invitation and the Team currently has fewer than 10 members, THE Platform SHALL add the Player to the Team and notify the Team creator via in-app notification.
8. IF an invited Player accepts a Team invitation and the Team already has 10 members, THEN THE Platform SHALL reject the acceptance and return an error indicating the Team is full.
9. WHEN an invited Player rejects a Team invitation, THE Platform SHALL remove the invitation and notify the Team creator via in-app notification.
10. WHEN a Team creator uploads a Team image (JPEG, PNG, or WebP, max 5 MB per file), THE Platform SHALL store it via the Storage_Service if the Team's total image count is fewer than 3.
11. IF a Team creator attempts to upload more than 3 images for a Team, THEN THE Platform SHALL reject the request and return an error stating the maximum image count has been reached.
12. WHEN a Team creator sets the Team's availability status to AVAILABLE or UNAVAILABLE, THE Platform SHALL update the status immediately.
13. WHEN an Admin blocks a Team, THE Platform SHALL set the Team status to BLOCKED, prevent the Team from sending or receiving Match_Requests, and notify the Team creator via in-app notification.
14. WHEN an Admin unblocks a BLOCKED Team, THE Platform SHALL restore the Team availability status to UNAVAILABLE and notify the Team creator via in-app notification.

---

### Requirement 9: Matchmaking Hub

**User Story:** As a Team, I want to find and challenge other available teams to a match, so that we can arrange competitive games on the platform.

#### Acceptance Criteria

1. WHEN a Team's availability status is AVAILABLE, THE Platform SHALL display the Team in the matchmaking hub as a potential opponent for other Teams.
2. WHILE a Team's status is BLOCKED, THE Platform SHALL exclude the Team from all matchmaking hub listings and Match_Request flows.
3. WHEN a Team sends a Match_Request to another AVAILABLE Team and `matchmaking_fee_active` is true, THE Platform SHALL charge the requesting Team's creator the `matchmaking_fee_afn` amount via the payment gateway before sending the Match_Request.
4. IF the payment for a Match_Request fails, THEN THE Platform SHALL cancel the Match_Request and return an error; the requester's balance SHALL remain unchanged.
5. WHERE `matchmaking_fee_active` is false, THE Platform SHALL send the Match_Request at no cost.
6. WHEN a Match_Request is sent, THE Platform SHALL notify the receiving Team's creator via in-app notification, FCM push notification, and SMS.
7. WHEN the receiving Team accepts a Match_Request, THE Platform SHALL create a Chat_Room between the two Teams, cancel all other pending Match_Requests involving either Team, set both Teams' availability status to UNAVAILABLE, and notify both Team creators via in-app notification and FCM push notification.
8. WHEN the receiving Team accepts a Match_Request, THE Platform SHALL notify the senders of any cancelled pending Match_Requests via in-app notification.
9. WHEN the receiving Team rejects a Match_Request, THE Platform SHALL set the Match_Request status to REJECTED and notify the requesting Team's creator via in-app notification and FCM push notification.
10. IF a Team with availability status UNAVAILABLE attempts to send a Match_Request, THEN THE Platform SHALL reject the request and return an error indicating the Team is not available for matchmaking.
11. IF a Team attempts to send a Match_Request to a Team that already has a PENDING or ACCEPTED Match_Request, THEN THE Platform SHALL reject the request and return an error indicating the target Team is currently engaged.

---

### Requirement 10: Real-Time Match Chat

**User Story:** As a matched Team, I want to chat in real time with the opposing team to agree on a venue and time slot, so that we can coordinate our match booking efficiently.

#### Acceptance Criteria

1. WHEN a Chat_Room is created for two matched Teams, THE Platform SHALL restrict Chat_Room access to only the current members of those two Teams, rejecting connection attempts from any other user.
2. THE Platform SHALL deliver messages within a Chat_Room to all connected Chat_Room members within 2 seconds of sending.
3. WHEN a Player rejoins a Chat_Room after disconnection, THE Platform SHALL display the full message history for that Chat_Room.
4. WHILE in a Chat_Room, THE Platform SHALL allow Players to search for APPROVED, non-blocked Clubs with AVAILABLE Slots without navigating away from the chat interface.
5. WHEN a booking is made from within a Chat_Room, THE Platform SHALL include a `source: match_chat` flag on the Booking record and emit a booking.confirmed event that notifies the Club_Owner of the match-chat origin.
6. IF a Player's Team membership is revoked while that Player has an active Chat_Room connection, THEN THE Platform SHALL immediately terminate that Player's Chat_Room session.
7. THE Platform SHALL NOT provide any chat functionality between individual Players, between a Player and a Club_Owner, or within a single Team outside of an active Chat_Room.

---

### Requirement 11: Notification System

**User Story:** As a platform user, I want to receive timely notifications for all important events, so that I stay informed without having to check the platform manually.

#### Acceptance Criteria

1. WHILE a user has an active SSE connection, THE Platform SHALL deliver in-app notifications to that user within 5 seconds of the triggering domain event.
2. WHEN a domain event occurs that affects a user with a registered FCM device token, THE Platform SHALL send an FCM push notification to that user's registered device.
3. IF a user has no registered FCM device token, THEN THE Platform SHALL skip FCM delivery for that user without error.
4. WHEN an SMS notification is required for a critical event, THE Platform SHALL attempt delivery via the SMS gateway; IF the SMS gateway returns a failure, THEN THE Platform SHALL mark the delivery as failed and continue without blocking the triggering operation.
5. WHEN a Booking is confirmed, THE Platform SHALL emit a booking.confirmed event that triggers notifications to the booking Player and the Club_Owner.
6. WHEN a Slot is automatically released, THE Platform SHALL emit a slot.released event that triggers a notification to the Club_Owner.
7. WHEN a Team invitation is sent, THE Platform SHALL emit a team.invitation.sent event that triggers a notification to the invited Player.
8. WHEN a Team invitation is accepted or rejected, THE Platform SHALL emit a team.invitation.responded event that triggers a notification to the Team creator.
9. WHEN a Match_Request is sent, THE Platform SHALL emit a match.request.sent event that triggers a notification to the receiving Team creator.
10. WHEN a Match_Request is accepted or rejected, THE Platform SHALL emit a match.request.responded event that triggers a notification to the requesting Team creator.
11. WHEN an online payment for a Booking is received, THE Platform SHALL emit a payment.received event that triggers a notification to the Club_Owner.
12. WHEN an in-person payment is marked as paid by the Club_Owner, THE Platform SHALL emit a payment.inperson.confirmed event that triggers notifications to the Player and the Admin.
13. WHEN a Booking is cancelled, THE Platform SHALL emit a booking.cancelled event that triggers notifications to the Player and the Club_Owner.
14. WHEN a Club registration is approved or rejected, THE Platform SHALL emit a club.status.changed event that triggers a notification to the Club_Owner.
15. WHEN a Club, Team, or User is blocked or unblocked, THE Platform SHALL emit a respective entity.blocked or entity.unblocked event that triggers a notification to the affected Club_Owner, Team creator, or User.
16. THE Notification module SHALL subscribe to domain events via the event emitter and fan out to FCM, SSE, and SMS channels independently, such that a failure in one channel does not prevent delivery to other channels.

---

### Requirement 12: Platform Revenue Configuration

**User Story:** As an Admin, I want to configure platform revenue features individually and toggle them on or off, so that I can attract early users and adjust the business model over time.

#### Acceptance Criteria

1. THE Admin_Dashboard SHALL allow the Admin to set `booking_cut_percent` to any decimal value between 0 and 100 inclusive.
2. THE Admin_Dashboard SHALL allow the Admin to toggle `booking_cut_active` between true and false independently of other revenue features.
3. THE Admin_Dashboard SHALL allow the Admin to set `team_creation_fee_afn` to any decimal value between 0.01 and 999,999.99 AFN.
4. THE Admin_Dashboard SHALL allow the Admin to toggle `team_creation_fee_active` between true and false independently of other revenue features.
5. THE Admin_Dashboard SHALL allow the Admin to set `matchmaking_fee_afn` to any decimal value between 0.01 and 999,999.99 AFN.
6. THE Admin_Dashboard SHALL allow the Admin to toggle `matchmaking_fee_active` between true and false independently of other revenue features.
7. THE Platform SHALL default all revenue feature toggles (`booking_cut_active`, `team_creation_fee_active`, `matchmaking_fee_active`) to false on initial deployment.
8. WHEN the Admin saves a valid Platform_Config update, THE Platform SHALL persist the new value to the database and update the cached value in Redis within 1 second.
9. IF the Redis cache update fails, THEN THE Platform SHALL log the failure and the Platform SHALL fall back to reading the value from the database for subsequent operations until the cache is restored.
10. IF an Admin submits a Platform_Config value outside the valid range, THEN THE Platform SHALL reject the update and return a validation error identifying the invalid field and its valid range.
11. WHEN a Platform_Config update is successfully saved, THE Admin_Dashboard SHALL display the new active value immediately after save.
12. THE Platform SHALL read all fee values and toggle states from Platform_Config at runtime and SHALL NOT hardcode any fee amounts or toggle states in application code.

---

### Requirement 13: Admin User Management

**User Story:** As an Admin, I want to manage all users on the platform, so that I can maintain a safe and trustworthy community.

#### Acceptance Criteria

1. THE Admin_Dashboard SHALL display a list of all registered users showing each user's username, role, registration date, account status, and last login date.
2. WHEN an Admin blocks a Player, THE Platform SHALL set the Player's account status to BLOCKED, invalidate all active sessions for that Player, and prevent future logins until unblocked.
3. WHEN an Admin unblocks a BLOCKED Player, THE Platform SHALL restore the Player's account status to ACTIVE and permit login.
4. IF a Player's account status is BLOCKED, THEN THE Platform SHALL reject any attempt by that Player to create a new Booking, send a Team invitation, or send a Match_Request and return an error indicating the account is blocked.
5. THE Admin_Dashboard SHALL display the approval queue of pending Club_Owner registrations, showing each applicant's username, email, and registration date.
6. WHEN an Admin approves a Club_Owner registration, THE Platform SHALL set the Club_Owner account status to ACTIVE and allow the Club_Owner to log in and create or update their Club profile.
7. WHEN an Admin rejects a Club_Owner registration, THE Platform SHALL set the Club_Owner account status to REJECTED, prevent login for that account, remove it from the approval queue, and notify the applicant via in-app notification and FCM push notification.
8. WHEN an Admin blocks a Player, THE Platform SHALL cancel all future-dated CONFIRMED Bookings for that Player, release the associated Slots to AVAILABLE, and notify the affected Club_Owners via in-app notification.

---

### Requirement 14: Image Upload Management

**User Story:** As a platform user, I want to upload images for my club, team, or profile, so that my listing is visually appealing and informative.

#### Acceptance Criteria

1. THE Platform SHALL store all uploaded images via the Storage_Service abstraction, which uses local storage by default and is switchable to S3 via the `STORAGE_DRIVER` environment variable without requiring code changes.
2. WHEN a Club_Owner uploads a Club image that is JPEG, PNG, or WebP and does not exceed 5 MB, and the Club's current image count is fewer than 5, THE Platform SHALL store the image via the Storage_Service and return a reference URL for the stored image.
3. IF a Club_Owner uploads a Club image that exceeds 5 MB or is not JPEG, PNG, or WebP, THEN THE Platform SHALL reject the upload and return an error identifying which constraint was violated.
4. IF a Club_Owner uploads a Club image when the Club already has 5 images, THEN THE Platform SHALL reject the upload and return an error stating the maximum of 5 images has been reached.
5. WHEN a Team creator uploads a Team image that is JPEG, PNG, or WebP and does not exceed 5 MB, and the Team's current image count is fewer than 3, THE Platform SHALL store the image via the Storage_Service and return a reference URL.
6. IF a Team creator uploads a Team image that exceeds 5 MB or is not JPEG, PNG, or WebP, THEN THE Platform SHALL reject the upload and return an error identifying which constraint was violated.
7. IF a Team creator uploads a Team image when the Team already has 3 images, THEN THE Platform SHALL reject the upload and return an error stating the maximum of 3 images has been reached.
8. WHERE `user_profile_image_upload` is true, WHEN a Player or Club_Owner uploads a profile image that is JPEG, PNG, or WebP and does not exceed 5 MB, THE Platform SHALL store the image via the Storage_Service, replace any existing profile image, and return a reference URL.
9. WHERE `user_profile_image_upload` is true, IF a Player or Club_Owner uploads a profile image that exceeds 5 MB or is not JPEG, PNG, or WebP, THEN THE Platform SHALL reject the upload and return an error identifying which constraint was violated.
10. WHERE `user_profile_image_upload` is false, IF a Player or Club_Owner attempts to upload a profile image, THEN THE Platform SHALL reject the upload and return an error indicating profile image upload is currently disabled.
11. THE Admin_Dashboard SHALL allow the Admin to toggle `user_profile_image_upload` between true and false; after each change THE Admin_Dashboard SHALL display the newly active value.
12. THE Platform SHALL default `user_profile_image_upload` to false on initial deployment.
13. IF the Storage_Service is unavailable during any upload attempt, THEN THE Platform SHALL reject the upload, return an error indicating a storage failure, and leave the entity's existing image set unchanged.

---

### Requirement 15: Internationalisation and RTL Support

**User Story:** As a user in Afghanistan, I want to use the platform in Dari or Pashto with correct right-to-left layout, so that the platform feels native and accessible to me.

#### Acceptance Criteria

1. THE Platform SHALL provide a language switcher accessible from all platform-owned pages supporting English (en), Dari (fa), and Pashto (ps).
2. WHEN a user selects Dari or Pashto, THE Platform SHALL render all platform-owned page layouts in right-to-left direction.
3. WHEN a user selects English, THE Platform SHALL render all platform-owned page layouts in left-to-right direction.
4. THE Platform SHALL serve all user-facing display strings from locale resource files and SHALL NOT render hardcoded display strings in any component.
5. WHEN an authenticated user changes their language preference, THE Platform SHALL persist the selection to the user's profile and apply it on all subsequent sessions.
6. WHEN an unauthenticated visitor has no stored language preference, THE Platform SHALL default to English.
7. WHEN a user switches language, THE Platform SHALL apply the new language and layout direction on the current page without requiring a full page reload.

---

### Requirement 16: Slot Auto-Release Background Job

**User Story:** As a Club_Owner, I want booked slots to automatically become available again after the session ends, so that I do not have to manually free them.

#### Acceptance Criteria

1. WHEN a CONFIRMED Booking's session end time is reached, THE Platform SHALL set the associated Slot status to AVAILABLE.
2. WHEN a Slot is set to AVAILABLE by the auto-release process, THE Platform SHALL emit a slot.released event containing the Slot ID and Club_Owner ID.
3. IF the auto-release process fails to release a Slot, THEN THE Platform SHALL log the error with the Booking ID and Slot ID and retry the release after 5 seconds, doubling the delay on each subsequent failure, for up to 3 retry attempts after the initial failure.
4. IF all retry attempts are exhausted without success, THEN THE Platform SHALL emit a slot.release.failed event containing the Slot ID and Booking ID and leave the Slot status unchanged until manual resolution.
5. THE Platform SHALL NOT rely on client-side timers or manual Club_Owner action for Slot auto-release.

---

### Requirement 17: Slot Concurrency and Race Condition Prevention

**User Story:** As a Player, I want the booking system to guarantee that I cannot book a slot that another player is simultaneously booking, so that I am never charged for an unavailable slot.

#### Acceptance Criteria

1. WHEN a Player initiates a booking for a Slot, THE Platform SHALL attempt to acquire an exclusive lock on that Slot with a 5-minute TTL before any payment processing begins.
2. IF the lock cannot be acquired because another process holds it, THEN THE Platform SHALL immediately return a conflict error to the Player without initiating payment.
3. WHILE a Slot lock is held, THE Platform SHALL treat that Slot as unavailable to all other booking attempts.
4. WHEN a Booking is successfully CONFIRMED, THE Platform SHALL release the Slot lock and persist the Booking status atomically.
5. WHEN a payment fails or the 5-minute lock TTL expires without payment confirmation, THE Platform SHALL release the Slot lock, set the Slot status back to AVAILABLE, and record the Booking as FAILED.
6. THE Platform SHALL guarantee that at most one Booking per Slot reaches CONFIRMED status even under concurrent booking attempts.

---

### Requirement 18: Admin Dashboard

**User Story:** As an Admin, I want a dedicated internal dashboard to manage all platform entities and settings, so that I can operate and monitor the platform efficiently.

#### Acceptance Criteria

1. THE Admin_Dashboard SHALL be a separate Vite + React web application accessible only to authenticated Admin users.
2. THE Admin_Dashboard SHALL provide views to list, search by name or email, and filter by status all Users, Clubs, Teams, and Bookings.
3. WHEN an Admin blocks or unblocks a User, Club, or Team, THE Platform SHALL reject the action if the entity does not exist and return an error; otherwise THE Platform SHALL apply the status change and notify the affected entity.
4. THE Admin_Dashboard SHALL display all Platform_Config settings with their current values and valid input ranges, and allow the Admin to update any configurable value within those ranges.
5. THE Admin_Dashboard SHALL display an in-person payment tracking view listing all Bookings with payment method CASH, showing Club name, Player username, Slot date and time, amount owed in AFN, and payment status (PENDING_PAYMENT or CONFIRMED).
6. THE Admin_Dashboard SHALL display a revenue summary showing total Booking_Cut collected, total Team_Creation_Fees collected, and total Matchmaking_Fees collected for CONFIRMED transactions within a user-selected date range.
7. IF a request is made to the Admin_Dashboard API without a valid Admin JWT, THEN THE Platform SHALL return an Unauthorized response.
