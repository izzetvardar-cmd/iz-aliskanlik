import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';

interface Props {
  /** 0..1: dolan halka oranı */
  progress: number;
  width: number;
  height?: number;
  /** Çizilecek toplam halka sayısı */
  rings?: number;
  /** En içteki halkanın yarıçapı */
  inner?: number;
  seed?: number | string;
  color?: string;
  trackColor?: string;
  strokeWidth?: number;
  /** Dalgalanma miktarı (parmak izi hissi) */
  wobble?: number;
  /** Son eklenen halkayı kalın çiz */
  highlightLast?: boolean;
}

function hash(s: number | string): number {
  if (typeof s === 'number') return s;
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647;
  return h || 1;
}

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function ringPath(cx: number, cy: number, r: number, ph: number[], amp: number, k: number): string {
  const N = 64;
  const pts: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const d =
      1 +
      amp *
        (Math.sin(2 * a + ph[0] + k * 0.15) * 0.55 +
          Math.sin(3 * a + ph[1] - k * 0.1) * 0.3 +
          Math.sin(5 * a + ph[2] + k * 0.22) * 0.15);
    pts.push([cx + Math.cos(a) * r * d, cy + Math.sin(a) * r * d * 0.93]);
  }
  const f = (n: number) => n.toFixed(1);
  let p = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
    p += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return p + 'Z';
}

/**
 * "Halka halka iz": her tekrar, parmak izi gibi bir halka daha ekler.
 * Dolu halkalar renkli, kalanlar soluk çizilir.
 */
export default function RingMark({
  progress,
  width,
  height = width,
  rings = 11,
  inner,
  seed = 11,
  color = colors.accent,
  trackColor = colors.faint,
  strokeWidth = 1.4,
  wobble = 0.13,
  highlightLast = false,
}: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const filled = p > 0 ? Math.max(1, Math.round(p * rings)) : 0;
  const shapes = useMemo(() => {
    const R = rng(hash(seed));
    const ph = [R() * 6, R() * 6, R() * 6];
    const maxR = Math.min(width, height / 0.93) / 2 / (1 + wobble * 1.2) - strokeWidth;
    const r0 = inner ?? maxR * 0.08;
    const step = (maxR - r0) / Math.max(1, rings - 1);
    return Array.from({ length: rings }, (_, k) => ringPath(width / 2, height / 2, r0 + k * step, ph, wobble * (1 + k * 0.02), k));
  }, [width, height, rings, inner, seed, wobble, strokeWidth]);

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {shapes
          .map((d, k) => {
            const on = k < filled;
            const op = on ? 0.45 + 0.55 * (k / Math.max(1, filled)) : 1;
            const sw = on && highlightLast && k === filled - 1 ? strokeWidth * 2 : strokeWidth;
            return (
              <Path key={k} d={d} fill="none" stroke={on ? color : trackColor} strokeWidth={sw} opacity={op} strokeLinecap="round" />
            );
          })
          .reverse()}
      </Svg>
    </View>
  );
}
