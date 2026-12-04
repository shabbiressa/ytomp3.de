import { useState } from 'react';
import { ChevronDown, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import type { UiCopy } from '../i18n';

interface FaqAndContactProps {
  copy: UiCopy;
}

const FAQS = [
  {
    q: 'Which platforms and link formats does Y2MP3 support?',
    a: 'Y2MP3 auto-detects links from YouTube (watch, Shorts, youtu.be), Facebook (Watch, Reels, fb.watch, share links), Instagram (Reels, video posts), and Pinterest (Video Pins and pin.it short links).',
  },
  {
    q: 'Can I save Facebook, Instagram, and Pinterest videos as MP4 or MP3?',
    a: 'Yes. Paste any public Facebook, Instagram, or Pinterest video URL, choose MP4 Video (360p–1080p) to save the clip, or select MP3 Audio (128–320 kbps) to extract its soundtrack.',
  },
  {
    q: 'Is Y2MP3 completely free without registration?',
    a: 'Yes. Y2MP3 works directly in your web browser without accounts, subscriptions, or hidden software installations.',
  },
  {
    q: 'What is the difference between 320 kbps and 192 kbps MP3?',
    a: '320 kbps Constant Bitrate (CBR) preserves the highest audio detail for music tracks and studio headphones, while 192 kbps produces smaller files suited for podcasts, lectures, and mobile storage.',
  },
  {
    q: 'Why do some private or login-gated Instagram or Facebook links fail?',
    a: 'Public posts, Reels, and Watch videos can be fetched directly, whereas private accounts, age-restricted clips, or login-walled posts cannot be accessed without user authentication.',
  },
  {
    q: 'What content is appropriate to convert?',
    a: 'Y2MP3 is built for personal offline educational use, Creative Commons works, public domain media, and your own uploaded videos. Always respect copyright holders and platform terms.',
  },
];

export function FaqAndContact({ copy }: FaqAndContactProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 10) {
      setFormError('Please include a message of at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; referenceId?: string; error?: string };
      if (!res.ok || !data.ok) {
        setFormError(data.error || 'Could not send message. Please try again.');
        return;
      }
      setSubmittedRef(data.referenceId || 'SENT');
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      setFormError('Network error sending message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* 04. FAQ Section */}
      <section id="faq" className="py-14 sm:py-16 border-t border-neutral-200 dark:border-neutral-800/80 bg-white dark:bg-[#141414]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-8">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-3"
              style={{ textWrap: 'balance' }}
            >
              {copy.faqHeading}
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400">
              Answers to common questions about audio bitrates, mobile browser downloads, and preview playback.
            </p>
          </div>

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800">
            {FAQS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded"
                  >
                    <span className="font-display text-sm sm:text-base font-semibold text-neutral-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-red-600 dark:text-red-400' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-8 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-3xl">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 05. Support & Contact Form */}
      <section id="contact" className="py-14 sm:py-16 border-t border-neutral-200 dark:border-neutral-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-5">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                {copy.contactHeading}
              </h2>
              <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed mb-4">
                Have a question about format compatibility, audio bitrates, or reporting a broken video link? Send a note
                to our support team.
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Typical response time: within 24 hours · Browser support: Chrome, Safari, Firefox, Edge
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white dark:bg-[#181818] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 sm:p-6">
                {submittedRef ? (
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Message received (Ref #{submittedRef})</span>
                    </div>
                    <p className="text-xs sm:text-sm text-emerald-700 dark:text-emerald-300/90">
                      Thanks for reaching out. Your feedback has been logged cleanly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubmittedRef(null)}
                      className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 underline underline-offset-2 cursor-pointer"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                        >
                          Name
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Alex Rivera"
                          required
                          className="w-full h-11 px-3.5 text-sm bg-neutral-50 dark:bg-[#101010] text-neutral-900 dark:text-white border border-neutral-300 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                        >
                          Email
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="alex@example.com"
                          required
                          className="w-full h-11 px-3.5 text-sm bg-neutral-50 dark:bg-[#101010] text-neutral-900 dark:text-white border border-neutral-300 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                      >
                        Message
                      </label>
                      <textarea
                        id="contact-message"
                        rows={3}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Describe your question or feedback..."
                        required
                        className="w-full p-3.5 text-sm bg-neutral-50 dark:bg-[#101010] text-neutral-900 dark:text-white border border-neutral-300 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600"
                      />
                    </div>

                    {formError && (
                      <div
                        role="alert"
                        className="flex items-center gap-2 text-xs sm:text-sm text-red-700 dark:text-red-400"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
