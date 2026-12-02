#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, ORIGIN, head, header, footer, cacheVersion, writeIfChanged } from './lib/site.mjs';

const data = JSON.parse(fs.readFileSync(path.join(repoRoot, 'data/original-goods.json'), 'utf8'));
const products = data.products;
const featured = products.filter((product) => product.group === 'art');
const creamSoda = products.find((product) => product.id === 'cream-soda');
const thaiMilkTea = products.find((product) => product.id === 'thai-milk-tea');
const productTypes = {
  tshirt: { path: '/i/t-shirt/', label: 'Tシャツを見る', english: 'Shop T-shirt' },
  sticker: { path: '/i/sticker/', label: 'ステッカーを見る', english: 'Shop sticker' }
};
const esc = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const url = ORIGIN + '/original-goods';
const title = '食べもののTシャツとステッカー｜オリジナルグッズ｜気になるモノ手帖';
const desc = 'おでんの静物画、湯のみと茶葉、フォーと香草のアートTシャツ。クリームソーダや小籠包のデザインも、ここ企画のオリジナルグッズから選べます。';
const assets = '<link rel="stylesheet" href="/css/original-goods.css?v=20261202"><script src="/js/original-goods.js?v=20261202" defer></script>';
const image = (p, eager = false) => '<img src="' + esc(p.image) + '" alt="' + esc(p.name + 'のデザイン原画') + '" width="' + p.width + '" height="' + p.height + '" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="async">';
function button(p, kind, { label, english }) {
  const link = '<a href="' + esc(p.links[kind]) + '" target="_blank" rel="noopener" data-rb-design="' + esc(p.id) + '" data-rb-name="' + esc(p.name) + '" data-rb-product="' + kind + '"';
  return link + ' class="goods-card__action--bilingual"><span class="sr-only">' + esc(p.name) + 'の</span><span>' + esc(label) + '</span><span lang="en">' + esc(english) + ' <span aria-hidden="true">↗</span></span><span class="sr-only">（Redbubble・新しいタブ）</span></a>';
}
function actions(product) {
  return Object.entries(productTypes)
    .filter(([type]) => product.links[type])
    .map(([type, labels]) => button(product, type, labels))
    .join('');
}
const card = (p) => '<article class="goods-card" id="' + esc(p.id) + '" data-goods-group="' + esc(p.group) + '"><div class="goods-card__media">' + image(p) + '</div><div class="goods-card__body"><h2>' + esc(p.name) + '</h2><p class="goods-card__english" lang="en">' + esc(p.englishName) + '</p><p class="goods-card__desc">' + esc(p.description) + '</p><p class="goods-english" lang="en">' + esc(p.englishDescription) + '</p><p class="goods-card__placement">Tシャツ：' + esc(p.placement) + '</p><div class="goods-card__actions">' + actions(p) + '</div></div></article>';
for (const p of products) {
  if (!fs.existsSync(path.join(repoRoot, 'public', p.image))) throw new Error('Image missing: ' + p.image);
  if (!p.links.tshirt) throw new Error('T-shirt destination missing: ' + p.id);
  for (const [kind, destination] of Object.entries(p.links)) {
    const u = new URL(destination);
    if (u.origin !== 'https://www.redbubble.com' || !productTypes[kind] ||
        !u.pathname.startsWith(productTypes[kind].path) || !u.pathname.includes('/' + p.workId + '/')) {
      throw new Error('Unverified product destination: ' + p.id + ' ' + kind);
    }
  }
}
const ld = {
  '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': url, url, name: title, description: desc, inLanguage: ['ja', 'en'], isPartOf: { '@id': ORIGIN + '/#website' } },
    { '@type': 'ItemList', numberOfItems: products.length, itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: url + '#' + p.id })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '気になるモノ手帖', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'オリジナルグッズ', item: url }] }
  ]
};
const vparam = cacheVersion();
const pageHead = head({ title, desc, url, vparam, ld, ogImage: ORIGIN + '/images/original-goods-og-20261124.jpg', ogImageAlt: '食べもの・飲みものを描いたここ企画のオリジナルデザイン' }).replace('</head>', assets + '</head>');
const html = [
  '<!DOCTYPE html><html lang="ja" class="goods-document">', pageHead, '<body>', header,
  '<main class="goods-page"><p class="goods-crumb"><a href="/">気になるモノ手帖</a> / オリジナルグッズ</p>',
  '<section class="goods-hero"><div><p class="goods-eyebrow">KOKOKIKAKU / ORIGINAL GOODS</p><h1>食卓を描いた<br>アートTシャツ。</h1><p class="goods-hero__lead">おでんの静物画、湯のみと茶葉、フォーと香草。版画や線画の風合いをいかした3柄に、喫茶店や屋台を描いたTシャツとステッカーも。</p><p class="goods-english" lang="en">Oden, tea and phở art tees, plus food-inspired T-shirts and stickers.</p></div><div class="goods-hero__art">' + image(featured[0], true) + image(creamSoda, true) + '</div></section>',
  '<div class="goods-disclosure"><strong>自社制作・販売商品のご紹介</strong>ここ企画が生成AIを活用して制作したオリジナルデザインです。購入先はRedbubbleです。掲載画像はデザイン原画で、商品上の配置・色・仕様は各商品ページで確認できます。</div>',
  '<div class="goods-filters" role="group" aria-label="デザインを絞り込む"><button type="button" data-goods-filter="all" aria-pressed="true">すべて</button><button type="button" data-goods-filter="sticker" aria-pressed="false">ステッカーあり <span lang="en">Stickers</span></button><button type="button" data-goods-filter="art" aria-pressed="false">アートTシャツ</button><button type="button" data-goods-filter="japan" aria-pressed="false">喫茶と食卓</button><button type="button" data-goods-filter="asia" aria-pressed="false">アジアのひと皿</button></div>',
  '<p class="goods-count" data-goods-count role="status" aria-live="polite">' + products.length + '作品を表示</p><div class="goods-grid">',
  products.map(card).join('\n'), '</div>',
  '<p class="goods-purchase-note">各ボタンはRedbubbleの商品ページを新しいタブで開きます。価格・在庫・サイズ・送料・配送予定は、移動先でご確認ください。</p>',
  '<section class="goods-guide"><h2>気になるデザインから、商品を選ぶ。</h2><ol><li>好きな絵柄の「Tシャツを見る」「ステッカーを見る」を選びます。</li><li>Redbubbleでサイズ・色・仕上げ・価格と配送条件を確認します。</li><li>購入する場合は、Redbubbleの案内に沿ってお手続きください。</li></ol><p class="goods-english" lang="en">Choose a design, open its T-shirt or sticker page, then check the options and delivery details on Redbubble.</p><p><a href="https://www.redbubble.com/people/KokoKikaku/shop" target="_blank" rel="noopener">KokoKikakuのショップ全体を見る ↗</a></p></section></main>',
  footer(vparam), '</body></html>\n'
].join('\n');
writeIfChanged(path.join(repoRoot, 'public/original-goods.html'), html);
const teaser = [
  '<!-- ORIGINAL GOODS START -->',
  '<section class="goods-teaser" aria-label="ここ企画のオリジナルグッズ"><div><span class="goods-teaser__label">自社商品 / KOKOKIKAKU ORIGINALS</span><h2>食卓を描いた<br>アートTシャツ。</h2><p>おでんの静物画、湯のみと茶葉、フォーと香草。3柄のアートTシャツを追加しました。</p><a class="goods-teaser__link" href="/original-goods" data-goods-open>オリジナルグッズを見る →</a><a class="goods-teaser__direct-link" href="/original-goods#' + esc(thaiMilkTea.id) + '" data-goods-open>' + esc(thaiMilkTea.name) + 'を見る <span lang="en">Shop Thai Milk Tea</span> <span aria-hidden="true">→</span></a></div><div class="goods-teaser__art">' + featured.map(p => image(p)).join('') + '</div></section>',
  '<!-- ORIGINAL GOODS END -->'
].join('\n');
const indexPath = path.join(repoRoot, 'public/index.html');
let index = fs.readFileSync(indexPath, 'utf8');
if (index.includes('<!-- ORIGINAL GOODS START -->')) index = index.replace(/<!-- ORIGINAL GOODS START -->[\s\S]*?<!-- ORIGINAL GOODS END -->/, teaser);
else index = index.replace('<!-- ============ MOOD / DISCOVER ============ -->', teaser + '\n\n<!-- ============ MOOD / DISCOVER ============ -->');
const catalogAssets = /<link rel="stylesheet" href="\/css\/original-goods\.css\?v=\d+"><script src="\/js\/original-goods\.js\?v=\d+" defer><\/script>/;
index = catalogAssets.test(index) ? index.replace(catalogAssets, assets) : index.replace('</head>', assets + '</head>');
writeIfChanged(indexPath, index);
const sitemapPath = path.join(repoRoot, 'public/sitemap.xml');
let sitemap = fs.readFileSync(sitemapPath, 'utf8');
if (!sitemap.includes('<loc>' + url + '</loc>')) sitemap = sitemap.replace('</urlset>', '  <url><loc>' + url + '</loc><lastmod>' + data.updatedOn + '</lastmod><priority>0.8</priority></url>\n</urlset>');
sitemap = sitemap.replace(/(<loc>https:\/\/kininarumono\.jp\/original-goods<\/loc>\s*<lastmod>)[^<]+/, (_, start) => start + data.updatedOn);
sitemap = sitemap.replace(/(<loc>https:\/\/kininarumono\.jp\/<\/loc>\s*<lastmod>)([^<]+)/, (_, start, previous) => start + (previous > data.updatedOn ? previous : data.updatedOn));
writeIfChanged(sitemapPath, sitemap);
if (process.argv.includes('--og-preview')) {
  const og = '<!doctype html><html lang="ja"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fbf7ef;color:#17130e;padding:48px;font-family:Arial,"Yu Gothic",sans-serif}h1{font-size:55px;margin:18px 0 22px;line-height:1.4}p{font-size:23px;margin:0}.art{display:flex;gap:28px;position:absolute;right:45px;top:235px;left:45px;height:330px}.art img{width:calc((100% - 56px)/3);height:100%;object-fit:contain}small{font-size:18px;letter-spacing:2px}</style><small>気になるモノ手帖 × KOKOKIKAKU ORIGINALS</small><h1>好きな一皿を、毎日のそばに。</h1><p>食べもののTシャツとステッカー</p><div class="art">' + ['cream-soda', 'purin', 'tteokbokki'].map(id => image(products.find(p => p.id === id), true)).join('') + '</div></html>';
  writeIfChanged(path.join(repoRoot, 'public/__original-goods-og.html'), og);
}
const linkCount = products.reduce((total, product) => total + Object.keys(product.links).length, 0);
console.log('Original goods: ' + products.length + ' designs / ' + linkCount + ' verified purchase links');
