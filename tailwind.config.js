const { tailwindColors } = require('./src/theme/palette');

/**
 * Colours come from src/theme/palette.js as CSS variables, so every class (bg-surface,
 * text-ink, border-line…) switches between light and dark on its own. Write logical
 * spacing classes (ms-/me-/ps-/pe-/start-/end-) so layouts mirror correctly in Arabic.
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // Theming runs on CSS variables (ThemeProvider), not dark: variants. 'class' mode also stops
  // NativeWind's web runtime from throwing when other code adds <style> tags to <head>.
  darkMode: 'class',
  theme: {
    extend: {
      colors: tailwindColors(),
      fontFamily: {
        // React Native picks a weight by file, so each weight is its own family.
        rubik: ['Rubik_400Regular'],
        'rubik-medium': ['Rubik_500Medium'],
        'rubik-semibold': ['Rubik_600SemiBold'],
        'rubik-bold': ['Rubik_700Bold'],
      },
      borderRadius: {
        xs: '8px',
        sm: '12px',
        md: '16px',
        lg: '20px',
        xl: '24px',
        '2xl': '32px',
      },
      maxWidth: {
        content: '1120px',
        reading: '680px',
        form: '440px',
      },
    },
  },
  plugins: [],
};
