import React from 'react';
import { ConfirmationChannel } from '../types';

interface ChannelIconProps {
  channel: ConfirmationChannel;
  className?: string;
}

export const ChannelIcon: React.FC<ChannelIconProps> = ({ channel, className = 'w-5 h-5' }) => {
  switch (channel) {
    case 'telegram':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M21.2 4.6L2.9 11.7c-.8.3-.8 1.4 0 1.7l4.6 1.6 1.7 5.2c.2.7 1.1.9 1.6.4l2.5-2.5 4.8 3.5c.6.4 1.5.1 1.7-.7L22.5 5.8c.2-.9-.6-1.6-1.3-1.2Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21.2 5.2L9.4 14.3l-.9 4.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'whatsapp':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.4 8.8c-.2-.5-.4-.5-.7-.5h-.6c-.2 0-.6.1-.8.4-.3.3-1 1-1 2.4s1.1 2.8 1.2 3c.2.2 2.1 3.3 5.1 4.5 2.5 1 3 .8 3.6.7.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4l-1.9-.9c-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.5-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'max':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M12 2.75C6.89 2.75 2.75 6.72 2.75 11.62c0 2.1.76 4.03 2.04 5.56-.14 1.38-.66 2.84-1.38 3.74a.5.5 0 0 0 .44.81c1.82-.15 3.6-.72 4.92-1.48 1.02.31 2.1.48 3.23.48 5.11 0 9.25-3.97 9.25-8.88 0-4.9-4.14-9.1-9.25-9.1Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M7.6 14.9V9.1l4.4 4.1 4.4-4.1v5.8"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'email':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="3"
            y="5"
            width="18"
            height="14"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M4.2 6.8L12 12.6l7.8-5.8"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'sms':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4.5 5.5h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4.5 3.2V17.5h-1a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M8.2 10.5h7.6M8.2 13.7h4.8"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};
