// Refined brutalism — warm dark + amber.
// Aligned with prototype.html v2. Keep these in sync.
export const COLORS = {
  // Brand
  primary: "#E8763A",        // amber — the potion
  primaryDeep: "#B5571F",
  primaryLight: "#F09864",
  hot: "#C8377A",            // bruised magenta (match moments)
  cool: "#6FB5C9",           // desaturated cyan (info / secondary)
  live: "#B8FF5C",           // acid green (here-now pulse)

  // Surfaces — warm darks, never pure black
  background: "#15110F",
  surface: "#1F1A17",
  surface2: "#2A2320",
  surfaceLight: "#2A2320",

  // Borders
  border: "#3A312C",
  borderStrong: "#5C4F46",

  // Text — warm white, never #FFFFFF
  text: "#F5EFE6",
  textMuted: "#A39989",
  textSubtle: "#6B5F55",

  // Semantic
  success: "#B8FF5C",
  error: "#EF4444",
  warning: "#E8763A",

  // Legacy aliases — keep so old code keeps building while we migrate.
  // Delete once every screen has been refactored.
  primaryDark: "#B5571F",
  accent: "#C8377A",
  white: "#F5EFE6",
  black: "#15110F",
} as const;

export const FONTS = {
  display: "Space Grotesk",
  body: "Inter",
  serif: "Crimson Pro",
  regular: "System",
  medium: "System",
  bold: "System",
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 9999,
} as const;

// Refined brutalism uses flat color "sticker" shadows, not blurred shadows.
// Use the helpers below in components rather than RN shadowColor/Offset.
export const SHADOW = {
  none: { shadowOpacity: 0, elevation: 0 },
  sticker: (color: string = COLORS.border, size: number = 4) => ({
    shadowColor: color,
    shadowOffset: { width: size, height: size },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 0,
  }),
} as const;

export const TYPE = {
  display: { fontFamily: FONTS.display, fontWeight: "700" as const, letterSpacing: -0.5 },
  body: { fontFamily: FONTS.body, fontWeight: "400" as const },
  eyebrow: {
    fontFamily: FONTS.display,
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 2,
    textTransform: "uppercase" as const,
  },
  serif: { fontFamily: FONTS.serif, fontStyle: "italic" as const, fontWeight: "600" as const },
} as const;
