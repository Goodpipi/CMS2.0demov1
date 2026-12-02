import type { ContentBrief, PptOutline, PptOutlinePage } from '@/types/content';
import type { LibraryItem } from '@/types/library';
import { formatOutlineCitation, taskLiteratureItems } from './literatureCite';
import { filterMaterialsByGroup, isMaterialUsable, materialFormatLabel } from './libraryUtils';
import type { TaskProduct } from './products';

const draftRisk = '适用于所有患者';

export function proposalReferenceMaterials(library: LibraryItem[]) {
  const usable = library.filter(isMaterialUsable);
  return [...filterMaterialsByGroup(usable, 'knowledge'), ...filterMaterialsByGroup(usable, 'literature')];
}

function reconcileSources<T, K>(
  saved: T[] | undefined, suggested: T[], lastSuggestion: K[] | undefined, key: (source: T) => K
): T[] {
  if (!saved) return suggested;
  // 已存的旧脚本没有推荐记录，保留人工整理过的顺序和明确清空的列表。
  if (!lastSuggestion) return saved;
  const before = new Set(lastSuggestion);
  const current = new Set(suggested.map(key));
  const retained = saved.filter((source) => !before.has(key(source)) || current.has(key(source)));
  const existing = new Set(retained.map(key));
  return [...retained, ...suggested.filter((source) => !before.has(key(source)) && !existing.has(key(source)))];
}

function preservePageSources(saved: PptOutlinePage, fresh: PptOutlinePage): PptOutlinePage {
  const oldRefs = saved.references || [];
  const newRefs = fresh.references || [];
  const oldPending = oldRefs.length > 0 && oldRefs.every((ref) => ref.endsWith('（待补充）'));
  const references = reconcileSources(saved.references, newRefs,
    saved.suggestedSources?.references ?? (oldPending ? oldRefs : undefined), (ref) => ref);
  const remap = (number: number, from: string[]) => {
    const ref = from[number - 1];
    if (!ref) return 0;
    return references[number - 1] === ref ? number : references.indexOf(ref) + 1;
  };
  const rows = fresh.bullets.map((bullet, index) => {
    const firstMatch = saved.bullets.indexOf(bullet);
    const oldIndex = saved.bullets[index] === bullet ? index
      : firstMatch === saved.bullets.lastIndexOf(bullet) ? firstMatch : -1;
    const upgradePending = oldPending && !references.includes(oldRefs[0]) && !!saved.bulletCites?.[oldIndex]?.length;
    const useSaved = oldIndex >= 0 && saved.bulletCites?.[oldIndex] !== undefined && !upgradePending;
    const page = useSaved ? saved : fresh;
    const row = useSaved ? oldIndex : index;
    const sourceNumbers = page.bulletCites?.[row] || [];
    const citations = sourceNumbers.map((number, i) =>
      ({ number: remap(number, page.references || []), quote: page.bulletQuotes?.[row]?.[i] || '' })
    ).filter((citation) => citation.number > 0);
    const evidence = citations.length < sourceNumbers.length
      ? { level: 'none' as const, summary: '原有关联文献已移除，需重新核实此观点。' }
      : page.bulletEvidence?.[row];
    return { citations, evidence };
  });
  const savedImages = saved.referencedImages || [];
  const images = reconcileSources(saved.referencedImages, fresh.referencedImages || [],
    saved.suggestedSources?.imageIds, (image) => image.materialId ?? image.url);
  return {
    ...fresh, id: saved.id, references,
    referencedImages: images.map((image) => ({
      ...image,
      cites: image.cites?.map((number) => remap(number, savedImages.includes(image) ? oldRefs : newRefs)).filter(Boolean),
    })),
    bulletCites: rows.map((row) => row.citations.map((cite) => cite.number)),
    bulletQuotes: rows.map((row) => row.citations.map((cite) => cite.quote)),
    bulletEvidence: rows.some((row) => row.evidence)
      ? rows.map((row) => row.evidence ?? { level: 'none', summary: '' }) : undefined,
  };
}

/** 无可靠的页对应关系时保留整稿，避免把人工资料移给无关的页。 */
export function regenerateWithPageSources(saved: PptOutline, fresh: PptOutline): PptOutline {
  const pageEntries = (outline: PptOutline) => outline.chapters.flatMap((chapter) =>
    chapter.pages.map((page) => ({ page, key: JSON.stringify([chapter.kind, chapter.title, page.kind, page.title]) }))
  );
  const oldEntries = pageEntries(saved);
  const nextEntries = pageEntries(fresh);
  const hasSources = (page: PptOutlinePage) => Boolean(page.referencedImages?.length ||
    page.references?.some((ref) => !ref.endsWith('（待补充）')));
  if (saved.title !== fresh.title && oldEntries.some(({ page }) => hasSources(page))) return saved;
  const previousById = new Map(oldEntries.map(({ page }) => [page.id, page]));
  const remaining = new Set(oldEntries.map(({ page }) => page));
  const pairs = new Map<PptOutlinePage, PptOutlinePage>();
  for (const { page } of nextEntries) {
    const previous = previousById.get(page.id);
    if (previous && previous.kind === page.kind && remaining.delete(previous)) pairs.set(page, previous);
  }
  // 接口旧稿会重新分配 ID，仅允许同章且唯一的同名页。位置或公共标题都不足以识别一页。
  for (const { page, key } of nextEntries) {
    if (pairs.has(page)) continue;
    const matches = oldEntries.filter((entry) => entry.key === key && remaining.has(entry.page));
    if (matches.length !== 1 || nextEntries.filter((entry) => entry.key === key).length !== 1) continue;
    pairs.set(page, matches[0].page);
    remaining.delete(matches[0].page);
  }
  if ([...remaining].some(hasSources)) return saved;
  return { ...fresh, chapters: fresh.chapters.map((chapter) => ({
    ...chapter, pages: chapter.pages.map((page) => {
      const old = pairs.get(page);
      return old ? preservePageSources(old, page) : page;
    }),
  })) };
}

export function briefStoryline(brief: ContentBrief, product: TaskProduct | null) {
  const subject = product?.name || '本次任务';
  return [
    `${subject} · ${brief.scenario}`,
    `第一章｜${brief.audience}最关心的问题\n${brief.goal}`,
    `第二章｜关键结论与证据\n${brief.keyMessage}`,
    `第三章｜现场讨论与会后行动\n${brief.narrative || `把核心信息带回${brief.scenario}，与${brief.audience}讨论适用条件和待补充的信息。`}`,
    `审阅练习｜草稿中「${draftRisk}」这句话需要核对适用范围。`,
  ].join('\n\n');
}

export function outlineFromProposal(brief: ContentBrief, product: TaskProduct | null, storyline: string, library: LibraryItem[]): PptOutline {
  const subject = product?.name || brief.scenario;
  const title = [product?.name, brief.scenario].filter(Boolean).join(' · ');
  const paragraphs = storyline.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const point = (chapter: string, fallback: string) =>
    paragraphs.find((part) => part.startsWith(chapter))?.split('\n').slice(1).join('\n') || fallback;
  const goal = point('第一章', brief.goal);
  const message = point('第二章', brief.keyMessage);
  const action = point('第三章', brief.narrative || brief.goal);
  const risk = storyline.includes(draftRisk) ? [`审阅练习中的待修改表述：「${draftRisk}」。`] : [];
  const terms = [product?.name, product?.en, product?.category, product?.hint?.split('·')[0]?.trim()].filter((v): v is string => !!v);
  const materials = proposalReferenceMaterials(library).filter((item) =>
    (!item.def && item.referenced) || terms.some((term) => item.title.toLowerCase().includes(term.toLowerCase()))
  );
  const literature = taskLiteratureItems(materials);
  const references = [...new Set(literature.map(formatOutlineCitation).filter(Boolean))];
  const body: [string, string[]][] = [
    ['本次交流的三个问题', [goal, message, action]],
    [`${brief.audience}的沟通场景`, [goal]],
    [`${subject}的核心信息`, [message, ...risk]],
    ['适用范围与讨论边界', [`结合${subject}的获批资料核对适用范围。与${brief.audience}记录需要进一步澄清的问题。`]],
    ['从结论回到原文', [`针对「${message}」核对出处、适用条件和资料版本。`]],
    ['现场讨论', [action]],
    ['如何向受众解释', [`请${brief.audience}用自己的话复述核心信息，再讨论容易产生分歧的表述。`, message]],
    ['需要进一步核对的问题', [`围绕${brief.goal}，列下本场还没有充分资料回答的问题。`]],
    ['会后行动', [action]],
    ['沟通要点回顾', [goal, message]],
    ['议题背景', [`${brief.audience}为什么需要在${brief.scenario}讨论这一主题？`, goal]],
    ['适用条件', [`逐条核对${subject}材料中与适用人群相关的限定条件。`]],
    ['证据范围', [`记录支撑「${message}」的资料范围与版本。`]],
    ['来源核对', [`请讲者展示${subject}相关原文，并标注页码。`]],
    ['术语解释', [`选出${brief.audience}在本场讨论中需要对齐的术语。`]],
    ['案例讨论', [action]],
    ['复核讨论结论', [goal, message]],
    ['现场提问', [`收集${brief.audience}针对${subject}的提问。`]],
    ['回应未决问题', [`记录问题负责人和会后补充资料。`]],
    ['沟通练习', [message]],
    ['下一次随访', [action]],
    ['参考资料', references.length ? [...references] : ['核心信息的参考文献待补充。']],
    ['讨论收束', [brief.notes || goal]],
  ];
  const specified = brief.length.match(/(\d+)(?:\s*[-~–至到]\s*(\d+))?\s*页/);
  const count = Math.min(100, Math.max(1, Number(specified?.[2] || specified?.[1]) || 12));
  const pages: PptOutlinePage[] = Array.from({ length: count }, (_, i) => {
    const id = 'proposal-page-' + (i + 1);
    if (!i) return { id, kind: 'cover', title, bullets: [brief.audience, brief.goal], speakerNotes: brief.narrative || brief.goal };
    if (i === count - 1) return { id, kind: 'back', title: '讨论与总结', bullets: [message, action], speakerNotes: brief.notes || message };
    const [heading, bullets] = body[i - 1] || [`讨论记录 ${i - body.length}`, [goal, message]];
    return { id, kind: i === 1 ? 'toc' : 'content', title: heading, bullets, speakerNotes: bullets.join('\n'),
      storylinePoint: i < 3 ? goal : i < 6 ? message : action };
  });
  const core = pages.find((page) => page.title === `${subject}的核心信息`);
  const evidence = pages.find((page) => page.title === '从结论回到原文');
  const anchor = core || pages.find((page) => page.kind === 'content') || pages[pages.length - 1];
  const imageItems = materials.filter((item) => item.contentUrl && materialFormatLabel(item) === '图片'
    && (!item.contentUrl.startsWith('data:') || item.contentUrl.startsWith('data:image/')));
  // 完整来源清单放在核对页。正文只有点名的资料与附图自身的来源才入列。
  // 短稿没有核对页时，仍可在主内容页查到资料，又不会给未经核实的观点加角标。
  const namesSource = (text: string, item: LibraryItem) => Boolean(item.title.trim()) && text.includes(item.title);
  const coreSources = literature.filter((item) => imageItems.includes(item) || anchor.bullets.some((bullet) => namesSource(bullet, item)));
  anchor.references = evidence ? [...new Set(coreSources.map(formatOutlineCitation))] : [...references];
  if (evidence) evidence.references = [...references];
  if (core) {
    core.bulletCites = core.bullets.map((bullet) =>
      [...new Set(literature.filter((item) => namesSource(bullet, item)).map((item) => core.references!.indexOf(formatOutlineCitation(item)) + 1))].filter(Boolean));
    core.bulletEvidence = [{ level: 'none', summary: core.bulletCites[0]?.length
      ? '已关联任务文献，具体观点仍需对照原文核实。' : '尚未关联能支撑此观点的任务文献。' }];
  }
  const imagesByUrl = new Map<string, NonNullable<PptOutlinePage['referencedImages']>[number]>();
  for (const item of imageItems) {
    const url = item.contentUrl!;
    const refIndex = literature.includes(item) ? anchor.references.indexOf(formatOutlineCitation(item)) : -1;
    const image = imagesByUrl.get(url) ?? { url, materialId: item.id, caption: item.title, alt: item.title };
    if (refIndex >= 0) image.cites = [...new Set([...(image.cites || []), refIndex + 1])];
    imagesByUrl.set(url, image);
  }
  if (imagesByUrl.size) anchor.referencedImages = [...imagesByUrl.values()];
  for (const page of [anchor, evidence]) {
    if (page) page.suggestedSources = { references: [...(page.references || [])], imageIds: (page.referencedImages || []).map((image) => image.materialId!) };
  }
  if (paragraphs.length && !paragraphs.some((text) => text.startsWith('第一章'))) {
    const content = pages.filter((page) => page.kind === 'content');
    paragraphs.forEach((part, i) => {
      const page = content[Math.min(i, content.length - 1)];
      if (page) { page.bullets = [...page.bullets, part]; page.speakerNotes = page.bullets.join('\n'); }
    });
  }
  return { title, audience: brief.audience, scenario: brief.scenario,
    chapters: pages.reduce<PptOutline['chapters']>((chapters, page) => {
      const kind = page.kind === 'content' ? 'section' : page.kind as 'cover' | 'toc' | 'back';
      const previous = chapters[chapters.length - 1];
      if (previous?.kind === kind) previous.pages.push(page);
      else chapters.push({ id: 'proposal-' + kind, kind, title: kind === 'section' ? subject : page.title, pages: [page] });
      return chapters;
    }, []),
  };
}
