import LocalShippingIcon from '@mui/icons-material/LocalShipping'
import { AppBar, Box, Container, Toolbar, Typography } from '@mui/material'
import type { ReactNode } from 'react'

interface Props {
  sidebar: ReactNode
  map: ReactNode
}

export function AppShell({ sidebar, map }: Props) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="static" elevation={0} sx={{ bgcolor: 'primary.dark' }}>
        <Toolbar>
          <LocalShippingIcon sx={{ mr: 1.5 }} />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              Spotter Weather Routing
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.85 }}>
              Truck · Weather · Safety
            </Typography>
          </Box>
        </Toolbar>
      </AppBar>
      <Container maxWidth={false} sx={{ flex: 1, py: 2, px: { xs: 1.5, md: 2 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(340px, 400px) 1fr' },
            gap: 2,
            alignItems: 'stretch',
            minHeight: { lg: 'calc(100vh - 96px)' },
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{sidebar}</Box>
          <Box
            sx={{
              borderRadius: 2,
              overflow: 'hidden',
              boxShadow: 3,
              display: 'flex',
              flexDirection: 'column',
              height: { lg: 'calc(100vh - 96px)' },
              minHeight: { xs: 440, lg: 'calc(100vh - 96px)' },
            }}
          >
            {map}
          </Box>
        </Box>
      </Container>
    </Box>
  )
}