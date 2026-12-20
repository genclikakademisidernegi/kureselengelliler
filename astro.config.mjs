// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import redirects from './src/data/yonlendirmeler.json' with { type: 'json' };

// GitHub Pages proje sitesi için BASE_PATH=/kureselengelliler verilir.
// Kendi alan adında (girisimciengelli.org.tr) yayınlanırken boş bırakılır.
const base = (process.env.BASE_PATH || '').replace(/\/$/, '');
const site = process.env.SITE_URL || 'https://girisimciengelli.org.tr';

/** İçerikteki "/uploads/..." gibi kök göreli adreslere base yolunu ekler. */
function rehypeBase() {
  const fix = (v) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && base && !v.startsWith(base + '/') ? base + v : v);
  const walk = (node) => {
    if (node.type === 'element' && node.properties) {
      for (const k of ['src', 'href', 'poster']) node.properties[k] = fix(node.properties[k]);
    }
    if (node.type === 'raw' && base) {
      node.value = node.value.replace(/(\s(?:src|href|poster))="\/(?!\/)/g, `$1="${base}/`);
    }
    node.children?.forEach(walk);
  };
  return (tree) => walk(tree);
}

/** Dış bağlantıları yeni sekmede aç ve ekran okuyuculara bildir. */
function rehypeExternalLinks() {
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'a' && /^https?:\/\//.test(node.properties?.href || '')) {
      node.properties.target = '_blank';
      node.properties.rel = 'noopener noreferrer';
    }
    node.children?.forEach(walk);
  };
  return (tree) => walk(tree);
}

const prefixed = Object.fromEntries(
  Object.entries(redirects).map(([from, to]) => [from, base + to])
);

export default defineConfig({
  site,
  base: base || '/',
  trailingSlash: 'always',
  redirects: prefixed,
  integrations: [sitemap()],
  markdown: {
    rehypePlugins: [rehypeBase, rehypeExternalLinks],
  },
});
