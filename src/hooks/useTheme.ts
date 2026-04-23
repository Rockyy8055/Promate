import { useColorScheme } from 'react-native';
import { useAppStore } from '../stores/appStore';
import { LIGHT_COLORS, DARK_COLORS, ThemeMode } from '../config/theme';

export const useTheme = () => {
  const systemColorScheme = useColorScheme();
  const { themeMode } = useAppStore();

  const getEffectiveTheme = (): 'light' | 'dark' => {
    if (themeMode === 'system') {
      return systemColorScheme === 'dark' ? 'dark' : 'light';
    }
    return themeMode;
  };

  const effectiveTheme = getEffectiveTheme();
  const colors = effectiveTheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  const isDark = effectiveTheme === 'dark';

  return {
    colors,
    isDark,
    themeMode,
    effectiveTheme,
  };
};
