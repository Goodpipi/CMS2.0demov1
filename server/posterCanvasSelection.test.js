import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('poster canvas selections and groups', async t => {
  const server = await createServer({
    configFile: false, envFile: false, logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  t.after(() => server.close());
  const { emptyImageStudio, normalizeImageStudio } = await server.ssrLoadModule('/src/lib/imageStudioMocks.ts');
  const { cleanCanvasGroups, expandCanvasGroups, groupCanvasSelection, marqueeBounds,
    marqueeSelection, posterBounds, toggleCanvasSelection } = await server.ssrLoadModule('/src/lib/posterCanvasSelection.ts');
  const card = (id, x, y, extra) => ({
    id, title: id, imageUrl: 'example.png', x, y, displayWidth: 50, displayHeight: 80, status: 'ready', ...extra,
  });
  const products = [
    card('a', -20, 0), card('b', 40, 0), card('c', 120, 0), card('d', 120, 120),
    card('hidden', 0, 10, { onCanvas: false }), card('busy', 0, 10, { status: 'generating' }),
    card('failed', 0, 10, { status: 'failed' }),
  ];
  const first = groupCanvasSelection({ ...emptyImageStudio(), products, selectedIds: ['b', 'a'] }, 'g1');

  await t.test('reverse marquee selects intersecting usable cards in canvas coordinates', () => {
    const rect = marqueeBounds({ x: 120, y: 70 }, { x: -1, y: -1 });
    assert.deepEqual(marqueeSelection(rect, products, []), ['a', 'b']);
    assert.deepEqual(marqueeSelection(rect, products, [], ['c','a']), ['c','a','b']);
    assert.deepEqual(posterBounds(products.slice(0, 2)), { left: -20, top: 0, right: 90, bottom: 80 });
  });

  await t.test('selecting a member picks the whole group and preserves reference order', () => {
    assert.deepEqual(first.canvasGroups, [{ id: 'g1', name: '组合1', memberIds: ['b','a'] }]);
    const rect = marqueeBounds({ x: -8, y: 2 }, { x: 1, y: 12 });
    assert.deepEqual(marqueeSelection(rect, products, first.canvasGroups), ['b','a']);
    assert.deepEqual(expandCanvasGroups(['c','a','b'], first.canvasGroups), ['c','b','a']);
    assert.deepEqual(toggleCanvasSelection(['b','a','c'], ['b','a']), ['c']);
    assert.deepEqual(toggleCanvasSelection(['d'], ['b','a']), ['d','b','a']);
  });

  await t.test('restoring, renaming, regrouping and removing never orphan a group', () => {
    const renamed = { ...first, canvasGroups: [{ ...first.canvasGroups[0], name: '自定义' }] };
    const second = groupCanvasSelection({ ...renamed, selectedIds: ['c','d'] }, 'g2');
    const restored = normalizeImageStudio(JSON.parse(JSON.stringify(second)));
    assert.deepEqual(restored.canvasGroups.map(g => g.name), ['自定义', '组合2']);
    const merged = groupCanvasSelection({ ...restored, selectedIds: ['a','c'] }, 'g3');
    assert.deepEqual(merged.canvasGroups, [{ id: 'g3', name: '组合3', memberIds: ['b','a','c','d'] }]);
    const afterRemove = cleanCanvasGroups(restored.canvasGroups, products.filter(p => p.id !== 'a'));
    assert.deepEqual(afterRemove, [restored.canvasGroups[1]]);
    assert.deepEqual(normalizeImageStudio({ products }).canvasGroups, []);
  });
});
