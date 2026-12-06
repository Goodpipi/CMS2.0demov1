import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  templateOptionLabel,
  type PromptTemplate,
  type TemplateOption,
} from '@/lib/homePromptTemplates';
import '@/styles/home-prompt-template.css';

type SelectMenuProps = {
  options: TemplateOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  title?: string;
  triggerClassName: string;
  children: ReactNode;
};

/** 小下拉菜单。变量高亮和模态按钮共用同一套交互。 */
export function SelectMenu({
  options, value, onChange, ariaLabel, title, triggerClassName, children,
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className="prompt-menu-root" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${ariaLabel}：${options.find((option) => option.value === value)?.label ?? ''}`}
        onClick={() => setOpen((current) => !current)}
      >
        {children}
        <ChevronDown className="prompt-menu-caret" size={12} strokeWidth={2.4} aria-hidden />
      </button>
      {open && (
        <div className="prompt-menu" role="listbox" aria-label={ariaLabel}>
          {title && <p className="prompt-menu-title">{title}</p>}
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value || 'none'}
                type="button"
                role="option"
                aria-selected={selected}
                className={selected ? 'is-selected' : undefined}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className="prompt-menu-label">
                  {option.label}
                  {option.hint && <em>{option.hint}</em>}
                </span>
                {selected && <Check size={14} strokeWidth={2.4} aria-hidden />}
              </button>
            );
          })}
        </div>
      )}
    </span>
  );
}

type PromptTemplateEditorProps = {
  template: PromptTemplate;
  values: Record<string, string>;
  extra: string;
  onValueChange: (key: string, value: string) => void;
  onExtraChange: (value: string) => void;
  onSubmit: () => void;
};

/** 句子里的变量以高亮标签显示，点开小菜单就能改；末尾可以补充自由要求。 */
export function PromptTemplateEditor({
  template, values, extra, onValueChange, onExtraChange, onSubmit,
}: PromptTemplateEditorProps) {
  return (
    <div className="prompt-template" role="group" aria-label="提示词模板">
      {template.parts.map((part, index) => {
        if (typeof part === 'string') return <span key={index} className="prompt-template-text">{part}</span>;
        const item = template.variables.find((entry) => entry.key === part.variable);
        if (!item) return null;
        return (
          <SelectMenu
            key={index}
            options={item.options}
            value={values[item.key] ?? item.defaultValue}
            onChange={(next) => onValueChange(item.key, next)}
            ariaLabel={item.title}
            title={item.title}
            triggerClassName="prompt-chip"
          >
            {templateOptionLabel(template, item.key, values)}
          </SelectMenu>
        );
      })}
      <textarea
        className="prompt-template-extra"
        rows={1}
        value={extra}
        aria-label="补充要求"
        placeholder="补充要求（可选）"
        onChange={(event) => onExtraChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            onSubmit();
          }
        }}
      />
    </div>
  );
}
