import type { UserAvatarId } from '@/lib/userAvatars';

export function UserAvatarArt({ id, className }: { id: UserAvatarId; className?: string }) {
  if (id === 'mint-bear') {
    return (
      <svg className={className} viewBox="0 0 120 120" aria-hidden>
        <defs>
          <radialGradient id="mint-bear-glow" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#dff7c8" />
            <stop offset="100%" stopColor="#b7e48a" />
          </radialGradient>
        </defs>
        <ellipse cx="60" cy="98" rx="34" ry="8" fill="rgb(16 56 79 / 0.08)" />
        <circle cx="34" cy="38" r="14" fill="#7bc24a" />
        <circle cx="86" cy="38" r="14" fill="#7bc24a" />
        <circle cx="34" cy="38" r="8" fill="#c8ef9d" />
        <circle cx="86" cy="38" r="8" fill="#c8ef9d" />
        <ellipse cx="60" cy="62" rx="36" ry="34" fill="url(#mint-bear-glow)" />
        <ellipse cx="60" cy="72" rx="18" ry="14" fill="#eef9dc" />
        <circle cx="48" cy="58" r="4.5" fill="#1f4d2c" />
        <circle cx="72" cy="58" r="4.5" fill="#1f4d2c" />
        <ellipse cx="60" cy="70" rx="5" ry="3.5" fill="#3f7a45" />
        <path d="M52 78c4.5 5 11.5 5 16 0" fill="none" stroke="#3f7a45" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === 'inspire-cat') {
    return (
      <svg className={className} viewBox="0 0 120 120" aria-hidden>
        <defs>
          <radialGradient id="inspire-cat-glow" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stopColor="#d7f4ff" />
            <stop offset="100%" stopColor="#7ed0f5" />
          </radialGradient>
        </defs>
        <ellipse cx="60" cy="98" rx="34" ry="8" fill="rgb(16 56 79 / 0.08)" />
        <path d="M28 52 L38 18 L52 44 Z" fill="#5eb8e6" />
        <path d="M92 52 L82 18 L68 44 Z" fill="#5eb8e6" />
        <path d="M32 46 L40 28 L48 44 Z" fill="#c9ecfb" />
        <path d="M88 46 L80 28 L72 44 Z" fill="#c9ecfb" />
        <ellipse cx="60" cy="64" rx="34" ry="32" fill="url(#inspire-cat-glow)" />
        <ellipse cx="46" cy="62" rx="8" ry="10" fill="#fff" />
        <ellipse cx="74" cy="62" rx="8" ry="10" fill="#fff" />
        <circle cx="48" cy="64" r="3.2" fill="#16384f" />
        <circle cx="76" cy="64" r="3.2" fill="#16384f" />
        <path d="M60 70c-2 4-6 6-10 5" fill="none" stroke="#2f6f8f" strokeWidth="2" strokeLinecap="round" />
        <path d="M60 70c2 4 6 6 10 5" fill="none" stroke="#2f6f8f" strokeWidth="2" strokeLinecap="round" />
        <path d="M48 84c6 5 18 5 24 0" fill="none" stroke="#2f6f8f" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden>
      <defs>
        <radialGradient id="cloud-glow" cx="50%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#e8f7ff" />
          <stop offset="100%" stopColor="#cfefff" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="98" rx="34" ry="8" fill="rgb(16 56 79 / 0.08)" />
      <circle cx="40" cy="58" r="22" fill="url(#cloud-glow)" />
      <circle cx="62" cy="48" r="26" fill="url(#cloud-glow)" />
      <circle cx="84" cy="60" r="20" fill="url(#cloud-glow)" />
      <ellipse cx="62" cy="68" rx="36" ry="24" fill="url(#cloud-glow)" />
      <circle cx="50" cy="62" r="4" fill="#16384f" />
      <circle cx="74" cy="62" r="4" fill="#16384f" />
      <circle cx="51.5" cy="61" r="1.2" fill="#fff" />
      <circle cx="75.5" cy="61" r="1.2" fill="#fff" />
      <path d="M54 74c5 5.5 13 5.5 18 0" fill="none" stroke="#1f6f96" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="42" cy="72" r="4" fill="#ffb4c8" opacity="0.55" />
      <circle cx="86" cy="72" r="4" fill="#ffb4c8" opacity="0.55" />
    </svg>
  );
}
