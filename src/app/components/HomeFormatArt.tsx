import type { ReactNode } from 'react';

/** Original home-inspire deco illustrations keyed by format / modality. */
const illustrations: Record<string, { shape: string; details: ReactNode }> = {
  deck: {
    shape: 'ppt',
    details: (
      <>
        <span className="deco-ppt-rule is-accent" />
        <span className="deco-ppt-rule is-muted" />
        <div className="deco-ppt-chart">
          <i style={{ height: '42%' }} />
          <i style={{ height: '68%' }} />
          <i style={{ height: '54%' }} />
          <i style={{ height: '86%' }} />
        </div>
      </>
    ),
  },
  article: {
    shape: 'article',
    details: (
      <>
        <span className="deco-article-thumb" />
        <span className="deco-line w-95" />
        <span className="deco-line w-70" />
        <span className="deco-line w-85" />
      </>
    ),
  },
  long: {
    shape: 'image',
    details: (
      <div className="deco-landscape">
        <span className="deco-sun" />
        <span className="deco-peak is-far" />
        <span className="deco-peak is-near" />
      </div>
    ),
  },
  poster: {
    shape: 'poster',
    details: (
      <div className="deco-poster-board">
        <span className="deco-poster-panel" />
        <span className="deco-poster-line is-wide" />
        <span className="deco-poster-line is-narrow" />
      </div>
    ),
  },
  meeting: {
    shape: 'meeting',
    details: (
      <>
        <span className="deco-meeting-badge" />
        <div className="deco-meeting-kit">
          <span className="deco-meeting-kv" />
          <div className="deco-meeting-slides">
            <i />
            <i />
          </div>
        </div>
      </>
    ),
  },
  video: {
    shape: 'video',
    details: (
      <div className="deco-video-frame">
        <span className="deco-video-play" />
        <span className="deco-video-bar" />
      </div>
    ),
  },
  email: {
    shape: 'text',
    details: (
      <>
        <span className="deco-quote">“</span>
        <span className="deco-line w-95" />
        <span className="deco-line w-70" />
        <span className="deco-line w-85" />
      </>
    ),
  },
  insight: {
    shape: 'insight',
    details: (
      <>
        <div className="deco-insight-radar">
          <span className="deco-insight-ring is-outer" />
          <span className="deco-insight-ring is-inner" />
          <span className="deco-insight-node" />
        </div>
        <div className="deco-insight-tags">
          <i className="is-a" />
          <i className="is-b" />
          <i className="is-c" />
        </div>
      </>
    ),
  },
  /* Scene / art aliases used by classic cards */
  promo: {
    shape: 'promo',
    details: (
      <>
        <span className="deco-promo-badge" />
        <span className="deco-line w-95" />
        <span className="deco-line w-70" />
      </>
    ),
  },
  case: {
    shape: 'case',
    details: (
      <>
        <span className="deco-case-clip" />
        <span className="deco-line w-85" />
        <span className="deco-pulse" />
        <span className="deco-line w-70" />
      </>
    ),
  },
  evidence: {
    shape: 'evidence',
    details: (
      <>
        <span className="deco-ppt-rule is-accent" />
        <div className="deco-ppt-chart">
          <i style={{ height: '38%' }} />
          <i style={{ height: '64%' }} />
          <i style={{ height: '86%' }} />
        </div>
      </>
    ),
  },
  more: {
    shape: 'more',
    details: (
      <div className="deco-tiles">
        <i />
        <i />
        <i />
        <i />
      </div>
    ),
  },
  mail: {
    shape: 'text',
    details: (
      <>
        <span className="deco-quote">“</span>
        <span className="deco-line w-95" />
        <span className="deco-line w-70" />
        <span className="deco-line w-85" />
      </>
    ),
  },
  image: {
    shape: 'image',
    details: (
      <div className="deco-landscape">
        <span className="deco-sun" />
        <span className="deco-peak is-far" />
        <span className="deco-peak is-near" />
      </div>
    ),
  },
  ppt: {
    shape: 'ppt',
    details: (
      <>
        <span className="deco-ppt-rule is-accent" />
        <span className="deco-ppt-rule is-muted" />
        <div className="deco-ppt-chart">
          <i style={{ height: '42%' }} />
          <i style={{ height: '68%' }} />
          <i style={{ height: '54%' }} />
          <i style={{ height: '86%' }} />
        </div>
      </>
    ),
  },
};

export function HomeFormatArt({ format }: { format: string }) {
  const illustration = illustrations[format] ?? illustrations.promo;

  return (
    <div className="home-inspire-action-art" aria-hidden="true">
      <div className={`home-inspire-deco is-${illustration.shape}`}>
        <div className="home-inspire-deco-back" />
        <div className="home-inspire-deco-front">{illustration.details}</div>
      </div>
    </div>
  );
}
