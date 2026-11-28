'use client';

import { useMemo, useRef, useState } from 'react';
import {
  buildPdf,
  buildSvg,
  contrastRatio,
  encode,
  Fields,
  Kind,
  Place,
  Style,
  svgToBlob,
} from '../lib/qr';

const STEPS = ['Logo', 'Style', 'Content', 'Download'];
const PRESETS = [
  { name: 'Ink', fg: '#17130E', bg: '#FFFFFF' },
  { name: 'Orange', fg: '#F2561D', bg: '#FFF8EE' },
  { name: 'Night', fg: '#FFFFFF', bg: '#17130E' },
  { name: 'Forest', fg: '#14532D', bg: '#F6F0E4' },
];
const KINDS: { id: Kind; label: string }[] = [
  { id: 'link', label: 'Link' },
  { id: 'text', label: 'Text' },
  { id: 'wifi', label: 'WiFi' },
  { id: 'contact', label: 'Contact' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
];
const FIELDS: Record<
  Kind,
  { key: string; label: string; ph: string; area?: boolean }[]
> = {
  link: [{ key: 'url', label: 'Website link', ph: 'yourwebsite.com' }],
  text: [
    {
      key: 'text',
      label: 'Your text',
      ph: 'Anything you want people to read',
      area: true,
    },
  ],
  wifi: [
    { key: 'ssid', label: 'Network name', ph: 'Home WiFi' },
    { key: 'pass', label: 'Password', ph: 'Leave empty for an open network' },
  ],
  contact: [
    { key: 'name', label: 'Full name', ph: 'Omar ElAmir' },
    { key: 'org', label: 'Company', ph: 'Optional' },
    { key: 'phone', label: 'Phone', ph: '+20 10 0000 0000' },
    { key: 'email', label: 'Email', ph: 'you@example.com' },
    { key: 'site', label: 'Website', ph: 'Optional' },
  ],
  email: [
    { key: 'to', label: 'Email address', ph: 'hello@example.com' },
    { key: 'subject', label: 'Subject', ph: 'Optional' },
  ],
  phone: [{ key: 'tel', label: 'Phone number', ph: '+20 10 0000 0000' }],
};
const FORMATS = [
  { id: 'png', label: 'PNG', note: '2048 px, sharp, best for screens' },
  { id: 'jpg', label: 'JPG', note: '2048 px, small file, easy to share' },
  { id: 'svg', label: 'SVG', note: 'Vector, scales to any size' },
  { id: 'pdf', label: 'PDF', note: 'Vector, A4 page, ready to print' },
] as const;

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('read'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image'));
      img.onload = () => {
        const max = 512;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/png'));
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(file);
  });
}

export default function Home() {
  const [step, setStep] = useState(0);
  const [logo, setLogo] = useState<string | null>(null);
  const [place, setPlace] = useState<Place>('center');
  const [logoSize, setLogoSize] = useState(0.2);
  const [style, setStyle] = useState<Style>('rounded');
  const [fg, setFg] = useState('#17130E');
  const [bg, setBg] = useState('#FFFFFF');
  const [margin, setMargin] = useState(3);
  const [kind, setKind] = useState<Kind>('link');
  const [vals, setVals] = useState<Fields>({ url: 'https://example.com' });
  const [fmt, setFmt] = useState<(typeof FORMATS)[number]['id']>('png');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const content = encode(kind, vals);
  const opts = useMemo(
    () => ({
      text: content || 'https://example.com',
      fg,
      bg,
      style,
      logo,
      place,
      logoSize,
      margin,
    }),
    [content, fg, bg, style, logo, place, logoSize, margin]
  );
  const svg = useMemo(() => {
    try {
      return buildSvg(opts);
    } catch {
      return '';
    }
  }, [opts]);

  const ratio = contrastRatio(fg, bg);
  const weak = ratio < 3;
  const ready = !!content && !!svg;

  async function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setLogo(await readLogo(f));
      setErr('');
    } catch {
      setErr('Could not read that image. Try a PNG or JPG.');
    }
  }

  async function download() {
    setBusy(true);
    setErr('');
    try {
      if (fmt === 'svg')
        save(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg');
      else if (fmt === 'png')
        save(await svgToBlob(svg, 2048, 'image/png'), 'qr-code.png');
      else if (fmt === 'jpg')
        save(await svgToBlob(svg, 2048, 'image/jpeg'), 'qr-code.jpg');
      else save(await buildPdf(opts), 'qr-code.pdf');
    } catch {
      setErr('Export failed. Try another format.');
    } finally {
      setBusy(false);
    }
  }

  const label =
    'text-[11px] font-semibold uppercase tracking-[0.18em] text-ink/60';
  const chip = (on: boolean) =>
    `rounded-full px-4 py-2 text-sm transition ${
      on
        ? 'bg-ink text-cream'
        : 'border border-ink/15 bg-cream text-ink/70 hover:border-brand'
    }`;
  const input =
    'mt-2 w-full rounded-2xl border border-ink/15 bg-cream px-4 py-3 text-base outline-none focus:border-brand';
  const next =
    'rounded-full bg-brand px-7 py-3.5 text-sm font-semibold text-white transition hover:brightness-95 disabled:opacity-40';
  const back =
    'rounded-full border border-ink/15 px-6 py-3.5 text-sm text-ink/70 hover:border-ink';

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
      <header className="flex items-center justify-between border-b border-ink/15 pb-4">
        <span className="font-serif text-xl font-bold tracking-tight">
          QR<span className="text-brand">.</span>studio
        </span>
        <span className="hidden text-xs text-ink/60 sm:block">
          Runs in your browser. Nothing is uploaded.
        </span>
      </header>

      <section className="py-8 sm:py-12">
        <h1 className="font-serif text-4xl font-bold leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
          A QR code with <span className="italic text-brand">your logo</span> on
          it.
        </h1>
      </section>

      <ol className="mb-6 flex gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <button
              onClick={() => i <= step && setStep(i)}
              className="w-full text-left"
            >
              <div
                className={`h-1 rounded-full ${
                  i <= step ? 'bg-brand' : 'bg-ink/15'
                }`}
              />
              <p
                className={`mt-2 text-xs ${
                  i === step ? 'font-semibold text-ink' : 'text-ink/50'
                }`}
              >
                {i + 1}. {s}
              </p>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="rounded-3xl border border-ink/10 bg-white/50 p-5 sm:p-8">
          {step === 0 && (
            <div>
              <h2 className="font-serif text-3xl font-bold">Add your logo</h2>
              <p className="mt-2 text-ink/60">
                It sits on the code. PNG, JPG, SVG or WebP. You can skip this.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={onLogo}
                className="hidden"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="mt-6 flex h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 bg-cream text-ink/60 hover:border-brand"
              >
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logo}
                    alt="Your logo"
                    className="h-24 max-w-[70%] object-contain"
                  />
                ) : (
                  <>
                    <span className="text-3xl text-brand">+</span>
                    <span className="text-sm">Tap to choose a logo</span>
                  </>
                )}
              </button>
              {logo && (
                <button
                  onClick={() => setLogo(null)}
                  className="mt-3 text-sm text-ink/60 underline"
                >
                  Remove logo
                </button>
              )}
              {err && <p className="mt-3 text-sm text-brand">{err}</p>}
              <div className="mt-8 flex flex-wrap gap-3">
                <button onClick={() => setStep(1)} className={next}>
                  {logo ? 'Continue' : 'Continue without logo'}
                </button>
                {!logo && (
                  <button
                    onClick={() => {
                      setLogo(null);
                      setStep(1);
                    }}
                    className={back}
                  >
                    Skip
                  </button>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-7">
              <h2 className="font-serif text-3xl font-bold">Shape and style</h2>
              <div>
                <p className={label}>QR shape</p>
                <div className="mt-3 flex gap-2">
                  {(
                    [
                      ['square', 'Square'],
                      ['rounded', 'Soft'],
                      ['dots', 'Dots'],
                    ] as [Style, string][]
                  ).map(([id, l]) => (
                    <button
                      key={id}
                      onClick={() => setStyle(id)}
                      className={chip(style === id)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              {logo && (
                <div>
                  <p className={label}>Where the logo goes</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => setPlace('center')}
                      className={chip(place === 'center')}
                    >
                      Center
                    </button>
                    <button
                      onClick={() => setPlace('bottom-right')}
                      className={chip(place === 'bottom-right')}
                    >
                      Bottom right
                    </button>
                  </div>
                  <p className={`${label} mt-5`}>Logo size</p>
                  <input
                    type="range"
                    min={0.14}
                    max={0.26}
                    step={0.01}
                    value={logoSize}
                    onChange={(e) => setLogoSize(Number(e.target.value))}
                    className="mt-3 w-full accent-[#F2561D]"
                  />
                  <p className="mt-1 text-xs text-ink/50">
                    Bigger logos can make the code harder to scan. Test it with
                    your phone.
                  </p>
                </div>
              )}
              <div>
                <p className={label}>Colors</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      onClick={() => {
                        setFg(p.fg);
                        setBg(p.bg);
                      }}
                      className="flex items-center gap-2 rounded-full border border-ink/15 bg-cream px-3 py-2 text-sm hover:border-brand"
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-ink/20"
                        style={{
                          background: `linear-gradient(135deg, ${p.fg} 50%, ${p.bg} 50%)`,
                        }}
                      />
                      {p.name}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex gap-6">
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="color"
                      value={fg}
                      onChange={(e) => setFg(e.target.value)}
                      className="h-10 w-10 rounded-full ring-1 ring-ink/20"
                    />{' '}
                    Code
                  </label>
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="color"
                      value={bg}
                      onChange={(e) => setBg(e.target.value)}
                      className="h-10 w-10 rounded-full ring-1 ring-ink/20"
                    />{' '}
                    Background
                  </label>
                </div>
                {weak && (
                  <p className="mt-3 rounded-xl bg-brand/10 px-3 py-2 text-sm text-brand">
                    These colors are too close. Phones may not scan this. Use a
                    much darker code on a light background.
                  </p>
                )}
              </div>
              <div>
                <p className={label}>Margin around the code</p>
                <div className="mt-3 flex gap-2">
                  {(
                    [
                      [2, 'Small'],
                      [3, 'Normal'],
                      [5, 'Large'],
                    ] as [number, string][]
                  ).map(([m, l]) => (
                    <button
                      key={m}
                      onClick={() => setMargin(m)}
                      className={chip(margin === m)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setStep(0)} className={back}>
                  Back
                </button>
                <button onClick={() => setStep(2)} className={next}>
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="font-serif text-3xl font-bold">
                What should it open?
              </h2>
              <div className="mt-5 flex flex-wrap gap-2">
                {KINDS.map((k) => (
                  <button
                    key={k.id}
                    onClick={() => {
                      setKind(k.id);
                      setVals({});
                    }}
                    className={chip(kind === k.id)}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-3">
                {FIELDS[kind].map((f) => (
                  <div key={f.key}>
                    <label className={`${label} mt-4 block`} htmlFor={f.key}>
                      {f.label}
                    </label>
                    {f.area ? (
                      <textarea
                        id={f.key}
                        rows={4}
                        className={input + ' resize-none'}
                        placeholder={f.ph}
                        value={vals[f.key] || ''}
                        onChange={(e) =>
                          setVals({ ...vals, [f.key]: e.target.value })
                        }
                      />
                    ) : (
                      <input
                        id={f.key}
                        className={input}
                        placeholder={f.ph}
                        value={vals[f.key] || ''}
                        onChange={(e) =>
                          setVals({ ...vals, [f.key]: e.target.value })
                        }
                      />
                    )}
                  </div>
                ))}
                {kind === 'wifi' && (
                  <div className="flex gap-2 pt-2">
                    {['WPA', 'WEP', 'nopass'].map((e) => (
                      <button
                        key={e}
                        onClick={() => setVals({ ...vals, enc: e })}
                        className={chip((vals.enc || 'WPA') === e)}
                      >
                        {e === 'nopass' ? 'Open' : e}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {!svg && content && (
                <p className="mt-3 text-sm text-brand">
                  Too much text for one QR code. Shorten it.
                </p>
              )}
              <div className="mt-8 flex gap-3">
                <button onClick={() => setStep(1)} className={back}>
                  Back
                </button>
                <button
                  disabled={!ready}
                  onClick={() => setStep(3)}
                  className={next}
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="font-serif text-3xl font-bold">Choose a format</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFmt(f.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      fmt === f.id
                        ? 'border-brand bg-brand/10'
                        : 'border-ink/15 bg-cream hover:border-ink/40'
                    }`}
                  >
                    <p className="font-serif text-2xl font-bold">{f.label}</p>
                    <p className="mt-1 text-xs text-ink/60">{f.note}</p>
                  </button>
                ))}
              </div>
              {weak && (
                <p className="mt-4 rounded-xl bg-brand/10 px-3 py-2 text-sm text-brand">
                  Low contrast. Go back to Style before printing this.
                </p>
              )}
              {err && <p className="mt-3 text-sm text-brand">{err}</p>}
              <div className="mt-8 flex gap-3">
                <button onClick={() => setStep(2)} className={back}>
                  Back
                </button>
                <button
                  disabled={!ready || busy}
                  onClick={download}
                  className={next}
                >
                  {busy ? 'Preparing...' : `Download ${fmt.toUpperCase()}`}
                </button>
              </div>
              <p className="mt-4 text-xs text-ink/50">
                Always scan the downloaded code with your phone before you print
                it.
              </p>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-[0_20px_60px_-30px_rgba(23,19,14,0.35)]">
            <p className={label}>Live preview</p>
            <div className="mt-3 aspect-square w-full overflow-hidden rounded-2xl border border-ink/10">
              {svg ? (
                <div
                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-center text-sm text-ink/60">
                  Too much text for one QR code.
                </div>
              )}
            </div>
            {!content && (
              <p className="mt-3 text-center text-xs text-ink/50">
                Sample code. Add your content in step 3.
              </p>
            )}
          </div>
        </aside>
      </div>
      <footer className="mt-14 border-t border-ink/15 pt-5 text-xs text-ink/50">
        Built by Omar ElAmir.
      </footer>
    </main>
  );
}
