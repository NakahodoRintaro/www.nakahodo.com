/**
 * Read blog markdown files and generate static/posts-data.json
 * Run before docusaurus build.
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BLOG_DIR = join(__dirname, '../blog');
const BLOG_DIR_EN = join(__dirname, '../i18n/en/docusaurus-plugin-content-blog');
const OUT_FILE = join(__dirname, '../static/posts-data.json');

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const fm = {};
  // 「description: >」のように次の行から始まる書き方を1行にまとめる
  const joined = match[1].replace(/^(\w+):[ \t]*[>|][-+]?[ \t]*\r?\n((?:[ \t]+.*(?:\r?\n|$))+)/gm, (_, k, v) => `${k}: ${v.trim().replace(/\s*\r?\n\s*/g, ' ')}\n`);
  for (const line of joined.split(/\r?\n/)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '').replace(/\\"/g, '"');
    fm[key] = val;
  }
  return fm;
}

function parseTags(raw) {
  if (!raw) return [];
  const arr = raw.match(/\[([^\]]*)\]/);
  if (arr) return arr[1].split(',').map((t) => t.trim()).filter(Boolean);
  return raw.split(',').map((t) => t.trim()).filter(Boolean);
}

function getPermalink(filename, fm, prefix = '/blog') {
  if (fm.slug) return `${prefix}/posts/${fm.slug}/`;
  const base = filename.replace(/\.mdx?$/, '');
  const m = base.match(/^(\d{4})-(\d{2})-(\d{2})-(.*)/);
  if (m) return `${prefix}/posts/${m[1]}/${m[2]}/${m[3]}/${m[4]}/`;
  return `${prefix}/posts/${base}/`;
}

function getDescription(content, fm) {
  if (fm.description) return fm.description;
  const body = content.replace(/^---[\s\S]*?---/, '').replace(/<!--.*?-->/g, '').trim();
  const first = body.split(/\n\n/)[0].replace(/[#*`\[\]()]/g, '').trim();
  return first.slice(0, 120);
}

function collectPosts(dir, prefix) {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir);
  const fileEntries = entries
    .filter((f) => /\.(md|mdx)$/.test(f) && !f.startsWith('_') && !/^authors|tags/.test(f))
    .map((f) => ({ filename: f, filepath: join(dir, f) }));
  const dirEntries = entries
    .filter((f) => statSync(join(dir, f)).isDirectory())
    .filter((f) => existsSync(join(dir, f, 'index.md')))
    .map((f) => ({ filename: f, filepath: join(dir, f, 'index.md') }));
  const allEntries = [...fileEntries, ...dirEntries];

  return allEntries.map(({ filename, filepath }) => {
    const content = readFileSync(filepath, 'utf-8');
    const fm = parseFrontmatter(content);
    const dateMatch = filename.match(/^(\d{4}-\d{2}-\d{2})/);
    const date = dateMatch ? dateMatch[1] : (fm.date ?? '');

    return {
      title: fm.title ?? filename,
      date,
      permalink: getPermalink(filename, fm, prefix),
      tags: parseTags(fm.tags),
      description: getDescription(content, fm),
    };
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

const posts = collectPosts(BLOG_DIR, '/blog');
// 英語版トップ（/blog/en/）用。翻訳済みの記事だけを載せる
const postsEn = collectPosts(BLOG_DIR_EN, '/blog/en');

mkdirSync(dirname(OUT_FILE), { recursive: true });
writeFileSync(OUT_FILE, JSON.stringify({ posts, postsEn }, null, 2));
console.log(`[generate-posts-data] Wrote ${posts.length} post(s) (ja), ${postsEn.length} post(s) (en).`);
