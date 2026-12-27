import React from 'react';
import { getDbFullMessage } from '../utils/storage';

export default function DbFullBanner({ dbFull, role = 'client', compact = false }) {
  if (!dbFull) return null;

  const message = getDbFullMessage(role);

  return (
    <div
      role="alert"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 9998,
        pointerEvents: 'none',
        padding: compact ? '6px 10px 0' : '8px 12px 0',
      }}
    >
      <div
        style={{
          pointerEvents: 'auto',
          maxWidth: '960px',
          margin: '0 auto',
          background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)',
          color: '#ffffff',
          border: '1.5px solid #fca5a5',
          borderRadius: '10px',
          padding: compact ? '7px 12px' : '9px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          fontSize: compact ? '12px' : '13px',
          fontWeight: '800',
          textAlign: 'center',
          boxShadow: '0 8px 24px rgba(185, 28, 28, 0.45)',
        }}
      >
        <span>🚨</span>
        <span>{message}</span>
      </div>
    </div>
  );
}
