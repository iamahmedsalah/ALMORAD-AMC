'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';

/** Own the themed browser icon while retaining crawlable raster favicon links. */
export function ThemeFavicon() {
  const { resolvedTheme } = useTheme();
  const pathname = usePathname();
  useEffect(() => {
    if (!resolvedTheme) return;
    const synchronize = () => {
      const href = resolvedTheme === 'dark' ? '/favicon-navy.svg' : '/favicon-light.svg';
      let link = document.head.querySelector<HTMLLinkElement>('link[data-amc-favicon]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        link.type = 'image/svg+xml';
        link.dataset.amcFavicon = 'true';
        document.head.appendChild(link);
      }
      if (link.getAttribute('href') !== href) link.setAttribute('href', href);
    };
    synchronize();
    const observer = new MutationObserver(synchronize);
    observer.observe(document.head, { childList: true });
    return () => observer.disconnect();
  }, [resolvedTheme, pathname]);
  return null;
}
