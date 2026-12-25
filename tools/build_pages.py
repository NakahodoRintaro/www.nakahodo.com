#!/usr/bin/env python3
"""index.html(日本語版・手で編集する元)から、記事一覧・英語版・サイトマップを作る。
index.html を直したら  python3 tools/build_pages.py  を実行する。ブログ更新時はGitHub Actionsが自動で実行する。
英語の文章は tools/en.json にある。"""
import json, re, html, subprocess, datetime, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://nakahodo.com'
EN = json.loads((ROOT / 'tools/en.json').read_text())
esc = html.escape

def posts(key, more):
    data = json.loads((ROOT / 'blog-src/static/posts-data.json').read_text())
    out = []
    for p in data[key][:5]:
        d = p['description'] if len(p['description']) <= more else p['description'][:more].rstrip() + '…'
        out.append(f'''      <div class="entry">
        <span class="entry-year">{p['date'].replace('-', '.')}</span>
        <div>
          <div class="entry-title"><a href="{p['permalink']}" style="color:inherit">{esc(p['title'])}</a></div>
          <div class="entry-sub">{esc(d)}</div>
        </div>
        <div class="entry-tag">Blog</div>
      </div>''')
    return '\n'.join(out)

def fill(s, inner):
    return re.sub(r'(<!-- blog:start -->).*?(<!-- blog:end -->)', lambda m: m[1] + '\n' + inner + '\n' + m[2], s, flags=re.S)

def write(path, text):
    path.parent.mkdir(exist_ok=True)
    if not path.exists() or path.read_text() != text: path.write_text(text); print('更新', path.relative_to(ROOT))

src = fill((ROOT / 'index.html').read_text(), posts('posts', 90))
write(ROOT / 'index.html', src)

# ---- 英語版 ----
T = 'Rintaro Nakahodo | FDE for AI and NLP, researcher and game creator'
D = 'Official site of Rintaro Nakahodo (仲程 凜太朗): an FDE bringing generative AI to business at Fujitsu, NLP researcher and game creator. Career, awards, publications, works and tech blog.'
ja_t = re.search(r'<title>(.*?)</title>', src)[1]; ja_d = re.search(r'name="description" content="([^"]*)"', src)[1]
s = src.replace(ja_t, T).replace(ja_d, D).replace('<html lang="ja">', '<html lang="en">')
s = s.replace('rel="canonical" href="https://nakahodo.com/"', 'rel="canonical" href="https://nakahodo.com/en/"').replace('og:url" content="https://nakahodo.com/"', 'og:url" content="https://nakahodo.com/en/"')
s = s.replace('og:locale" content="ja_JP"', 'og:locale" content="en_US"').replace('og:locale:alternate" content="en_US"', 'og:locale:alternate" content="ja_JP"')
s = s.replace('"@id": "https://nakahodo.com/#webpage",\n   "url": "https://nakahodo.com/"', '"@id": "https://nakahodo.com/en/#webpage",\n   "url": "https://nakahodo.com/en/"').replace('"inLanguage": "ja"', '"inLanguage": "en"')
s = s.replace('手で編集する元', '').replace('<!-- 日本語版は /、英語版は /en/。英語版は tools/build_pages.py がこのファイルから作る -->', '<!-- 自動生成。直すときは index.html か tools/en.json を編集して tools/build_pages.py を実行 -->')
for k, v in EN.items():
    m = re.search(r'(<(\w+)[^>]*data-i18n="' + k + r'"[^>]*>)(.*?)(</\2>)', s, re.S); s = s[:m.start(3)] + v + s[m.end(3):]
s = s.replace('href="/en/" hreflang="en" lang="en" aria-label="English version"', 'href="/" hreflang="ja" lang="ja" aria-label="日本語版"')
s = re.sub(r'(<a class="lang-toggle"[^>]*>)EN</a>', r'\1JP</a>', s)
s = s.replace('href="/blog/"', 'href="/blog/en/"')
ALT = {'小説の展開を波形で比べる検索システム「Story Signature」の画面': 'Story Signature, a search system that compares story arcs as waveforms', '顔の特徴から帽子を提案するWebアプリ「Recommend Hat」': 'Recommend Hat, a web app that suggests hats from facial features', '蚊を退治するUnity製VRゲーム「Mosquito Interaction」': 'Mosquito Interaction, a Unity VR game about swatting mosquitoes', 'AIメディアAINOWに掲載された仲程 凜太朗のインタビュー': 'Interview with Rintaro Nakahodo in the AI media AINOW', 'Fratinoの第一作「萩原雪歩の穴掘り大作戦」のゲーム画面': "Screenshot of the first game by the circle Fratino"}
for a, b in ALT.items(): s = s.replace(a, b)
write(ROOT / 'en/index.html', fill(s, posts('postsEn', 170)))

# ---- サイトマップ ----
def day(*files):
    try:
        if subprocess.run(['git', 'status', '--porcelain', '--', *files], cwd=ROOT, capture_output=True, text=True).stdout.strip(): return datetime.date.today().isoformat()
        return subprocess.run(['git', 'log', '-1', '--format=%cs', '--', *files], cwd=ROOT, capture_output=True, text=True).stdout.strip() or datetime.date.today().isoformat()
    except OSError: return datetime.date.today().isoformat()
alt = ''.join(f'\n    <xhtml:link rel="alternate" hreflang="{l}" href="{SITE}{u}"/>' for l, u in (('ja', '/'), ('en', '/en/'), ('x-default', '/')))
write(ROOT / 'sitemap-pages.xml', f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
  <url>
    <loc>{SITE}/</loc>
    <lastmod>{day('index.html')}</lastmod>{alt}
    <image:image><image:loc>{SITE}/img/og-home.jpg</image:loc></image:image>
  </url>
  <url>
    <loc>{SITE}/en/</loc>
    <lastmod>{day('index.html', 'tools/en.json')}</lastmod>{alt}
  </url>
  <url>
    <loc>{SITE}/cm/</loc>
    <lastmod>{day('cm/index.html', 'cm/cm.mp4')}</lastmod>
    <video:video>
      <video:thumbnail_loc>{SITE}/cm/og.jpg</video:thumbnail_loc>
      <video:title>Make future astronomy. — 仲程 凜太朗 ブランドムービー</video:title>
      <video:description>仲程 凜太朗（Rintaro Nakahodo）の55秒のブランドムービー。星から粒子へ、コードへ。そして、体を持った知能へ。</video:description>
      <video:content_loc>{SITE}/cm/cm.mp4</video:content_loc>
      <video:duration>55</video:duration>
      <video:publication_date>2026-12-24T02:10:00+09:00</video:publication_date>
    </video:video>
  </url>
</urlset>
''')
