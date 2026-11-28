import QRCode from 'qrcode';

export type Style = 'square' | 'dots' | 'rounded';
export type Place = 'center' | 'bottom-right';
export type Op = (string | number)[];

export interface QrOptions {
  text: string;
  fg: string;
  bg: string;
  style: Style;
  logo: string | null; // PNG data URL
  place: Place;
  logoSize: number; // fraction of code width, 0.16 to 0.26
  margin: number; // quiet zone in modules
}

const K = 0.5523;

export interface Layout {
  total: number;
  ops: Op[];
  logo: null | { x: number; y: number; size: number };
}

export function layout(o: QrOptions): Layout {
  const qr = QRCode.create(o.text || ' ', {
    errorCorrectionLevel: o.logo ? 'H' : 'M',
  });
  const n = qr.modules.size;
  const data = qr.modules.data;
  const q = o.margin;
  const total = n + q * 2;

  const L = o.logo ? Math.max(3, Math.round(n * o.logoSize)) : 0;
  const lo = o.place === 'center' ? Math.floor((n - L) / 2) : n - L - 1;

  const dark = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < n && y < n && data[y * n + x] === 1;
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const inLogo = (x: number, y: number) =>
    !!o.logo && x >= lo && x < lo + L && y >= lo && y < lo + L;

  const ops: Op[] = [];
  const r = 0.4;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!dark(x, y) || inLogo(x, y)) continue;
      const px = x + q;
      const py = y + q;
      if (o.style === 'square' || inFinder(x, y)) {
        ops.push(
          ['M', px, py],
          ['L', px + 1, py],
          ['L', px + 1, py + 1],
          ['L', px, py + 1],
          ['Z']
        );
      } else if (o.style === 'dots') {
        const cx = px + 0.5,
          cy = py + 0.5,
          rr = 0.43,
          k = K * rr;
        ops.push(
          ['M', cx + rr, cy],
          ['C', cx + rr, cy + k, cx + k, cy + rr, cx, cy + rr],
          ['C', cx - k, cy + rr, cx - rr, cy + k, cx - rr, cy],
          ['C', cx - rr, cy - k, cx - k, cy - rr, cx, cy - rr],
          ['C', cx + k, cy - rr, cx + rr, cy - k, cx + rr, cy],
          ['Z']
        );
      } else {
        const a = (c: boolean) => (c ? 0 : r);
        const tl = a(dark(x - 1, y) || dark(x, y - 1));
        const tr = a(dark(x + 1, y) || dark(x, y - 1));
        const br = a(dark(x + 1, y) || dark(x, y + 1));
        const bl = a(dark(x - 1, y) || dark(x, y + 1));
        ops.push(['M', px + tl, py], ['L', px + 1 - tr, py]);
        if (tr)
          ops.push([
            'C',
            px + 1 - tr + K * tr,
            py,
            px + 1,
            py + tr - K * tr,
            px + 1,
            py + tr,
          ]);
        ops.push(['L', px + 1, py + 1 - br]);
        if (br)
          ops.push([
            'C',
            px + 1,
            py + 1 - br + K * br,
            px + 1 - br + K * br,
            py + 1,
            px + 1 - br,
            py + 1,
          ]);
        ops.push(['L', px + bl, py + 1]);
        if (bl)
          ops.push([
            'C',
            px + bl - K * bl,
            py + 1,
            px,
            py + 1 - bl + K * bl,
            px,
            py + 1 - bl,
          ]);
        ops.push(['L', px, py + tl]);
        if (tl)
          ops.push([
            'C',
            px,
            py + tl - K * tl,
            px + tl - K * tl,
            py,
            px + tl,
            py,
          ]);
        ops.push(['Z']);
      }
    }
  }
  return {
    total,
    ops,
    logo: o.logo ? { x: lo + q, y: lo + q, size: L } : null,
  };
}

const f = (v: number | string) =>
  typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;

export function buildSvg(o: QrOptions): string {
  const l = layout(o);
  const d = l.ops.map((op) => op.map(f).join(' ')).join('');
  let logo = '';
  if (l.logo && o.logo) {
    const { x, y, size } = l.logo;
    const pad = size * 0.1;
    logo =
      `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${
        size * 0.18
      }" fill="${o.bg}"/>` +
      `<image href="${o.logo}" x="${x + pad}" y="${y + pad}" width="${
        size - pad * 2
      }" height="${size - pad * 2}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${l.total} ${l.total}" width="1024" height="1024" shape-rendering="geometricPrecision"><rect width="${l.total}" height="${l.total}" fill="${o.bg}"/><path d="${d}" fill="${o.fg}"/>${logo}</svg>`;
}

export function svgToBlob(
  svg: string,
  px: number,
  type: 'image/png' | 'image/jpeg'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = px;
      c.height = px;
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('no canvas'));
      ctx.drawImage(img, 0, 0, px, px);
      c.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('export failed'))),
        type,
        0.95
      );
    };
    img.onerror = () => reject(new Error('render failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

function hexRgb(h: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
    number,
    number,
    number
  ];
}

// Vector PDF: every module is drawn as a path, so it stays sharp at any print size.
export async function buildPdf(o: QrOptions, qrMm = 120): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const l = layout(o);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pw = 210,
    ph = 297;
  const ox = (pw - qrMm) / 2,
    oy = (ph - qrMm) / 2 - 10;
  const s = qrMm / l.total;
  doc.setFillColor(...hexRgb(o.bg));
  doc.rect(ox, oy, qrMm, qrMm, 'F');
  doc.setFillColor(...hexRgb(o.fg));

  let cur: Op[] = [];
  const flush = () => {
    if (!cur.length) return;
    const start = cur[0];
    let px = ox + (start[1] as number) * s,
      py = oy + (start[2] as number) * s;
    const segs: number[][] = [];
    for (const op of cur.slice(1)) {
      if (op[0] === 'L') {
        const x = ox + (op[1] as number) * s,
          y = oy + (op[2] as number) * s;
        segs.push([x - px, y - py]);
        px = x;
        py = y;
      } else if (op[0] === 'C') {
        const v = op.slice(1) as number[];
        const p = [0, 1, 2].map((i) => [
          ox + v[i * 2] * s,
          oy + v[i * 2 + 1] * s,
        ]);
        segs.push([
          p[0][0] - px,
          p[0][1] - py,
          p[1][0] - px,
          p[1][1] - py,
          p[2][0] - px,
          p[2][1] - py,
        ]);
        px = p[2][0];
        py = p[2][1];
      }
    }
    doc.lines(
      segs,
      ox + (start[1] as number) * s,
      oy + (start[2] as number) * s,
      [1, 1],
      'F',
      true
    );
    cur = [];
  };
  for (const op of l.ops) {
    if (op[0] === 'M') flush();
    if (op[0] !== 'Z') cur.push(op);
  }
  flush();

  if (l.logo && o.logo) {
    const { x, y, size } = l.logo;
    doc.setFillColor(...hexRgb(o.bg));
    doc.roundedRect(
      ox + x * s,
      oy + y * s,
      size * s,
      size * s,
      size * s * 0.18,
      size * s * 0.18,
      'F'
    );
    const pad = size * 0.1;
    doc.addImage(
      o.logo,
      'PNG',
      ox + (x + pad) * s,
      oy + (y + pad) * s,
      (size - pad * 2) * s,
      (size - pad * 2) * s
    );
  }
  return doc.output('blob');
}

export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const v = hexRgb(hex)
      .map((c) => c / 255)
      .map((c) =>
        c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
      );
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/* Content types */
export type Kind = 'link' | 'text' | 'wifi' | 'contact' | 'email' | 'phone';
export type Fields = Record<string, string>;

const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');

export function encode(kind: Kind, v: Fields): string {
  switch (kind) {
    case 'link': {
      const u = (v.url || '').trim();
      return u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u;
    }
    case 'text':
      return v.text || '';
    case 'wifi':
      return v.ssid
        ? `WIFI:T:${v.enc || 'WPA'};S:${esc(v.ssid)};P:${esc(v.pass || '')};;`
        : '';
    case 'contact':
      return v.name
        ? [
            'BEGIN:VCARD',
            'VERSION:3.0',
            `FN:${v.name}`,
            v.org ? `ORG:${v.org}` : '',
            v.phone ? `TEL:${v.phone}` : '',
            v.email ? `EMAIL:${v.email}` : '',
            v.site ? `URL:${v.site}` : '',
            'END:VCARD',
          ]
            .filter(Boolean)
            .join('\n')
        : '';
    case 'email':
      return v.to
        ? `mailto:${v.to}` +
            (v.subject ? `?subject=${encodeURIComponent(v.subject)}` : '')
        : '';
    case 'phone':
      return v.tel ? `tel:${v.tel.replace(/\s/g, '')}` : '';
  }
}
