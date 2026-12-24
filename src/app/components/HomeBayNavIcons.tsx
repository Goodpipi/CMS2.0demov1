import type { SVGProps } from 'react';

/** Line icons matching the left-rail reference: soft rounded strokes, ~1.9 weight. */

type IconProps = SVGProps<SVGSVGElement> & { title?: string };

const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

/** Chat bubble with text lines — history tasks */
export function BayHistoryIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
      <path d="M8.5 10h7" />
      <path d="M8.5 13.5h4.5" />
    </svg>
  );
}

/** 2×2 app grid — admin console */
export function BayAppsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </svg>
  );
}

/** Open book — brand knowledge base */
export function BayBookIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 6.2C10.2 4.8 8 4.2 5.5 4.2H4v14.2h1.8c2.3 0 4.3.6 6.2 1.9 1.9-1.3 3.9-1.9 6.2-1.9H20V4.2h-1.5c-2.5 0-4.7.6-6.5 2z" />
      <path d="M12 6.4v13.2" />
      <path d="M7.2 8.6h2.6M7.2 11.4h2.6" />
      <path d="M14.2 8.6h2.6M14.2 11.4h2.6" />
    </svg>
  );
}

/** Bookmark ribbon — personal library */
export function BayBookmarkIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M7 4.5h10a1.2 1.2 0 0 1 1.2 1.2v14.1l-6.2-3.6-6.2 3.6V5.7A1.2 1.2 0 0 1 7 4.5z" />
    </svg>
  );
}

/** Painter palette — brand assets */
export function BayPaletteIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5c-4.7 0-8.5 3.5-8.5 7.8 0 3.2 2.1 5.9 5.1 7.1.5.2.9-.1.9-.6v-.7c0-1.5 1.2-2.7 2.7-2.7h3.2c2.8 0 5.1-2.3 5.1-5.2C20.5 6.2 16.7 3.5 12 3.5z" />
      <circle cx="8.2" cy="9.2" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="11.2" cy="7.2" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="14.6" cy="7.6" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="16.4" cy="10.6" r="1.05" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Sparkle / wand — personal skills */
export function BaySkillIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.2l1.15 4.05L17.2 8.4l-4.05 1.15L12 13.6l-1.15-4.05L6.8 8.4l4.05-1.15L12 3.2z" />
      <path d="M18.2 13.2l.7 2.45 2.45.7-2.45.7-.7 2.45-.7-2.45-2.45-.7 2.45-.7.7-2.45z" />
      <path d="M6.4 14.8l.55 1.9 1.9.55-1.9.55-.55 1.9-.55-1.9-1.9-.55 1.9-.55.55-1.9z" />
    </svg>
  );
}
