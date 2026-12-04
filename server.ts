import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { Readable } from 'stream';
import ytSearch from 'yt-search';
import { Innertube, Log } from 'youtubei.js';

Log.setLevel(Log.Level.NONE);

const require = createRequire(import.meta.url);
const { Ytdl, Client: YtdlClient } = require('@distube/ytdl-core') as {
  Ytdl: new (opts?: { clients?: string[] }) => {
    getInfo: (id: string) => Promise<{
      videoDetails?: { title?: string; author?: { name?: string }; lengthSeconds?: string };
      formats?: Array<{ url?: string; hasAudio?: boolean; hasVideo?: boolean; mimeType?: string; qualityLabel?: string; audioBitrate?: number }>;
    }>;
  };
  Client: Record<string, string>;
};

const PORT = Number(process.env.PORT || 3000);
const JOBS_DIR = path.resolve(os.tmpdir(), 'y2mp3-jobs');
const BIN_DIR = path.resolve(os.tmpdir(), 'y2mp3-bin');
fs.mkdirSync(JOBS_DIR, { recursive: true });
fs.mkdirSync(BIN_DIR, { recursive: true });

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const ALLOWED_FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'web.facebook.com',
  'fb.watch',
  'www.fb.watch',
]);

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'instagr.am',
  'www.instagr.am',
]);

const ALLOWED_PINTEREST_HOSTS = new Set([
  'pinterest.com',
  'www.pinterest.com',
  'm.pinterest.com',
  'in.pinterest.com',
  'uk.pinterest.com',
  'de.pinterest.com',
  'fr.pinterest.com',
  'es.pinterest.com',
  'br.pinterest.com',
  'jp.pinterest.com',
  'ca.pinterest.com',
  'au.pinterest.com',
  'pin.it',
  'www.pin.it',
]);

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

const PIPED_INSTANCES = [
  'https://api.piped.private.coffee',
  'https://pipedapi.ducks.party',
];

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

type MediaPlatform = 'youtube' | 'facebook' | 'instagram' | 'pinterest';
type MediaFormat = 'mp3' | 'mp4';

interface VideoItem {
  id: string;
  platform: MediaPlatform;
  title: string;
  url: string;
  thumbnail: string;
  duration: string;
  durationSec: number;
  views: number;
  author: string;
  ago: string;
  previewToken?: string;
}

interface SocialStreamEntry {
  token: string;
  platform: MediaPlatform;
  sourceUrl: string;
  title: string;
  author: string;
  thumbnail: string;
  durationSec: number;
  hdUrl?: string;
  sdUrl?: string;
  audioUrl?: string;
  createdAt: number;
}

interface ConversionJob {
  jobId: string;
  platform: MediaPlatform;
  videoId: string;
  sourceUrl: string;
  previewToken?: string;
  title: string;
  author: string;
  durationSec: number;
  format: MediaFormat;
  quality: string;
  status: 'queued' | 'resolving' | 'converting' | 'ready' | 'error';
  stage: string;
  progress: number;
  filename: string;
  outPath: string;
  fileSize: number;
  error?: string;
  errorCode?: string;
  createdAt: number;
}

const jobs = new Map<string, ConversionJob>();
const socialCache = new Map<string, SocialStreamEntry>();

// Periodic cleanup of expired job files and cached social metadata (15 minutes)
setInterval(() => {
  const cutoff = Date.now() - 15 * 60 * 1000;
  for (const [id, job] of jobs.entries()) {
    if (job.createdAt < cutoff) {
      if (job.outPath && job.outPath.startsWith(JOBS_DIR + path.sep) && fs.existsSync(job.outPath)) {
        try {
          fs.unlinkSync(job.outPath);
        } catch {
          // ignore cleanup failure
        }
      }
      jobs.delete(id);
    }
  }
  for (const [token, entry] of socialCache.entries()) {
    if (entry.createdAt < cutoff) {
      socialCache.delete(token);
    }
  }
}, 5 * 60 * 1000).unref();

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1' || host === '::' || host === '0.0.0.0' || host.endsWith('.local')) {
    return true;
  }
  if (host.includes('::ffff:') || /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  const m172 = host.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (/^(fc|fd|fe80)/i.test(host)) {
    return true;
  }
  return false;
}

function isSafeExternalStreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function normalizeUrlInput(raw: string): URL | null {
  let candidate = raw.trim();
  if (!candidate) return null;
  if (
    !/^https?:\/\//i.test(candidate) &&
    /^(www\.|m\.|mbasic\.|web\.|music\.|in\.|uk\.|de\.|fr\.|es\.|br\.|jp\.|ca\.|au\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|instagram\.com|instagr\.am|pinterest\.com|pin\.it)\//i.test(
      candidate,
    )
  ) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractYouTubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (VIDEO_ID_RE.test(trimmed)) {
    return trimmed;
  }
  const parsed = normalizeUrlInput(trimmed);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }
  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    return VIDEO_ID_RE.test(seg) ? seg : null;
  }
  const vParam = parsed.searchParams.get('v');
  if (vParam && VIDEO_ID_RE.test(vParam)) {
    return vParam;
  }
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
    return VIDEO_ID_RE.test(parts[1]) ? parts[1] : null;
  }
  return null;
}

function detectPlatformUrl(raw: string): { platform: MediaPlatform; url: string; id: string } | null {
  const ytId = extractYouTubeId(raw);
  if (ytId) {
    return { platform: 'youtube', url: `https://www.youtube.com/watch?v=${ytId}`, id: ytId };
  }

  const parsed = normalizeUrlInput(raw);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  parsed.protocol = 'https:';

  if (ALLOWED_FACEBOOK_HOSTS.has(host)) {
    const id =
      parsed.searchParams.get('v') ||
      parsed.pathname.split('/').filter(Boolean).pop() ||
      crypto.createHash('sha1').update(parsed.toString()).digest('hex').slice(0, 12);
    return { platform: 'facebook', url: parsed.toString(), id };
  }

  if (ALLOWED_INSTAGRAM_HOSTS.has(host)) {
    const parts = parsed.pathname.split('/').filter(Boolean);
    const id =
      parts[1] ||
      parts[0] ||
      crypto.createHash('sha1').update(parsed.toString()).digest('hex').slice(0, 12);
    return { platform: 'instagram', url: parsed.toString(), id };
  }

  if (ALLOWED_PINTEREST_HOSTS.has(host)) {
    const parts = parsed.pathname.split('/').filter(Boolean);
    const id =
      (parts[0] === 'pin' ? parts[1] : parts[0]) ||
      crypto.createHash('sha1').update(parsed.toString()).digest('hex').slice(0, 12);
    return { platform: 'pinterest', url: parsed.toString(), id };
  }

  return null;
}

function sanitizeFilename(title: string, ext: string): string {
  const clean = title
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  const base = clean.length > 0 ? clean : 'y2mp3-media';
  return `${base}.${ext}`;
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&#xb7;/g, '·')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)));
}

function decodeJsonEscapedUrl(raw: string): string {
  return raw
    .replace(/\\\//g, '/')
    .replace(/\\u0025/gi, '%')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003d/gi, '=')
    .replace(/\\u002f/gi, '/');
}

let cachedYtDlpPath: string | null = null;

async function getYtDlpBinary(): Promise<string | null> {
  if (cachedYtDlpPath && fs.existsSync(cachedYtDlpPath)) {
    return cachedYtDlpPath;
  }

  const candidates = [
    path.resolve(process.cwd(), 'node_modules/youtube-dl-exec/bin/yt-dlp'),
    '/tmp/yt-dlp',
    '/usr/local/bin/yt-dlp',
    '/usr/bin/yt-dlp',
    path.resolve(BIN_DIR, 'yt-dlp'),
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      cachedYtDlpPath = p;
      return p;
    }
  }

  try {
    const target = path.resolve(BIN_DIR, 'yt-dlp');
    const res = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp', {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(target, buf);
    fs.chmodSync(target, 0o755);
    cachedYtDlpPath = target;
    return target;
  } catch {
    return null;
  }
}

interface YtDlpFormat {
  url?: string;
  ext?: string;
  vcodec?: string;
  acodec?: string;
  height?: number;
  width?: number;
  tbr?: number;
  protocol?: string;
}

interface YtDlpJson {
  id?: string;
  title?: string;
  uploader?: string;
  channel?: string;
  duration?: number;
  view_count?: number;
  thumbnail?: string;
  url?: string;
  formats?: YtDlpFormat[];
}

function resolveCookieArgs(): string[] {
  const rawCookies = (process.env.YOUTUBE_COOKIES || '').trim();
  const args: string[] = [];
  if (rawCookies && !rawCookies.includes('\0')) {
    if (!rawCookies.includes('\n') && rawCookies.length < 256 && fs.existsSync(rawCookies)) {
      args.push('--cookies', rawCookies);
    } else {
      const cookieFile = path.resolve(BIN_DIR, 'yt-cookies.txt');
      fs.writeFileSync(cookieFile, rawCookies, { mode: 0o600 });
      args.push('--cookies', cookieFile);
    }
  }
  const proxyUrl = (process.env.YOUTUBE_PROXY || '').trim();
  if (proxyUrl && /^(https?|socks[45]h?):\/\//i.test(proxyUrl)) {
    args.push('--proxy', proxyUrl);
  }
  return args;
}

async function runYtDlpJson(targetUrl: string): Promise<YtDlpJson | null> {
  const bin = await getYtDlpBinary();
  if (!bin) return null;

  return new Promise((resolve) => {
    const args = ['--no-warnings', '--no-playlist', ...resolveCookieArgs(), '--dump-single-json', '--', targetUrl];
    const proc = spawn(bin, args, { shell: false });
    let stdout = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        resolve(null);
      }
    }, 15000);

    proc.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 2_000_000) {
        stdout += chunk.toString('utf8');
      }
    });

    proc.on('error', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    });

    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0 || !stdout.trim()) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(stdout) as YtDlpJson);
      } catch {
        resolve(null);
      }
    });
  });
}

async function resolveSafeRedirects(initialUrl: string, allowedHosts: Set<string>, maxHops = 4): Promise<string> {
  let current = initialUrl;
  for (let i = 0; i < maxHops; i++) {
    const parsed = normalizeUrlInput(current);
    if (!parsed || !allowedHosts.has(parsed.hostname.toLowerCase())) {
      break;
    }
    try {
      const res = await fetch(parsed.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        headers: { 'User-Agent': BROWSER_UA },
        signal: AbortSignal.timeout(5000),
      });
      await res.body?.cancel();
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) {
        const nextUrl = new URL(loc, parsed);
        if (!allowedHosts.has(nextUrl.hostname.toLowerCase()) || isPrivateOrLoopbackHost(nextUrl.hostname)) {
          break;
        }
        current = nextUrl.toString();
        continue;
      }
      break;
    } catch {
      break;
    }
  }
  return current;
}

function extractMetaContent(html: string, property: string): string | null {
  const re1 = new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${property}["']`, 'i');
  const raw = html.match(re1)?.[1] || html.match(re2)?.[1];
  return raw ? decodeHtmlEntities(raw) : null;
}

async function resolveFacebookSocial(url: string, id: string): Promise<SocialStreamEntry | null> {
  const canonicalUrl = await resolveSafeRedirects(url, ALLOWED_FACEBOOK_HOSTS);

  // Strategy 1: Pure Node HTML/JSON probe (fast, reliable on Watch & Reels)
  try {
    const res = await fetch(canonicalUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-Mode': 'navigate',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const html = await res.text();
      const rawHd =
        html.match(/"browser_native_hd_url":"([^"]+)"/)?.[1] ||
        html.match(/"playable_url_quality_hd":"([^"]+)"/)?.[1];
      const rawSd =
        html.match(/"browser_native_sd_url":"([^"]+)"/)?.[1] ||
        html.match(/"playable_url":"([^"]+)"/)?.[1];
      const hdUrl = rawHd ? decodeJsonEscapedUrl(rawHd) : undefined;
      const sdUrl = rawSd ? decodeJsonEscapedUrl(rawSd) : undefined;

      const safeHd = hdUrl && isSafeExternalStreamUrl(hdUrl) ? hdUrl : undefined;
      const safeSd = sdUrl && isSafeExternalStreamUrl(sdUrl) ? sdUrl : undefined;

      if (safeHd || safeSd) {
        const ogTitle = extractMetaContent(html, 'og:title') || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
        const ogImage = extractMetaContent(html, 'og:image') || '';
        const durationMatch = html.match(/"playable_duration_in_ms":(\d+)/);
        const durationSec = durationMatch ? Math.round(Number(durationMatch[1]) / 1000) : 0;

        return {
          token: crypto.randomUUID(),
          platform: 'facebook',
          sourceUrl: canonicalUrl,
          title: (ogTitle && ogTitle !== 'Facebook' ? ogTitle : `Facebook Video ${id}`).slice(0, 140),
          author: 'Facebook Video',
          thumbnail: ogImage && isSafeExternalStreamUrl(ogImage) ? ogImage : '',
          durationSec,
          hdUrl: safeHd || safeSd,
          sdUrl: safeSd || safeHd,
          createdAt: Date.now(),
        };
      }
    }
  } catch {
    // fallback to yt-dlp
  }

  // Strategy 2: yt-dlp fallback
  const ytJson = await runYtDlpJson(canonicalUrl);
  if (ytJson) {
    const formats = (ytJson.formats || []).filter(
      (f) => f.url && isSafeExternalStreamUrl(f.url) && f.vcodec !== 'none' && f.acodec !== 'none',
    );
    formats.sort((a, b) => (b.height || 0) - (a.height || 0));
    const hd = formats[0]?.url || (ytJson.url && isSafeExternalStreamUrl(ytJson.url) ? ytJson.url : undefined);
    const sd = formats[formats.length - 1]?.url || hd;

    if (hd || sd) {
      return {
        token: crypto.randomUUID(),
        platform: 'facebook',
        sourceUrl: canonicalUrl,
        title: ytJson.title || `Facebook Video ${id}`,
        author: ytJson.uploader || 'Facebook Creator',
        thumbnail: ytJson.thumbnail && isSafeExternalStreamUrl(ytJson.thumbnail) ? ytJson.thumbnail : '',
        durationSec: Math.round(ytJson.duration || 0),
        hdUrl: hd,
        sdUrl: sd,
        createdAt: Date.now(),
      };
    }
  }

  return null;
}

async function resolveInstagramSocial(url: string, id: string): Promise<SocialStreamEntry | null> {
  // Strategy 1: yt-dlp
  const ytJson = await runYtDlpJson(url);
  if (ytJson) {
    const formats = (ytJson.formats || []).filter(
      (f) => f.url && isSafeExternalStreamUrl(f.url) && f.vcodec !== 'none',
    );
    const muxed = formats.filter((f) => f.acodec !== 'none');
    const chosenList = muxed.length > 0 ? muxed : formats;
    chosenList.sort((a, b) => (b.height || 0) - (a.height || 0));
    const hd = chosenList[0]?.url || (ytJson.url && isSafeExternalStreamUrl(ytJson.url) ? ytJson.url : undefined);
    const sd = chosenList[chosenList.length - 1]?.url || hd;
    const audioFmt = (ytJson.formats || []).find(
      (f) => f.url && isSafeExternalStreamUrl(f.url) && f.acodec !== 'none' && f.vcodec === 'none',
    );

    if (hd) {
      return {
        token: crypto.randomUUID(),
        platform: 'instagram',
        sourceUrl: url,
        title: ytJson.title || `Instagram Reel ${id}`,
        author: ytJson.uploader || 'Instagram Creator',
        thumbnail: ytJson.thumbnail && isSafeExternalStreamUrl(ytJson.thumbnail) ? ytJson.thumbnail : '',
        durationSec: Math.round(ytJson.duration || 0),
        hdUrl: hd,
        sdUrl: sd,
        audioUrl: audioFmt?.url,
        createdAt: Date.now(),
      };
    }
  }

  // Strategy 2: Public Instagram embed page probe
  const embedCandidates = [
    `https://www.instagram.com/p/${encodeURIComponent(id)}/embed/captioned/`,
    url,
  ];
  for (const target of embedCandidates) {
    try {
      const res = await fetch(target, {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) continue;
      const html = await res.text();
      const rawVideo =
        html.match(/"video_url":"([^"]+)"/)?.[1] ||
        extractMetaContent(html, 'og:video:secure_url') ||
        extractMetaContent(html, 'og:video');
      const videoUrl = rawVideo ? decodeJsonEscapedUrl(rawVideo) : undefined;
      if (videoUrl && isSafeExternalStreamUrl(videoUrl)) {
        const ogImage = extractMetaContent(html, 'og:image') || '';
        const title =
          extractMetaContent(html, 'og:title') ||
          html.match(/class="CaptionUsername"[^>]*>([^<]+)<\/a>/i)?.[1] ||
          `Instagram Video ${id}`;
        return {
          token: crypto.randomUUID(),
          platform: 'instagram',
          sourceUrl: url,
          title: title.slice(0, 140),
          author: 'Instagram',
          thumbnail: ogImage && isSafeExternalStreamUrl(ogImage) ? ogImage : '',
          durationSec: 0,
          hdUrl: videoUrl,
          sdUrl: videoUrl,
          createdAt: Date.now(),
        };
      }
    } catch {
      // try next candidate
    }
  }

  return null;
}

async function resolvePinterestSocial(url: string, id: string): Promise<SocialStreamEntry | null> {
  const canonicalUrl = await resolveSafeRedirects(url, ALLOWED_PINTEREST_HOSTS);

  // Strategy 1: yt-dlp
  const ytJson = await runYtDlpJson(canonicalUrl);
  if (ytJson) {
    const formats = (ytJson.formats || []).filter((f) => f.url && isSafeExternalStreamUrl(f.url));
    const mp4Formats = formats.filter((f) => f.ext === 'mp4' && f.vcodec !== 'none');
    const chosen = mp4Formats.length > 0 ? mp4Formats : formats;
    chosen.sort((a, b) => (b.height || 0) - (a.height || 0));
    const hd = chosen[0]?.url || (ytJson.url && isSafeExternalStreamUrl(ytJson.url) ? ytJson.url : undefined);
    const sd = chosen[chosen.length - 1]?.url || hd;

    if (hd) {
      return {
        token: crypto.randomUUID(),
        platform: 'pinterest',
        sourceUrl: canonicalUrl,
        title: ytJson.title || `Pinterest Video ${id}`,
        author: ytJson.uploader || 'Pinterest Creator',
        thumbnail: ytJson.thumbnail && isSafeExternalStreamUrl(ytJson.thumbnail) ? ytJson.thumbnail : '',
        durationSec: Math.round(ytJson.duration || 0),
        hdUrl: hd,
        sdUrl: sd,
        createdAt: Date.now(),
      };
    }
  }

  // Strategy 2: Pure Node Pinterest HTML pin parser
  try {
    const res = await fetch(canonicalUrl, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const html = await res.text();
      const mp4Matches = html.match(/https:\/\/v\d*\.pinimg\.com\/videos\/[^"'\s<>\\]+\.mp4/g) || [];
      const hlsMatches = html.match(/https:\/\/v\d*\.pinimg\.com\/videos\/[^"'\s<>\\]+\.m3u8/g) || [];
      const bestStream =
        mp4Matches.find((u) => u.includes('720p') && isSafeExternalStreamUrl(u)) ||
        mp4Matches.find((u) => isSafeExternalStreamUrl(u)) ||
        hlsMatches.find((u) => isSafeExternalStreamUrl(u));

      if (bestStream) {
        const ogTitle = extractMetaContent(html, 'og:title') || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
        const ogImage = extractMetaContent(html, 'og:image') || '';
        return {
          token: crypto.randomUUID(),
          platform: 'pinterest',
          sourceUrl: canonicalUrl,
          title: (ogTitle && ogTitle !== 'Pinterest' ? ogTitle : `Pinterest Pin ${id}`).slice(0, 140),
          author: 'Pinterest',
          thumbnail: ogImage && isSafeExternalStreamUrl(ogImage) ? ogImage : '',
          durationSec: 0,
          hdUrl: bestStream,
          sdUrl: mp4Matches[mp4Matches.length - 1] || bestStream,
          createdAt: Date.now(),
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function resolveSocialUrl(platform: MediaPlatform, url: string, id: string): Promise<SocialStreamEntry | null> {
  if (platform === 'facebook') return resolveFacebookSocial(url, id);
  if (platform === 'instagram') return resolveInstagramSocial(url, id);
  if (platform === 'pinterest') return resolvePinterestSocial(url, id);
  return null;
}

async function fetchVideoMetadata(videoId: string): Promise<VideoItem | null> {
  try {
    const info = await ytSearch({ videoId });
    if (info && info.videoId) {
      return {
        id: info.videoId,
        platform: 'youtube',
        title: info.title || 'YouTube Video',
        url: `https://www.youtube.com/watch?v=${info.videoId}`,
        thumbnail: info.thumbnail || `https://i.ytimg.com/vi/${info.videoId}/hqdefault.jpg`,
        duration: info.duration?.timestamp || formatDuration(info.seconds || 0),
        durationSec: info.seconds || 0,
        views: info.views || 0,
        author: info.author?.name || 'YouTube Creator',
        ago: info.ago || '',
      };
    }
  } catch {
    // Fall back to oEmbed
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      return {
        id: videoId,
        platform: 'youtube',
        title: data.title || 'YouTube Video',
        url: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnail: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: '0:00',
        durationSec: 0,
        views: 0,
        author: data.author_name || 'YouTube Creator',
        ago: '',
      };
    }
  } catch {
    // ignore
  }
  return null;
}

async function verifyStreamReachable(url: string): Promise<boolean> {
  if (!isSafeExternalStreamUrl(url)) return false;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': BROWSER_UA },
      signal: AbortSignal.timeout(5000),
    });
    const ok = res.status === 200 || res.status === 206;
    await res.body?.cancel();
    return ok;
  } catch {
    return false;
  }
}

async function resolvePlayableYouTubeStream(videoId: string, format: MediaFormat, quality: string): Promise<string | null> {
  // Strategy 1: youtubei.js multi-client probe
  try {
    const yt = await Innertube.create();
    for (const client of ['ANDROID', 'IOS', 'TV'] as const) {
      try {
        const info = await yt.getBasicInfo(videoId, { client });
        if (info.streaming_data) {
          const chosen = format === 'mp3'
            ? info.chooseFormat({ type: 'audio', quality: 'best' })
            : info.chooseFormat({ type: 'video+audio', quality: 'best' });
          const rawUrl = chosen?.url || (chosen?.decipher ? await chosen.decipher(yt.session.player) : null);
          if (rawUrl && (await verifyStreamReachable(rawUrl))) {
            return rawUrl;
          }
        }
      } catch {
        // try next client
      }
    }
  } catch {
    // continue
  }

  // Strategy 2: @distube/ytdl-core
  try {
    const client = new Ytdl({ clients: [YtdlClient.VisionOS, YtdlClient.Tv, YtdlClient.Mweb] });
    const info = await client.getInfo(videoId);
    const formats = info.formats || [];
    const candidate = format === 'mp3'
      ? formats.find((f) => f.hasAudio && !f.hasVideo && f.url) || formats.find((f) => f.hasAudio && f.url)
      : formats.find((f) => f.hasAudio && f.hasVideo && f.qualityLabel?.includes(quality) && f.url) ||
        formats.find((f) => f.hasAudio && f.hasVideo && f.url);
    if (candidate?.url && (await verifyStreamReachable(candidate.url))) {
      return candidate.url;
    }
  } catch {
    // continue
  }

  // Strategy 3: Piped API direct/federated streams
  for (const base of PIPED_INSTANCES) {
    try {
      const res = await fetch(`${base}/streams/${videoId}`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        audioStreams?: Array<{ url?: string; bitrate?: number }>;
        videoStreams?: Array<{ url?: string; quality?: string; videoOnly?: boolean }>;
      };

      const candidates: string[] = [];
      if (format === 'mp3' && Array.isArray(data.audioStreams)) {
        const sortedAudio = [...data.audioStreams].sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
        for (const a of sortedAudio) {
          if (a.url) candidates.push(a.url);
        }
      }
      if (Array.isArray(data.videoStreams)) {
        const muxed = data.videoStreams.filter((v) => !v.videoOnly && v.url);
        muxed.sort((a, b) => {
          const aDirect = a.url?.includes('proxy.') ? 1 : 0;
          const bDirect = b.url?.includes('proxy.') ? 1 : 0;
          return aDirect - bDirect;
        });
        for (const v of muxed) {
          if (v.url) candidates.push(v.url);
        }
      }

      for (const candidateUrl of candidates) {
        if (await verifyStreamReachable(candidateUrl)) {
          return candidateUrl;
        }
      }
    } catch {
      // try next instance
    }
  }

  // Strategy 4: yt-dlp (supports YOUTUBE_COOKIES / YOUTUBE_PROXY on cloud hosts and works natively on residential hosts)
  try {
    const ytJson = await runYtDlpJson(`https://www.youtube.com/watch?v=${videoId}`);
    if (ytJson) {
      const formats = (ytJson.formats || []).filter((f) => f.url && isSafeExternalStreamUrl(f.url));
      if (format === 'mp3') {
        const audioOnly = formats
          .filter((f) => f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none'))
          .sort((a, b) => (b.tbr || 0) - (a.tbr || 0));
        const fallback = formats.filter((f) => f.acodec && f.acodec !== 'none');
        const chosen = audioOnly[0]?.url || fallback[0]?.url;
        if (chosen && (await verifyStreamReachable(chosen))) {
          return chosen;
        }
      } else {
        const targetH = Number(quality) || 720;
        const muxed = formats
          .filter((f) => f.vcodec && f.vcodec !== 'none' && f.acodec && f.acodec !== 'none')
          .sort((a, b) => Math.abs((a.height || 0) - targetH) - Math.abs((b.height || 0) - targetH));
        const chosen = muxed[0]?.url || ytJson.url;
        if (chosen && (await verifyStreamReachable(chosen))) {
          return chosen;
        }
      }
    }
  } catch {
    // continue
  }

  return null;
}

async function runConversionJob(job: ConversionJob): Promise<void> {
  try {
    job.status = 'resolving';
    job.stage = 'Resolving media stream';
    job.progress = 12;

    let streamUrl: string | null = null;
    let isDirectSocialMp4 = false;

    if (job.platform === 'youtube') {
      streamUrl = await resolvePlayableYouTubeStream(job.videoId, job.format, job.quality);
      if (!streamUrl) {
        job.status = 'error';
        job.errorCode = 'YOUTUBE_BOT_CHECK';
        job.stage = 'Stream extraction blocked by source';
        job.error =
          'YouTube enforces bot verification for this Google Cloud IP on standard videos. Preview playback works directly in your browser, you can test live 320kbps FFmpeg encoding with "Test Live Encoder (Big Buck Bunny)", or add YOUTUBE_COOKIES in Settings -> Secrets (or run locally) to unlock all YouTube videos.';
        return;
      }
    } else {
      let cached = job.previewToken ? socialCache.get(job.previewToken) : undefined;
      if (!cached) {
        cached = (await resolveSocialUrl(job.platform, job.sourceUrl, job.videoId)) || undefined;
        if (cached) {
          socialCache.set(cached.token, cached);
        }
      }

      if (!cached) {
        job.status = 'error';
        job.stage = 'Media unavailable';
        job.error = `Could not extract a downloadable video stream from this ${job.platform} link. Ensure the post/reel is public and try again.`;
        return;
      }

      if (job.format === 'mp3') {
        streamUrl = cached.audioUrl || cached.hdUrl || cached.sdUrl || null;
      } else {
        const wantHd = job.quality === '1080' || job.quality === '720';
        streamUrl = (wantHd ? cached.hdUrl || cached.sdUrl : cached.sdUrl || cached.hdUrl) || null;
        if (streamUrl && /\.mp4(\?|$)/i.test(streamUrl) && !streamUrl.includes('.m3u8')) {
          isDirectSocialMp4 = true;
        }
      }

      if (!streamUrl || !isSafeExternalStreamUrl(streamUrl)) {
        job.status = 'error';
        job.stage = 'Media unavailable';
        job.error = `No accessible media stream was found for this ${job.platform} post.`;
        return;
      }
    }

    job.status = 'converting';
    job.stage =
      job.format === 'mp3' ? `Encoding ${job.quality} kbps MP3` : `Processing ${job.quality}p MP4`;
    job.progress = 25;

    const safeOutPath = path.resolve(JOBS_DIR, `${job.jobId}.${job.format}`);
    if (!safeOutPath.startsWith(JOBS_DIR + path.sep)) {
      throw new Error('Invalid output path');
    }
    job.outPath = safeOutPath;

    const cleanTitle = job.title.replace(/[\r\n\0]/g, ' ').slice(0, 120);
    const cleanAuthor = job.author.replace(/[\r\n\0]/g, ' ').slice(0, 80);

    const ffmpegArgs: string[] = ['-y', '-user_agent', BROWSER_UA, '-i', streamUrl];
    if (job.format === 'mp3') {
      ffmpegArgs.push(
        '-vn',
        '-c:a', 'libmp3lame',
        '-b:a', `${job.quality}k`,
        '-ar', '44100',
        '-metadata', `title=${cleanTitle}`,
        '-metadata', `artist=${cleanAuthor}`,
      );
    } else if (isDirectSocialMp4 && (job.quality === '1080' || job.quality === '720')) {
      // Remux native social MP4 cleanly for instant lossless download
      ffmpegArgs.push('-c', 'copy', '-movflags', '+faststart');
    } else {
      const targetHeight = Number(job.quality) || 720;
      ffmpegArgs.push(
        '-vf', `scale=-2:min(ih\\,${targetHeight})`,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '23',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart',
      );
    }
    ffmpegArgs.push('-progress', 'pipe:1', '-nostats', safeOutPath);

    await new Promise<void>((resolve, reject) => {
      const proc = spawn('ffmpeg', ffmpegArgs, { shell: false });
      let stderrTail = '';

      proc.stdout.on('data', (chunk: Buffer) => {
        const lines = chunk.toString('utf8').split(/\r?\n/);
        for (const line of lines) {
          if (line.startsWith('out_time_ms=')) {
            const ms = Number(line.slice('out_time_ms='.length));
            if (Number.isFinite(ms) && job.durationSec > 0) {
              const pct = Math.min(96, Math.max(25, Math.round(25 + ((ms / 1_000_000) / job.durationSec) * 70)));
              job.progress = pct;
            } else {
              job.progress = Math.min(92, job.progress + 3);
            }
          }
          if (line === 'progress=end') {
            job.progress = 98;
          }
        }
      });

      proc.stderr.on('data', (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString('utf8')).slice(-600);
      });

      proc.on('error', (err) => reject(err));
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(safeOutPath)) {
          resolve();
        } else {
          reject(new Error(`FFmpeg exited with code ${code}: ${stderrTail.trim()}`));
        }
      });
    });

    const stat = fs.statSync(safeOutPath);
    job.fileSize = stat.size;
    job.progress = 100;
    job.stage = 'Ready to download';
    job.status = 'ready';
  } catch (err) {
    job.status = 'error';
    job.stage = 'Conversion failed';
    job.error = err instanceof Error ? err.message : 'Unable to convert media stream.';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 400) {
      res.status(400).json({ error: 'Please enter a valid video URL or search keyword.' });
      return;
    }

    const detected = detectPlatformUrl(q);
    if (detected) {
      if (detected.platform === 'youtube') {
        const item = await fetchVideoMetadata(detected.id);
        if (!item) {
          res.status(404).json({ error: 'YouTube video not found or unavailable.' });
          return;
        }
        res.json({ mode: 'url', results: [item] });
        return;
      }

      const social = await resolveSocialUrl(detected.platform, detected.url, detected.id);
      if (!social) {
        const platformLabel =
          detected.platform.charAt(0).toUpperCase() + detected.platform.slice(1);
        res.status(422).json({
          error: `Could not extract video from this ${platformLabel} link. Make sure the post or reel is public (private or login-gated posts cannot be fetched without sign-in).`,
        });
        return;
      }

      socialCache.set(social.token, social);
      const item: VideoItem = {
        id: detected.id,
        platform: social.platform,
        title: social.title,
        url: social.sourceUrl,
        thumbnail: social.thumbnail,
        duration: social.durationSec > 0 ? formatDuration(social.durationSec) : '',
        durationSec: social.durationSec,
        views: 0,
        author: social.author,
        ago: '',
        previewToken: social.token,
      };
      res.json({ mode: 'url', results: [item] });
      return;
    }

    try {
      const searchResult = await ytSearch(q);
      const videos: VideoItem[] = (searchResult.videos || []).slice(0, 12).map((v) => ({
        id: v.videoId,
        platform: 'youtube',
        title: v.title,
        url: v.url,
        thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        duration: v.duration?.timestamp || formatDuration(v.seconds || 0),
        durationSec: v.seconds || 0,
        views: v.views || 0,
        author: v.author?.name || 'YouTube Creator',
        ago: v.ago || '',
      }));
      res.json({ mode: 'search', results: videos });
    } catch {
      res.status(502).json({ error: 'Search service is temporarily unavailable. Please try again.' });
    }
  });

  app.get('/api/info', async (req: Request, res: Response) => {
    const raw = typeof req.query.id === 'string' ? req.query.id : typeof req.query.url === 'string' ? req.query.url : '';
    const videoId = extractYouTubeId(raw);
    if (!videoId) {
      res.status(400).json({ error: 'Invalid YouTube video ID or URL.' });
      return;
    }

    const item = await fetchVideoMetadata(videoId);
    if (!item) {
      res.status(404).json({ error: 'Could not retrieve video metadata.' });
      return;
    }
    res.json({ video: item });
  });

  app.get('/api/social-preview/:token', async (req: Request, res: Response) => {
    const token = typeof req.params.token === 'string' ? req.params.token : '';
    if (!UUID_RE.test(token)) {
      res.status(400).json({ error: 'Invalid preview token.' });
      return;
    }

    const entry = socialCache.get(token);
    const streamUrl = entry?.sdUrl || entry?.hdUrl;
    if (!entry || !streamUrl || !isSafeExternalStreamUrl(streamUrl)) {
      res.status(404).json({ error: 'Preview stream expired or unavailable.' });
      return;
    }

    try {
      const headers: Record<string, string> = { 'User-Agent': BROWSER_UA };
      const rangeHeader = req.headers.range;
      if (typeof rangeHeader === 'string' && /^bytes=\d+-\d*$/.test(rangeHeader)) {
        headers.Range = rangeHeader;
      }

      const upstream = await fetch(streamUrl, {
        headers,
        signal: AbortSignal.timeout(15000),
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(502).end();
        return;
      }

      res.status(upstream.status);
      const ct = upstream.headers.get('content-type') || 'video/mp4';
      const cl = upstream.headers.get('content-length');
      const cr = upstream.headers.get('content-range');
      const ar = upstream.headers.get('accept-ranges');
      res.setHeader('Content-Type', ct);
      if (cl) res.setHeader('Content-Length', cl);
      if (cr) res.setHeader('Content-Range', cr);
      if (ar) res.setHeader('Accept-Ranges', ar);

      if (upstream.body) {
        Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
      } else {
        res.end();
      }
    } catch {
      if (!res.headersSent) res.status(502).end();
    }
  });

  app.post('/api/convert', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      videoId?: unknown;
      sourceUrl?: unknown;
      platform?: unknown;
      previewToken?: unknown;
      title?: unknown;
      author?: unknown;
      durationSec?: unknown;
      format?: unknown;
      quality?: unknown;
    };

    const rawVideoId = typeof body.videoId === 'string' ? body.videoId.trim() : '';
    const rawSourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : '';
    const rawPlatform = typeof body.platform === 'string' ? body.platform.trim() : 'youtube';

    let platform: MediaPlatform = 'youtube';
    let videoId = '';
    let sourceUrl = '';

    if (rawPlatform === 'facebook' || rawPlatform === 'instagram' || rawPlatform === 'pinterest') {
      const detected = detectPlatformUrl(rawSourceUrl);
      if (!detected || detected.platform !== rawPlatform) {
        res.status(400).json({ error: `Invalid ${rawPlatform} video URL.` });
        return;
      }
      platform = detected.platform;
      videoId = detected.id;
      sourceUrl = detected.url;
    } else {
      const ytId = extractYouTubeId(rawVideoId || rawSourceUrl);
      if (!ytId) {
        res.status(400).json({ error: 'Invalid YouTube video ID.' });
        return;
      }
      platform = 'youtube';
      videoId = ytId;
      sourceUrl = `https://www.youtube.com/watch?v=${ytId}`;
    }

    const format = body.format === 'mp4' ? 'mp4' : body.format === 'mp3' ? 'mp3' : null;
    if (!format) {
      res.status(400).json({ error: 'Format must be mp3 or mp4.' });
      return;
    }

    const allowedMp3 = new Set(['320', '256', '192', '128']);
    const allowedMp4 = new Set(['1080', '720', '480', '360']);
    const rawQuality = typeof body.quality === 'string' ? body.quality.trim() : '';
    const quality = format === 'mp3'
      ? (allowedMp3.has(rawQuality) ? rawQuality : '320')
      : (allowedMp4.has(rawQuality) ? rawQuality : '720');

    const previewToken =
      typeof body.previewToken === 'string' && UUID_RE.test(body.previewToken) ? body.previewToken : undefined;

    let title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : `${platform}_${videoId}`;
    let author = typeof body.author === 'string' && body.author.trim() ? body.author.trim() : 'Creator';
    let durationSec = typeof body.durationSec === 'number' && Number.isFinite(body.durationSec) ? body.durationSec : 0;

    if (platform === 'youtube') {
      const meta = await fetchVideoMetadata(videoId);
      if (meta) {
        title = meta.title;
        author = meta.author;
        durationSec = meta.durationSec;
      }
    } else if (previewToken && socialCache.has(previewToken)) {
      const cached = socialCache.get(previewToken)!;
      title = cached.title;
      author = cached.author;
      durationSec = cached.durationSec;
    }

    const jobId = crypto.randomUUID();
    const job: ConversionJob = {
      jobId,
      platform,
      videoId,
      sourceUrl,
      previewToken,
      title,
      author,
      durationSec,
      format,
      quality,
      status: 'queued',
      stage: 'Queued',
      progress: 5,
      filename: sanitizeFilename(title, format),
      outPath: '',
      fileSize: 0,
      createdAt: Date.now(),
    };
    jobs.set(jobId, job);

    void runConversionJob(job);

    res.status(202).json({
      jobId: job.jobId,
      status: job.status,
      stage: job.stage,
      progress: job.progress,
      filename: job.filename,
    });
  });

  app.get('/api/jobs/:jobId', (req: Request, res: Response) => {
    const jobId = typeof req.params.jobId === 'string' ? req.params.jobId : '';
    if (!UUID_RE.test(jobId)) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job) {
      res.status(404).json({ error: 'Conversion job not found or expired.' });
      return;
    }
    res.json({
      jobId: job.jobId,
      videoId: job.videoId,
      title: job.title,
      format: job.format,
      quality: job.quality,
      status: job.status,
      stage: job.stage,
      progress: job.progress,
      filename: job.filename,
      fileSize: job.fileSize,
      error: job.error,
      errorCode: job.errorCode,
    });
  });

  app.get('/api/download/:jobId', (req: Request, res: Response) => {
    const jobId = typeof req.params.jobId === 'string' ? req.params.jobId : '';
    if (!UUID_RE.test(jobId)) {
      res.status(400).json({ error: 'Invalid job identifier.' });
      return;
    }
    const job = jobs.get(jobId);
    if (!job || job.status !== 'ready' || !job.outPath) {
      res.status(404).json({ error: 'File is not ready or has expired.' });
      return;
    }

    const resolved = path.resolve(job.outPath);
    if (!resolved.startsWith(JOBS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Converted file no longer exists on server.' });
      return;
    }

    const asciiFallback = job.filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '');
    res.setHeader('Content-Type', job.format === 'mp3' ? 'audio/mpeg' : 'video/mp4');
    res.setHeader('Content-Length', String(job.fileSize));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(job.filename)}`,
    );

    const stream = fs.createReadStream(resolved);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).end();
      }
    });
    stream.pipe(res);
  });

  app.post('/api/contact', (req: Request, res: Response) => {
    const body = (req.body || {}) as { name?: unknown; email?: unknown; message?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Please enter your name (2–100 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (message.length < 10 || message.length > 2000) {
      res.status(400).json({ error: 'Please enter a message between 10 and 2,000 characters.' });
      return;
    }

    res.json({
      ok: true,
      referenceId: crypto.randomUUID().slice(0, 8).toUpperCase(),
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Y2MP3 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
