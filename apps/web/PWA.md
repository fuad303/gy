# PWA Setup - Maidan Web App

This document describes the Progressive Web App (PWA) implementation for the Maidan futsal booking platform.

## Overview

The Maidan web app is a fully functional PWA that can be installed on Android and iOS devices, providing:
- **Offline Support**: Browse previously viewed pages without internet
- **Home Screen Installation**: Add to home screen for app-like experience
- **Push Notifications**: Receive booking updates and match requests (requires FCM setup)
- **Background Sync**: Sync pending actions when connection is restored
- **Fast Loading**: Service worker caching for instant page loads

## Files Structure

```
apps/web/
├── public/
│   ├── manifest.json          # PWA manifest with app metadata
│   ├── sw.js                  # Service worker for offline support
│   └── icons/                 # App icons (72x72 to 512x512)
│       ├── icon-72x72.png
│       ├── icon-96x96.png
│       ├── icon-128x128.png
│       ├── icon-144x144.png
│       ├── icon-152x152.png
│       ├── icon-192x192.png
│       ├── icon-384x384.png
│       └── icon-512x512.png
├── src/
│   ├── app/
│   │   ├── layout.tsx         # PWA meta tags added here
│   │   └── offline/page.tsx   # Offline fallback page
│   └── shared/
│       ├── services/
│       │   └── pwa.service.ts # PWA lifecycle management
│       ├── hooks/
│       │   └── usePwaInstall.tsx # Install prompt hook
│       └── components/
│           └── InstallPrompt.tsx # Install banner component
```

## Features

### 1. Manifest Configuration

**File**: `public/manifest.json`

- **Name**: Maidan - Futsal Court Booking
- **Theme Color**: `#0D1B2A` (from design tokens)
- **Background Color**: `#0D1B2A`
- **Display Mode**: `standalone` (full-screen app experience)
- **Icons**: 8 sizes from 72x72 to 512x512 (maskable for Android)
- **Shortcuts**: Quick access to Courts, Bookings, and Teams
- **Screenshots**: For app store listings

### 2. Service Worker

**File**: `public/sw.js`

**Caching Strategy**:
- **Precache**: Essential assets (/, /offline, /manifest.json)
- **Runtime Cache**: Pages and assets visited by user
- **Network First**: Navigation requests (with offline fallback)
- **Cache First**: Static assets (images, scripts, styles)
- **Network Only**: API requests (no caching)

**Features**:
- Automatic cache cleanup on activation
- Offline fallback to `/offline` page
- Push notification handling
- Background sync support (placeholder)

### 3. Install Prompt

**Component**: `InstallPrompt.tsx`

- Appears as bottom banner when app is installable
- Shows app icon, name, and description
- "Install" and "Not Now" buttons
- Dismissible (stores preference in localStorage)
- Auto-hides after installation

**Hook**: `usePwaInstall.tsx`

```typescript
const { canInstall, isInstalled, promptInstall } = usePwaInstall();
```

### 4. PWA Service

**File**: `pwa.service.ts`

**Methods**:
- `init()` - Register service worker and setup listeners
- `checkIfInstalled()` - Check if app is installed
- `canInstall()` - Check if install prompt is available
- `showInstallPrompt()` - Trigger install prompt
- `requestNotificationPermission()` - Request push notification permission
- `getFCMToken()` - Get Firebase Cloud Messaging token (placeholder)
- `unregister()` - Unregister service worker (for development)

## Installation Flow

1. User visits the web app
2. Service worker registers automatically
3. After a few visits, browser shows install prompt
4. `InstallPrompt` banner appears at bottom
5. User clicks "Install"
6. App is added to home screen
7. User can launch app from home screen (standalone mode)

## Offline Support

When offline:
1. Service worker intercepts fetch requests
2. Returns cached responses for previously visited pages
3. If no cache exists, returns `/offline` page
4. API requests fail gracefully (handled by app)
5. When connection restored, app resumes normal operation

## Push Notifications (Future)

**Requirements**:
- Firebase Cloud Messaging (FCM) setup
- VAPID keys configuration
- Backend integration for sending notifications

**Implementation**:
1. User grants notification permission
2. App requests FCM token
3. Token sent to backend and stored
4. Backend sends notifications via FCM
5. Service worker receives push events
6. Notifications displayed to user

**Notification Types**:
- Booking confirmations
- Match request updates
- Payment confirmations
- Team invitations
- Chat messages (when app is closed)

## Testing

### Local Testing

```bash
# Build the app
npm run build

# Serve with HTTPS (required for service workers)
npx serve -s out -p 3000 --ssl-cert cert.pem --ssl-key key.pem
```

### Chrome DevTools

1. Open DevTools → Application tab
2. Check "Service Workers" section
3. Verify service worker is registered
4. Test offline mode with "Offline" checkbox
5. Check "Manifest" section for PWA metadata
6. Use "Add to Home Screen" to test install

### Lighthouse Audit

```bash
# Run Lighthouse PWA audit
npx lighthouse https://localhost:3000 --view
```

**Target Scores**:
- PWA: 100
- Performance: 90+
- Accessibility: 95+
- Best Practices: 95+
- SEO: 100

## Icon Generation

Icons should be generated from a single source (1024x1024 PNG) using a tool like:
- [PWA Asset Generator](https://github.com/elegantapp/pwa-asset-generator)
- [RealFaviconGenerator](https://realfavicongenerator.net/)

**Required Sizes**:
- 72x72, 96x96, 128x128, 144x144, 152x152, 192x192, 384x384, 512x512

**Design Guidelines**:
- Use brand colors (#0D1B2A background, #E8FF47 accent)
- Simple, recognizable icon
- Works well at small sizes
- Maskable safe zone (80% of canvas)

## Browser Support

| Feature | Chrome | Safari | Firefox | Edge |
|---------|--------|--------|---------|------|
| Service Worker | ✅ | ✅ | ✅ | ✅ |
| Manifest | ✅ | ✅ | ✅ | ✅ |
| Install Prompt | ✅ | ❌* | ❌ | ✅ |
| Push Notifications | ✅ | ✅** | ✅ | ✅ |
| Background Sync | ✅ | ❌ | ❌ | ✅ |

*Safari uses "Add to Home Screen" from share menu
**Safari 16.4+ on iOS/macOS

## Deployment Checklist

- [ ] Generate all required icon sizes
- [ ] Update manifest.json with production URLs
- [ ] Configure HTTPS (required for service workers)
- [ ] Set up Firebase for FCM (if using push notifications)
- [ ] Test install flow on Android and iOS
- [ ] Run Lighthouse PWA audit
- [ ] Test offline functionality
- [ ] Verify service worker caching strategy
- [ ] Add app to Google Play Store (TWA)
- [ ] Submit to Apple App Store (if using Capacitor)

## Troubleshooting

### Service Worker Not Registering

- Check HTTPS is enabled (required)
- Verify `sw.js` is in `public/` folder
- Check browser console for errors
- Clear cache and hard reload

### Install Prompt Not Showing

- Visit site multiple times (engagement requirement)
- Check manifest.json is valid
- Verify all required icons exist
- Use Chrome DevTools → Application → Manifest

### Offline Mode Not Working

- Check service worker is active
- Verify caching strategy in `sw.js`
- Test with DevTools offline mode
- Check cache storage in DevTools

### Push Notifications Not Working

- Verify notification permission granted
- Check FCM configuration
- Verify VAPID keys are correct
- Test with FCM console

## Made with Bob