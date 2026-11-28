'use client';

import { Typography, Avatar } from '@/design-system';
import { colors } from '@/design-system/tokens';
import { formatAfghanTime } from '@/shared/utils/afghan-time';
import type { ChatMessage } from '../types';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwnMessage: boolean;
}

export function MessageBubble({ message, isOwnMessage }: MessageBubbleProps) {
  const formattedTime = formatAfghanTime(message.sentAt);

  return (
    <div
      className={`flex gap-2 mb-4 ${
        isOwnMessage ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Avatar */}
      {!isOwnMessage && (
        <Avatar
          initials={
            message.sender?.fullName
              ?.split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2) || 'U'
          }
          size="sm"
        />
      )}

      {/* Message Content */}
      <div
        className={`flex flex-col max-w-[70%] ${
          isOwnMessage ? 'items-end' : 'items-start'
        }`}
      >
        {/* Sender Name (only for other users) */}
        {!isOwnMessage && message.sender && (
          <Typography variant="caption" className="text-gray-600 mb-1 px-3">
            {message.sender.fullName}
          </Typography>
        )}

        {/* Message Bubble */}
        <div
          className={`rounded-2xl px-4 py-2 ${
            isOwnMessage
              ? ''
              : 'bg-gray-100 text-gray-900'
          }`}
          style={isOwnMessage ? { backgroundColor: colors.accent, color: colors.primary } : undefined}
        >
          <Typography variant="body" className="whitespace-pre-wrap break-words">
            {message.body}
          </Typography>
        </div>

        {/* Timestamp */}
        <Typography variant="caption" className="text-gray-500 mt-1 px-3">
          {formattedTime}
        </Typography>
      </div>
    </div>
  );
}

// Made with Bob