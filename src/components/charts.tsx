import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { Colors } from '@/constants/theme';

export type ChartPoint = { t: number; v: number };
export type ChartMark = { t: number; color: string; label?: string };
export type ChartLabel = { t: number; label: string };

const W = 326;
const H = 128;
const LEFT = 30;
const TOP = 14;
const BOTTOM = 106;

// A line chart of fuel level over time, drawn from real readings.
export function LevelChart({
  points,
  yMin,
  yMax,
  marks = [],
  xLabels = [],
  description,
}: {
  points: ChartPoint[];
  yMin: number;
  yMax: number;
  marks?: ChartMark[];
  xLabels?: ChartLabel[];
  description: string;
}) {
  const t0 = points.length ? points[0].t : 0;
  const t1 = points.length ? points[points.length - 1].t : 1;
  const tMin = xLabels.length ? Math.min(t0, xLabels[0].t) : t0;
  const tMax = xLabels.length ? Math.max(t1, xLabels[xLabels.length - 1].t) : t1;
  const span = Math.max(1, tMax - tMin);
  const range = Math.max(0.001, yMax - yMin);
  const x = (t: number) => LEFT + ((t - tMin) / span) * (W - LEFT - 6);
  const y = (v: number) => BOTTOM - ((Math.min(yMax, Math.max(yMin, v)) - yMin) / range) * (BOTTOM - TOP);

  // A flat run of data should still look like a line.
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const area = points.length > 1 ? `${line} L${x(t1).toFixed(1)} ${BOTTOM} L${x(t0).toFixed(1)} ${BOTTOM} Z` : '';
  const ticks = [yMax, (yMax + yMin) / 2, yMin];
  const fmt = (n: number) => (Math.abs(n) >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));

  return (
    <View style={{ width: '100%', aspectRatio: W / H }} accessible accessibilityLabel={description}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {ticks.map((v, i) => (
          <Line key={i} x1={LEFT} y1={y(v)} x2={W} y2={y(v)} stroke={i === 2 ? '#3A3A36' : Colors.gaugeOff} />
        ))}
        {ticks.map((v, i) => (
          <SvgText key={`l${i}`} x={0} y={y(v) + 4} fontSize={11} fill={Colors.mutedOnDark}>
            {fmt(v)}
          </SvgText>
        ))}
        {area !== '' && <Path d={area} fill={Colors.lime} fillOpacity={0.16} />}
        {line !== '' && (
          <Path d={line} fill="none" stroke={Colors.lime} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {points.length === 1 && <Circle cx={x(points[0].t)} cy={y(points[0].v)} r={4} fill={Colors.lime} />}
        {marks.map((m, i) => {
          const near = points.reduce((best, p) => (Math.abs(p.t - m.t) < Math.abs(best.t - m.t) ? p : best), points[0]);
          const cy = near ? y(near.v) : BOTTOM;
          return (
            <G key={i}>
              <Circle cx={x(m.t)} cy={cy} r={6} fill={m.color} stroke={Colors.ink} strokeWidth={2} />
              {!!m.label && (
                <SvgText x={Math.min(x(m.t) + 10, W - 52)} y={Math.min(cy + 22, BOTTOM - 4)} fontSize={13} fontWeight="700" fill={m.color}>
                  {m.label}
                </SvgText>
              )}
            </G>
          );
        })}
        {xLabels.map((l, i) => (
          <SvgText
            key={i}
            x={Math.min(Math.max(x(l.t) - (i === 0 ? 0 : 14), LEFT - 6), W - 40)}
            y={126}
            fontSize={11}
            fill={Colors.mutedOnDark}>
            {l.label}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}
