import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type SyntheticEvent,
} from 'react';
import type { GameplayVideo } from '../../core/builds/types.ts';

type ThumbnailSource = 'maxres' | 'hq' | 'local';

const ROTATE_INTERVAL_MS = 8000;

function youtubeVideoId(url: string): string | null {
  const match = url.match(/^(?:https:\/\/(?:www\.)?youtube\.com\/watch\?v=|https:\/\/youtu\.be\/)([A-Za-z0-9_-]{11})$/);
  return match?.[1] ?? null;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function VideoThumbnail({ video, artSrc }: { video: GameplayVideo; artSrc?: string }) {
  const videoId = youtubeVideoId(video.url);
  const [source, setSource] = useState<ThumbnailSource>(() => (videoId ? 'maxres' : 'local'));
  const [artFailed, setArtFailed] = useState(false);
  const thumbnailSrc =
    source === 'maxres' && videoId
      ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`
      : source === 'hq' && videoId
        ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
        : artSrc;
  const showThumbnail = Boolean(thumbnailSrc) && !(source === 'local' && artFailed);

  const fallbackThumbnail = () => {
    if (source === 'maxres') setSource('hq');
    else if (source === 'hq') setSource('local');
    else setArtFailed(true);
  };

  const handleThumbnailLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    // YouTube answers a missing rendition with HTTP 404 and a decodable 120x90 placeholder JPEG,
    // so Chromium fires load instead of error and the broken image would otherwise render blank.
    if (source !== 'local' && naturalWidth <= 120 && naturalHeight <= 90) {
      fallbackThumbnail();
    }
  };

  return (
    <span className="relative aspect-video overflow-hidden rounded-lg border border-ink-700 bg-ink-800 sm:aspect-auto sm:min-h-[124px]">
      {showThumbnail && (
        <img
          src={thumbnailSrc}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
          onLoad={handleThumbnailLoad}
          onError={fallbackThumbnail}
        />
      )}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/55 via-transparent to-transparent" />
      <span className="absolute left-1/2 top-1/2 inline-flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-gold-300/75 bg-ink-950/80 text-gold-300 shadow-lg">
        <svg viewBox="0 0 10 12" aria-hidden="true" className="ml-0.5 h-3.5 w-3.5 fill-current">
          <path d="M1 1.1v9.8L9 6 1 1.1Z" />
        </svg>
      </span>
    </span>
  );
}

export default function GameplayVideoCard({
  videos,
  artSrc,
}: {
  videos: readonly GameplayVideo[];
  artSrc?: string;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const rootRef = useRef<HTMLDivElement>(null);
  const multiple = videos.length > 1;
  const activeIndex = videos.length > 0 ? index % videos.length : 0;
  const video = videos[activeIndex];
  const rotating =
    multiple &&
    !paused &&
    !hovered &&
    !focused &&
    inView &&
    pageVisible &&
    !reducedMotion;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (!multiple || typeof IntersectionObserver === 'undefined' || !rootRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setInView(entry.isIntersecting);
    });
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [multiple]);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % videos.length);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [rotating, activeIndex, videos.length]);

  if (!video) return null;

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    try {
      if (target?.matches(':focus-visible')) setFocused(true);
    } catch {
      setFocused(true);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
  };

  return (
    <div
      ref={rootRef}
      role={multiple ? 'region' : undefined}
      aria-roledescription={multiple ? 'carousel' : undefined}
      aria-label={multiple ? 'Gameplay videos' : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <div className="relative rounded-[11px] border border-ink-700 bg-ink-900/45 transition-colors hover:border-gold-400/55 hover:bg-ink-900/65">
        <a
          href={video.url}
          target="_blank"
          rel="noreferrer noopener"
          title={`${video.title} — ${video.channel}`}
          aria-label={`${video.title} — ${video.channel} on YouTube (opens in a new tab)`}
          className="absolute inset-0 z-0 rounded-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        />
        <div className="pointer-events-none relative grid grid-cols-1 gap-3 p-2.5 sm:grid-cols-[13.75rem_minmax(0,1fr)]">
          <VideoThumbnail key={`${video.url}-${activeIndex}`} video={video} artSrc={artSrc} />
          <div className="flex min-w-0 flex-col gap-1 px-1 pb-1 pt-0.5 sm:pr-1">
            <div className="grid">
              {videos.map((entry, entryIndex) => {
                const active = entryIndex === activeIndex;
                return (
                  <div
                    key={`${entry.url}-${entryIndex}`}
                    aria-hidden={active ? undefined : 'true'}
                    className={`col-start-1 row-start-1 flex flex-col gap-1 ${
                      active ? 'visible' : 'invisible'
                    }`}
                  >
                    <span className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                      {multiple
                        ? `Gameplay video ${entryIndex + 1} of ${videos.length}`
                        : 'Gameplay video'}
                    </span>
                    <span className="text-sm font-semibold leading-snug text-white">
                      {entry.title}
                    </span>
                    <span className="text-[10px] leading-relaxed text-zinc-400">
                      <span className="font-medium text-gold-300">{entry.channel}</span> ·{' '}
                      {entry.patch}
                      {entry.duration ? ` · ${entry.duration}` : ''}
                    </span>
                    {entry.note && (
                      <span className="text-[10px] leading-relaxed text-zinc-400">{entry.note}</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-300">
                Watch on YouTube <span aria-hidden="true">↗</span>
              </span>
              {multiple && (
                <div
                  className="pointer-events-auto flex items-center gap-1"
                  role="group"
                  aria-label="Gameplay video controls"
                >
                  {videos.map((entry, entryIndex) => {
                    const active = entryIndex === activeIndex;
                    return (
                      <button
                        key={`${entry.url}-${entryIndex}`}
                        type="button"
                        aria-label={`Show gameplay video ${entryIndex + 1} of ${videos.length}: ${entry.title}`}
                        aria-current={active ? 'true' : undefined}
                        onClick={() => setIndex(entryIndex)}
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md border px-1.5 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                          active
                            ? 'border-gold-400/70 bg-gold-400/10 text-gold-200'
                            : 'border-ink-700 bg-ink-900/45 text-zinc-400 hover:border-gold-400/40 hover:text-zinc-200'
                        }`}
                      >
                        {entryIndex + 1}
                      </button>
                    );
                  })}
                  {!reducedMotion && (
                    <button
                      type="button"
                      aria-label={
                        paused ? 'Play gameplay video rotation' : 'Pause gameplay video rotation'
                      }
                      onClick={() => setPaused((current) => !current)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-ink-700/70 bg-ink-900/30 text-zinc-400 transition-colors hover:border-gold-400/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                    >
                      {paused ? (
                        <svg
                          viewBox="0 0 10 12"
                          aria-hidden="true"
                          className="ml-0.5 h-2.5 w-2.5 fill-current"
                        >
                          <path d="M1 1.1v9.8L9 6 1 1.1Z" />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 10 12"
                          aria-hidden="true"
                          className="h-2.5 w-2.5 fill-current"
                        >
                          <rect x="1" y="1" width="2.6" height="10" rx="0.8" />
                          <rect x="6.4" y="1" width="2.6" height="10" rx="0.8" />
                        </svg>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
