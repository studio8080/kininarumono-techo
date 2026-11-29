const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'public/js/original-goods.js'), 'utf8');

function fixture(options = {}) {
  const calls = [], listeners = [];
  const context = {
    window: { gtag: (...args) => { if (options.throwGtag) throw Error('blocked'); calls.push(args); } },
    navigator: { doNotTrack: options.dnt, globalPrivacyControl: options.gpc },
    location: { hostname: options.host || 'kininarumono.jp', pathname: '/original-goods', href: 'https://kininarumono.jp/original-goods?private=secret#fragment' },
    localStorage: { getItem() { if (options.throwStorage) throw Error('blocked'); return options.optOut; } },
    document: { addEventListener: (_, fn) => listeners.push(fn), querySelectorAll: () => [], querySelector: () => null },
    URL,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  function click(overrides = {}) {
    const attributes = { 'data-rb-design': 'pho', 'data-rb-product': 'tshirt', 'data-rb-name': 'フォー', ...overrides };
    const link = { href: options.href || 'https://www.redbubble.com/i/t-shirt/Pho/185951640/z5wf', hasAttribute: key => key in attributes, getAttribute: key => attributes[key] ?? null };
    const event = { defaultPrevented: false, target: { closest: () => link } };
    for (const fn of listeners) fn(event);
    assert.equal(event.defaultPrevented, false);
  }
  return { calls, click, context, listeners };
}

test('own-product clicks contain public product fields and a query-free page URL', () => {
  const f = fixture(); f.click();
  assert.equal(f.calls.length, 1);
  const [type, name, params] = f.calls[0];
  assert.equal(type, 'event'); assert.equal(name, 'redbubble_click');
  assert.equal(params.page_location, 'https://kininarumono.jp/original-goods');
  assert.equal(params.page_referrer, ''); assert.equal(params.item_category, 'original_tshirt');
  assert.ok(!JSON.stringify(params).includes('secret'));
  assert.ok(!('link_url' in params));
});

test('DNT, GPC, opt-out and unavailable storage prevent measurement', () => {
  for (const options of [{ dnt: '1' }, { gpc: true }, { optOut: '1' }, { throwStorage: true }]) {
    const f = fixture(options); f.click(); assert.equal(f.calls.length, 0);
  }
});

test('local previews and invalid destinations never send events', () => {
  for (const options of [{ host: '127.0.0.1' }, { href: 'https://www.redbubble.com.evil.example/i/t-shirt/foo' }, { href: 'https://www.redbubble.com/account' }]) {
    const f = fixture(options); f.click(); assert.equal(f.calls.length, 0);
  }
});

test('measurement failures leave navigation available and repeated scripts do not double count', () => {
  const broken = fixture({ throwGtag: true }); assert.doesNotThrow(() => broken.click());
  const f = fixture(); vm.runInContext(source, f.context); f.click();
  assert.equal(f.listeners.length, 1); assert.equal(f.calls.length, 1);
});

test('home entry is distinguishable from a product destination', () => {
  const f = fixture(); f.click({ 'data-goods-open': '' });
  assert.equal(f.calls[0][1], 'original_goods_open');
  assert.equal(f.calls[0][2].placement, 'home');
});

test('every catalog work has a readable image and only its enabled product links', () => {
  const { products } = JSON.parse(fs.readFileSync(path.join(root, 'data/original-goods.json')));
  const page = fs.readFileSync(path.join(root, 'public/original-goods.html'), 'utf8');
  assert.equal(products.length, 12);
  assert.equal(new Set(products.map(p => p.id)).size, 12);
  assert.equal((page.match(/data-rb-product=/g) || []).length, 21);
  assert.deepEqual(products.filter(p => p.group === 'art').map(p => p.id), [
    'oden-still-life', 'tea-study', 'pho-herb-study'
  ]);
  for (const p of products) {
    assert.ok(fs.existsSync(path.join(root, 'public', p.image)));
    const kinds = p.group === 'art' ? ['tshirt'] : ['tshirt', 'sticker'];
    assert.deepEqual(Object.keys(p.links), kinds);
    const card = page.split('id="' + p.id + '"')[1].split('</article>')[0];
    assert.deepEqual([...card.matchAll(/data-rb-product="([^"]*)"/g)].map(match => match[1]), kinds);
    for (const [kind, destination] of Object.entries(p.links)) {
      const u = new URL(destination);
      assert.equal(u.origin, 'https://www.redbubble.com');
      assert.ok(u.pathname.startsWith(kind === 'tshirt' ? '/i/t-shirt/' : '/i/sticker/'));
      assert.ok(u.pathname.includes('/' + p.workId + '/'));
      assert.ok(card.includes('href="' + destination + '"'));
    }
  }
  assert.ok(page.indexOf('自社制作・販売商品') < page.indexOf('data-rb-product='));
  assert.ok(!page.includes('"price"'));
});

test('the Thai Milk Tea deep link and bilingual purchase buttons use the catalog product', () => {
  const home = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const page = fs.readFileSync(path.join(root, 'public/original-goods.html'), 'utf8');
  assert.match(home, /href="\/original-goods#thai-milk-tea" data-goods-open>[^<]+<span lang="en">Shop Thai Milk Tea<\/span>/);
  const cards = page.split('id="thai-milk-tea"');
  assert.equal(cards.length, 2);
  const card = cards[1].split('</article>')[0];
  for (const [kind, english] of [['tshirt', 'Shop T-shirt'], ['sticker', 'Shop sticker']]) {
    const link = card.split('data-rb-product="' + kind + '"')[1].split('</a>')[0];
    assert.ok(link.includes('<span lang="en">' + english));
    const f = fixture({ href: 'https://www.redbubble.com/i/' + (kind === 'tshirt' ? 't-shirt' : 'sticker') + '/Thai-Milk-Tea/186167995' });
    f.click({ 'data-rb-design': 'thai-milk-tea', 'data-rb-product': kind });
    assert.equal(f.calls[0][1], 'redbubble_click');
    assert.equal(f.calls[0][2].item_id, 'thai-milk-tea');
    assert.equal(f.calls[0][2].item_category, 'original_' + kind);
  }
});
