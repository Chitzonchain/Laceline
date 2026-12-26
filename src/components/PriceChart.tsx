import { useState } from 'react';
import type { PricePoint } from '../types';

interface PriceChartProps {
  data: PricePoint[];
  positive: boolean;
}

export function PriceChart({ data, positive }: PriceChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length < 2) return null;

  const width = 460;
  const height = 148;
  const padX = 10;
  const padY = 18;

  const prices = data.map((d) => d.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = Math.max(10, max - min);

  const points = data.map((d, i) => {
    const x = padX + (i / (data.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (d.price - min) / span) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - 4).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - 4).toFixed(1)} Z`;

  const strokeColor = positive ? '#22C55E' : '#F87171';
  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  return (
    <div className="w-full">
      <div className="mb-2 flex items-baseline justify-between text-xs">
        <span className="text-[#9A9AA3]">14-day lowest ask</span>
        <span className="font-mono text-[#F4F4F6] tabular-nums">
          ${activePoint.price} · {activePoint.label}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-36 overflow-visible"
        role="img"
        aria-label={`14-day price history ranging from $${min} to $${max}`}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`grad-${positive ? 'up' : 'down'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.2" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((ratio) => {
          const y = padY + ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 4"
            />
          );
        })}

        <path d={areaPath} fill={`url(#grad-${positive ? 'up' : 'down'})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {activePoint && (
          <>
            <line
              x1={activePoint.x}
              x2={activePoint.x}
              y1={padY - 4}
              y2={height - 4}
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="4"
              fill="#0B0B0D"
              stroke={strokeColor}
              strokeWidth="2"
            />
          </>
        )}

        {points.map((p, i) => {
          const colW = (width - padX * 2) / data.length;
          return (
            <rect
              key={p.label}
              x={p.x - colW / 2}
              y={0}
              width={colW}
              height={height}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>

      <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[#7A7A85] tabular-nums">
        <span>Low ${min}</span>
        <span>High ${max}</span>
      </div>
    </div>
  );
}
