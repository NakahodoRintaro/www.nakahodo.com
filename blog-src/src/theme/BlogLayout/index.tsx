import React from 'react';
import BlogLayout from '@theme-original/BlogLayout';
import { useLocation } from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

// 記事一覧ページには見出し(h1)がないので補う
export default function BlogLayoutWrapper({ children, ...props }: any): React.JSX.Element {
  const { pathname } = useLocation();
  const { i18n } = useDocusaurusContext();
  const isList = /\/posts\/?(page\/\d+\/?)?$/.test(pathname);
  return (
    <BlogLayout {...props}>
      {isList && <h1 className="margin-bottom--lg">{i18n.currentLocale === 'en' ? 'All posts' : '記事一覧'}</h1>}
      {children}
    </BlogLayout>
  );
}
