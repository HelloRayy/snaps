import { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { getOreoAvatarUrl } from '@/utils/oreoAvatar';

export const FORCE_DEFAULT_AVATAR = false;

interface UserAvatarProps {
  avatarUrl?: string | null;
  name?: string | null;
  size?: number;
  borderRadius?: string;
  role?: string | null;
  className?: string;
  style?: React.CSSProperties;
}

export function UserAvatar({
  avatarUrl,
  name,
  size = 36,
  borderRadius = '50%',
  role,
  className = '',
  style = {},
}: UserAvatarProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [avatarUrl]);

  const cleanName = (name || '').trim();
  const iconSize = Math.max(14, Math.round(size * 0.54));

  const containerStyle: React.CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
    borderRadius,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
    userSelect: 'none',
    border: '1px solid var(--border, #3a3a3a)',
    backgroundColor: 'var(--raised, #333333)',
    color: 'var(--fg-muted, #aaaaaf)',
    ...style,
  };

  if (FORCE_DEFAULT_AVATAR || !avatarUrl || hasError) {
    return (
      <div
        className={`user-avatar ${className}`}
        style={containerStyle}
        aria-label={cleanName || 'User Avatar'}
        title={cleanName || undefined}
      >
        <User size={iconSize} strokeWidth={2} />
      </div>
    );
  }

  const fallbackOreoUrl = getOreoAvatarUrl(cleanName || 'siswa-snapan', {
    size,
    appearance: role === 'admin' ? 'dark' : 'light',
  });

  const finalSrc = avatarUrl || fallbackOreoUrl;

  return (
    <div
      className={`user-avatar ${className}`}
      style={containerStyle}
      aria-label={cleanName || 'User Avatar'}
    >
      <img
        src={finalSrc}
        alt={cleanName || 'Avatar'}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          borderRadius: 'inherit',
        }}
      />
    </div>
  );
}
