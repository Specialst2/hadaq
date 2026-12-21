import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/dm-sans'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css'
import './globals.css'

const base = process.env.NEXT_PUBLIC_PAGES_PATH || ''
export const metadata: Metadata = {
  title: 'Hadaq • حداق',
  description:
    'Kuwait fishing forecasts, a local fish guide and your private fishing log. أحوال البحر في الكويت ودليل الأسماك وسجل رحلاتك.',
  applicationName: 'Hadaq',
  manifest: base + '/manifest.webmanifest',
  icons: { icon: base + '/icon-192.png', apple: base + '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Hadaq', statusBarStyle: 'default' },
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#08354a',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{const h=document.documentElement;h.dataset.theme=localStorage.getItem('hadaq.theme')==='dark'?'dark':'light';if(localStorage.getItem('hadaq.lang')==='ar'){h.lang='ar';h.dir='rtl'}}catch{}`,
          }}
        />
        {children}
      </body>
    </html>
  )
}
