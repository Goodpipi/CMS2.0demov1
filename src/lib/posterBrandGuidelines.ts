import { BAYER_WH_PRODUCTS, KERENDIA, type TaskProduct } from '@/lib/products';

// The brand palettes provided for the poster workspace are scoped to these
// four products. Other task products do not have a configured palette yet.
export interface PosterBrandGuideline {
  product: TaskProduct;
  generic: string;
  genericEn: string;
  palette: readonly [string, string, string, string];
  typography?: readonly { role: string; family: string; sample?: string }[];
  visualStyle?: readonly { title: string; description?: string; previewUrl?: string }[];
  rules?: readonly string[];
}

const POSTER_BRAND_GUIDELINES: readonly PosterBrandGuideline[] = [
  {
    product: KERENDIA,
    generic: '非奈利酮',
    genericEn: 'Finerenone',
    palette: ['#D50132', '#62666A', '#621244', '#F58201'],
  },
  {
    product: {
      id: 'vericiguat',
      name: '唯可同',
      en: 'Verquvo',
      category: '心血管',
      hint: '维立西呱片',
    },
    generic: '维立西呱',
    genericEn: 'Vericiguat',
    palette: ['#920044', '#F95766', '#66717A', '#F7F7F7'],
  },
  {
    product: {
      id: 'xarelto',
      name: '拜瑞妥',
      en: 'Xarelto',
      category: '心血管',
      hint: '利伐沙班片',
    },
    generic: '利伐沙班',
    genericEn: 'Rivaroxaban',
    palette: ['#41177E', '#E3007E', '#7E7B7C', '#FFD2ED'],
  },
  {
    product: {
      id: 'nubeqa',
      name: '诺倍戈',
      en: 'Nubeqa',
      category: '肿瘤',
      hint: '达罗他胺片',
    },
    generic: '达罗他胺',
    genericEn: 'Darolutamide',
    palette: ['#004097', '#0198DA', '#9FA0A0', '#EE6B12'],
  },
];

// Legacy tasks may carry a generic name or a brand with an indication suffix.
function productKey(value = '') {
  return value.split(/[·（(—-]/, 1)[0].replace(/[®™]/g, '').trim().toLowerCase();
}

const byProduct = new Map<string, PosterBrandGuideline>();
for (const guideline of POSTER_BRAND_GUIDELINES) {
  const { product, generic, genericEn } = guideline;
  for (const alias of [product.id, product.name, product.en, product.hint, generic, genericEn]) {
    byProduct.set(productKey(alias), guideline);
  }
}

export function posterBrandGuideline(product: TaskProduct | null): PosterBrandGuideline | null {
  if (!product) return null;
  for (const value of [product.id, product.name, product.en, product.hint]) {
    const match = byProduct.get(productKey(value));
    if (match) return match;
  }
  return null;
}

/** The same four brands are available from the poster picker and the image template. */
export const POSTER_TASK_PRODUCTS: TaskProduct[] = [
  ...POSTER_BRAND_GUIDELINES.map(({ product }) => product),
  ...BAYER_WH_PRODUCTS.filter((item) => !posterBrandGuideline(item)),
];

/** Return the actual provided brand colours, or no swatches when not configured. */
export function posterBrandPalette(product: TaskProduct | null): readonly string[] {
  return posterBrandGuideline(product)?.palette ?? [];
}
