export type MediaPlatform = 'youtube' | 'facebook' | 'instagram' | 'pinterest';
export type MediaFormat = 'mp3' | 'mp4';

export type Mp3Quality = '320' | '256' | '192' | '128';
export type Mp4Quality = '1080' | '720' | '480' | '360';

export interface VideoItem {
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

export interface ConversionJobStatus {
  jobId: string;
  videoId: string;
  title: string;
  format: MediaFormat;
  quality: string;
  status: 'queued' | 'resolving' | 'converting' | 'ready' | 'error';
  stage: string;
  progress: number;
  filename: string;
  fileSize: number;
  error?: string;
  errorCode?: string;
}

export interface SessionDownloadItem {
  jobId: string;
  title: string;
  format: MediaFormat;
  quality: string;
  fileSize: number;
  filename: string;
  createdAt: number;
}
