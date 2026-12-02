import type { ReactNode } from 'react';
import type { MaterialFormat } from '@/lib/libraryUtils';

const blue = 'var(--file-blue)';
const green = 'var(--file-green)';
const paper = 'var(--file-paper)';
const white = 'var(--file-white)';

const foldedPage = (
  <>
    <path fill={blue} d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
    <path fill={green} d="M14 2v4a2 2 0 0 0 2 2h4Z" />
  </>
);

const illustrations = {
  PPT: (
    <>
      <path d="M12 16v3m-4 2 4-2 4 2" fill="none" stroke={blue} strokeWidth="2" strokeLinecap="round" />
      <rect x="1" y="3" width="22" height="14" rx="2.5" fill={blue} />
      <path fill={white} d="M11.5 6a4.5 4.5 0 1 0 4.5 4.5h-4.5Z" />
      <path fill={green} d="M13 4.8v4.4h4.4A4.4 4.4 0 0 0 13 4.8Z" />
    </>
  ),
  PDF: (
    <>
      {foldedPage}
      <path d="M6.8 18.3c2.3-.7 5.8-7.4 5-9.2-.9-1.7-2.7 3.3.8 6 1.7 1.4 4.2 1.9 4.5.7.4-1.8-7.6-1.1-10.3 2.5Z" fill="none" stroke={white} strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  Word: (
    <>
      <rect x="7" y="2" width="14" height="20" rx="2" fill={paper} />
      <path d="M10 6h8m-8 4h8m-8 4h8" stroke={blue} strokeWidth="1.5" strokeLinecap="round" />
      <rect x="2" y="9" width="13" height="12" rx="2" fill={blue} />
      <path d="m4.6 12.2 1.6 5.5 2.3-4.3 2.1 4.3 1.7-5.5" fill="none" stroke={white} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <path fill={green} d="M15 2h4a2 2 0 0 1 2 2v1h-6Z" />
    </>
  ),
  Excel: (
    <>
      <rect x="3" y="2" width="18" height="20" rx="2.5" fill={green} />
      <path fill={blue} d="M3 4.5A2.5 2.5 0 0 1 5.5 2h13A2.5 2.5 0 0 1 21 4.5V8H3Z" />
      <path d="M6 12h12M6 16.5h12m-7-6v8" stroke={white} strokeWidth="1.6" />
    </>
  ),
  CSV: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2.5" fill={paper} />
      <path d="M5 8h2m-2 4h2m-2 4h2" stroke={green} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11 8h8m-8 4h5m-5 4h7" stroke={blue} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  图片: (
    <>
      <rect x="1" y="3" width="22" height="18" rx="3" fill={paper} />
      <circle cx="7" cy="8" r="2" fill={green} />
      <path fill={green} d="m3 16 5-6 7 8H3Z" />
      <path fill={blue} d="m7 19 9-11 5 6v4a1 1 0 0 1-1 1Z" />
    </>
  ),
  音频: (
    <>
      <path fill={blue} d="M8 5v10h2.5V9l8-2v6h2.5V2Z" />
      <ellipse cx="6.5" cy="17" rx="4" ry="3.4" fill={green} />
      <ellipse cx="17" cy="15" rx="4" ry="3.4" fill={blue} />
    </>
  ),
  视频: (
    <>
      <rect x="2" y="8" width="20" height="13" rx="2.5" fill={blue} />
      <path d="m2 6 18-4 1 4L3 10Z" fill={green} />
      <path d="m8 5-1.5 3.4M14 3.7l-1.5 3.4" stroke={white} strokeWidth="1.6" />
      <path fill={white} d="M10 11v7l6-3.5Z" />
    </>
  ),
  压缩包: (
    <>
      <path fill={green} d="M2 6a2 2 0 0 1 2-2h5l2.5 3H20a2 2 0 0 1 2 2v9H2Z" />
      <rect x="2" y="9" width="20" height="12" rx="2" fill={blue} />
      <path d="M14 9h2v2h-2zm2 2h2v2h-2zm-2 2h2v2h-2z" fill={white} />
      <rect x="14" y="15.5" width="4" height="3.5" rx="1" fill={white} />
    </>
  ),
  文本: (
    <>
      {foldedPage}
      <path d="M8 11h8m-8 3.5h8M8 18h5" stroke={white} strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  文件: foldedPage,
} satisfies Record<MaterialFormat, ReactNode>;

export function MaterialFormatIcon({ format }: { format: MaterialFormat }) {
  return (
    <span className="material-format-icon" data-format={format} role="img" aria-label={format} title={format}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        {illustrations[format]}
      </svg>
    </span>
  );
}
