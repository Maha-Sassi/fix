import type { Theme } from "@mui/material/styles";

export const getEllabibThemeVars = (_theme: Theme) => ({
  "--ellabib-text": "light-dark(#071c59, #e8eefc)",
  "--ellabib-row-text": "light-dark(#17233a, #e2e8f0)",
  "--ellabib-accent": "light-dark(#0b35d9, #8fb3ff)",
  "--ellabib-accent-hover": "light-dark(#0a286f, #b8ccff)",
  "--ellabib-primary-button": "light-dark(#0b1f3a, #8fb3ff)",
  "--ellabib-primary-button-hover": "light-dark(#071329, #b8ccff)",
  "--ellabib-on-accent": "light-dark(#ffffff, #08111f)",
  "--ellabib-muted": "light-dark(#60708e, #a6b3ca)",
  "--ellabib-strong-muted": "light-dark(#394a6b, #c3cee0)",
  "--ellabib-border": "light-dark(#dce4f1, #2b3950)",
  "--ellabib-divider-soft": "light-dark(#edf1f7, #243147)",
  "--ellabib-surface": "light-dark(#ffffff, #111827)",
  "--ellabib-surface-soft": "light-dark(#f5f7fb, #172033)",
  "--ellabib-surface-hover": "light-dark(#f8faff, #1b2940)",
  "--ellabib-selected": "light-dark(#eef4ff, #1d3153)",
  "--ellabib-accent-border": "light-dark(#abc2ff, #476aa8)",
  "--ellabib-canvas-dot": "light-dark(#dce4f0, #324158)",
  "--ellabib-connector": "light-dark(#5d83d7, #7fa2ef)",
  "--ellabib-success-text": "light-dark(#139640, #86efac)",
  "--ellabib-success-bg": "light-dark(#e9f8ee, rgba(34, 197, 94, 0.15))",
  "--ellabib-success-track": "light-dark(#d9efdf, #263b32)",
  "--ellabib-shadow": "0 8px 24px light-dark(rgba(25, 54, 103, 0.07), rgba(0, 0, 0, 0.28))"
} as Record<string, string>);
