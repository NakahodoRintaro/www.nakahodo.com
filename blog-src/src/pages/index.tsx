import React, { useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import postsData from '../../static/posts-data.json';
import gaRankingData from '../../static/ga-ranking.json';
import styles from './index.module.css';

type Post = {
  title: string;
  date: string;
  permalink: string;
  tags: string[];
  description?: string;
};

type GaEntry = { rank: number; path: string; title: string; views: number };
type GaRanking = { updatedAt: string | null; ranking: GaEntry[] };

const CATEGORIES = [
  { key: 'life',        label: 'Life',         href: '/posts/tags/life' },
  { key: 'engineering', label: 'Engineering',  href: '/posts/tags/engineering' },
  { key: 'research',    label: 'Research',     href: '/posts/tags/research' },
  { key: 'game',        label: 'Game',         href: '/posts/tags/game' },
  { key: 'music',       label: 'Music',        href: '/posts/tags/Music' },
  { key: 'nlp',         label: 'NLP',          href: '/posts/tags/nlp' },
  { key: 'ai',          label: 'AI',           href: '/posts/tags/ai' },
];

type Locale = 'ja' | 'en';

// 英語版トップ（/blog/en/）が日本語版と同じ内容になり、Google に重複扱いされないよう
// ページ内の文言をロケールごとに切り替える
const TEXT = {
  ja: {
    recent: '最新記事',
    allPosts: '全記事を見る',
    categories: 'カテゴリー',
    ranking: 'アクセスランキング',
    noPosts: 'まだ記事がありません',
    noPostsShort: '記事なし',
    postCount: (n: number) => `${n} 記事`,
    seeAllIn: (label: string) => `${label} の記事をすべて見る`,
    updated: (y: number, m: number, d: number) => `${y}/${m}/${d} 更新`,
    title: 'AI・Azure・自然言語処理・ゲーム制作の技術ブログ',
    description: '仲程 凜太朗（Rintaro Nakahodo）の技術ブログ。富士通のFDEとして取り組むAzure、RAG、AIエージェントの話から、ゲーム制作、音楽制作、開発の記録まで。',
  },
  en: {
    recent: 'Latest Posts',
    allPosts: 'View all posts',
    categories: 'Categories',
    ranking: 'Popular Posts',
    noPosts: 'No posts yet',
    noPostsShort: 'No posts',
    postCount: (n: number) => `${n} ${n === 1 ? 'post' : 'posts'}`,
    seeAllIn: (label: string) => `View all ${label} posts`,
    updated: (y: number, m: number, d: number) => `Updated ${y}/${m}/${d}`,
    title: 'Tech blog on AI, Azure, NLP and game development',
    description: 'English edition of the blog by Rintaro Nakahodo — NLP, engineering, game development, music and life.',
  },
} as const;

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
}

function formatUpdatedAt(iso: string, locale: Locale): string {
  const d = new Date(iso);
  return TEXT[locale].updated(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

function CategorySection({ cat, posts, locale }: { cat: typeof CATEGORIES[0]; posts: Post[]; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const t = TEXT[locale];

  return (
    <div className={styles.categorySection}>
      <button
        className={styles.categoryHeader}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className={styles.categoryLabel}>{cat.label}</span>
        <span className={styles.categoryMeta}>
          {posts.length > 0 ? t.postCount(posts.length) : t.noPostsShort}
          <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}>›</span>
        </span>
      </button>

      {/* 閉じていてもリンクはHTMLに残し、検索エンジンが記事をたどれるようにする */}
      {(
        <div className={styles.postListWrap} hidden={!open}>
          {posts.length === 0 ? (
            <p className={styles.emptyNote}>{t.noPosts}</p>
          ) : (
            <ul className={styles.postList}>
              {posts.map((post) => (
                <li key={post.permalink} className={styles.postItem}>
                  <Link to={post.permalink} className={styles.postTitle}>
                    {post.title}
                  </Link>
                  <span className={styles.postDate}>{formatDate(post.date)}</span>
                </li>
              ))}
            </ul>
          )}
          {posts.length > 0 && (
            <Link to={cat.href} className={styles.tagLink}>
              {t.seeAllIn(cat.label)}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function Home(): React.JSX.Element {
  const { i18n } = useDocusaurusContext();
  const locale: Locale = i18n.currentLocale === 'en' ? 'en' : 'ja';
  const t = TEXT[locale];

  const data = postsData as { posts: Post[]; postsEn?: Post[] };
  const allPosts = locale === 'en' ? (data.postsEn ?? []) : data.posts;
  const rawRanking = gaRankingData as GaRanking;

  // ランキングは日本語版のパスで集計されているので、英語版では翻訳済み記事に置き換える
  const ranking: GaRanking =
    locale === 'en'
      ? {
          updatedAt: rawRanking.updatedAt,
          ranking: rawRanking.ranking
            .map((entry) => {
              const enPath = entry.path.replace(/^\/blog\//, '/blog/en/');
              const enPost = allPosts.find((p) => p.permalink === enPath);
              return enPost ? { ...entry, path: enPath, title: enPost.title } : null;
            })
            .filter((e): e is GaEntry => e !== null)
            .map((e, i) => ({ ...e, rank: i + 1 })),
        }
      : rawRanking;

  const recentPosts = allPosts.slice(0, 5);

  const postsByCategory = Object.fromEntries(
    CATEGORIES.map((cat) => [
      cat.key,
      allPosts.filter((post) =>
        post.tags.some((tag) => tag.toLowerCase() === cat.label.toLowerCase())
      ),
    ])
  );

  return (
    <Layout
      title={t.title}
      description={t.description}
    >
      <div className={styles.page}>
        <header className={styles.hero}>
          <h1 className={styles.heroTitle}>Rintaro Nakahodo Blog</h1>
          <p className={styles.heroSubtitle}>NLP · Engineering · Game · Music · Life</p>
        </header>

        <main>
        <div className={styles.layout}>
        <div className={styles.body}>

          {/* Recent posts */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t.recent}</h2>
            {recentPosts.length === 0 ? (
              <p className={styles.emptyNote}>{t.noPosts}</p>
            ) : (
              <ul className={styles.postList}>
                {recentPosts.map((post) => (
                  <li key={post.permalink} className={styles.postItem}>
                    <Link to={post.permalink} className={styles.postTitle}>
                      {post.title}
                    </Link>
                    <span className={styles.postDate}>{formatDate(post.date)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/posts" className={styles.allPostsLink}>
              {t.allPosts}
            </Link>
          </section>

          {/* Categories with posts */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t.categories}</h2>
            <div className={styles.categoryList}>
              {CATEGORIES.map((cat) => (
                <CategorySection
                  key={cat.key}
                  cat={cat}
                  posts={postsByCategory[cat.key] ?? []}
                  locale={locale}
                />
              ))}
            </div>
          </section>

          {/* Access ranking — shown only when GA4 data is available */}
          {ranking.ranking.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>
                {t.ranking}
                {ranking.updatedAt && (
                  <span className={styles.updatedAt}>
                    {formatUpdatedAt(ranking.updatedAt, locale)}
                  </span>
                )}
              </h2>
              <ol className={styles.rankingList}>
                {ranking.ranking.map((entry) => (
                  <li key={entry.path} className={styles.rankingItem}>
                    <span className={styles.rankNum}>{entry.rank}</span>
                    <Link to={entry.path} className={styles.postTitle}>
                      {entry.title}
                    </Link>
                    <span className={styles.postDate}>{entry.views} views</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

        </div>

          {/* Profile sidebar */}
          <aside className={styles.sidebar}>
            <div className={styles.profileCard}>
              <img src="/blog/img/icon_03.webp" alt="Rintaro Nakahodo" className={styles.profileIcon} />
              <p className={styles.profileName}>Rintaro Nakahodo</p>
              <p className={styles.profileBio}>
                {locale === 'en' ? (
                  <>
                    Researcher / FDE at a large Japanese enterprise / game developer since 2019.
                    <br /><br />
                    Started making games after being inspired by the anime Saekano: How to Raise a Boring Girlfriend.
                    <br /><br />
                    Loves games and live concerts — a regular at shows by Liella! and other favorite artists.
                  </>
                ) : (
                  <>
                    研究者 / JTCのFDE / 2019年からのゲームデベロッパー。
                    <br /><br />
                    冴えない彼女の育て方に共感し、ゲーム制作を始める。
                    <br /><br />
                    趣味はゲームとライブ参戦。Liella! をはじめ好きなアーティストのライブに足繁く通う。
                  </>
                )}
                <br /><br />
                <a
                  href="https://open.spotify.com/intl-ja/track/5VmeWIQkbCjW0q2SQbYagC?si=9f1d3f8727064093"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.motto}
                >
                  Live with a Smile!
                </a>
              </p>
              <a
                href="https://x.com/rin_88astro"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.profileLink}
              >
                X (Twitter)
              </a>
              <a
                href="https://nakahodo.com"
                className={styles.profileLink}
              >
                Portfolio
              </a>
            </div>
          </aside>

        </div>
        </main>
      </div>
    </Layout>
  );
}
