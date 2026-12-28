import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { Bookmark, Check, FileImage, FileText, FolderOpen, Presentation, Search, Trash2, Upload, X } from 'lucide-react';
import { CONTENT_BRANDS, type ContentBrand } from '@/lib/brands';
import { formatMaterialAddedTime, isMaterialExpired, isMaterialExpiringSoon, materialFormatLabel } from '@/lib/libraryUtils';
import type { LibraryItem } from '@/types/library';
import { LibraryUploadTile } from './LibraryUploadTile';
import { PPT_BUILTIN_TEMPLATES } from './pptTemplates';
import '@/styles/personal-favorites.css';

type Props = {
  items: LibraryItem[];
  brand: ContentBrand;
  onBrandChange: (brand: ContentBrand) => void;
  search: string;
  onSearch: (query: string) => void;
  selectedIds: number[];
  onSelectedIds: Dispatch<SetStateAction<number[]>>;
  onUpload: () => void;
  onPreview: (item: LibraryItem) => void;
  onDelete: (item: LibraryItem) => void;
};

const types = ['全部', '图片', '演示文稿', 'PDF', 'Word', '其他'] as const;
type FilterType = typeof types[number];

function typeOf(format: string): FilterType {
  if (format === 'PPT') return '演示文稿';
  if (format === '图片' || format === 'PDF' || format === 'Word') return format;
  return '其他';
}

function sourceOf(item: LibraryItem) {
  return item.posterProductId ? '海报收藏' : item.cms ? 'CMS' : '本地上传';
}

function coverOf(item: LibraryItem, format: string) {
  if (format === '图片') return item.thumbnailUrl || item.contentUrl;
  if (format !== 'PPT') return undefined;
  if (item.thumbnailUrl) return item.thumbnailUrl;
  // Match the built-in template record only, never an identically named user upload.
  if (item.cat === '模板' && !item.fileName) {
    return PPT_BUILTIN_TEMPLATES.find(template => template.name === item.title)?.previewUrl;
  }
}

function FavoriteCard({ item, selected, toggle, onPreview, onDelete }: Pick<Props, 'onPreview' | 'onDelete'> & {
  item: LibraryItem;
  selected: boolean;
  toggle: () => void;
}) {
  const format = materialFormatLabel(item);
  const [failed, setFailed] = useState<string>();
  const cover = coverOf(item, format);
  const thumbnail = failed !== cover ? cover : undefined;
  const name = item.fileName || item.title;
  const expired = isMaterialExpired(item);
  const expiring = isMaterialExpiringSoon(item);
  const Glyph = format === 'PPT' ? Presentation : format === '图片' ? FileImage : FileText;
  function open() {
    if (format === 'PPT' && thumbnail) {
      onPreview({ ...item, title: item.title + ' · 首页', contentType: 'image', contentUrl: thumbnail });
    } else if (format === '图片' && (item.contentUrl || thumbnail)) {
      onPreview({ ...item, contentType: 'image', contentUrl: item.contentUrl || thumbnail });
    } else {
      onPreview(item);
    }
  }
  return (
    <article className="pf-card glass-card" data-selected={selected}>
      <div className="pf-row">
        <input type="checkbox" checked={selected} onChange={toggle} aria-label={'选择素材 ' + name} />
        <span className="pf-source">{sourceOf(item)}</span>
        {item.cms && item.validUntil && (
          <span className="pf-valid" data-expired={expired} title={'有效期至 ' + item.validUntil}>
            {expired ? '已过期' : expiring ? '即将过期' : '有效期至 ' + item.validUntil}
          </span>
        )}
        <button type="button" className="pf-delete" title="删除收藏" aria-label={'删除 ' + name}
          onClick={() => onDelete(item)}>
          <Trash2 size={15} />
        </button>
      </div>
      <button type="button" className="pf-open" title={name} aria-label={'预览 ' + name} onClick={open}>
        <span className="pf-thumb" data-format={format} data-media={Boolean(thumbnail)}>
          {thumbnail ? (
            <img src={thumbnail} alt={item.title + (format === 'PPT' ? ' · 首页' : ' · 缩略图')}
              loading="lazy" decoding="async" onError={() => setFailed(thumbnail)} />
          ) : (
            <>
              <Glyph size={25} aria-hidden />
              <span>{format === 'PPT' || format === '图片' ? '暂无缩略图' : format}</span>
            </>
          )}
        </span>
        <span className="pf-info">
          <strong>{name}</strong>
          <span className="pf-meta">
            {format === 'PPT' ? '演示文稿' : format} · {item.brand || '全品牌通用'}
          </span>
          <time>{formatMaterialAddedTime(item.addedAt)}</time>
        </span>
      </button>
    </article>
  );
}

export function PersonalFavorites({
  items, brand, onBrandChange, search, onSearch, selectedIds, onSelectedIds, onUpload, onPreview, onDelete,
}: Props) {
  const [type, setType] = useState<FilterType>('全部');
  const [source, setSource] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const brands = useMemo(() => Array.from(new Set<string>([
    ...CONTENT_BRANDS, ...items.map(item => item.brand || '').filter(Boolean),
  ])), [items]);
  const filterBrand = brands.includes(selectedBrand) ? selectedBrand : '';
  const matches = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return items.filter(item => {
      if (filterBrand && item.brand && item.brand !== filterBrand) return false;
      if (source && sourceOf(item) !== source) return false;
      if (!query) return true;
      const format = materialFormatLabel(item);
      return [item.title, item.fileName, item.meta, item.brand || '全品牌通用', item.cat, format,
        typeOf(format), sourceOf(item)].join(' ').toLocaleLowerCase().includes(query);
    }).sort((a, b) => b.addedAt - a.addedAt);
  }, [items, filterBrand, source, search]);
  const visible = type === '全部' ? matches : matches.filter(item => typeOf(materialFormatLabel(item)) === type);
  const selected = new Set(selectedIds);
  const all = !!visible.length && visible.every(item => selected.has(item.id));
  const filtering = type !== '全部' || !!filterBrand || !!source || !!search.trim();
  function toggleAll() {
    const ids = new Set(visible.map(item => item.id));
    onSelectedIds(previous => all
      ? previous.filter(id => !ids.has(id))
      : Array.from(new Set([...previous, ...ids])));
  }
  function clear() {
    onSearch('');
    setType('全部');
    setSource('');
    setSelectedBrand('');
  }
  return (
    <section className="personal-kb-shell pf" aria-label="个人收藏夹">
      <div className="pf-header">
        <span className="wb-page-badge"><Bookmark size={21} /></span>
        <h2>个人收藏夹</h2>
        <span className="pf-stats" aria-live="polite">
          共 {items.length} 项{filtering && ' · 当前显示 ' + visible.length + ' 项'}
          {selected.size > 0 && ' · 已选 ' + selected.size + ' 项'}
        </span>
        <div className="pf-actions">
          <button type="button" data-action="quiet" disabled={!visible.length} onClick={toggleAll}>
            <Check size={15} /> {all ? '取消全选' : '全选'}
          </button>
          <button type="button" data-action="primary" onClick={onUpload}>
            <Upload size={15} /> 上传文件
          </button>
        </div>
      </div>
      <div className="pf-controls">
        <div className="wb-pill-tabs pf-types" role="group" aria-label="收藏类型">
          {types.map(option => (
            <button key={option} type="button" aria-pressed={option === type}
              className={'wb-pill-tab' + (option === type ? ' is-active' : '')}
              onClick={() => setType(option)}>{option}</button>
          ))}
        </div>
        <label className="pf-search">
          <Search size={15} aria-hidden />
          <input type="search" className="glass-input" value={search} aria-label="搜索收藏"
            onChange={event => onSearch(event.target.value)} placeholder="搜索名称、格式或品牌" />
        </label>
        <select className="glass-input" value={filterBrand} aria-label="按品牌筛选" onChange={event => {
          const value = event.target.value;
          setSelectedBrand(value);
          const standard = CONTENT_BRANDS.find(entry => entry === value);
          if (standard && standard !== brand) onBrandChange(standard);
        }}>
          <option value="">全部品牌</option>
          {brands.map(entry => <option key={entry} value={entry}>{entry}</option>)}
        </select>
        <select className="glass-input" aria-label="按来源筛选" value={source} onChange={event => setSource(event.target.value)}>
          <option value="">全部来源</option>
          {['海报收藏', '本地上传', 'CMS'].map(entry => <option key={entry} value={entry}>{entry}</option>)}
        </select>
        {filtering && <button type="button" data-action="quiet" onClick={clear}><X size={14} /> 清除筛选</button>}
      </div>
      {filterBrand && <p className="pf-note">同时显示全品牌通用的收藏</p>}
      {visible.length || !filtering ? (
        <div className="pf-grid">
          <LibraryUploadTile label="上传文件" onClick={onUpload} />
          {visible.map(item => (
            <FavoriteCard key={item.id} item={item} selected={selected.has(item.id)}
              toggle={() => onSelectedIds(previous => previous.includes(item.id)
                ? previous.filter(id => id !== item.id) : [...previous, item.id])}
              onPreview={onPreview} onDelete={onDelete} />
          ))}
        </div>
      ) : (
        <div className="pf-empty">
          <FolderOpen size={32} aria-hidden />
          <strong>没有符合条件的收藏</strong>
          <button type="button" data-action="secondary" onClick={clear}>查看全部收藏</button>
        </div>
      )}
    </section>
  );
}
