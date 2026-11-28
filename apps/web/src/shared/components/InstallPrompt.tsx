'use client';

import { useState, useEffect } from 'react';
import { Button, Typography } from '@/design-system';
import { usePwaInstall } from '../hooks/usePwaInstall';

/**
 * Install Prompt Banner
 * Shows a banner prompting users to install the PWA
 * Only appears when app is installable and not yet installed
 */
export function InstallPrompt() {
  const { canInstall, promptInstall } = usePwaInstall();
  const [isDismissed, setIsDismissed] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  // Check if user has previously dismissed the prompt
  useEffect(() => {
    const dismissed = localStorage.getItem('pwa-install-dismissed');
    if (dismissed === 'true') {
      setIsDismissed(true);
    }
  }, []);

  const handleInstall = async () => {
    setIsInstalling(true);
    const result = await promptInstall();
    setIsInstalling(false);
    
    if (result) {
      // User accepted - banner will auto-hide via canInstall becoming false
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    localStorage.setItem('pwa-install-dismissed', 'true');
  };

  // Don't show if dismissed or can't install
  if (isDismissed || !canInstall) {
    return null;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-r from-[#0D1B2A] to-[#1A3A5C] text-white p-4 shadow-lg">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          {/* App Icon */}
          <div className="w-12 h-12 bg-[#E8FF47] rounded-lg flex items-center justify-center flex-shrink-0">
            <svg className="w-8 h-8 text-[#0D1B2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
              />
            </svg>
          </div>

          {/* Text */}
          <div className="flex-1 min-w-0">
            <Typography variant="h4" className="text-white mb-1">
              Install Maidan
            </Typography>
            <Typography variant="caption" className="text-gray-300">
              Add to your home screen for quick access and offline support
            </Typography>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDismiss}
            className="hidden sm:block"
          >
            Not Now
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleInstall}
            disabled={isInstalling}
          >
            {isInstalling ? 'Installing...' : 'Install'}
          </Button>
        </div>

        {/* Close button for mobile */}
        <button
          onClick={handleDismiss}
          className="sm:hidden text-gray-300 hover:text-white"
          aria-label="Dismiss"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// Made with Bob