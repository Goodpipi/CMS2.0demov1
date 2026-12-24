import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const { outlineFromProposal, regenerateWithPageSources } = await vite.ssrLoadModule('/src/lib/briefDeck.ts');
  const product = { name: '优思明', en: 'Yasmin', category: '口服避孕', hint: '屈螺酮炔雌醇片' };
  const brief = { audience: '医学团队', scenario: '科室会', goal: '交代议题', keyMessage: '讨论证据范围，参照受众沟通方法。',
    length: '8页', notes: '', narrative: '' };
  const item = (id, title, extras = {}) => ({
    id, title, cat: '参考文献', meta: '本地', cms: false, def: false, referenced: true, addedAt: 1, ...extras,
  });
  const diagram = item(1, '会议示意图', { cat: '参考知识', contentUrl: '/diagram.svg', contentType: 'image' });
  const paper = item(2, '受众沟通方法', { meta: '培训期刊，2026' });
  const figure = item(3, '文献附图', { contentUrl: '/figure.png', contentType: 'image' });
  const excluded = [
    { ...diagram, id: 4, cat: '暂无分类', contentUrl: '/unfiled.svg' },
    { ...figure, id: 5, cms: true, validUntil: '2001-01-01', contentUrl: '/expired.png' },
    { ...diagram, id: 6, referenced: false, contentUrl: '/removed.svg' },
    { ...diagram, id: 7, cat: '视觉参考', def: true, title: '其他产品', contentUrl: '/wrong-project.svg' },
    item(8, '肾病指南', { def: true }),
    { ...diagram, id: 9, contentUrl: undefined },
  ];
  const make = (items, length = '8页') => outlineFromProposal({ ...brief, length }, product, '', items);
  const pages = (deck) => deck.chapters.flatMap((chapter) => chapter.pages);
  const core = (deck) => pages(deck).find((page) => page.title === '优思明的核心信息');
  const otherPaper = item(10, '第二篇待核对的文献');
  const deck = make([diagram, paper, figure, otherPaper, ...excluded]);
  assert.deepEqual(core(deck).references, ['培训期刊，2026. 受众沟通方法', '本地. 文献附图']);
  assert.deepEqual(core(deck).referencedImages.map(({ url, cites }) => [url, cites]), [
    ['/diagram.svg', undefined], ['/figure.png', [2]],
  ]);
  assert.equal(core(deck).bulletEvidence[0].level, 'none');
  assert.deepEqual(core(deck).bulletCites[0], [1]);
  assert.equal(pages(deck).find((page) => page.title === '从结论回到原文').references.length, 3);
  assert.deepEqual(core(make(excluded)).references, []);
  assert.deepEqual(core(make(excluded)).bulletCites[0], []);
  assert.match(core(make(excluded)).bulletEvidence[0].summary, /尚未关联/);
  assert.equal(core(make(excluded)).referencedImages, undefined);
  for (const count of [1, 2, 3, 4]) {
    const short = pages(make([diagram, paper], count + '页'));
    assert.equal(short.length, count);
    assert.ok(short.some((page) => page.referencedImages?.length && page.references?.length));
  }

  const previous = structuredClone(deck);
  const edited = core(previous);
  edited.references.unshift('人工来源');
  edited.referencedImages[1] = { ...edited.referencedImages[1], caption: '人工图注', cites: [1, 3] };
  edited.bulletCites = [[3, 1]];
  edited.bulletQuotes = [['文献原文', '人工引文']];
  const cover = pages(previous)[0];
  cover.references = ['封面来源'];
  cover.referencedImages = [{ url: '/manual.svg', caption: '封面图', cites: [1] }];
  previous.chapters.find((chapter) => chapter.kind === 'section').pages.reverse();
  const revised = regenerateWithPageSources(previous, make([paper, figure]));
  assert.deepEqual(pages(revised)[0].referencedImages, cover.referencedImages);
  assert.deepEqual(core(revised).references, edited.references);
  assert.deepEqual(core(revised).referencedImages.map(({ url, caption, cites }) => [url, caption, cites]),
    [['/figure.png', '人工图注', [1, 3]]]);
  assert.deepEqual(core(revised).bulletQuotes[0], ['文献原文', '人工引文']);
  assert.deepEqual(core(revised).bulletCites[0], [3, 1]);
  edited.references = [];
  edited.referencedImages = [];
  const added = item(12, '讨论证据范围');
  const cleared = core(regenerateWithPageSources(previous, make([diagram, paper, figure, added])));
  assert.deepEqual(cleared.references, ['本地. 讨论证据范围']);
  assert.deepEqual(cleared.referencedImages, []);
  assert.deepEqual(cleared.bulletCites[0], []);

  const legacy = make([]);
  delete core(legacy).suggestedSources;
  core(legacy).references = ['优思明 · 核心信息所需参考文献（待补充）'];
  core(legacy).bulletCites = [[1]];
  const upgraded = core(regenerateWithPageSources(legacy, make([diagram, paper])));
  assert.deepEqual(upgraded.references, ['培训期刊，2026. 受众沟通方法']);
  assert.deepEqual(upgraded.bulletCites[0], [1]);
  assert.equal(upgraded.referencedImages[0].url, '/diagram.svg');

  const unstable = structuredClone(previous);
  for (const page of pages(unstable)) page.id = 'api-' + page.id;
  assert.deepEqual(pages(regenerateWithPageSources(previous, unstable))[0].referencedImages, cover.referencedImages);
  pages(unstable)[0].title = '另一页';
  assert.equal(regenerateWithPageSources(previous, unstable), previous);
  console.log('通过：提案来源、短稿、编号和图注、明确清空、旧稿升级及不明确的页面匹配');
} finally {
  await vite.close();
}
