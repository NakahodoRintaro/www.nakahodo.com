import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

// すべてのコードブロックに showLineNumbers を自動付与するプラグイン
const remarkLineNumbers = () => (tree: any) => {
  const visit = (node: any) => {
    if (node.type === 'code') {
      if (!node.meta) {
        node.meta = 'showLineNumbers';
      } else if (!node.meta.includes('showLineNumbers')) {
        node.meta += ' showLineNumbers';
      }
    }
    node.children?.forEach(visit);
  };
  visit(tree);
};

const config: Config = {
  title: 'Rintaro Nakahodo Blog',
  headTags: [
    {
      tagName: 'link',
      attributes: { rel: 'icon', type: 'image/svg+xml', href: '/img/favicon.svg?v=2' },
    },
    {
      tagName: 'meta',
      attributes: { name: 'robots', content: 'max-image-preview:large,max-snippet:-1,max-video-preview:-1' },
    },
    {
      tagName: 'link',
      attributes: { rel: 'apple-touch-icon', href: '/blog/img/apple-touch-icon.png?v=2' },
    },
    {
      tagName: 'link',
      attributes: { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    },
    {
      tagName: 'link',
      attributes: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: 'anonymous' },
    },
    {
      tagName: 'link',
      attributes: {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Jost:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Noto+Sans+JP:wght@300;400;500;700&family=Noto+Serif+JP:wght@300;400;500&display=swap',
        media: 'print',
        onload: "this.media='all'",
      },
    },
  ],
  tagline: 'NLP Researcher · Engineer · Creator',
  favicon: 'img/favicon.ico',

  url: 'https://nakahodo.com',
  baseUrl: '/blog/',

  organizationName: 'NakahodoRintaro',
  projectName: 'www.nakahodo.com',

  trailingSlash: true,

  onBrokenLinks: 'warn',
  onBrokenMarkdownLinks: 'warn',

  i18n: {
    defaultLocale: 'ja',
    locales: ['ja', 'en'],
    localeConfigs: {
      ja: { label: '日本語' },
      en: { label: 'English' },
    },
  },

  plugins: [
    [
      '@docusaurus/plugin-google-gtag',
      {
        trackingID: 'G-X5FV7SNY8N',
        anonymizeIP: false,
      },
    ],
  ],

  presets: [
    [
      'classic',
      {
        docs: false,
        blog: {
          routeBasePath: '/posts',
          blogTitle: '記事一覧 — AI・Azure・開発・音楽制作',
          blogDescription:
            '仲程 凜太朗（Rintaro Nakahodo）の技術ブログの記事一覧。Azure、RAG、AIエージェント、セキュリティ、Docusaurus、Kontakt/KSP など、手を動かして分かったことを書いています。',
          // 記事の最終更新日を表示し、検索エンジンにも dateModified として伝える
          showLastUpdateTime: true,
          showReadingTime: true,
          blogSidebarCount: 'ALL',
          blogSidebarTitle: '記事一覧',
          postsPerPage: 10,
          feedOptions: {
            type: ['rss', 'atom'],
            title: 'Rintaro Nakahodo Blog',
            description: '仲程 凜太朗（Rintaro Nakahodo）の技術ブログ',
            copyright: `© ${new Date().getFullYear()} Rintaro Nakahodo`,
            xslt: true,
          },
          editUrl:
            'https://github.com/NakahodoRintaro/www.nakahodo.com/tree/main/blog-src/',
          remarkPlugins: [remarkLineNumbers],
          onInlineTags: 'warn',
          onInlineAuthors: 'warn',
          onUntruncatedBlogPosts: 'ignore',
        },
        pages: {},
        // タグ一覧などの薄いページは載せず、更新日は記事の実際の更新日を使う
        sitemap: {
          lastmod: 'date',
          changefreq: null,
          priority: null,
          ignorePatterns: ['/blog/**/tags/**', '/blog/**/archive/**', '/blog/**/authors/**', '/blog/**/page/**', '/blog/**/search/**'],
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/ogp-blog.png',
    colorMode: {
      defaultMode: 'dark',
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: 'Rintaro Nakahodo',
      items: [
        { to: '/', label: 'Home', position: 'left' },
        { to: '/posts', label: '記事一覧', position: 'left' },
        { type: 'localeDropdown', position: 'right' },
        {
          href: 'https://nakahodo.com',
          label: '← Portfolio',
          position: 'right',
        },
        {
          href: 'https://github.com/NakahodoRintaro',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Links',
          items: [
            { label: 'Portfolio', href: 'https://nakahodo.com' },
            { label: 'Film', href: 'https://nakahodo.com/cm/' },
            { label: 'GitHub', href: 'https://github.com/NakahodoRintaro' },
            { label: 'X', href: 'https://x.com/rin_88astro' },
            {
              label: 'LinkedIn',
              href: 'https://www.linkedin.com/in/rintaro-nakahodo-884305199',
            },
          ],
        },
      ],
      copyright: `© ${new Date().getFullYear()} Rintaro Nakahodo — NLP Researcher · Engineer · Creator`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['python', 'bash', 'typescript', 'json', 'yaml'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
