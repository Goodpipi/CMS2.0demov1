import type { LibraryItem } from '@/types/library';
import type { PptOutline } from '@/types/content';
import { isMaterialUsable } from '@/lib/libraryUtils';
import {
  literaturePageLocator,
  MOCK_LITERATURE_ARTICLES,
  type LiteratureArticle,
} from '@/lib/literatureMocks';


export function isTaskLiteratureItem(item: LibraryItem): boolean {
  return Boolean((item.cat === '参考文献' || item.literatureId) && isMaterialUsable(item));
}

export function taskLiteratureItems(library: LibraryItem[]): LibraryItem[] {
  return library.filter((item) => (item.referenced ?? item.def) && isTaskLiteratureItem(item));
}

function norm(value: string): string {
  return value.toLowerCase().replace(/[.,;:()（）·]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function resolveLiteratureArticle(item: LibraryItem): LiteratureArticle | undefined {
  if (item.literatureId) {
    return MOCK_LITERATURE_ARTICLES.find((article) => article.id === item.literatureId);
  }
  return MOCK_LITERATURE_ARTICLES.find((article) => article.title === item.title);
}

export function formatOutlineCitation(item: LibraryItem): string {
  const article = resolveLiteratureArticle(item);
  if (article) {
    const locator = literaturePageLocator(article);
    const journal = article.journalAbbr || article.publisher;
    const locPart = locator ? `, ${locator}` : '';
    const title = article.title.length > 72 ? `${article.title.slice(0, 70)}…` : article.title;
    return `${journal}, ${article.year}${locPart}. ${title}`;
  }
  return [item.meta, item.title].filter(Boolean).join('. ');
}

export function collectOutlineCitationTexts(outline: PptOutline | null | undefined): string[] {
  if (!outline) return [];
  return outline.chapters.flatMap((chapter) =>
    chapter.pages.flatMap((page) => (page.references || []).filter(Boolean))
  );
}

export function citationMatchesItem(citation: string, item: LibraryItem): boolean {
  const cited = norm(citation);
  if (!cited) return false;
  const article = resolveLiteratureArticle(item);
  return [item.title, article?.title, formatOutlineCitation(item)].some((value) => {
    const title = norm(value || '');
    return title.length >= 4 && (cited === title || cited.includes(title));
  });
}

export function citedLibraryItemIds(
  library: LibraryItem[],
  outline: PptOutline | null | undefined
): Set<number> {
  const citations = collectOutlineCitationTexts(outline);
  const cited = new Set<number>();
  if (!citations.length) return cited;
  for (const item of taskLiteratureItems(library)) {
    if (citations.some((citation) => citationMatchesItem(citation, item))) {
      cited.add(item.id);
    }
  }
  return cited;
}


export function resolveOutlineCitations(
  outline: PptOutline,
  library: LibraryItem[]
): PptOutline {
  const items = taskLiteratureItems(library);
  if (!items.length) return outline;
  return {
    ...outline,
    chapters: outline.chapters.map((chapter) => ({
      ...chapter,
      pages: chapter.pages.map((page) => !page.references ? page : {
        ...page,
        references: page.references.map((reference) => {
          const matching = items.filter((item) => citationMatchesItem(reference, item));
          return matching.length === 1 ? formatOutlineCitation(matching[0]) : reference;
        }),
      }),
    })),
  };
}
