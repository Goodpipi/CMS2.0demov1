import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronDown, X } from 'lucide-react';
import type { UserRole } from '@/types/review';
import { ACCOUNT_PROFILES } from '@/lib/userAccount';
import {
  USER_AVATAR_OPTIONS,
  loadUserAvatarId,
  saveUserAvatarId,
  type UserAvatarId,
} from '@/lib/userAvatars';
import { setLang, type Lang } from '@/lib/i18n';
import { useLang } from './LanguageToggle';
import { UserAvatarArt } from './UserAvatarArt';

function roleLabel(role: UserRole): string {
  if (role === 'ops') return '超级管理员';
  return ACCOUNT_PROFILES[role].title;
}

function accountLoginId(role: UserRole): string {
  const email = ACCOUNT_PROFILES[role].email;
  const local = email.split('@')[0] || ACCOUNT_PROFILES[role].cwid.toLowerCase();
  return local.replace(/\./g, '');
}

interface UserAccountMenuProps {
  role: UserRole;
  onLogout: () => void;
  onOpenChange?: (open: boolean) => void;
  canOpenAdmin?: boolean;
  onOpenAdmin?: () => void;
}

export function UserAccountMenu({
  role,
  onLogout,
  onOpenChange,
  canOpenAdmin = false,
  onOpenAdmin,
}: UserAccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [avatarId, setAvatarId] = useState<UserAvatarId>(() => loadUserAvatarId());
  const [coords, setCoords] = useState({ top: 0, right: 16, bottom: null as number | null });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const account = ACCOUNT_PROFILES[role];
  const lang = useLang();
  const loginId = accountLoginId(role);
  const greetingName = role === 'ops' ? 'dongchang' : loginId;

  useEffect(() => {
    document.body.classList.toggle('account-menu-open', open);
    onOpenChange?.(open);
    return () => {
      document.body.classList.remove('account-menu-open');
      onOpenChange?.(false);
    };
  }, [open, onOpenChange]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const panelWidth = Math.min(560, window.innerWidth - 24);
      const below = window.innerHeight - rect.bottom;
      const openUp = below < 420 && rect.top > 260;
      const right = Math.round(Math.max(12, Math.min(window.innerWidth - panelWidth - 12, window.innerWidth - rect.right)));
      setCoords({
        top: openUp ? 0 : Math.round(rect.bottom + 10),
        bottom: openUp ? Math.round(window.innerHeight - rect.top + 10) : null,
        right,
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pickAvatar = (id: UserAvatarId) => {
    setAvatarId(id);
    saveUserAvatarId(id);
  };

  return (
    <div className="user-account-menu">
      <button
        ref={triggerRef}
        type="button"
        className={`user-account-trigger ${open ? 'open' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="user-account-avatar is-art" aria-hidden>
          <UserAvatarArt id={avatarId} className="user-account-avatar-art" />
        </span>
        <span className="user-account-trigger-copy">
          <strong>{account.name}</strong>
          <span>{account.dept}</span>
        </span>
        <ChevronDown className="user-account-caret h-3.5 w-3.5" strokeWidth={2.2} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            className="user-account-panel user-account-panel-card"
            role="dialog"
            aria-label="个人信息"
            style={{
              position: 'fixed',
              top: coords.bottom == null ? coords.top : 'auto',
              bottom: coords.bottom ?? 'auto',
              right: coords.right,
              zIndex: 80,
            }}
          >
            <header className="user-account-card-head">
              <h3>{`你好，${greetingName}。`}</h3>
              <button
                type="button"
                className="user-account-card-close"
                aria-label="关闭"
                onClick={() => setOpen(false)}
              >
                <X size={18} strokeWidth={2.2} aria-hidden />
              </button>
            </header>

            <section className="user-account-avatar-section" aria-label="你的头像">
              <div className="user-account-avatar-copy">
                <strong>你的头像</strong>
                <span>头像选择仅保存在当前浏览器。</span>
              </div>
              <div className="user-account-avatar-grid" role="radiogroup" aria-label="选择头像">
                {USER_AVATAR_OPTIONS.map((item) => {
                  const selected = avatarId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`user-account-avatar-card${selected ? ' is-selected' : ''}`}
                      onClick={() => pickAvatar(item.id)}
                    >
                      <UserAvatarArt id={item.id} className="user-account-avatar-card-art" />
                      <span>{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="user-account-meta-row">
              <div className="user-account-meta-tile">
                <span className="user-account-meta-label">当前角色</span>
                <strong>{roleLabel(role)}</strong>
                <em>{`账号 ${greetingName}`}</em>
              </div>
              <label className="user-account-meta-tile user-account-lang-tile">
                <span className="user-account-meta-label">界面语言</span>
                <select
                  className="user-account-lang-select"
                  value={lang}
                  aria-label="界面语言"
                  onChange={(event) => setLang(event.target.value as Lang)}
                >
                  <option value="zh">简体中文</option>
                  <option value="en">English</option>
                </select>
              </label>
            </div>

            <footer className="user-account-card-foot">
              <button
                type="button"
                className="user-account-continue"
                onClick={() => setOpen(false)}
              >
                继续创作
                <ArrowRight size={16} strokeWidth={2.2} aria-hidden />
              </button>
              <div className="user-account-card-links">
                {canOpenAdmin && onOpenAdmin ? (
                  <button
                    type="button"
                    className="user-account-link"
                    onClick={() => {
                      setOpen(false);
                      onOpenAdmin();
                    }}
                  >
                    后台管理
                  </button>
                ) : null}
                <button
                  type="button"
                  className="user-account-link is-danger"
                  onClick={() => {
                    setOpen(false);
                    onLogout();
                  }}
                >
                  退出登录
                </button>
              </div>
            </footer>
          </div>,
          document.body
        )}
    </div>
  );
}
