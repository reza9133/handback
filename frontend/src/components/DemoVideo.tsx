import { useRef, useState } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';

const SRC = './media/handback-demo.mp4';
const POSTER = './media/handback-demo-poster.jpg';

/** Start times in seconds. They match the scenes of the recorded walkthrough. */
const CHAPTERS: { t: number; label: string }[] = [
  { t: 0, label: 'Intro' },
  { t: 6, label: 'Home page' },
  { t: 26, label: 'Connect a wallet' },
  { t: 44, label: 'Browse loans' },
  { t: 50, label: 'Act on a loan' },
  { t: 70, label: 'Documentation' },
  { t: 88, label: 'Account' },
  { t: 96, label: 'Demo: start to finish' },
  { t: 169, label: 'Validator review' },
  { t: 194, label: 'Try another outcome' },
];

function mmss(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** The recorded walkthrough. The file is static, so it works on any static host. */
export function DemoVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);
  const [failed, setFailed] = useState(false);
  const active = CHAPTERS.reduce((a, c, i) => (now >= c.t ? i : a), 0);

  const seek = (t: number) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = t;
    void v.play().catch(() => {
      /* autoplay can be refused; the controls still work */
    });
  };

  return (
    <Card ruled className="card-pad" data-testid="demo-video">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Video walkthrough · 3 min 43 s</p>
          <h2 className="mt-1 text-2xl font-semibold">See how the site works</h2>
        </div>
        <a href={SRC} download className="btn-secondary !py-2 text-sm">
          <Icon name="download" size={15} /> Download MP4
        </a>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-line-strong bg-ink">
        {failed ? (
          <div className="grid aspect-video place-items-center p-6 text-center text-sm text-white/80">
            The video could not be loaded. You can still use the interactive demo below, or{' '}
            <a className="underline" href={SRC}>
              open the file directly
            </a>
            .
          </div>
        ) : (
          <video
            ref={ref}
            className="aspect-video w-full"
            controls
            playsInline
            preload="metadata"
            poster={POSTER}
            onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
            onError={() => setFailed(true)}
          >
            <source src={SRC} type="video/mp4" />
          </video>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Video chapters">
        {CHAPTERS.map((c, i) => (
          <button
            key={c.t}
            type="button"
            onClick={() => seek(c.t)}
            aria-current={i === active ? 'true' : undefined}
            className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition ${i === active ? 'border-cobalt bg-cobalt text-white' : 'border-line-strong bg-surface text-ink-2 hover:border-cobalt/50'}`}
          >
            <span className="mr-1.5 font-mono text-[11px] opacity-70">{mmss(c.t)}</span>
            {c.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Recorded from this site with a simulated wallet and made-up sample loans, so no real transaction appears in it. The second half is the interactive demo below, which is a simulation of the contract&apos;s rules.
      </p>
    </Card>
  );
}
