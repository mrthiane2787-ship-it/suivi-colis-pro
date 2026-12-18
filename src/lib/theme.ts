import { useColorScheme } from 'react-native';

const light = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF1F5',
  text: '#0E1726',
  textMuted: '#6B7586',
  border: '#E3E7EE',
  primary: '#1652F0',
  primarySoft: '#E8EEFE',
  onPrimary: '#FFFFFF',
  success: '#12805C',
  danger: '#C8312B',
};

const dark: typeof light = {
  background: '#0B0F17',
  surface: '#141A24',
  surfaceMuted: '#1C2431',
  text: '#F2F4F8',
  textMuted: '#97A1B2',
  border: '#232C3A',
  primary: '#5B8CFF',
  primarySoft: '#1A2645',
  onPrimary: '#FFFFFF',
  success: '#3CC48F',
  danger: '#FF6B63',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };

export const type = {
  display: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.6 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
  label: { fontSize: 12, fontWeight: '600' as const, letterSpacing: 0.4, textTransform: 'uppercase' as const },
};
