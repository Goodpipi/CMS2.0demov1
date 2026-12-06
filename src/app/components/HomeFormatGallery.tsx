import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HomeFormatArt } from '@/app/components/HomeFormatArt';
import {
  HOME_FORMAT_CARDS,
  type HomeFormatEntry,
} from '@/app/components/HomePromoLayout';

const COPIES = 3;
const DRAG_THRESHOLD = 6;
const MOTION_MS = 220;
const HOLD_DELAY_MS = 280;
const HOLD_SPEED_PX = 10;
const SNAP_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

type Props = {
  onStartEntry: (entry: HomeFormatEntry) => void;
};

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HomeFormatGallery({ onStartEntry }: Props) {
  const cards = HOME_FORMAT_CARDS;
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const velocityRef = useRef(0);
  const strideRef = useRef(226);
  const peekRef = useRef(40);
  const rafRef = useRef(0);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startOffset: number;
    lastX: number;
    lastT: number;
    moved: boolean;
  } | null>(null);

  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const leaveTimerRef = useRef<number>(0);
  const holdRef = useRef<{
    dir: -1 | 1;
    delayId: number;
    rafId: number;
    stepId: number;
    scrolling: boolean;
  } | null>(null);

  const loopWidth = () => cards.length * strideRef.current;

  const applyOffset = useCallback((next: number, { animate = false }: { animate?: boolean } = {}) => {
    const loop = loopWidth();
    let value = next;
    if (loop > 0) {
      while (value < loop) value += loop;
      while (value > loop * 2) value -= loop;
    }
    offsetRef.current = value;
    setOffset(value);
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = animate && !prefersReducedMotion()
      ? `transform ${MOTION_MS}ms ${SNAP_EASING}`
      : 'none';
    track.style.transform = `translate3d(${-value}px, 0, 0)`;
  }, [cards.length]);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const sample = track.querySelector<HTMLElement>('[data-gallery-slot]:not(.is-active)');
    const first = sample ?? track.querySelector<HTMLElement>('[data-gallery-slot]');
    if (!first) return;
    const styles = getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap || '18') || 18;
    strideRef.current = first.getBoundingClientRect().width + gap;
    const gallery = track.closest('.home-format-gallery');
    if (gallery) {
      const peek = Number.parseFloat(getComputedStyle(gallery).getPropertyValue('--gallery-peek')) || 0;
      peekRef.current = Math.max(0, peek);
    }
  }, []);

  const nearestIndex = useCallback((value: number) => {
    const stride = strideRef.current || 1;
    const peek = peekRef.current;
    return Math.round((value + peek) / stride);
  }, []);

  const snapToNearest = useCallback(() => {
    measure();
    const stride = strideRef.current;
    const peek = peekRef.current;
    applyOffset(nearestIndex(offsetRef.current) * stride - peek, { animate: true });
  }, [applyOffset, measure, nearestIndex]);

  const stopInertia = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    velocityRef.current = 0;
  }, []);

  const restoreHoverFromPoint = useCallback((clientX: number, clientY: number) => {
    const node = document.elementFromPoint(clientX, clientY);
    const slot = node?.closest<HTMLElement>('[data-gallery-key]');
    setActiveKey(slot?.dataset.galleryKey ?? null);
  }, []);

  const runInertia = useCallback((clientX: number, clientY: number) => {
    stopInertia();
    if (prefersReducedMotion() || Math.abs(velocityRef.current) < 0.35) {
      snapToNearest();
      window.setTimeout(() => restoreHoverFromPoint(clientX, clientY), MOTION_MS + 16);
      return;
    }

    const tick = () => {
      velocityRef.current *= 0.94;
      if (Math.abs(velocityRef.current) < 0.35) {
        rafRef.current = 0;
        snapToNearest();
        window.setTimeout(() => restoreHoverFromPoint(clientX, clientY), MOTION_MS + 16);
        return;
      }
      applyOffset(offsetRef.current - velocityRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [applyOffset, restoreHoverFromPoint, snapToNearest, stopInertia]);

  useEffect(() => {
    const track = trackRef.current;
    const viewport = track?.parentElement;
    measure();
    applyOffset(loopWidth() - peekRef.current);
    setReady(true);
    const onResize = () => {
      const previousStride = strideRef.current;
      const previousPeek = peekRef.current;
      measure();
      if (strideRef.current !== previousStride || peekRef.current !== previousPeek) {
        const index = Math.round((offsetRef.current + previousPeek) / previousStride);
        applyOffset(index * strideRef.current - peekRef.current);
      }
    };
    const observer = new ResizeObserver(onResize);
    if (viewport) observer.observe(viewport);
    if (track?.firstElementChild) observer.observe(track.firstElementChild);
    return () => {
      observer.disconnect();
      stopInertia();
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
      const hold = holdRef.current;
      if (hold) {
        if (hold.delayId) window.clearTimeout(hold.delayId);
        if (hold.rafId) cancelAnimationFrame(hold.rafId);
        if (hold.stepId) window.clearTimeout(hold.stepId);
        holdRef.current = null;
      }
    };
  }, [applyOffset, measure, stopInertia, cards.length]);

  const activeCopyIndex = activeKey
    ? Number.parseInt(activeKey.split(':')[0] ?? '-1', 10)
    : -1;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-gallery-entry]')) return;
    stopInertia();
    const track = trackRef.current;
    if (track) track.style.transition = 'none';
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startOffset: offsetRef.current,
      lastX: event.clientX,
      lastT: performance.now(),
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) >= DRAG_THRESHOLD) {
      drag.moved = true;
      setDragging(true);
      if (leaveTimerRef.current) {
        window.clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = 0;
      }
      setActiveKey(null);
      measure();
    }
    if (!drag.moved) return;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastT);
    velocityRef.current = ((event.clientX - drag.lastX) / dt) * 16;
    drag.lastX = event.clientX;
    drag.lastT = now;
    applyOffset(drag.startOffset - dx);
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
    if (drag.moved) {
      setDragging(false);
      runInertia(event.clientX, event.clientY);
      return;
    }
    setDragging(false);
    const slot = (event.target as HTMLElement).closest<HTMLElement>('[data-gallery-key]');
    if (slot?.dataset.galleryKey) setActiveKey(slot.dataset.galleryKey);
  };

  const activateSlot = (key: string) => {
    if (dragging) return;
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = 0;
    }
    setActiveKey(key);
  };

  const clearSlot = (key: string) => {
    if (dragging) return;
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = 0;
      setActiveKey((current) => (current === key ? null : current));
    }, 90);
  };

  const onCardKeyDown = (event: ReactKeyboardEvent<HTMLElement>, key: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActiveKey(key);
      return;
    }
    if (event.key === 'Escape') {
      setActiveKey(null);
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      measure();
      const nextCopyIndex = Math.max(0, (activeCopyIndex >= 0 ? activeCopyIndex : cards.length) + dir);
      const nextCard = cards[nextCopyIndex % cards.length];
      applyOffset(nextCopyIndex * strideRef.current - peekRef.current, { animate: true });
      setActiveKey(`${nextCopyIndex}:${nextCard.id}`);
    }
  };

  const onEntryClick = (event: React.MouseEvent<HTMLButtonElement>, entry: HomeFormatEntry) => {
    event.preventDefault();
    event.stopPropagation();
    if (dragRef.current?.moved) return;
    onStartEntry(entry);
  };

  const stopHold = useCallback((snap: boolean) => {
    const hold = holdRef.current;
    if (!hold) return;
    holdRef.current = null;
    if (hold.delayId) window.clearTimeout(hold.delayId);
    if (hold.rafId) cancelAnimationFrame(hold.rafId);
    if (hold.stepId) window.clearTimeout(hold.stepId);
    if (snap && hold.scrolling) snapToNearest();
  }, [snapToNearest]);

  const nudgeCard = useCallback((dir: -1 | 1) => {
    stopInertia();
    measure();
    const peek = peekRef.current;
    const index = Math.round((offsetRef.current + peek) / strideRef.current);
    applyOffset((index + dir) * strideRef.current - peek, { animate: true });
    setActiveKey(null);
  }, [applyOffset, measure, stopInertia]);

  const onArrowPointerDown = (dir: -1 | 1) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    stopInertia();
    stopHold(false);
    measure();
    setActiveKey(null);

    const delayId = window.setTimeout(() => {
      const hold = holdRef.current;
      if (!hold) return;
      hold.scrolling = true;
      hold.delayId = 0;

      if (prefersReducedMotion()) {
        const step = () => {
          if (!holdRef.current?.scrolling) return;
          applyOffset(offsetRef.current + dir * strideRef.current, { animate: true });
          holdRef.current.stepId = window.setTimeout(step, MOTION_MS);
        };
        step();
        return;
      }

      const tick = () => {
        if (!holdRef.current?.scrolling) return;
        applyOffset(offsetRef.current + dir * HOLD_SPEED_PX);
        holdRef.current.rafId = requestAnimationFrame(tick);
      };
      hold.rafId = requestAnimationFrame(tick);
    }, HOLD_DELAY_MS);

    holdRef.current = { dir, delayId, rafId: 0, stepId: 0, scrolling: false };
  };

  const onArrowPointerUp = (dir: -1 | 1) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    const hold = holdRef.current;
    if (!hold || hold.dir !== dir) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
    const wasScrolling = hold.scrolling;
    stopHold(wasScrolling);
    if (!wasScrolling) nudgeCard(dir);
  };

  const rendered = Array.from({ length: COPIES }, (_, copy) =>
    cards.map((card, index) => {
      const copyIndex = copy * cards.length + index;
      const key = `${copyIndex}:${card.id}`;
      const isActive = !dragging && activeKey === key;
      const isPrev = !dragging && activeCopyIndex >= 0 && copyIndex === activeCopyIndex - 1;
      const isNext = !dragging && activeCopyIndex >= 0 && copyIndex === activeCopyIndex + 1;

      return (
        <article
          key={key}
          data-gallery-slot
          data-gallery-key={key}
          data-gallery-card-id={card.id}
          className={[
            'home-format-gallery-slot',
            isActive ? 'is-active' : '',
            isPrev ? 'is-neighbor-prev' : '',
            isNext ? 'is-neighbor-next' : '',
            card.comingSoon ? 'is-soon' : '',
            dragging ? 'is-dragging' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          tabIndex={copy === 1 ? 0 : -1}
          aria-label={`${card.title}：${card.description}`}
          aria-expanded={isActive}
          onPointerEnter={() => activateSlot(key)}
          onPointerLeave={(event) => {
            const related = event.relatedTarget as HTMLElement | null;
            if (related?.closest?.(`[data-gallery-key="${key}"]`)) return;
            clearSlot(key);
          }}
          onFocus={() => activateSlot(key)}
          onBlur={(event) => {
            const related = event.relatedTarget as HTMLElement | null;
            if (related?.closest?.(`[data-gallery-key="${key}"]`)) return;
            clearSlot(key);
          }}
          onKeyDown={(event) => onCardKeyDown(event, key)}
        >
          <div className="home-format-gallery-plate" aria-hidden="true" />
          <div className="home-format-gallery-card">
            <div className="home-format-gallery-art" aria-hidden="true">
              <HomeFormatArt format={card.id} />
            </div>
            <div className="home-format-gallery-copy">
              <strong>{card.title}</strong>
              <span>{card.description}</span>
            </div>
            <div className="home-format-gallery-entries" aria-hidden={!isActive}>
              {card.comingSoon ? (
                <em className="home-format-gallery-soon">即将开放</em>
              ) : (
                card.entries.map((entry) => (
                  <button
                    key={entry.label}
                    type="button"
                    data-gallery-entry
                    tabIndex={isActive ? 0 : -1}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => onEntryClick(event, entry)}
                  >
                    {entry.label}
                  </button>
                ))
              )}
            </div>
          </div>
        </article>
      );
    })
  ).flat();

  return (
    <section className="home-format-gallery" aria-label="产物卡片">
      <div
        className={`home-format-gallery-viewport${dragging ? ' is-dragging' : ''}${ready ? ' is-ready' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          ref={trackRef}
          className="home-format-gallery-track"
          style={{ transform: `translate3d(${-offset}px, 0, 0)` }}
        >
          {rendered}
        </div>
      </div>
      <div className="home-format-gallery-hint">
        <button
          type="button"
          className="home-format-gallery-hint-arrow"
          aria-label="向左滑动卡片"
          title="点击切换，长按连续滑动"
          onPointerDown={onArrowPointerDown(-1)}
          onPointerUp={onArrowPointerUp(-1)}
          onPointerCancel={onArrowPointerUp(-1)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.2} />
        </button>
        <button
          type="button"
          className="home-format-gallery-hint-arrow"
          aria-label="向右滑动卡片"
          title="点击切换，长按连续滑动"
          onPointerDown={onArrowPointerDown(1)}
          onPointerUp={onArrowPointerUp(1)}
          onPointerCancel={onArrowPointerUp(1)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
        </button>
      </div>
    </section>
  );
}
