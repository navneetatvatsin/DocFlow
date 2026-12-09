import './globals.css';
import { BRAND } from '@/config/brand';

export const metadata = {
  title: `${BRAND.product} · ${BRAND.company}`,
  description: BRAND.tagline,
};

export const viewport = { width: 'device-width', initialScale: 1 };

// Applies the saved theme before first paint so dark mode doesn't flash.
const themeScript = `try{var t=localStorage.getItem('df.theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
