import { useState } from 'react';
import { Headphones } from 'lucide-react';
import type { UiCopy } from '../i18n';

interface GuideAndSpecsProps {
  copy: UiCopy;
}

const STEPS = [
  {
    num: '01.',
    title: 'Search or Paste Any Link',
    body: 'Paste a public video URL from YouTube, Facebook Watch/Reels, Instagram Reels, or Pinterest Video Pins—or search YouTube by keyword directly inside the studio.',
  },
  {
    num: '02.',
    title: 'Select Format & Quality',
    body: 'Choose MP4 Video up to 1080p Full HD for crisp offline playback, or extract clean MP3 Audio up to 320 kbps CBR from music videos and Reels.',
  },
  {
    num: '03.',
    title: 'Preview & Download',
    body: 'Verify playback directly inside the built-in preview player, trigger FFmpeg processing, and download your MP4 or tagged MP3 file in seconds.',
  },
];

const BITRATE_ROWS = [
  {
    tier: '320 kbps MP3',
    codec: 'MPEG-1 Layer III (LAME CBR)',
    sampleRate: '44.1 kHz',
    size4Min: '9.6 MB',
    bestFor: 'Studio headphones, Hi-Fi systems, archival listening',
  },
  {
    tier: '256 kbps MP3',
    codec: 'MPEG-1 Layer III (CBR)',
    sampleRate: '44.1 kHz',
    size4Min: '7.7 MB',
    bestFor: 'Balanced music libraries and daily commuting',
  },
  {
    tier: '192 kbps MP3',
    codec: 'MPEG-1 Layer III (CBR)',
    sampleRate: '44.1 kHz',
    size4Min: '5.8 MB',
    bestFor: 'Podcasts, lectures, and mobile playlists',
  },
  {
    tier: '128 kbps MP3',
    codec: 'MPEG-1 Layer III (CBR)',
    sampleRate: '44.1 kHz',
    size4Min: '3.8 MB',
    bestFor: 'Voice memos, speech tracks, limited storage',
  },
  {
    tier: '1080p / 720p MP4',
    codec: 'H.264 Video + 192k AAC',
    sampleRate: '48.0 kHz',
    size4Min: '42–75 MB',
    bestFor: 'Offline video playback across desktop, iOS, and Android',
  },
];

export function GuideAndSpecs({ copy }: GuideAndSpecsProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <>
      {/* 01. How It Works */}
      <section id="how-it-works" className="py-14 sm:py-16 border-t border-neutral-200 dark:border-neutral-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-3"
              style={{ textWrap: 'balance' }}
            >
              {copy.howToHeading}
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Convert and download audio or video in three straightforward browser steps without extensions or sign-ups.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="pt-5 border-t border-neutral-200 dark:border-neutral-800"
              >
                <div className="font-mono text-sm font-semibold text-red-600 dark:text-red-400 tabular-nums mb-2">
                  {step.num}
                </div>
                <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 02. Studio Fidelity Asymmetric Split */}
      <section className="py-14 sm:py-16 border-t border-neutral-200 dark:border-neutral-800/80 bg-white dark:bg-[#141414]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-1">
              <div>
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-4"
                  style={{ textWrap: 'balance' }}
                >
                  Clean Studio Audio Extraction up to 320 kbps
                </h2>
                <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed mb-6">
                  Y2MP3 replaces cluttered legacy converter portals with a focused, ad-free workspace. Server-side
                  encoding embeds title and artist metadata cleanly into every MP3 while preserving crystal-clear
                  high-frequency detail.
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-4 pt-6 border-t border-neutral-200 dark:border-neutral-800">
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Max Bitrate</dt>
                  <dd className="font-mono text-base sm:text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                    320 kbps
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Sample Rate</dt>
                  <dd className="font-mono text-base sm:text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                    44.1 kHz
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Extensions</dt>
                  <dd className="font-mono text-base sm:text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                    0 Required
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7">
              <div className="relative w-full h-full min-h-[240px] rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#1a1a1a]">
                {imgError ? (
                  <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-neutral-100 to-neutral-200 dark:from-neutral-900 dark:to-neutral-950">
                    <Headphones className="w-10 h-10 text-red-600 mb-3" aria-hidden="true" />
                    <p className="font-display font-semibold text-neutral-900 dark:text-white">
                      320 kbps Studio MP3 Mastering
                    </p>
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/studio_audio_mastering_1796410130661.jpg"
                    alt="Studio reference headphones and audio mastering interface on a minimalist stone desk"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03. Bitrate & Format Comparison Table */}
      <section id="bitrates" className="py-14 sm:py-16 border-t border-neutral-200 dark:border-neutral-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-8">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-3"
              style={{ textWrap: 'balance' }}
            >
              {copy.bitratesHeading}
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Compare audio bitrates and video output formats to pick the ideal balance of clarity and file size.
            </p>
          </div>

          <div className="bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    <th className="py-3.5 px-4 whitespace-nowrap">Quality Tier</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Codec</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Sample Rate</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">4-Min Size</th>
                    <th className="py-3.5 px-4">Recommended Use</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {BITRATE_ROWS.map((row) => (
                    <tr key={row.tier} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold tabular-nums text-neutral-900 dark:text-white whitespace-nowrap">
                        {row.tier}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                        {row.codec}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                        {row.sampleRate}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                        {row.size4Min}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400">
                        {row.bestFor}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
