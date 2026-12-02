import React from 'react';
import { ConfirmationChannel } from '../types';

const CHANNEL_ICON_SRC: Record<ConfirmationChannel, string> = {
  telegram: '/assets/icons/channels/telegram.svg',
  whatsapp: '/assets/icons/channels/whatsapp.svg',
  max: '/assets/icons/channels/max.svg',
  email: '/assets/icons/channels/email.svg',
  sms: '/assets/icons/channels/sms.svg',
};

interface ChannelIconProps {
  channel: ConfirmationChannel;
  className?: string;
}

export const ChannelIcon: React.FC<ChannelIconProps> = ({ channel, className = 'w-5 h-5' }) => {
  const src = CHANNEL_ICON_SRC[channel] ?? CHANNEL_ICON_SRC.telegram;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`object-contain select-none shrink-0 ${className}`}
    />
  );
};
