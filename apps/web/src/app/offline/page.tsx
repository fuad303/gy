'use client';

import { Typography, Button } from '@/design-system';

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 p-4">
      <div className="text-center max-w-md">
        {/* Offline Icon */}
        <svg
          className="w-24 h-24 mx-auto mb-6 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414"
          />
        </svg>

        <Typography variant="h1" className="mb-4">
          You're Offline
        </Typography>

        <Typography variant="body" className="text-gray-600 mb-8">
          It looks like you've lost your internet connection. Some features may not be available until you're back online.
        </Typography>

        <Button variant="primary" onClick={handleRetry} className="w-full">
          Try Again
        </Button>

        <div className="mt-8 p-4 bg-blue-50 rounded-lg">
          <Typography variant="caption" className="text-blue-800">
            💡 Tip: You can still browse previously viewed pages while offline.
          </Typography>
        </div>
      </div>
    </div>
  );
}

// Made with Bob