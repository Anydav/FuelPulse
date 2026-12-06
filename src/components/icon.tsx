import Svg, { Circle, Path } from 'react-native-svg';

// The stroke icons used across the design, drawn with react-native-svg.
export type IconName =
  | 'bell'
  | 'bellOff'
  | 'chevronDown'
  | 'chevronLeft'
  | 'clock'
  | 'wrench'
  | 'home'
  | 'chart'
  | 'sliders'
  | 'warning'
  | 'drop'
  | 'plus'
  | 'trendUp'
  | 'wifiOff'
  | 'pulse'
  | 'check'
  | 'eye'
  | 'eyeOff';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

const PATHS: Record<IconName, string> = {
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  bellOff: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0M3 3l18 18',
  chevronDown: 'm6 9 6 6 6-6',
  chevronLeft: 'm15 18-6-6 6-6',
  clock: 'M12 7v5l3 2',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  chart: 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8',
  warning: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  plus: 'M12 5v14M5 12h14',
  trendUp: 'M4 17l6-6 4 4 6-6M14 9h6v6',
  wifiOff: 'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.6M19 13a10 10 0 0 0-2.2-1.6M12 20h.01',
  pulse: 'M2 12h4l2-5 4 10 2-5h8',
  check: 'M5 12l5 5 9-10',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z',
  eyeOff: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM3 3l18 18',
};

export function Icon({ name, size = 24, color = '#111111', strokeWidth = 2 }: Props) {
  const stroke = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {(name === 'eye' || name === 'eyeOff') && <Circle cx={12} cy={12} r={3} {...stroke} />}
      {name === 'clock' && <Circle cx={12} cy={12} r={9} {...stroke} />}
      {name === 'sliders' && (
        <>
          <Circle cx={16} cy={7} r={2} {...stroke} />
          <Circle cx={10} cy={17} r={2} {...stroke} />
        </>
      )}
      <Path d={PATHS[name]} {...stroke} />
    </Svg>
  );
}
