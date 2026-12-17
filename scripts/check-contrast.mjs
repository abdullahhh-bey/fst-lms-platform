const themes = {
  light: {
    bg: '#F8FAFC', card: '#FFFFFF', low: '#F1F5F9', hi: '#E2E8F0', tx: '#0F172A', mut: '#475569',
    primary: '#4F46E5', onPrimary: '#FFFFFF', secondary: '#7C3AED', teal: '#0F766E',
    successFg: '#166534', successBg: '#DCFCE7', warningFg: '#92400E', warningBg: '#FEF3C7',
    dangerFg: '#991B1B', dangerBg: '#FEE2E2', infoFg: '#3730A3', infoBg: '#E0E7FF'
  },
  dark: {
    bg: '#0B1020', card: '#121A2E', low: '#172033', hi: '#25334A', tx: '#E5E9F5', mut: '#9AA6BF',
    primary: '#9CA3FF', onPrimary: '#0B1020', secondary: '#A78BFA', teal: '#5EEAD4',
    successFg: '#6EE7B7', successBg: '#0F2A24', warningFg: '#FCD34D', warningBg: '#33260A',
    dangerFg: '#FCA5A5', dangerBg: '#3A1517', infoFg: '#C7D2FE', infoBg: '#252D52'
  }
};

function rgb(hex) {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
}

function luminance(hex) {
  const channels = rgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function ratio(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

let failures = 0;
for (const [themeName, theme] of Object.entries(themes)) {
  const pairs = [
    ['tx/bg', theme.tx, theme.bg], ['tx/card', theme.tx, theme.card],
    ['mut/bg', theme.mut, theme.bg], ['mut/card', theme.mut, theme.card],
    ['primary/on-primary', theme.primary, theme.onPrimary],
    ['success-fg/bg', theme.successFg, theme.successBg],
    ['warning-fg/bg', theme.warningFg, theme.warningBg],
    ['danger-fg/bg', theme.dangerFg, theme.dangerBg],
    ['info-fg/bg', theme.infoFg, theme.infoBg]
  ];
  for (const [name, foreground, background] of pairs) {
    const value = ratio(foreground, background);
    console.log(`${themeName} ${name}: ${value.toFixed(2)}:1`);
    if (value < 4.5) {
      failures++;
      console.log(`FAIL ${themeName} ${name}`);
    }
  }
}
process.exitCode = failures ? 1 : 0;
