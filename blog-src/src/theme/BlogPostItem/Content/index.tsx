import React from 'react';
import Content from '@theme-original/BlogPostItem/Content';
import type ContentType from '@theme/BlogPostItem/Content';
import type { WrapperProps } from '@docusaurus/types';
import { useBlogPost } from '@docusaurus/plugin-content-blog/client';
import Head from '@docusaurus/Head';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import ogpSlugs from '@site/src/ogp.json';
import GiscusComponent from '@site/src/components/GiscusComponent';

type Props = WrapperProps<typeof ContentType>;

export default function ContentWrapper(props: Props): JSX.Element {
  const { isBlogPostPage, metadata } = useBlogPost();
  const { siteConfig, i18n } = useDocusaurusContext();
  const base = `${siteConfig.url}/blog/${i18n.currentLocale === 'en' ? 'en/' : ''}`;
  // image: を書いていない記事には、用意してある共有画像(static/img/ogp/)を使う
  const slug = metadata.permalink.replace(/\/$/, '').split('/').pop() + (i18n.currentLocale === 'en' ? '-en' : '');
  const ogp = !metadata.frontMatter.image && ogpSlugs.includes(slug) ? `${siteConfig.url}/blog/img/ogp/${slug}.png` : null;
  // 検索結果に「サイト › ブログ › 記事」と出すためのパンくず
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Rintaro Nakahodo', item: `${siteConfig.url}/` },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: base },
      { '@type': 'ListItem', position: 3, name: metadata.title, item: `${siteConfig.url}${metadata.permalink}` },
    ],
  };

  return (
    <>
      {isBlogPostPage && (
        <Head>
          <script type="application/ld+json">{JSON.stringify(crumbs)}</script>
          {ogp && <meta property="og:image" content={ogp} />}
          {ogp && <meta name="twitter:image" content={ogp} />}
        </Head>
      )}
      <Content {...props} />
      {isBlogPostPage && <GiscusComponent />}
    </>
  );
}
