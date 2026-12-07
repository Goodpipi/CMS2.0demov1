import {
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { HomeFormatArt } from '@/app/components/HomeFormatArt';
import {
  HOME_FORMAT_CARDS,
  type HomeFormatEntry,
} from '@/app/components/HomePromoLayout';

type Props = {
  onStartEntry: (entry: HomeFormatEntry) => void;
};

export function HomeFormatGallery({ onStartEntry }: Props) {
  const cards = HOME_FORMAT_CARDS;
  const leaveTimerRef = useRef(0);
  const [activeId, setActiveId] = useState<string | null>(null);

  const activateCard = (id: string) => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = 0;
    }
    setActiveId(id);
  };

  const clearCard = (id: string) => {
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = 0;
      setActiveId((current) => (current === id ? null : current));
    }, 90);
  };

  const onCardKeyDown = (event: ReactKeyboardEvent<HTMLElement>, id: string, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActiveId(id);
      return;
    }
    if (event.key === 'Escape') {
      setActiveId(null);
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      const next = cards[(index + dir + cards.length) % cards.length];
      setActiveId(next.id);
      const node = event.currentTarget.parentElement?.querySelector<HTMLElement>(
        `[data-gallery-card-id="${next.id}"]`
      );
      node?.focus();
    }
  };

  const onEntryClick = (event: React.MouseEvent<HTMLButtonElement>, entry: HomeFormatEntry) => {
    event.preventDefault();
    event.stopPropagation();
    onStartEntry(entry);
  };

  return (
    <section className="home-format-gallery is-flat" aria-label="产物卡片">
      <div className="home-format-gallery-viewport is-ready">
        <div className="home-format-gallery-track">
          {cards.map((card, index) => {
            const isActive = activeId === card.id;
            return (
              <article
                key={card.id}
                data-gallery-slot
                data-gallery-card-id={card.id}
                className={[
                  'home-format-gallery-slot',
                  isActive ? 'is-active' : '',
                  card.comingSoon ? 'is-soon' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                tabIndex={0}
                aria-label={`${card.title}：${card.description}`}
                aria-expanded={isActive}
                onPointerEnter={() => activateCard(card.id)}
                onPointerLeave={(event) => {
                  const related = event.relatedTarget as HTMLElement | null;
                  if (related?.closest?.(`[data-gallery-card-id="${card.id}"]`)) return;
                  clearCard(card.id);
                }}
                onFocus={() => activateCard(card.id)}
                onBlur={(event) => {
                  const related = event.relatedTarget as HTMLElement | null;
                  if (related?.closest?.(`[data-gallery-card-id="${card.id}"]`)) return;
                  clearCard(card.id);
                }}
                onKeyDown={(event) => onCardKeyDown(event, card.id, index)}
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
          })}
        </div>
      </div>
    </section>
  );
}
