import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Maximize2,
  Mic,
  Music2,
  Pause,
  Play,
  Redo2,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AI_VIDEO_CHARACTERS,
  AI_VIDEO_CLIPS,
  AI_VIDEO_MUSIC,
  AI_VIDEO_SCENES,
  AI_VIDEO_SCRIPT,
  AI_VIDEO_SRC,
  AI_VIDEO_SUBTITLES,
  AI_VIDEO_VOICE,
  focusForAsset,
  focusForClip,
  formatClock,
  formatRange,
  placeClips,
  subtitleSpan,
  timelineDuration,
  type AiVideoClip,
  type AiVideoFocus,
} from '@/lib/aiVideoStudio';


function waveBars(seed: number, count: number): number[] {
  const bars: number[] = [];
  let value = seed;
  for (let index = 0; index < count; index += 1) {
    value = (value * 37 + 11) % 97;
    bars.push(28 + (value % 72));
  }
  return bars;
}

function clipLine(clip: AiVideoClip): string {
  return clip.line || AI_VIDEO_CLIPS.find((item) => item.id === clip.id)?.line || clip.summary;
}

function Waveform({ seed, count = 42 }: { seed: number; count?: number }) {
  return (
    <span className="ai-video-wave" aria-hidden>
      {waveBars(seed, count).map((height, index) => (
        <i key={index} style={{ height: `${height}%` }} />
      ))}
    </span>
  );
}

export type AiVideoStudioApi = {
  seek: (time: number) => void;
  openPreview: (target: PreviewTarget) => void;
};

export function AiVideoStudio({
  projectName,
  selectedId,
  selectedLabel,
  onSelect,
  onBack,
  onExport,
  onClipsChange,
  onBind,
}: {
  projectName: string;
  selectedId: string | null;
  selectedLabel?: string | null;
  onSelect: (focus: AiVideoFocus | null) => void;
  onBack: () => void;
  onExport: () => void;
  onClipsChange?: (clips: AiVideoClip[]) => void;
  onBind?: (api: AiVideoStudioApi | null) => void;
}) {
  const [clips, setClips] = useState<AiVideoClip[]>(() => placeClips(AI_VIDEO_CLIPS));
  const [past, setPast] = useState<AiVideoClip[][]>([]);
  const [future, setFuture] = useState<AiVideoClip[][]>([]);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(12);
  const zoomFitted = useRef(false);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [saved, setSaved] = useState(true);
  const dragClipRef = useRef<string | null>(null);
  const [dragClipId, setDragClipId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const total = timelineDuration(clips);
  const safeTotal = Math.max(total, 1);
  const selectedClipId =
    clips.find((clip) => clip.id === selectedId)?.id ??
    AI_VIDEO_SUBTITLES.find((item) => item.id === selectedId)?.clipId ??
    null;
  const blockBox = (clip: AiVideoClip) => ({
    left: clip.start * zoom,
    width: Math.max(28, clip.duration * zoom - 4),
  });

  const activeSubtitle = useMemo(() => {
    return AI_VIDEO_SUBTITLES.map((subtitle) => ({ subtitle, span: subtitleSpan(clips, subtitle) })).find(
      (item) => item.span && playhead >= item.span.start && playhead < item.span.end
    );
  }, [clips, playhead]);

  useEffect(() => {
    onClipsChange?.(clips);
  }, [clips, onClipsChange]);

  useEffect(() => {
    onBind?.({
      seek: (time) => setPlayhead(time),
      openPreview: (target) => setPreview(target),
    });
    return () => onBind?.(null);
  }, [onBind]);

  useEffect(() => {
    if (preview?.kind === 'clip' || preview?.kind === 'voice' || preview?.kind === 'music') setPlaying(false);
  }, [preview]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;
      setPlayhead((current) => Math.min(safeTotal, current + delta));
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, safeTotal]);

  useEffect(() => {
    if (playing && playhead >= safeTotal) setPlaying(false);
  }, [playing, playhead, safeTotal]);

  useEffect(() => {
    if (zoomFitted.current) return;
    const stage = stageRef.current;
    if (!stage || stage.clientWidth < 240) return;
    const lane = Math.max(180, stage.clientWidth - 96);
    setZoom(Math.max(8, Math.min(36, Math.floor(lane / 30))));
    zoomFitted.current = true;
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const clipFocus = focusForClip(clips, selectedId);
    if (clipFocus) {
      if (clipFocus.label !== selectedLabel) onSelect(clipFocus);
      return;
    }
    const subtitle = AI_VIDEO_SUBTITLES.find((item) => item.id === selectedId);
    if (!subtitle) return;
    const span = subtitleSpan(clips, subtitle);
    if (!span) {
      onSelect(null);
      return;
    }
    const focus = focusForAsset(
      'subtitle',
      subtitle.id,
      subtitle.text.slice(0, 10),
      formatRange(span.start, span.end)
    );
    if (focus.label !== selectedLabel) onSelect(focus);
  }, [clips, onSelect, selectedId, selectedLabel]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const target = (Math.min(playhead, safeTotal) / safeTotal) * video.duration;
    if (Math.abs(video.currentTime - target) > 0.4) video.currentTime = target;
    if (playing) void video.play().catch(() => undefined);
    else video.pause();
  }, [playhead, playing, safeTotal]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        const clip = clips.find((item) => item.id === selectedId);
        if (clip) {
          event.preventDefault();
          removeClip(clip.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const commit = (next: AiVideoClip[]) => {
    setPast((items) => [...items, clips]);
    setFuture([]);
    setClips(placeClips(next));
    setSaved(false);
    window.setTimeout(() => setSaved(true), 700);
  };

  const undo = () => {
    setPast((items) => {
      const previous = items[items.length - 1];
      if (!previous) return items;
      setFuture((queue) => [clips, ...queue]);
      setClips(previous);
      return items.slice(0, -1);
    });
  };

  const redo = () => {
    setFuture((items) => {
      const next = items[0];
      if (!next) return items;
      setPast((queue) => [...queue, clips]);
      setClips(next);
      return items.slice(1);
    });
  };

  const choose = (focus: AiVideoFocus | null) => {
    onSelect(focus && focus.id === selectedId ? null : focus);
  };

  const removeClip = (id: string) => {
    if (clips.length <= 1) return;
    commit(clips.filter((clip) => clip.id !== id));
    if (selectedId === id) onSelect(null);
  };

  const reorder = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const next = [...clips];
    const from = next.findIndex((clip) => clip.id === sourceId);
    const to = next.findIndex((clip) => clip.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commit(next);
    const focus = focusForClip(placeClips(next), sourceId);
    if (focus) onSelect(focus);
  };

  const seekFromClientX = (clientX: number) => {
    const ruler = rulerRef.current;
    if (!ruler) return;
    const rect = ruler.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(rect.width, 1)));
    setPlayhead(ratio * safeTotal);
  };

  return (
    <div className="ai-video-studio">
      <header className="ai-video-top">
        <button data-action="quiet" type="button" className="ai-video-back" onClick={onBack}>
          <ChevronLeft className="h-4 w-4" />
          返回
        </button>
        <div className="ai-video-title">
          <strong>{projectName}</strong>
          <span>30 秒 · 16:9 · {saved ? '已保存' : '正在保存'}</span>
        </div>
        <button data-action="primary" type="button" className="btn primary" onClick={onExport}>
          导出视频
        </button>
      </header>
      <div className="ai-video-body">
        <section className="ai-video-stage" ref={stageRef}>
          <div className="ai-video-canvas">
            <div className="ai-video-frame" ref={frameRef}>
              <video ref={videoRef} src={AI_VIDEO_SRC} poster={clips[0]?.thumb} playsInline />
              {activeSubtitle ? <p className="ai-video-caption">{activeSubtitle.subtitle.text}</p> : null}
            </div>
            <div className="ai-video-transport">
              <button
                type="button"
                className="ai-video-play"
                onClick={() => {
                  if (!playing && playhead >= safeTotal) {
                    setPlayhead(0);
                    setPlaying(true);
                    return;
                  }
                  setPlaying((value) => !value);
                }}
                aria-label={playing ? '暂停' : '播放'}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <span>
                {formatClock(playhead)} / {formatClock(safeTotal)}
              </span>
              <button
                type="button"
                onClick={() => frameRef.current?.requestFullscreen?.()}
                aria-label="全屏预览"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="ai-video-timeline">
            <div className="ai-video-timeline-tools">
              <button type="button" onClick={undo} disabled={!past.length} aria-label="撤销">
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={redo} disabled={!future.length} aria-label="重做">
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => selectedId && removeClip(selectedId)}
                disabled={!clips.some((clip) => clip.id === selectedId) || clips.length <= 1}
                aria-label="删除视频片段"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <span className="ai-video-zoom">
                <button type="button" onClick={() => setZoom((value) => Math.max(16, value - 6))} aria-label="缩小时间轴">
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setZoom((value) => Math.min(64, value + 6))} aria-label="放大时间轴">
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
            <div className="ai-video-scroll">
              <div className="ai-video-sheet" style={{ width: safeTotal * zoom + 72 }}>
                <i className="ai-video-playhead" style={{ left: 72 + playhead * zoom }} />
                <div className="ai-video-ruler-row">
                  <em />
                  <div
                    className="ai-video-ruler"
                    ref={rulerRef}
                    style={{ width: safeTotal * zoom }}
                    onPointerDown={(event) => {
                      seekFromClientX(event.clientX);
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => {
                      if (event.currentTarget.hasPointerCapture(event.pointerId)) seekFromClientX(event.clientX);
                    }}
                  >
                    {Array.from({ length: Math.ceil(safeTotal) + 1 }, (_, second) => (
                      <span key={second} style={{ left: second * zoom }}>
                        {formatClock(second)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="ai-video-linked">
                  {clips.map((clip) => (
                    <i
                      key={clip.id}
                      className={`ai-video-column${selectedClipId === clip.id ? ' is-selected' : ''}`}
                      style={{ left: 72 + clip.start * zoom, width: Math.max(28, clip.duration * zoom - 4) }}
                    />
                  ))}
                  <Track label="台词" className="is-line">
                    {clips.map((clip) => (
                      <button
                        key={clip.id}
                        type="button"
                        className="ai-video-block is-line"
                        style={blockBox(clip)}
                        title={clipLine(clip)}
                        onClick={() => {
                          choose(focusForClip(clips, clip.id));
                          setPlayhead(clip.start);
                        }}
                      >
                        {clipLine(clip)}
                      </button>
                    ))}
                  </Track>
                  <Track label="视频" className="is-picture">
                    {clips.map((clip, index) => (
                      <button
                        key={clip.id}
                        type="button"
                        draggable
                        className={`ai-video-block is-clip${dragClipId === clip.id ? ' is-dragging' : ''}`}
                        style={blockBox(clip)}
                        onClick={() => {
                          choose(focusForClip(clips, clip.id));
                          setPlayhead(clip.start);
                        }}
                        onDragStart={(event) => {
                          dragClipRef.current = clip.id;
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', clip.id);
                          const id = clip.id;
                          window.requestAnimationFrame(() => setDragClipId(id));
                        }}
                        onDragEnd={() => {
                          dragClipRef.current = null;
                          setDragClipId(null);
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => {
                          const sourceId = dragClipRef.current;
                          if (sourceId) reorder(sourceId, clip.id);
                        }}
                      >
                        <img src={clip.thumb} alt="" />
                        <span>
                          {String(index + 1).padStart(2, '0')} {clip.name}
                        </span>
                      </button>
                    ))}
                  </Track>
                  <Track label="旁白" className="is-voice">
                    {clips.map((clip, index) => (
                      <button
                        key={clip.id}
                        type="button"
                        className="ai-video-block is-voice"
                        style={blockBox(clip)}
                        title={`${clip.name}的旁白`}
                        onClick={() => {
                          choose(focusForClip(clips, clip.id));
                          setPlayhead(clip.start);
                        }}
                      >
                        <Waveform seed={index + 4} count={Math.max(12, clip.duration * 5)} />
                      </button>
                    ))}
                  </Track>
                </div>
                <Track label="音乐" className="is-music">
                  <div
                    className={`ai-video-block is-music${selectedId === AI_VIDEO_MUSIC.id ? ' is-selected' : ''}`}
                    style={{ left: 0, width: safeTotal * zoom - 6 }}
                    onClick={() => choose(focusForAsset('music', AI_VIDEO_MUSIC.id, AI_VIDEO_MUSIC.name))}
                  >
                    <Waveform seed={19} count={64} />
                    <span>{AI_VIDEO_MUSIC.name}</span>
                  </div>
                </Track>
              </div>
            </div>
          </div>
        </section>
      </div>
      {preview && (
        <AssetPreviewDialog
          preview={preview}
          clips={clips}
          duration={safeTotal}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

export type PreviewTarget =
  | { kind: 'script' }
  | { kind: 'character'; id: string }
  | { kind: 'scene'; id: string }
  | { kind: 'clip'; id: string }
  | { kind: 'voice' }
  | { kind: 'music' };

function AssetPreviewDialog({
  preview,
  clips,
  duration,
  onClose,
}: {
  preview: PreviewTarget;
  clips: AiVideoClip[];
  duration: number;
  onClose: () => void;
}) {
  const clip = preview.kind === 'clip' ? clips.find((item) => item.id === preview.id) : undefined;
  const clipIndex = clip ? clips.findIndex((item) => item.id === clip.id) : -1;
  const person = preview.kind === 'character' ? AI_VIDEO_CHARACTERS.find((item) => item.id === preview.id) : undefined;
  const scene = preview.kind === 'scene' ? AI_VIDEO_SCENES.find((item) => item.id === preview.id) : undefined;
  if (preview.kind === 'clip' || preview.kind === 'voice' || preview.kind === 'music') {
    const title =
      preview.kind === 'clip'
        ? clip
          ? `${String(clipIndex + 1).padStart(2, '0')} ${clip.name}`
          : '视频片段'
        : preview.kind === 'voice'
          ? AI_VIDEO_VOICE.name
          : AI_VIDEO_MUSIC.name;
    return <PlaybackDialog kind={preview.kind} title={title} clip={clip} duration={duration} onClose={onClose} />;
  }
  const title = preview.kind === 'script' ? AI_VIDEO_SCRIPT.title : person?.name ?? scene?.name ?? '预览';

  return (
    <div className="ai-video-script" role="dialog" aria-modal="true" aria-labelledby="ai-video-preview-title" onClick={onClose}>
      <div onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 id="ai-video-preview-title">{title}</h2>
          <button data-action="quiet" type="button" onClick={onClose}>
            关闭
          </button>
        </header>
        {preview.kind === 'script' && (
          <ol>
            {AI_VIDEO_SCRIPT.pages.map((page) => (
              <li key={page.time}>
                <strong>{page.time}</strong>
                <span>{page.shot}</span>
                <p>{page.line}</p>
              </li>
            ))}
          </ol>
        )}
        {person && (
          <div className="ai-video-preview-media">
            <img src={person.thumb} alt="" />
            <p>
              <strong>{person.role}</strong>
              {person.note}
            </p>
          </div>
        )}
        {scene && (
          <div className="ai-video-preview-media">
            <img src={scene.thumb} alt="" />
            <p>{scene.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function formatPlayerTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

function PlaybackDialog({
  kind,
  title,
  clip,
  duration,
  onClose,
}: {
  kind: 'clip' | 'voice' | 'music';
  title: string;
  clip?: AiVideoClip;
  duration: number;
  onClose: () => void;
}) {
  return (
    <div className="ai-video-script" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      {kind === 'music' ? (
        <MusicPlayback title={title} duration={duration} onClose={onClose} />
      ) : (
        <VideoPlayback kind={kind} title={title} clip={clip} onClose={onClose} />
      )}
    </div>
  );
}

function PlayerChrome({
  title,
  playing,
  muted,
  current,
  duration,
  onToggle,
  onSeek,
  onToggleMute,
  onClose,
  children,
}: {
  title: string;
  playing: boolean;
  muted: boolean;
  current: number;
  duration: number;
  onToggle: () => void;
  onSeek: (ratio: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ratio = duration > 0 ? Math.min(1, current / duration) : 0;
  return (
    <div className="ai-video-player" onClick={(event) => event.stopPropagation()}>
      <button data-action="quiet" data-icon-only title="关闭" type="button" className="ai-video-player-close" aria-label="关闭" onClick={onClose}>
        <X className="h-4 w-4" />
      </button>
      <div className="ai-video-player-stage">{children}</div>
      <div className="ai-video-player-bar">
        <button data-action="quiet" data-icon-only title={playing ? '暂停' : '播放'} type="button" aria-label={playing ? '暂停' : '播放'} onClick={onToggle}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <span>{formatPlayerTime(current)}</span>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(ratio * 1000)}
          aria-label="播放进度"
          onChange={(event) => onSeek(Number(event.target.value) / 1000)}
        />
        <span>{formatPlayerTime(duration)}</span>
        <button data-action="quiet" data-icon-only title={muted ? '打开声音' : '静音'} type="button" aria-label={muted ? '打开声音' : '静音'} onClick={onToggleMute}>
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
      <p className="ai-video-player-title">{title}</p>
    </div>
  );
}

function VideoPlayback({
  kind,
  title,
  clip,
  onClose,
}: {
  kind: 'clip' | 'voice';
  title: string;
  clip?: AiVideoClip;
  onClose: () => void;
}) {
  const mediaRef = useRef<HTMLVideoElement>(null);
  const boundsRef = useRef({ start: 0, end: 0 });
  const anchorRef = useRef(0);
  const offsetRef = useRef(0);
  const playingRef = useRef(false);
  const length = kind === 'clip' && clip ? clip.duration : 30;
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [current, setCurrent] = useState(0);

  const placeMedia = (localTime: number) => {
    const media = mediaRef.current;
    const bounds = boundsRef.current;
    if (!media || bounds.end <= bounds.start) return;
    const span = bounds.end - bounds.start;
    media.currentTime = bounds.start + (localTime % span);
  };

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = (now: number) => {
      const next = (now - anchorRef.current) / 1000;
      if (next >= length) {
        const media = mediaRef.current;
        media?.pause();
        placeMedia(0);
        offsetRef.current = 0;
        playingRef.current = false;
        setPlaying(false);
        setCurrent(0);
        return;
      }
      const media = mediaRef.current;
      const bounds = boundsRef.current;
      if (media && bounds.end > bounds.start) {
        const span = bounds.end - bounds.start;
        const target = bounds.start + (next % span);
        if (Math.abs(media.currentTime - target) > 0.4) media.currentTime = target;
        if (media.paused) void media.play().catch(() => undefined);
      }
      setCurrent(next);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [length, playing]);

  return (
    <PlayerChrome
      title={title}
      playing={playing}
      muted={muted}
      current={current}
      duration={length}
      onClose={onClose}
      onToggle={() => {
        const media = mediaRef.current;
        if (!media || boundsRef.current.end <= boundsRef.current.start) return;
        if (playingRef.current) {
          offsetRef.current = Math.min(length, Math.max(0, (performance.now() - anchorRef.current) / 1000));
          playingRef.current = false;
          media.pause();
          setPlaying(false);
          return;
        }
        anchorRef.current = performance.now() - offsetRef.current * 1000;
        placeMedia(offsetRef.current);
        void media.play().then(() => {
          playingRef.current = true;
          setPlaying(true);
        }).catch(() => {
          playingRef.current = false;
          setPlaying(false);
        });
      }}
      onSeek={(ratio) => {
        const next = ratio * length;
        offsetRef.current = next;
        anchorRef.current = performance.now() - next * 1000;
        placeMedia(next);
        setCurrent(next);
      }}
      onToggleMute={() => {
        const media = mediaRef.current;
        const next = !muted;
        if (media) media.muted = next;
        setMuted(next);
      }}
    >
      <video
        ref={mediaRef}
        src={AI_VIDEO_SRC}
        poster={kind === 'clip' ? clip?.thumb : undefined}
        playsInline
        className={kind === 'voice' ? 'is-hidden' : undefined}
        onLoadedMetadata={() => {
          const media = mediaRef.current;
          if (!media || !Number.isFinite(media.duration)) return;
          boundsRef.current =
            kind === 'clip' && clip
              ? { start: (clip.start / 30) * media.duration, end: (clip.end / 30) * media.duration }
              : { start: 0, end: media.duration };
          placeMedia(offsetRef.current);
        }}
        onEnded={() => {
          if (!playingRef.current) return;
          placeMedia(0);
          void mediaRef.current?.play().catch(() => undefined);
        }}
      />
      {kind === 'voice' ? <Mic className="h-10 w-10" /> : null}
    </PlayerChrome>
  );
}

function createMusicBed(ctx: AudioContext, seconds: number) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const notes = [196, 246.94, 293.66, 246.94];
  for (let index = 0; index < length; index += 1) {
    const time = index / rate;
    const note = notes[Math.floor(time / 0.75) % notes.length];
    const envelope = Math.sin(Math.PI * ((time % 0.75) / 0.75));
    data[index] = Math.sin(2 * Math.PI * note * time) * 0.12 * envelope + Math.sin(2 * Math.PI * 98 * time) * 0.04;
  }
  return buffer;
}

function MusicPlayback({ title, duration, onClose }: { title: string; duration: number; onClose: () => void }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startedRef = useRef(0);
  const offsetRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [current, setCurrent] = useState(0);
  const playingRef = useRef(false);

  const stopSource = () => {
    const source = sourceRef.current;
    sourceRef.current = null;
    if (!source) return;
    source.onended = null;
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
  };

  const startAt = async (offset: number) => {
    const ctx = ctxRef.current ?? new AudioContext();
    ctxRef.current = ctx;
    await ctx.resume();
    if (!gainRef.current) {
      const gain = ctx.createGain();
      gain.connect(ctx.destination);
      gainRef.current = gain;
    }
    gainRef.current.gain.value = muted ? 0 : 0.2;
    stopSource();
    const source = ctx.createBufferSource();
    source.buffer = createMusicBed(ctx, duration);
    source.connect(gainRef.current);
    source.onended = () => {
      if (!playingRef.current) return;
      playingRef.current = false;
      offsetRef.current = 0;
      setPlaying(false);
      setCurrent(0);
    };
    source.start(0, Math.min(offset, Math.max(duration - 0.05, 0)));
    sourceRef.current = source;
    startedRef.current = ctx.currentTime - offset;
    offsetRef.current = offset;
    playingRef.current = true;
    setPlaying(true);
  };

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const next = ctx.currentTime - startedRef.current;
      if (next >= duration) {
        stopSource();
        playingRef.current = false;
        offsetRef.current = 0;
        setPlaying(false);
        setCurrent(0);
        return;
      }
      setCurrent(next);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [duration, playing]);

  useEffect(() => {
    return () => {
      stopSource();
      void ctxRef.current?.close();
    };
  }, []);

  return (
    <PlayerChrome
      title={title}
      playing={playing}
      muted={muted}
      current={current}
      duration={duration}
      onClose={onClose}
      onToggle={() => {
        if (playingRef.current && ctxRef.current) {
          offsetRef.current = Math.max(0, ctxRef.current.currentTime - startedRef.current);
          playingRef.current = false;
          stopSource();
          setPlaying(false);
          return;
        }
        void startAt(offsetRef.current);
      }}
      onSeek={(ratio) => {
        const next = ratio * duration;
        offsetRef.current = next;
        setCurrent(next);
        if (playingRef.current) void startAt(next);
      }}
      onToggleMute={() => {
        const next = !muted;
        if (gainRef.current) gainRef.current.gain.value = next ? 0 : 0.2;
        setMuted(next);
      }}
    >
      <Music2 className="h-10 w-10" />
    </PlayerChrome>
  );
}

function Track({ label, className = '', children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`ai-video-track ${className}`.trim()}>
      <em>{label}</em>
      <div className="ai-video-lane">{children}</div>
    </div>
  );
}
