import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { generationLangLabel } from '@/lib/generationLang';

const OPTIONS: Lang[] = ['zh', 'en'];

/** 生成按钮旁的语言选择器：地球图标 + 当前语言名称 */
export function GenerateLangSelect({
  value,
  onChange,
  disabled = false,
  label = '生成语言',
}: {
  value: Lang;
  onChange: (lang: Lang) => void;
  disabled?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="gen-lang-select" ref={rootRef} data-i18n-skip>
      <button
        type="button"
        className="gen-lang-trigger"
        aria-label={`${label}：${generationLangLabel(value)}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={label}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <Globe size={16} strokeWidth={1.85} aria-hidden />
        <span>{generationLangLabel(value)}</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden />
      </button>
      {open ? (
        <ul className="gen-lang-menu" role="listbox" aria-label={label}>
          {OPTIONS.map((lang) => (
            <li key={lang}>
              <button
                type="button"
                role="option"
                aria-selected={lang === value}
                className={lang === value ? 'is-selected' : undefined}
                onClick={() => {
                  setOpen(false);
                  if (lang !== value) onChange(lang);
                }}
              >
                <span>{generationLangLabel(lang)}</span>
                {lang === value ? <Check size={14} strokeWidth={2.2} aria-hidden /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
