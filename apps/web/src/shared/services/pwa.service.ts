/**
 * PWA Service
 * Handles service worker registration, install prompt, and PWA lifecycle
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

class PWAService {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private isInstalled = false;
  private isInitialized = false;
  private beforeInstallPromptHandler: ((e: Event) => void) | null = null;
  private appInstalledHandler: (() => void) | null = null;

  /**
   * Initialize PWA service
   * Registers service worker and sets up install prompt
   * Safe to call multiple times - only initializes once
   */
  async init(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }

    // Prevent duplicate initialization
    if (this.isInitialized) {
      console.log('PWA service already initialized');
      return;
    }

    this.isInitialized = true;

    // Check if already installed
    this.isInstalled = this.checkIfInstalled();

    // Register service worker
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });
        console.log('Service Worker registered:', registration.scope);

        // Check for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // New service worker available
                console.log('New service worker available');
                this.notifyUpdate();
              }
            });
          }
        });
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }

    // Listen for install prompt (store reference for cleanup)
    this.beforeInstallPromptHandler = (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      console.log('Install prompt ready');
    };
    window.addEventListener('beforeinstallprompt', this.beforeInstallPromptHandler);

    // Listen for app installed event (store reference for cleanup)
    this.appInstalledHandler = () => {
      console.log('PWA installed');
      this.isInstalled = true;
      this.deferredPrompt = null;
    };
    window.addEventListener('appinstalled', this.appInstalledHandler);
  }

  /**
   * Check if app is installed
   */
  checkIfInstalled(): boolean {
    // Check if running in standalone mode
    if (window.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }

    // Check if running as PWA on iOS
    if ((window.navigator as any).standalone === true) {
      return true;
    }

    return false;
  }

  /**
   * Check if install prompt is available
   */
  canInstall(): boolean {
    return !this.isInstalled && this.deferredPrompt !== null;
  }

  /**
   * Show install prompt
   */
  async showInstallPrompt(): Promise<boolean> {
    if (!this.deferredPrompt) {
      console.warn('Install prompt not available');
      return false;
    }

    try {
      await this.deferredPrompt.prompt();
      const { outcome } = await this.deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        console.log('User accepted install prompt');
        this.deferredPrompt = null;
        return true;
      } else {
        console.log('User dismissed install prompt');
        return false;
      }
    } catch (error) {
      console.error('Error showing install prompt:', error);
      return false;
    }
  }

  /**
   * Notify user about service worker update
   */
  private notifyUpdate(): void {
    // You can show a toast or modal here
    console.log('New version available. Refresh to update.');
  }

  /**
   * Request notification permission
   */
  async requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('Notifications not supported');
      return 'denied';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission;
    }

    return Notification.permission;
  }

  /**
   * Get FCM token (placeholder - requires Firebase setup)
   */
  async getFCMToken(): Promise<string | null> {
    // This would integrate with Firebase Cloud Messaging
    // For now, return null as FCM setup requires Firebase config
    console.log('FCM token retrieval - requires Firebase configuration');
    return null;
  }

  /**
   * Check if notifications are enabled
   */
  areNotificationsEnabled(): boolean {
    return 'Notification' in window && Notification.permission === 'granted';
  }

  /**
   * Cleanup event listeners
   */
  cleanup(): void {
    if (typeof window === 'undefined') {
      return;
    }

    if (this.beforeInstallPromptHandler) {
      window.removeEventListener('beforeinstallprompt', this.beforeInstallPromptHandler);
      this.beforeInstallPromptHandler = null;
    }

    if (this.appInstalledHandler) {
      window.removeEventListener('appinstalled', this.appInstalledHandler);
      this.appInstalledHandler = null;
    }

    this.isInitialized = false;
  }

  /**
   * Unregister service worker (for development/testing)
   */
  async unregister(): Promise<void> {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
      }
      console.log('Service workers unregistered');
    }
    this.cleanup();
  }
}

// Singleton instance
const pwaService = new PWAService();
export default pwaService;

// Made with Bob