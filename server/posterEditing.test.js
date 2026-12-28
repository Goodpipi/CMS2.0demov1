import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';

test('poster tools, export and personal favorites', async t => {
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    esbuild: { jsx: 'automatic' },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => server.close());
  const load = path => server.ssrLoadModule('/src/' + path);
  const { removeOuterBackground } = await load('lib/posterMatte.ts');
  const { hasPosterAlpha, posterFilename } = await load('lib/posterBitmap.ts');
  const { zipStore } = await load('app/components/longImageUtils.ts');
  const { readZip } = await load('lib/zipRead.ts');
  const { posterFavoriteBrand } = await load('lib/personalFavoriteStore.ts');
  const { layersForFrame } = await load('lib/posterLayers.ts');
  await t.test('the border becomes transparent and an enclosed white label is preserved', () => {
    const data = new Uint8ClampedArray(32 * 32 * 4).fill(255);
    for (let x = 6; x < 26; x++) for (let y = 6; y < 26; y++) {
      if (x >= 12 && x <= 19 && y >= 12 && y <= 19) continue;
      data.set([10, 20, 80, 255], (y * 32 + x) * 4);
    }
    assert.equal(hasPosterAlpha(data), false);
    assert.equal(removeOuterBackground(data, 32, 32), 624);
    assert.equal(data[3], 0);
    assert.equal(data[(15 * 32 + 15) * 4 + 3], 255);
    assert.equal(hasPosterAlpha(data), true);
    assert.throws(() => removeOuterBackground(data, 32, 32), /透明/);
  });
  await t.test('a smooth shadow must not carry the background mask into an orange subject', () => {
    const size = 96;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const depth = Math.min(x, y, size - x - 1, size - y - 1);
      const t = Math.min(1, Math.max(0, (depth - 5) / 32));
      data.set([255, 255 - 108 * t, 255 - 255 * t, 255], (y * size + x) * 4);
    }
    removeOuterBackground(data, size, size);
    assert.equal(data[3], 0);
    assert.equal(data[(48 * size + 48) * 4 + 3], 255);
  });
  await t.test('reject an empty matte instead of silently erasing the whole image', () => {
    const flat = new Uint8ClampedArray(400).fill(255);
    assert.throws(() => removeOuterBackground(flat, 10, 10));
    assert.ok(flat.every(n => n === 255));
  });
  await t.test('mixed PNG and JPG exports use distinct UTF-8 ZIP names', async () => {
    const used = new Set();
    const names = [true, true, false].map(alpha => posterFilename('可申达/海报.jpg', alpha, used));
    assert.deepEqual(names, ['可申达-海报.png', '可申达-海报 (2).png', '可申达-海报.jpg']);
    const zip = zipStore(names.map((name, i) => ({ name, data: new Uint8Array([i]) })), 'application/zip');
    const buffer = await zip.arrayBuffer();
    assert.equal(new DataView(buffer).getUint16(6, true), 0x800);
    assert.deepEqual((await readZip(buffer)).map(entry => entry.name), names);
  });
  await t.test('selection order and image content are untouched when adapting layers across formats', () => {
    const frame = {width: 1000, height: 1000};
    const layer = {id: 'text', kind:'text', text:'春日', x:400, y:450, width:200, height:100, size:60};
    const result = layersForFrame([{ frame, layer }], {width: 1600, height: 900});
    assert.equal(result[0].x + result[0].width / 2, 800);
    assert.equal(result[0].y + result[0].height / 2, 450);
    assert.equal(layer.x, 400);
  });
  await t.test('a task product wins over the unrelated collection brand', () => {
    assert.equal(posterFavoriteBrand({id:'kerendia', name:'非奈利酮'}, '爱格希'), '可申达');
    assert.equal(posterFavoriteBrand({id:'other', name:'其他'}, '优迈'), '优迈');
  });
  const { PersonalFavorites } = await load('app/components/PersonalFavorites.tsx');
  await t.test('the favorites page shows image previews, deck covers and the task brand', () => {
    const props = { brand: '爱格希', selectedIds: [], search: '', items: [
      { id: 1, title: '图一', fileName: '图一.png', posterProductId: 'p', brand: '可申达',
        addedAt: 1000, contentUrl: '/test.png' },
      { id: 2, title: '活动', fileName: '活动.pptx', addedAt: 2000, thumbnailUrl: '/cover.jpg' },
    ] };
    const html = render(h(PersonalFavorites, props));
    for (const value of ['按品牌筛选','按来源筛选','收藏类型','/cover.jpg','/test.png','可申达','海报收藏'])
      assert.ok(html.includes(value), value);
    assert.ok(!render(h(PersonalFavorites, {...props, search:'活动'})).includes('/test.png'));
  });
});
