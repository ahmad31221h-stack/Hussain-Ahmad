import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface QrDisplayProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrDisplay({ value, size = 180, className = '' }: QrDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      },
      (err) => {
        if (err) console.error('QR generation failed:', err);
      }
    );
  }, [value, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`rounded-lg border border-slate-200 bg-white ${className}`}
      aria-label={`QR code for ${value}`}
    />
  );
}
