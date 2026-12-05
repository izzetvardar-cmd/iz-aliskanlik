import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Polyline, Stop } from 'react-native-svg';
import { colors } from '../theme';

interface Props {
  /** 0..1 arası güçlenme oranı */
  progress: number;
  width: number;
  height: number;
  color?: string;
  trackColor?: string;
}

/**
 * "Beyindeki yol": her tekrar yolu biraz daha uzatır ve kalınlaştırır.
 * Sık kullanılan yollar güçlenir fikrinin görsel karşılığı.
 */
export default function PathVisual({ progress, width, height, color = colors.accent, trackColor = colors.faint }: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const pts = useMemo(() => {
    const N = 120;
    const pad = 12;
    const out: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = pad + t * (width - pad * 2);
      const wave = Math.sin(t * Math.PI * 2.2 + 0.6) * (height * 0.28) * (1 - t * 0.35);
      const y = height * 0.78 - t * height * 0.5 + wave * 0.6;
      out.push([x, y]);
    }
    return out;
  }, [width, height]);

  const cut = Math.max(1, Math.round(p * (pts.length - 1)));
  const toStr = (arr: [number, number][]) => arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const done = pts.slice(0, cut + 1);
  const end = done[done.length - 1];
  const thickness = 3 + p * 9;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Polyline points={toStr(pts)} fill="none" stroke={trackColor} strokeWidth={2} strokeDasharray="4,6" strokeLinecap="round" />
        {p > 0 && (
          <Polyline points={toStr(done)} fill="none" stroke="url(#g)" strokeWidth={thickness} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {p > 0 && <Circle cx={end[0]} cy={end[1]} r={thickness / 2 + 4} fill={color} opacity={0.18} />}
        <Circle cx={end[0]} cy={end[1]} r={p > 0 ? thickness / 2 + 1 : 4} fill={p > 0 ? color : trackColor} />
      </Svg>
    </View>
  );
}
