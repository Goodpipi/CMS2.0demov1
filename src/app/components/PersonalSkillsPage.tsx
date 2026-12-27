import { readMember } from "@/lib/posterFiles";
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, FilePenLine, Search, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { ConfirmModal } from '@/app/components/ConfirmModal';
import {
  formatSkillAddedTime,
  loadPersonalSkills,
  mockParseSkillZip,
  savePersonalSkills,
  skillSourceLabel,
  SKILL_MODALITY_OPTIONS,
  SKILL_TEMPLATE_PRESETS,
  type PersonalSkill,
  type SkillModality,
} from '@/lib/personalSkills';

interface PersonalSkillsPageProps {
  onBack: () => void;
  onNotify?: (message: string) => void;
}

function ModalityPicker({
  value,
  onChange,
}: {
  value: SkillModality[];
  onChange: (next: SkillModality[]) => void;
}) {
  return (
    <div className="skill-modality-row" role="group" aria-label="适用模态">
      {SKILL_MODALITY_OPTIONS.map((option) => {
        const checked = value.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            className={cn('skill-modality-chip', checked && 'is-on')}
            aria-pressed={checked}
            onClick={() =>
              onChange(checked ? value.filter((item) => item !== option.id) : [...value, option.id])
            }
          >
            <span className="skill-modality-check" aria-hidden>
              {checked ? '●' : '○'}
            </span>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function UploadSkillModal({
  open,
  onClose,
  onUploaded,
}: {
  open: boolean;
  onClose: () => void;
  onUploaded: (skill: PersonalSkill) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [version, setVersion] = useState('');
  const [description, setDescription] = useState('');
  const [modalities, setModalities] = useState<SkillModality[]>([]);
  const [releaseNotes, setReleaseNotes] = useState('');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setName('');
    setVersion('');
    setDescription('');
    setModalities([]);
    setReleaseNotes('');
    setError('');
    setDragging(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const applyFile = (next: File | null) => {
    if (!next) return;
    if (!/\.zip$/i.test(next.name)) {
      setError('请上传 ZIP 格式的 Skill 包');
      return;
    }
    const parsed = mockParseSkillZip(next);
    setFile(next);
    setName(parsed.name);
    setVersion(parsed.version);
    setDescription(parsed.description);
    setError('');
  };

  const confirmUpload = async () => {
    if (!file) {
      setError('请先选择 ZIP 文件');
      return;
    }
    if (!name.trim() || !version.trim()) {
      setError('请确认名称与版本（可由 SKILL.md 自动识别）');
      return;
    }
    let body:string;
    try {
      body=(await readMember(file,/(^|\/)SKILL\.md$/i,64000)).trim();
      if (!body) throw new Error('SKILL.md 没有正文。');
    } catch (e) {
      setError(e instanceof Error?e.message:'无法读取 SKILL.md');
      return;
    }
    onUploaded({
      body,
      id: `skill-${Date.now()}`,
      name: name.trim(),
      version: version.trim(),
      description: description.trim(),
      modalities,
      releaseNotes: releaseNotes.trim(),
      fileName: file.name,
      source: 'upload',
      addedAt: Date.now(),
    });
  };

  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal confirm-modal skill-upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="skill-upload-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="skill-upload-head">
          <div>
            <h3 id="skill-upload-title">上传 Skill</h3>
            <p className="confirm-modal-message">上传到我的 Skill。名称、版本与描述由 SKILL.md 自动识别。</p>
          </div>
          <button
            type="button"
            data-action="quiet"
            data-icon-only
            className="skill-upload-close"
            aria-label="关闭"
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        <button
          type="button"
          className={cn('skill-upload-dropzone', dragging && 'is-dragging', file && 'has-file')}
          onClick={() => fileRef.current?.click()}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            applyFile(event.dataTransfer.files?.[0] ?? null);
          }}
        >
          <span className="skill-upload-drop-icon" aria-hidden>
            <Upload className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <strong>{file ? file.name : '拖入 ZIP 或点击选择文件'}</strong>
          <span>{file ? '可重新选择其他 ZIP 包' : '包内根目录需包含 SKILL.md'}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept=".zip,application/zip"
          aria-label="选择 Skill ZIP"
          onChange={(event) => {
            applyFile(event.target.files?.[0] ?? null);
            event.target.value = '';
          }}
        />

        <div className="skill-upload-grid">
          <label className="skill-upload-field">
            <span>名称</span>
            <input className="input" value={name} placeholder="自动识别" onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="skill-upload-field">
            <span>版本</span>
            <input
              className="input"
              value={version}
              placeholder="自动识别"
              onChange={(event) => setVersion(event.target.value)}
            />
          </label>
        </div>

        <label className="skill-upload-field">
          <span>描述</span>
          <textarea
            className="input skill-upload-textarea"
            rows={3}
            value={description}
            placeholder="自动识别"
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        <div className="skill-upload-field">
          <span>
            适用模态 <em>（可选；不选时在聊天中手动加载）</em>
          </span>
          <ModalityPicker value={modalities} onChange={setModalities} />
        </div>

        <label className="skill-upload-field">
          <span>发布说明</span>
          <textarea
            className="input skill-upload-textarea"
            rows={3}
            value={releaseNotes}
            placeholder="说明本次版本的内容调整"
            onChange={(event) => setReleaseNotes(event.target.value)}
          />
        </label>

        {error ? (
          <p className="library-upload-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="quick-row confirm-modal-actions skill-upload-actions">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button data-action="primary" type="button" className="btn primary" onClick={confirmUpload}>
            确认上传
          </button>
        </div>
      </div>
    </div>
  );
}

function TemplateSkillModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (skill: PersonalSkill) => void;
}) {
  const blank = SKILL_TEMPLATE_PRESETS[0];
  const [presetId, setPresetId] = useState(blank.id);
  const [name, setName] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [description, setDescription] = useState('');
  const [modalities, setModalities] = useState<SkillModality[]>([]);
  const [releaseNotes, setReleaseNotes] = useState('');
  const [body, setBody] = useState(blank.body);
  const [error, setError] = useState('');

  const applyPreset = (id: string) => {
    const preset = SKILL_TEMPLATE_PRESETS.find((item) => item.id === id) || blank;
    setPresetId(preset.id);
    setName(preset.name);
    setVersion(preset.version);
    setDescription(preset.description);
    setModalities([...preset.modalities]);
    setReleaseNotes(preset.releaseNotes);
    setBody(preset.body);
    setError('');
  };

  useEffect(() => {
    if (!open) return;
    applyPreset('blank');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const save = () => {
    if (!name.trim()) {
      setError('请填写 Skill 名称');
      return;
    }
    if (!version.trim()) {
      setError('请填写版本号');
      return;
    }
    if (!body.trim()) {
      setError('请填写 Skill 正文（说明何时使用、怎么执行）');
      return;
    }
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    onSaved({
      id: `skill-${Date.now()}`,
      name: name.trim(),
      version: version.trim(),
      description: description.trim(),
      modalities,
      releaseNotes: releaseNotes.trim(),
      fileName: `${slug || 'skill'}.md`,
      source: 'template',
      body: body.trim(),
      addedAt: Date.now(),
    });
  };

  return (
    <div
      className="modal-bg show"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal confirm-modal skill-upload-modal skill-template-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="skill-template-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="skill-upload-head">
          <div>
            <h3 id="skill-template-title">从模板新建</h3>
            <p className="confirm-modal-message">
              先选一个预设打底，再手填名称与正文。正文可直接写自然语言，保存后加入「我的 Skill」。
            </p>
          </div>
          <button
            type="button"
            data-action="quiet"
            data-icon-only
            className="skill-upload-close"
            aria-label="关闭"
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        <div className="skill-template-presets" role="listbox" aria-label="Skill 模板">
          {SKILL_TEMPLATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              role="option"
              aria-selected={presetId === preset.id}
              className={cn('skill-template-preset', presetId === preset.id && 'is-on')}
              onClick={() => applyPreset(preset.id)}
            >
              <strong>{preset.label}</strong>
              <span>{preset.hint}</span>
            </button>
          ))}
        </div>

        <div className="skill-template-form">
          <div className="skill-upload-grid">
            <label className="skill-upload-field">
              <span>名称</span>
              <input
                className="input"
                value={name}
                placeholder="例如：医学演示文稿语气校准"
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="skill-upload-field">
              <span>版本</span>
              <input
                className="input"
                value={version}
                placeholder="1.0.0"
                onChange={(event) => setVersion(event.target.value)}
              />
            </label>
          </div>

          <label className="skill-upload-field">
            <span>描述</span>
            <textarea
              className="input skill-upload-textarea"
              rows={2}
              value={description}
              placeholder="一句话说明这个 Skill 解决什么问题"
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          <div className="skill-upload-field">
            <span>
              适用模态 <em>（可选；不选时在聊天中手动加载）</em>
            </span>
            <ModalityPicker value={modalities} onChange={setModalities} />
          </div>

          <label className="skill-upload-field">
            <span>
              Skill 正文 <em>（可用自然语言写清何时使用、怎么执行、输出要求）</em>
            </span>
            <textarea
              className="input skill-upload-textarea skill-body-textarea"
              rows={12}
              value={body}
              placeholder="直接用自然语言写即可，例如：何时使用、执行步骤、输出要求…"
              onChange={(event) => setBody(event.target.value)}
            />
          </label>

          <label className="skill-upload-field">
            <span>发布说明</span>
            <textarea
              className="input skill-upload-textarea"
              rows={2}
              value={releaseNotes}
              placeholder="说明本次版本的内容调整（可选）"
              onChange={(event) => setReleaseNotes(event.target.value)}
            />
          </label>
        </div>

        {error ? (
          <p className="library-upload-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="quick-row confirm-modal-actions skill-upload-actions">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button data-action="primary" type="button" className="btn primary" onClick={save}>
            保存为 Skill
          </button>
        </div>
      </div>
    </div>
  );
}

export function PersonalSkillsPage({ onBack, onNotify }: PersonalSkillsPageProps) {
  const [skills, setSkills] = useState<PersonalSkill[]>(() => loadPersonalSkills());
  const [query, setQuery] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PersonalSkill | null>(null);

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return skills;
    return skills.filter((skill) => {
      const modalityText = skill.modalities
        .map((id) => SKILL_MODALITY_OPTIONS.find((item) => item.id === id)?.label || id)
        .join(' ');
      return `${skill.name} ${skill.version} ${skill.description} ${skill.fileName} ${skillSourceLabel(skill)} ${modalityText}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [skills, query]);

  const persist = (next: PersonalSkill[]) => {
    const sorted = [...next].sort((a, b) => b.addedAt - a.addedAt);
    setSkills(sorted);
    savePersonalSkills(sorted);
  };

  const addSkill = (skill: PersonalSkill, message: string) => {
    persist([skill, ...skills.filter((item) => item.name !== skill.name)]);
    onNotify?.(message);
  };

  return (
    <div className="page relative z-10 px-6 pb-8 lg:px-10">
      <button
        data-pearl-action
        type="button"
        className="mb-4 inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground transition hover:text-primary"
        onClick={onBack}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        返回首页
      </button>

      <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="wb-page-badge grid h-11 w-11 place-items-center rounded-2xl">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-[28px] font-semibold tracking-tight text-foreground">我的 Skill</h2>
              <p className="mt-0.5 max-w-xl text-[12.5px] text-muted-foreground">
                可上传 ZIP，或从模板手填新建。绑定适用模态后可在对应产物流程中使用，也可在聊天中手动加载。
              </p>
            </div>
          </div>
          <div className="text-[12px] text-muted-foreground">
            共 <strong className="text-foreground">{skills.length}</strong> 个 Skill
            {visible.length !== skills.length ? ` · 当前显示 ${visible.length} 个` : ''}
          </div>
        </div>

        <div className="flex w-full max-w-2xl flex-col gap-2">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索名称、描述、模态…"
              className="glass-input w-full rounded-xl border border-border/70 py-2.5 pl-10 pr-3 text-[13px] outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-action="secondary" onClick={() => setTemplateOpen(true)}>
              <FilePenLine className="h-3.5 w-3.5" />
              从模板新建
            </button>
            <button type="button" data-action="primary" onClick={() => setUploadOpen(true)}>
              <Upload className="h-3.5 w-3.5" />
              上传 Skill
            </button>
          </div>
        </div>
      </div>

      {visible.length > 0 || !query.trim() ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <button type="button" className="skill-create-tile" onClick={() => setTemplateOpen(true)}>
            <span className="skill-create-tile-icon" aria-hidden>
              <FilePenLine className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <strong>从模板新建</strong>
            <span>选预设 → 填正文 → 保存</span>
          </button>
          <button type="button" className="skill-create-tile is-upload" onClick={() => setUploadOpen(true)}>
            <span className="skill-create-tile-icon" aria-hidden>
              <Upload className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <strong>上传 Skill</strong>
            <span>拖入含 SKILL.md 的 ZIP</span>
          </button>
          {visible.map((skill) => (
            <article key={skill.id} className="group relative overflow-hidden rounded-2xl glass-card border border-border/60 p-4">
              <button
                type="button"
                className="library-admin-delete opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                data-action="danger"
                data-icon-only
                aria-label={`删除 ${skill.name}`}
                onClick={() => setPendingDelete(skill)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <div className="mb-2 flex flex-wrap items-center gap-1.5 pr-8">
                <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary">
                  v{skill.version}
                </span>
                <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[9.5px] font-semibold text-muted-foreground">
                  {skillSourceLabel(skill)}
                </span>
                {skill.modalities.length ? (
                  skill.modalities.map((id) => (
                    <span
                      key={id}
                      className="rounded-md bg-secondary px-1.5 py-0.5 text-[9.5px] font-semibold text-muted-foreground"
                    >
                      {SKILL_MODALITY_OPTIONS.find((item) => item.id === id)?.label || id}
                    </span>
                  ))
                ) : (
                  <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[9.5px] font-semibold text-muted-foreground">
                    聊天手动加载
                  </span>
                )}
              </div>
              <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug text-foreground">{skill.name}</h3>
              <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-muted-foreground">
                {skill.description || '暂无描述'}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="truncate">{skill.fileName}</span>
                <span className="shrink-0">{formatSkillAddedTime(skill.addedAt)}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-white/50 py-16 text-center">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-hero-gradient text-white shadow-glow">
            <Sparkles className="h-6 w-6" strokeWidth={2.2} />
          </div>
          <p className="text-[13px] font-semibold text-foreground">没有匹配的 Skill</p>
          <p className="mt-1.5 max-w-xs text-[11.5px] leading-relaxed text-muted-foreground">
            换个关键词试试，或清空搜索后查看全部。
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" data-action="quiet" onClick={() => setQuery('')}>
              清除搜索
            </button>
          </div>
        </div>
      )}

      <UploadSkillModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(skill) => {
          addSkill(skill, `「${skill.name}」已上传到我的 Skill`);
          setUploadOpen(false);
        }}
      />

      <TemplateSkillModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onSaved={(skill) => {
          addSkill(skill, `「${skill.name}」已从模板保存到我的 Skill`);
          setTemplateOpen(false);
        }}
      />

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="删除 Skill"
        message={pendingDelete ? `删除「${pendingDelete.name}」？删除后可重新上传或从模板再建。` : ''}
        confirmLabel="删除"
        cancelLabel="取消"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          persist(skills.filter((item) => item.id !== pendingDelete.id));
          onNotify?.(`已删除「${pendingDelete.name}」`);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
