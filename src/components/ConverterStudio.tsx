import { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Play,
  Download,
  Music,
  Film,
  Sun,
  Moon,
  AlertCircle,
  Loader2,
  RotateCcw,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';
import type {
  VideoItem,
  MediaPlatform,
  MediaFormat,
  Mp3Quality,
  Mp4Quality,
  ConversionJobStatus,
  SessionDownloadItem,
} from '../types';
import type { UiCopy } from '../i18n';

interface ConverterStudioProps {
  copy: UiCopy;
  isDark: boolean;
  onToggleTheme: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  externalQueryTrigger: { value: string; seq: number } | null;
}

type PlatformFilter = 'all' | MediaPlatform;

const PLATFORM_TABS: { id: PlatformFilter; label: string; placeholder?: string }[] = [
  { id: 'all', label: 'All Sources' },
  {
    id: 'youtube',
    label: 'YouTube',
    placeholder: 'Paste YouTube link (youtube.com/watch?v=...) or search...',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    placeholder: 'Paste Facebook Watch, Reel, or video URL (facebook.com/..., fb.watch/...)...',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    placeholder: 'Paste Instagram Reel or Video Post URL (instagram.com/reel/...)...',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    placeholder: 'Paste Pinterest Video Pin or short URL (pinterest.com/pin/..., pin.it/...)...',
  },
];

const PLATFORM_NAMES: Record<MediaPlatform, string> = {
  youtube: 'YouTube',
  facebook: 'Facebook',
  instagram: 'Instagram',
  pinterest: 'Pinterest',
};

const MP3_QUALITIES: { value: Mp3Quality; label: string }[] = [
  { value: '320', label: '320 kbps' },
  { value: '256', label: '256 kbps' },
  { value: '192', label: '192 kbps' },
  { value: '128', label: '128 kbps' },
];

const MP4_QUALITIES: { value: Mp4Quality; label: string }[] = [
  { value: '1080', label: '1080p' },
  { value: '720', label: '720p' },
  { value: '480', label: '480p' },
  { value: '360', label: '360p' },
];

const SAMPLE_SEARCHES = [
  { label: 'YouTube (Big Buck Bunny 4K)', query: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', format: 'mp3' as MediaFormat },
  { label: 'Facebook Watch Video', query: 'https://www.facebook.com/watch/?v=10153231379946729', format: 'mp4' as MediaFormat },
  { label: 'Lo-Fi Study Beats', query: 'lofi hip hop radio beats to relax', format: 'mp3' as MediaFormat },
];

function isSupportedMediaUrl(value: string): boolean {
  const t = value.trim();
  return (
    /^(https?:\/\/)?([a-z]{2}\.|www\.|m\.|mbasic\.|web\.|music\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|instagram\.com|instagr\.am|pinterest\.com|pin\.it)\//i.test(
      t,
    ) || /^[a-zA-Z0-9_-]{11}$/.test(t)
  );
}

function detectInputPlatform(value: string): MediaPlatform | null {
  const t = value.trim().toLowerCase();
  if (/youtube\.com|youtu\.be/.test(t) || /^[a-zA-Z0-9_-]{11}$/.test(value.trim())) return 'youtube';
  if (/facebook\.com|fb\.watch/.test(t)) return 'facebook';
  if (/instagram\.com|instagr\.am/.test(t)) return 'instagram';
  if (/pinterest\.com|pin\.it/.test(t)) return 'pinterest';
  return null;
}

function formatViews(views: number): string {
  if (!views || views <= 0) return '';
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${Math.round(views / 1_000)}K views`;
  return `${views} views`;
}

function estimateSizeMb(durationSec: number, format: MediaFormat, quality: string): string {
  const sec = durationSec > 0 ? durationSec : 120;
  if (format === 'mp3') {
    const kbps = Number(quality) || 320;
    const mb = (kbps * sec) / 8 / 1024;
    return `~${mb.toFixed(1)} MB`;
  }
  const factor = quality === '1080' ? 1.8 : quality === '720' ? 1.0 : quality === '480' ? 0.55 : 0.32;
  const mb = (sec / 60) * 18 * factor;
  return `~${mb.toFixed(1)} MB`;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function ConverterStudio({
  copy,
  isDark,
  onToggleTheme,
  inputRef,
  externalQueryTrigger,
}: ConverterStudioProps) {
  const [platformTab, setPlatformTab] = useState<PlatformFilter>('all');
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState<MediaFormat>('mp3');
  const [mp3Quality, setMp3Quality] = useState<Mp3Quality>('320');
  const [mp4Quality, setMp4Quality] = useState<Mp4Quality>('720');

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<VideoItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [brokenThumbIds, setBrokenThumbIds] = useState<Set<string>>(new Set());

  const [job, setJob] = useState<ConversionJobStatus | null>(null);
  const [history, setHistory] = useState<SessionDownloadItem[]>([]);
  const pollTimerRef = useRef<number | null>(null);

  const activeQuality = format === 'mp3' ? mp3Quality : mp4Quality;

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (externalQueryTrigger && externalQueryTrigger.value) {
      setQuery(externalQueryTrigger.value);
      const detected = detectInputPlatform(externalQueryTrigger.value);
      if (detected) {
        setPlatformTab(detected);
        if (detected !== 'youtube') setFormat('mp4');
      }
      void runSearch(externalQueryTrigger.value);
    }
  }, [externalQueryTrigger]);

  function stopPolling() {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }

  function handleSelectPlatformTab(tabId: PlatformFilter) {
    setPlatformTab(tabId);
    if (tabId === 'facebook' || tabId === 'instagram' || tabId === 'pinterest') {
      setFormat('mp4');
    } else if (tabId === 'youtube') {
      setFormat('mp3');
    }
    inputRef.current?.focus();
  }

  async function runSearch(searchTerm: string) {
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setSearchError('Please enter a video URL from YouTube, Facebook, Instagram, or Pinterest — or a YouTube search term.');
      return;
    }

    const detected = detectInputPlatform(trimmed);
    if (detected) {
      setPlatformTab(detected);
      if (detected !== 'youtube') {
        setFormat('mp4');
      }
    }

    stopPolling();
    setJob(null);
    setSearchError(null);
    setIsSearching(true);
    setShowPreview(false);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as { mode?: 'url' | 'search'; results?: VideoItem[]; error?: string };
      if (!res.ok) {
        setSearchError(data.error || 'Could not resolve this video link.');
        setResults([]);
        return;
      }

      const list = data.results || [];
      if (data.mode === 'url' && list.length > 0) {
        setSelectedVideo(list[0]);
        setResults([]);
      } else {
        setResults(list);
        if (list.length === 0) {
          setSearchError('No matching videos found. Try another keyword or paste a direct video link.');
        } else {
          setSelectedVideo(null);
        }
      }
    } catch {
      setSearchError('Network error while resolving video. Please try again.');
    } finally {
      setIsSearching(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(query);
  }

  function handleSelectVideo(video: VideoItem, autoplayPreview = false) {
    stopPolling();
    setJob(null);
    setSelectedVideo(video);
    setShowPreview(autoplayPreview);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function startConversion(overrideVideo?: VideoItem) {
    const target = overrideVideo || selectedVideo;
    if (!target) return;

    stopPolling();
    setJob({
      jobId: '',
      videoId: target.id,
      title: target.title,
      format,
      quality: activeQuality,
      status: 'queued',
      stage: 'Starting conversion...',
      progress: 5,
      filename: `${target.title}.${format}`,
      fileSize: 0,
    });

    try {
      const res = await fetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId: target.id,
          sourceUrl: target.url,
          platform: target.platform,
          previewToken: target.previewToken,
          title: target.title,
          author: target.author,
          durationSec: target.durationSec,
          format,
          quality: activeQuality,
        }),
      });
      const initData = (await res.json()) as ConversionJobStatus & { error?: string };
      if (!res.ok || !initData.jobId) {
        setJob((prev) =>
          prev
            ? { ...prev, status: 'error', stage: 'Failed', error: initData.error || 'Could not start conversion.' }
            : null,
        );
        return;
      }

      setJob((prev) => (prev ? { ...prev, ...initData } : initData));

      pollTimerRef.current = window.setInterval(async () => {
        try {
          const jr = await fetch(`/api/jobs/${initData.jobId}`);
          if (!jr.ok) return;
          const jData = (await jr.json()) as ConversionJobStatus;
          setJob(jData);

          if (jData.status === 'ready') {
            stopPolling();
            setHistory((prev) => {
              if (prev.some((h) => h.jobId === jData.jobId)) return prev;
              return [
                {
                  jobId: jData.jobId,
                  title: jData.title,
                  format: jData.format,
                  quality: jData.quality,
                  fileSize: jData.fileSize,
                  filename: jData.filename,
                  createdAt: Date.now(),
                },
                ...prev.slice(0, 5),
              ];
            });
          } else if (jData.status === 'error') {
            stopPolling();
          }
        } catch {
          // ignore transient poll error
        }
      }, 650);
    } catch {
      setJob((prev) =>
        prev ? { ...prev, status: 'error', stage: 'Failed', error: 'Connection interrupted while converting.' } : null,
      );
    }
  }

  async function handleTestLiveEncoder() {
    const sampleUrl = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
    setQuery(sampleUrl);
    setPlatformTab('youtube');
    setIsSearching(true);
    setSearchError(null);
    stopPolling();
    try {
      const res = await fetch('/api/info?id=aqz-KE-bpKQ');
      const data = (await res.json()) as { video?: VideoItem };
      const video: VideoItem = data.video || {
        id: 'aqz-KE-bpKQ',
        platform: 'youtube',
        title: 'Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film',
        url: sampleUrl,
        thumbnail: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
        duration: '10:35',
        durationSec: 635,
        views: 20000000,
        author: 'Blender',
        ago: '',
      };
      setSelectedVideo(video);
      setResults([]);
      setIsSearching(false);
      await startConversion(video);
    } catch {
      setIsSearching(false);
    }
  }

  function handleResetConverter() {
    stopPolling();
    setJob(null);
    setSelectedVideo(null);
    setShowPreview(false);
    setQuery('');
    inputRef.current?.focus();
  }

  function markThumbBroken(id: string) {
    setBrokenThumbIds((prev) => new Set(prev).add(id));
  }

  const detectedUrl = isSupportedMediaUrl(query);
  const currentPlaceholder =
    PLATFORM_TABS.find((t) => t.id === platformTab)?.placeholder || copy.inputPlaceholder;

  return (
    <section id="converter" className="pt-10 pb-14 sm:pt-14 sm:pb-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Hero Typography */}
        <div className="text-center max-w-3xl mx-auto mb-8">
          <h1
            className="font-display font-extrabold tracking-tight text-neutral-900 dark:text-white leading-[1.12] mb-4"
            style={{ fontSize: 'clamp(2.15rem, 3.8vw, 3.25rem)', textWrap: 'balance' }}
          >
            {copy.heroTitle}
          </h1>
          <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-2xl mx-auto">
            {copy.heroSubtitle}
          </p>
        </div>

        {/* Main Studio Container */}
        <div className="bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 sm:p-7 shadow-sm">
          {/* Platform Selector Row + Theme Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-neutral-200/80 dark:border-neutral-800">
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-[#101010] border border-neutral-200 dark:border-neutral-800 rounded-xl"
              role="group"
              aria-label="Supported platforms"
            >
              {PLATFORM_TABS.map((tab) => {
                const active = platformTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectPlatformTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#242424] text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-[#101010] border border-neutral-200 dark:border-neutral-800 rounded-lg hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-neutral-600" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          {/* Format + Bitrate / Resolution Toolbar */}
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div
              className="inline-flex items-center p-1 bg-neutral-100 dark:bg-[#101010] border border-neutral-200 dark:border-neutral-800 rounded-xl"
              role="group"
              aria-label="Output format"
            >
              <button
                type="button"
                onClick={() => {
                  setFormat('mp3');
                  setJob(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'mp3'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.mp3Label}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormat('mp4');
                  setJob(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'mp4'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.mp4Label}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quality selection">
              {format === 'mp3'
                ? MP3_QUALITIES.map((q) => (
                    <button
                      key={q.value}
                      type="button"
                      onClick={() => setMp3Quality(q.value)}
                      className={`px-3 py-2 text-xs font-mono font-medium tabular-nums rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mp3Quality === q.value
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 dark:border-red-500'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-700'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))
                : MP4_QUALITIES.map((q) => (
                    <button
                      key={q.value}
                      type="button"
                      onClick={() => setMp4Quality(q.value)}
                      className={`px-3 py-2 text-xs font-mono font-medium tabular-nums rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mp4Quality === q.value
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 dark:border-red-500'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-700'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
            </div>
          </div>

          {/* Search / URL Input Bar */}
          <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={currentPlaceholder}
                aria-label="Video URL or YouTube search query"
                className="w-full h-12 sm:h-13 pl-11 pr-10 text-sm sm:text-base bg-neutral-50 dark:bg-[#101010] text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 border border-neutral-300 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600 transition-colors"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search input"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isSearching}
              className="h-12 sm:h-13 px-6 sm:px-8 inline-flex items-center justify-center gap-2 text-sm sm:text-base font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Loading...</span>
                </>
              ) : (
                <span>{detectedUrl ? copy.convertAction : copy.searchAction}</span>
              )}
            </button>
          </form>

          {/* Clean unboxed quick-try links */}
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
            <span>Quick try:</span>
            {SAMPLE_SEARCHES.map((s, idx) => (
              <span key={s.label} className="inline-flex items-center gap-2">
                {idx > 0 && <span aria-hidden="true">·</span>}
                <button
                  type="button"
                  onClick={() => {
                    setQuery(s.query);
                    setFormat(s.format);
                    void runSearch(s.query);
                  }}
                  className="text-neutral-700 dark:text-neutral-300 hover:text-red-600 dark:hover:text-red-400 underline underline-offset-2 transition-colors cursor-pointer"
                >
                  {s.label}
                </button>
              </span>
            ))}
          </div>

          {/* Search Error Banner */}
          {searchError && (
            <div
              role="alert"
              className="mt-5 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-sm text-red-800 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{searchError}</span>
            </div>
          )}

          {/* Selected Video Studio Panel */}
          {selectedVideo && (
            <div className="mt-6 pt-6 border-t border-neutral-200 dark:border-neutral-800">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Media Preview Column */}
                <div className="lg:col-span-5 flex flex-col">
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                    {showPreview ? (
                      selectedVideo.platform === 'youtube' ? (
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${selectedVideo.id}?autoplay=1`}
                          title={`Preview: ${selectedVideo.title}`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      ) : selectedVideo.previewToken ? (
                        <video
                          src={`/api/social-preview/${selectedVideo.previewToken}`}
                          controls
                          autoPlay
                          playsInline
                          className="w-full h-full object-contain bg-black"
                        />
                      ) : null
                    ) : !selectedVideo.thumbnail || brokenThumbIds.has(selectedVideo.id) ? (
                      <div className="w-full h-full flex flex-col items-center justify-between p-4 bg-gradient-to-br from-neutral-800 to-neutral-950 text-neutral-300">
                        <div className="flex-1 flex flex-col items-center justify-center text-center">
                          <Film className="w-8 h-8 mb-2 text-red-500" aria-hidden="true" />
                          <span className="text-xs font-medium line-clamp-2">{selectedVideo.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowPreview(true)}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>{copy.previewBtn}</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <img
                          src={selectedVideo.thumbnail}
                          alt={selectedVideo.title}
                          referrerPolicy="no-referrer"
                          onError={() => markThumbBroken(selectedVideo.id)}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end justify-between p-3.5">
                          <button
                            type="button"
                            onClick={() => setShowPreview(true)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-black/80 hover:bg-red-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                            <span>{copy.previewBtn}</span>
                          </button>
                          {selectedVideo.duration && (
                            <span className="font-mono text-xs font-medium tabular-nums text-white bg-black/75 px-2 py-1 rounded">
                              {selectedVideo.duration}
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {showPreview && (
                    <button
                      type="button"
                      onClick={() => setShowPreview(false)}
                      className="mt-2.5 self-start inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copy.closePreviewBtn}</span>
                    </button>
                  )}
                </div>

                {/* Metadata + Conversion Action Column */}
                <div className="lg:col-span-7 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-neutral-900 dark:text-white leading-snug mb-2">
                      {selectedVideo.title}
                    </h2>

                    {/* Clean unboxed metadata with middle-dot separators */}
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mb-5">
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">
                        {PLATFORM_NAMES[selectedVideo.platform]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedVideo.author}</span>
                      {selectedVideo.duration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{selectedVideo.duration}</span>
                        </>
                      )}
                      {selectedVideo.views > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatViews(selectedVideo.views)}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                        {format.toUpperCase()} {format === 'mp3' ? `${activeQuality} kbps` : `${activeQuality}p`} ({estimateSizeMb(selectedVideo.durationSec, format, activeQuality)})
                      </span>
                    </div>
                  </div>

                  {!job && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void startConversion()}
                        className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                      >
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{copy.convertDownloadBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPreview((v) => !v)}
                        className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-[#101010] hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{showPreview ? copy.closePreviewBtn : copy.previewBtn}</span>
                      </button>
                    </div>
                  )}

                  {job && (job.status === 'queued' || job.status === 'resolving' || job.status === 'converting') && (
                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#101010] border border-neutral-200 dark:border-neutral-800">
                      <div className="flex items-center justify-between gap-4 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 mb-2">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-red-600" aria-hidden="true" />
                          <span>{job.stage}</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold">{job.progress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                        <div
                          className="h-full bg-red-600 transition-transform duration-200 origin-left"
                          style={{ transform: `scaleX(${Math.max(0.05, job.progress / 100)})` }}
                        />
                      </div>
                    </div>
                  )}

                  {job && job.status === 'ready' && (
                    <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 mb-3">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          Conversion complete — {job.format.toUpperCase()} ({formatBytes(job.fileSize)})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={`/api/download/${job.jobId}`}
                          download={job.filename}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                        >
                          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{copy.downloadFileBtn}</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleResetConverter}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{copy.convertMoreBtn}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {job && job.status === 'error' && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 space-y-3"
                    >
                      <div className="flex items-start gap-2.5 text-xs sm:text-sm text-red-800 dark:text-red-300">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{job.error}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {job.errorCode === 'YOUTUBE_BOT_CHECK' && (
                          <button
                            type="button"
                            onClick={() => void handleTestLiveEncoder()}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Test Live Encoder (Big Buck Bunny)</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setJob(null)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-700 rounded-lg cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Dismiss</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Search Results Grid */}
        {results.length > 0 && (
          <div className="mt-10">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-neutral-900 dark:text-white">
                {copy.searchResultsHeading}
              </h2>
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                {results.length} videos
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {results.map((video) => (
                <article
                  key={video.id}
                  className="flex flex-col bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectVideo(video, true)}
                    className="relative aspect-video w-full bg-neutral-900 overflow-hidden text-left group cursor-pointer"
                  >
                    {brokenThumbIds.has(video.id) ? (
                      <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-neutral-400">
                        <Music className="w-7 h-7" aria-hidden="true" />
                      </div>
                    ) : (
                      <img
                        src={video.thumbnail}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        onError={() => markThumbBroken(video.id)}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end justify-between p-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Preview</span>
                      </span>
                      {video.duration && (
                        <span className="font-mono text-xs tabular-nums text-white bg-black/75 px-1.5 py-0.5 rounded">
                          {video.duration}
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-neutral-900 dark:text-white line-clamp-2 leading-snug mb-1.5">
                        {video.title}
                      </h3>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        <span>{video.author}</span>
                        {video.views > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">{formatViews(video.views)}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
                      <button
                        type="button"
                        onClick={() => handleSelectVideo(video, false)}
                        className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Convert {format.toUpperCase()}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectVideo(video, true)}
                        className="py-2 px-3 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-[#101010] hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Play
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Recent Session Conversions */}
        {history.length > 0 && (
          <div className="mt-8 bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5">
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white mb-3">
              Recent Conversions
            </h3>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {history.map((item) => (
                <li key={item.jobId} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-neutral-900 dark:text-neutral-100 truncate">{item.title}</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                      {item.format.toUpperCase()} · {item.format === 'mp3' ? `${item.quality} kbps` : `${item.quality}p`} · {formatBytes(item.fileSize)}
                    </p>
                  </div>
                  <a
                    href={`/api/download/${item.jobId}`}
                    download={item.filename}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
