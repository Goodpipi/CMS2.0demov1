import { Children, type ComponentType, type KeyboardEvent, type ReactNode } from 'react';
import {
  Download, FileUp, LayoutTemplate, NotebookPen, RefreshCw, RotateCcw,
  ShieldCheck, type LucideProps,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { VersionMenu, type VersionMenuItem } from './VersionMenu';
import { ComplianceRiskIcon } from './ComplianceRiskIcon';
import type { PptInspectorMode } from './PptSlideInspector';
import '@/styles/ppt-preview-toolbar.css';

interface ToolButtonProps {
  label: string;
  hint?: string;
  icon: ComponentType<LucideProps>;
  onClick: () => void;
  disabled?: boolean;
  emphasis?: boolean;
  review?: boolean;
  accent?: boolean;
  expanded?: boolean;
  issues?: number;
}

function ToolButton({ label, hint, icon: Icon, onClick, disabled, emphasis, review, accent, expanded, issues }: ToolButtonProps) {
  return (
    <Tooltip delayDuration={240} disableHoverableContent>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={emphasis ? 'ppt-toolbar-labeled' : 'ppt-toolbar-icon'}
          data-accent={accent || undefined}
          data-action={review ? 'review' : emphasis ? 'secondary' : 'quiet'}
          data-icon-only={emphasis ? undefined : true}
          data-open-slide-risk={issues !== undefined ? true : undefined}
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={expanded === undefined ? undefined : 'creator-ppt-inspector'}
          disabled={disabled}
          onClick={onClick}
        >
          <Icon size={16} strokeWidth={1.85} aria-hidden />
          {emphasis && <span>{label}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={5} collisionPadding={8}>
        {hint || label}
      </TooltipContent>
    </Tooltip>
  );
}

function ToolGroup({ label, children }: { label: string; children: ReactNode }) {
  if (!Children.toArray(children).some(Boolean)) return null;
  return (
    <div className="ppt-toolbar-group" role="group" aria-label={label}>
      {children}
    </div>
  );
}

function navigateTools(event: KeyboardEvent<HTMLDivElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tools = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  const index = tools.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tools.length - 1 :
    (index + (event.key === 'ArrowLeft' ? -1 : 1) + tools.length) % tools.length;
  tools[next].focus();
}

interface PptPreviewToolbarProps {
  page?: { version?: string; hasNotes: boolean };
  versions: VersionMenuItem[];
  activeVersionId: string;
  onVersionChange: (id: string) => void;
  inspector: PptInspectorMode | null;
  onToggleInspector: (panel: PptInspectorMode) => void;
  issueCount?: number;
  onSubmitCompliance?: () => void;
  /** 可编辑时常驻展示手动编辑工具槽位（与 PowerPoint 一致，无需进入编辑模式） */
  liveEdit?: boolean;
  onRestore?: () => void;
  onSwitchTemplate?: () => void;
  onRegenerate?: () => void;
  onImport?: () => void;
  onExport: () => void;
  readOnly: boolean;
  isGenerating: boolean;
}

export function PptPreviewToolbar({
  page, versions, activeVersionId, onVersionChange, inspector, onToggleInspector, issueCount = 0,
  onSubmitCompliance,
  liveEdit = false, onRestore, onSwitchTemplate, onRegenerate, onImport, onExport, readOnly, isGenerating,
}: PptPreviewToolbarProps) {
  return (
    <div className={`ppt-preview-toolbar${liveEdit ? ' is-live-edit' : ''}`}>
      <div className="ppt-page-tools">
        {page?.version && <span className="ppt-toolbar-version">{page.version}</span>}
        <div className="ppt-toolbar-actions" role="toolbar" aria-label="PPT 工具栏" onKeyDown={(event) => {
          if (event.key === 'Escape' && inspector &&
            (event.target as Element).closest('button[aria-controls="creator-ppt-inspector"]')) {
            event.preventDefault();
            event.stopPropagation();
            onToggleInspector(inspector);
          } else {
            navigateTools(event);
          }
        }}>
          <ToolGroup label="编辑与版本">
            {liveEdit ? (
              <div id="ppt-preview-edit-tools" className="ppt-toolbar-edit-tools" role="group" aria-label="手动编辑工具" />
            ) : null}
            {onSwitchTemplate && (
              <ToolButton icon={LayoutTemplate} label="切换PPT模板" disabled={readOnly || isGenerating} onClick={onSwitchTemplate} />
            )}
            {versions.length > 0 && (
              <VersionMenu items={versions} activeId={activeVersionId} onSelect={onVersionChange} ariaLabel="PPT 版本时间轴" />
            )}
            {onRestore && <ToolButton icon={RotateCcw} label="回溯到该版本" onClick={onRestore} />}
            {onRegenerate && (
              <ToolButton icon={RefreshCw} label="重新生成设计" disabled={readOnly || isGenerating} onClick={onRegenerate} />
            )}
          </ToolGroup>
          {page && (
            <ToolGroup label="备注与合规">
              <ToolButton icon={NotebookPen} label="讲者备注" hint={page.hasNotes ? '本页已有演讲备注' : undefined}
                expanded={inspector === 'notes'} onClick={() => onToggleInspector('notes')} />
              {issueCount > 0 && (
                <ToolButton icon={ComplianceRiskIcon} label="合规问题"
                  issues={issueCount}
                  hint={`本页有 ${issueCount} 项合规问题`}
                  expanded={inspector === 'compliance'} onClick={() => onToggleInspector('compliance')} />
              )}
            </ToolGroup>
          )}
          <ToolGroup label="导入导出">
            {onImport && <ToolButton icon={FileUp} label="导入本地版本" disabled={readOnly} onClick={onImport} />}
            <ToolButton icon={Download} label="导出全部页面图片" disabled={!page} onClick={onExport} />
          </ToolGroup>
        </div>
      </div>
      {onSubmitCompliance && (
        <div className="ppt-deck-actions" role="group" aria-label="整份 PPT 操作">
          <ToolButton icon={ShieldCheck} label="合规检查"
            hint="对整份 PPT 提交合规检查" review disabled={readOnly || isGenerating} onClick={onSubmitCompliance} />
        </div>
      )}
    </div>
  );
}
