import { useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { CONTENT_BRANDS, type ContentBrand } from '@/lib/brands';
import { knowledgeAccept } from '@/lib/libraryUpload';
import { isMaterialExpired } from '@/lib/libraryUtils';

export const PERSONAL_KB_CMS_POOL = [
  { title: 'Approved Claims Library v2026.04', status: 'Approved', format: 'PDF', validUntil: '2027-04-30' },
  { title: '小红书肾脏健康热点观察 2026-05', status: 'Approved', format: 'PDF', validUntil: '2026-11-30' },
  { title: '公众渠道疾病教育合规手册', status: 'Approved', format: 'DOCX', validUntil: '2027-06-30' },
  { title: 'Bayer Blue-Green Visual Kit 2026', status: 'Approved', format: 'PPTX', validUntil: '2026-12-31' },
  { title: '2026 品牌沟通 Briefing', status: 'Approved', format: 'PDF', validUntil: '2026-12-31' },
  { title: '心肾品牌策略要点 2026', status: 'Approved', format: 'PDF', validUntil: '2026-12-31' },
  { title: '慢性肾病风险认知患者教育手册', status: 'Approved', format: 'PDF', validUntil: '2027-03-31' },
  { title: '小红书高互动标题样本集', status: 'Draft', format: 'PDF', validUntil: '2026-09-30' },
  { title: 'HCP 拜访核心信息卡', status: 'Approved', format: 'PDF', validUntil: '2027-01-31' },
  { title: '过期示范：旧版核心信息卡', status: 'Approved', format: 'PDF', validUntil: '2026-06-30' },
] as const;

export type PersonalKbCmsItem = (typeof PERSONAL_KB_CMS_POOL)[number];

const PERSONAL_KB_HINT =
  '先选择产品，再从 CMS 搜索已审批资料，或本地上传 PDF、DOCX、PPTX、PNG、JPG。文件不能超过 100M。';

export function PersonalKbSearchUploadModal({
  brandName,
  existingItems,
  onClose,
  onAddCms,
  onAddLocal,
}: {
  brandName: ContentBrand;
  existingItems: Array<{ title: string; brand?: ContentBrand }>;
  onClose: () => void;
  onAddCms: (item: PersonalKbCmsItem, brand: ContentBrand) => void;
  onAddLocal: (file: File, brand: ContentBrand) => Promise<string | null>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [product, setProduct] = useState<ContentBrand>(brandName);
  const [cmsQuery, setCmsQuery] = useState('');
  const [cmsLoading, setCmsLoading] = useState(false);
  const [cmsResults, setCmsResults] = useState<PersonalKbCmsItem[]>([]);
  const [searched, setSearched] = useState(false);
  const [localError, setLocalError] = useState('');
  const [checking, setChecking] = useState(false);

  const productTitles = useMemo(
    () =>
      new Set(
        existingItems
          .filter((item) => !item.brand || item.brand === product)
          .map((item) => item.title)
      ),
    [existingItems, product]
  );

  useEffect(() => {
    setProduct(brandName);
  }, [brandName]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const searchCms = (query = cmsQuery) => {
    setCmsLoading(true);
    setSearched(true);
    setLocalError('');
    window.setTimeout(() => {
      const q = query.trim().toLowerCase();
      const list = PERSONAL_KB_CMS_POOL.filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q) ||
          item.format.toLowerCase().includes(q)
      );
      setCmsResults([...list]);
      setCmsLoading(false);
    }, 420);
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
        className="modal confirm-modal library-upload-modal brand-kb-search-upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="personal-kb-search-upload-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="personal-kb-search-upload-title">个人知识收藏 · 上传文件</h3>
        <p className="confirm-modal-message">{PERSONAL_KB_HINT}</p>
        <label className="brand-kb-upload-product">
          <span>产品</span>
          <select
            className="brand-kb-brand-select input"
            value={product}
            onChange={(event) => setProduct(event.target.value as ContentBrand)}
            aria-label="选择产品"
          >
            {CONTENT_BRANDS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <div className="cms-status">
          <span className="dot" />
          {`CMS 已连接 · Vault: China-Marketing · ${product}`}
        </div>
        <div className="filters" style={{ marginTop: 10 }}>
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="搜索 CMS 资料名称、格式、审批状态"
            value={cmsQuery}
            aria-label="搜索 CMS"
            onChange={(event) => setCmsQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') searchCms();
            }}
          />
          <button data-action="primary" type="button" className="btn primary" onClick={() => searchCms()}>
            搜索
          </button>
        </div>
        {cmsLoading ? (
          <div className="small" style={{ padding: 16, textAlign: 'center' }}>
            正在检索 CMS…
          </div>
        ) : searched ? (
          <div className="cms-result-list">
            {cmsResults.length ? (
              cmsResults.map((item) => {
                const expired = isMaterialExpired({ cms: true, validUntil: item.validUntil });
                const added = productTitles.has(item.title);
                return (
                  <div key={item.title} className="cms-result-row brand-kb-cms-result-row">
                    <div>
                      <strong>{item.title}</strong>
                      <div className="small">
                        {item.format} · 有效期至 {item.validUntil}
                        {expired ? <span className="text-destructive"> · 已过期</span> : null}
                      </div>
                    </div>
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn"
                      disabled={added}
                      onClick={() => onAddCms(item, product)}
                    >
                      {added ? '已添加' : '添加'}
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="small reference-material-empty">没有找到匹配的 CMS 资料</div>
            )}
          </div>
        ) : (
          <div className="small reference-material-empty">选择产品后搜索 CMS，或直接本地上传</div>
        )}
        {localError ? (
          <p className="library-upload-error" role="alert">
            {localError}
          </p>
        ) : null}
        {checking ? <p className="library-upload-status">正在校验…</p> : null}
        <input
          ref={fileRef}
          type="file"
          hidden
          accept={knowledgeAccept('personal')}
          aria-label="本地上传"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setChecking(true);
            setLocalError('');
            void onAddLocal(file, product).then((error) => {
              setChecking(false);
              if (error) setLocalError(error);
            });
          }}
        />
        <div className="quick-row confirm-modal-actions">
          <button data-action="quiet" type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            data-action="secondary"
            type="button"
            className="btn inline-flex items-center gap-1.5"
            disabled={checking}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            本地上传
          </button>
        </div>
      </div>
    </div>
  );
}
