import { useState, type SyntheticEvent } from 'react';
import type { GameplayVideo } from '../../core/builds/types.ts';

type ThumbnailSource = 'maxres' | 'hq' | 'local';

function youtubeVideoId(url: string): string | null {
  const match = url.match(/^(?:https:\/\/(?:www\.)?youtube\.com\/watch\?v=|https:\/\/youtu\.be\/)([A-Za-z0-9_-]{11})$/);
  return match?.[1] ?? null;
}

export default function GameplayVideoCard({
  video,
  artSrc,
}: {
  video: GameplayVideo;
  artSrc?: string;
}) {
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
    <a
      href={video.url}
      target="_blank"
      rel="noreferrer noopener"
      title={`${video.title} — ${video.channel}`}
      className="group grid grid-cols-1 gap-3 rounded-[11px] border border-ink-700 bg-ink-900/45 p-2.5 no-underline transition-colors hover:border-gold-400/55 hover:bg-ink-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 sm:grid-cols-[13.75rem_minmax(0,1fr)]"
    >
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
      <span className="flex min-w-0 flex-col gap-1 px-1 pb-1 pt-0.5 sm:pr-1">
        <span className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">
          Gameplay video
        </span>
        <span className="text-sm font-semibold leading-snug text-white">{video.title}</span>
        <span className="text-[10px] leading-relaxed text-zinc-400">
          <span className="font-medium text-gold-300">{video.channel}</span> · {video.patch}
          {video.duration ? ` · ${video.duration}` : ''}
        </span>
        {video.note && (
          <span className="text-[10px] leading-relaxed text-zinc-400">{video.note}</span>
        )}
        <span className="mt-auto inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-gold-300">
          Watch on YouTube <span aria-hidden="true">↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </span>
      </span>
    </a>
  );
}
