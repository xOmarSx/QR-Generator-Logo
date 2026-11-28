import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'QR Studio, QR codes with your logo',
  description:
    'Make a QR code with your logo, shape and colors. Download PNG, JPG, SVG or PDF. Runs in your browser, nothing is uploaded.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>{children}</body>
    </html>
  );
}
