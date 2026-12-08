import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Quote, X } from 'lucide-react';
import { cn } from '@/app/components/ui/utils';
import { CONTENT_BRANDS, type ContentBrand } from '@/lib/brands';
import {
  expressionBrandLabel,
  getCommonExpressions,
  upsertCommonExpression,
  type CommonExpression,
  type ExpressionEvidence,
} from '@/lib/commonExpressions';

type EditorMode = 'create' | 'edit' | 'view';

type DraftExpression = {
  id: string;
  brand: ContentBrand | '';
  text: string;
  evidences: ExpressionEvidence[];
};

type EvidenceDraft = {
  citation: string;
  sourceText: string;
  sourceLocation: string;
};

const EMPTY_EVIDENCE: EvidenceDraft = {
  citation: '',
  sourceText: '',
  sourceLocation: '',
};

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function toDraft(expression: CommonExpression | null, fallbackBrand: ContentBrand): DraftExpression {
  if (!expression) {
    return {
      id: createId('expr'),
      brand: fallbackBrand,
      text: '',
      evidences: [],
    };
  }
  return {
    id: expression.id,
    brand: expression.brand || fallbackBrand,
    text: expression.text,
    evidences: expression.evidences.map((evidence) => ({ ...evidence })),
  };
}

function EvidenceCardView({ evidence }: { evidence: ExpressionEvidence }) {
  return (
    <article className="expression-evidence">
      <p>来源标题</p>
      <strong>{evidence.citation}</strong>
      <p>原文摘录</p>
      <blockquote>{evidence.sourceText}</blockquote>
      {evidence.sourceLocation ? (
        <>
          <p>原文位置</p>
          <strong className="expression-evidence-location">{evidence.sourceLocation}</strong>
        </>
      ) : null}
    </article>
  );
}

interface CommonExpressionManagerProps {
  brand: ContentBrand;
  query: string;
  canManage?: boolean;
  onNotify: (message: string) => void;
  onCountChange?: (count: number) => void;
}

export function CommonExpressionManager({
  brand,
  query,
  canManage = false,
  onNotify,
  onCountChange,
}: CommonExpressionManagerProps) {
  const [expressions, setExpressions] = useState<CommonExpression[]>(() => getCommonExpressions());
  const [mode, setMode] = useState<EditorMode | null>(null);
  const [draft, setDraft] = useState<DraftExpression | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [evidenceDraft, setEvidenceDraft] = useState<EvidenceDraft>(EMPTY_EVIDENCE);
  const [formError, setFormError] = useState('');
  const [drawerError, setDrawerError] = useState('');

  useEffect(() => {
    onCountChange?.(expressions.length);
  }, [expressions.length, onCountChange]);

  const visibleExpressions = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return expressions;
    return expressions.filter(
      (item) =>
        item.text.toLowerCase().includes(keyword) ||
        expressionBrandLabel(item).toLowerCase().includes(keyword) ||
        item.evidences.some(
          (evidence) =>
            evidence.citation.toLowerCase().includes(keyword) ||
            evidence.sourceText.toLowerCase().includes(keyword) ||
            (evidence.sourceLocation || '').toLowerCase().includes(keyword)
        )
    );
  }, [expressions, query]);

  const openCreate = () => {
    setMode('create');
    setDraft(toDraft(null, brand));
    setDrawerOpen(false);
    setEvidenceDraft(EMPTY_EVIDENCE);
    setFormError('');
    setDrawerError('');
  };

  const openExisting = (expression: CommonExpression, nextMode: 'edit' | 'view') => {
    setMode(nextMode);
    setDraft(toDraft(expression, brand));
    setDrawerOpen(false);
    setEvidenceDraft(EMPTY_EVIDENCE);
    setFormError('');
    setDrawerError('');
  };

  const closeEditor = () => {
    setMode(null);
    setDraft(null);
    setDrawerOpen(false);
    setEvidenceDraft(EMPTY_EVIDENCE);
    setFormError('');
    setDrawerError('');
  };

  const openEvidenceDrawer = () => {
    setEvidenceDraft(EMPTY_EVIDENCE);
    setDrawerError('');
    setDrawerOpen(true);
  };

  const closeEvidenceDrawer = () => {
    setDrawerOpen(false);
    setEvidenceDraft(EMPTY_EVIDENCE);
    setDrawerError('');
  };

  const saveEvidenceCard = () => {
    if (!draft) return;
    const citation = evidenceDraft.citation.trim();
    const sourceText = evidenceDraft.sourceText.trim();
    const sourceLocation = evidenceDraft.sourceLocation.trim();
    if (!citation || !sourceText || !sourceLocation) {
      setDrawerError('请填写来源标题、原文摘录和原文位置');
      return;
    }
    const nextCard: ExpressionEvidence = {
      id: createId('evidence'),
      citation,
      sourceText,
      sourceLocation,
    };
    setDraft({
      ...draft,
      evidences: [...draft.evidences, nextCard],
    });
    setDrawerOpen(false);
    setEvidenceDraft(EMPTY_EVIDENCE);
    setDrawerError('');
    setFormError('');
  };

  const saveExpression = () => {
    if (!draft || !mode || mode === 'view') return;
    const text = draft.text.trim();
    if (!draft.brand) {
      setFormError('请选择所属品牌');
      return;
    }
    if (!text) {
      setFormError('请填写表达原文');
      return;
    }
    if (draft.evidences.length < 1) {
      setFormError('请至少关联一张 Evidence Card');
      return;
    }
    const saved: CommonExpression = {
      id: draft.id,
      text,
      brand: draft.brand,
      evidences: draft.evidences,
    };
    const next = upsertCommonExpression(saved);
    setExpressions(next);
    onNotify(mode === 'create' ? '已新增常用表达' : '已保存常用表达');
    closeEditor();
  };

  if (mode && draft) {
    const readOnly = mode === 'view' || !canManage;
    return (
      <div className={cn('expression-editor', drawerOpen && 'has-drawer')}>
        <section className="expression-editor-main">
          <header className="expression-editor-head">
            <button type="button" data-action="quiet" className="btn" onClick={closeEditor}>
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
              返回列表
            </button>
            <h3>{mode === 'create' ? '新增常用表达' : mode === 'edit' ? '编辑常用表达' : '查看常用表达'}</h3>
          </header>

          <label className="expression-field">
            <span>所属品牌</span>
            <select
              className="glass-input"
              value={draft.brand}
              disabled={readOnly}
              onChange={(event) => {
                setDraft({ ...draft, brand: event.target.value as ContentBrand });
                setFormError('');
              }}
            >
              <option value="" disabled>
                请选择品牌
              </option>
              {CONTENT_BRANDS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label className="expression-field">
            <span>表达原文</span>
            <textarea
              className="glass-input expression-text-input"
              rows={4}
              value={draft.text}
              disabled={readOnly}
              placeholder="手动填写一句可复用的常用表达"
              onChange={(event) => {
                setDraft({ ...draft, text: event.target.value });
                setFormError('');
              }}
            />
          </label>

          <div className="expression-linked-head">
            <div>
              <h4>关联证据卡</h4>
              <em>{draft.evidences.length} 张</em>
            </div>
            {!readOnly ? (
              <button type="button" data-action="secondary" className="btn" onClick={openEvidenceDrawer}>
                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                关联 Evidence Card
              </button>
            ) : null}
          </div>

          <div className="expression-linked-list">
            {draft.evidences.length === 0 ? (
              <div className="expression-editor-empty">尚未关联 Evidence Card，点击上方按钮手动新建</div>
            ) : (
              draft.evidences.map((evidence) => <EvidenceCardView key={evidence.id} evidence={evidence} />)
            )}
          </div>

          {formError ? <p className="expression-form-error">{formError}</p> : null}

          <footer className="expression-editor-foot">
            <button type="button" data-action="quiet" className="btn" onClick={closeEditor}>
              {readOnly ? '关闭' : '取消'}
            </button>
            {!readOnly ? (
              <button type="button" data-action="primary" className="btn primary" onClick={saveExpression}>
                保存
              </button>
            ) : canManage ? (
              <button
                type="button"
                data-action="secondary"
                className="btn"
                onClick={() => setMode('edit')}
              >
                编辑
              </button>
            ) : null}
          </footer>
        </section>

        {drawerOpen ? (
          <aside className="expression-evidence-drawer" aria-label="新建 Evidence Card">
            <header className="expression-evidence-drawer-head">
              <div>
                <p>Evidence Card</p>
                <h3>新建并关联</h3>
              </div>
              <button
                type="button"
                data-action="quiet"
                data-icon-only
                className="btn"
                aria-label="关闭"
                onClick={closeEvidenceDrawer}
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </header>

            <label className="expression-field">
              <span>来源标题</span>
              <input
                className="glass-input"
                value={evidenceDraft.citation}
                placeholder="填写文献或文件标题"
                onChange={(event) => {
                  setEvidenceDraft((prev) => ({ ...prev, citation: event.target.value }));
                  setDrawerError('');
                }}
              />
            </label>

            <label className="expression-field">
              <span>原文摘录</span>
              <textarea
                className="glass-input expression-text-input"
                rows={6}
                value={evidenceDraft.sourceText}
                placeholder="粘贴支撑这句表达的原句"
                onChange={(event) => {
                  setEvidenceDraft((prev) => ({ ...prev, sourceText: event.target.value }));
                  setDrawerError('');
                }}
              />
            </label>

            <label className="expression-field">
              <span>原文位置</span>
              <input
                className="glass-input"
                value={evidenceDraft.sourceLocation}
                placeholder="如「第 12 页第 2 段」或「表 2」"
                onChange={(event) => {
                  setEvidenceDraft((prev) => ({ ...prev, sourceLocation: event.target.value }));
                  setDrawerError('');
                }}
              />
            </label>

            {drawerError ? <p className="expression-form-error">{drawerError}</p> : null}

            <footer className="expression-evidence-drawer-foot">
              <button type="button" data-action="quiet" className="btn" onClick={closeEvidenceDrawer}>
                取消
              </button>
              <button type="button" data-action="primary" className="btn primary" onClick={saveEvidenceCard}>
                保存并关联
              </button>
            </footer>
          </aside>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
          <Quote className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>{`${visibleExpressions.length} 句常用表达`}</span>
        </div>
        {canManage ? (
          <button type="button" data-action="primary" className="btn primary" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            新增常用表达
          </button>
        ) : null}
      </div>

      {visibleExpressions.length === 0 ? (
        <div className="expression-editor-empty">没有匹配的常用表达</div>
      ) : (
        <ol className="expression-list">
          {visibleExpressions.map((item) => (
            <li key={item.id} className="expression-list-item expression-list-item-manage">
              <div className="expression-list-main">
                <p className="expression-list-text">{item.text}</p>
                <div className="expression-list-meta">
                  <span>{expressionBrandLabel(item)}</span>
                  <em>{item.evidences.length} 张证据卡</em>
                </div>
              </div>
              <div className="expression-list-actions">
                <button
                  type="button"
                  data-action="quiet"
                  className="btn"
                  onClick={() => openExisting(item, 'view')}
                >
                  查看
                </button>
                {canManage ? (
                  <button
                    type="button"
                    data-action="secondary"
                    className="btn"
                    onClick={() => openExisting(item, 'edit')}
                  >
                    编辑
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
