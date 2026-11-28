'use client';

import { useState, FormEvent } from 'react';
import { Button, Input } from '@/design-system';
import { useTranslations } from 'next-intl';

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSendMessage, disabled = false }: ChatInputProps) {
  const t = useTranslations('chat');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    
    const trimmedMessage = message.trim();
    if (!trimmedMessage || disabled) return;

    onSendMessage(trimmedMessage);
    setMessage('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <Input
        type="text"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={t('inputPlaceholder')}
        disabled={disabled}
        className="flex-1"
        maxLength={2000}
      />
      <Button
        type="submit"
        variant="primary"
        disabled={disabled || !message.trim()}
      >
        {t('send')}
      </Button>
    </form>
  );
}

// Made with Bob