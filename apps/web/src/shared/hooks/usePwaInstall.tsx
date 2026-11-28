'use client';

import { useState, useEffect } from 'react';
import pwaService from '../services/pwa.service';

/**
 * Hook for PWA install functionality
 * Provides install prompt state and trigger function
 */
export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Initialize PWA service
    pwaService.init();

    // Check install state
    const checkInstallState = () => {
      setIsInstalled(pwaService.checkIfInstalled());
      setCanInstall(pwaService.canInstall());
    };

    checkInstallState();

    // Listen for install prompt availability
    const handleBeforeInstallPrompt = () => {
      setCanInstall(true);
    };

    // Listen for app installed
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setCanInstall(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<boolean> => {
    const result = await pwaService.showInstallPrompt();
    if (result) {
      setCanInstall(false);
    }
    return result;
  };

  return {
    canInstall,
    isInstalled,
    promptInstall,
  };
}

// Made with Bob