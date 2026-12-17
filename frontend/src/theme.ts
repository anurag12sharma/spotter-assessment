import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0d47a1', dark: '#0a2d5c', light: '#5472d3' },
    secondary: { main: '#ef6c00' },
    background: { default: '#f0f4f8', paper: '#ffffff' },
  },
  typography: {
    fontFamily: '"IBM Plex Sans", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    h5: { fontWeight: 700 },
    h6: { fontWeight: 600 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
    MuiCard: { styleOverrides: { root: { boxShadow: '0 2px 12px rgba(15,23,42,0.06)' } } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
  },
})

export const riskColors: Record<string, string> = {
  low: '#2e7d32',
  moderate: '#f9a825',
  high: '#ef6c00',
  severe: '#c62828',
  no_travel: '#4a148c',
  unknown: '#78909c',
}