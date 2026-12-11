export type UserAvatarId = 'cloud' | 'mint-bear' | 'inspire-cat';

export interface UserAvatarOption {
  id: UserAvatarId;
  name: string;
}

export const USER_AVATAR_OPTIONS: UserAvatarOption[] = [
  { id: 'cloud', name: '云团' },
  { id: 'mint-bear', name: '薄荷熊' },
  { id: 'inspire-cat', name: '灵感猫' },
];

const AVATAR_KEY = 'acp_user_avatar_v1';

export function loadUserAvatarId(): UserAvatarId {
  try {
    const raw = localStorage.getItem(AVATAR_KEY);
    if (raw === 'cloud' || raw === 'mint-bear' || raw === 'inspire-cat') return raw;
  } catch {
    /* ignore */
  }
  return 'cloud';
}

export function saveUserAvatarId(id: UserAvatarId): void {
  localStorage.setItem(AVATAR_KEY, id);
}
