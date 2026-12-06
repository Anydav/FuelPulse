// FuelPulse "Bold" theme: colours and fonts taken from the design file.

export const Colors = {
  background: '#F2F2EC', // off-white page
  ink: '#111111', // near-black: text, hero card, tab bar
  lime: '#D7FF3F', // accent: fuel level, active tab
  muted: '#5E5E57', // secondary text on light
  mutedOnDark: '#BDBDB3', // secondary text on dark
  panelDark: '#1E1E1C', // inner panel on the hero card
  gaugeOff: '#2C2C29', // empty gauge segments
  orange: '#FFB020', // "Used today" card
  blue: '#8EC9FF', // "Ran today" card
  purple: '#C9B8FF', // service mode card
  white: '#FFFFFF',
  green: '#2FA84F', // healthy status dot
  red: '#FF4D4D', // alert badge
} as const;

// React Native ignores fontWeight for custom fonts on Android,
// so each weight is its own font family name.
export const Fonts = {
  display: 'BricolageGrotesque_800ExtraBold', // big numbers, titles
  displayBold: 'BricolageGrotesque_700Bold', // smaller headings
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemi: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',
} as const;

export const Radius = {
  hero: 32,
  card: 24,
  inner: 18,
  pill: 999,
} as const;

// Height of the floating tab bar plus its gap, so screens can leave room for it.
export const TabBarSpace = 68 + 20 + 16;
