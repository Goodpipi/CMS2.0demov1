import { createContext } from 'react';
import type { LibraryItem } from '@/types/library';

export const TaskCitationContext = createContext<{
  library: LibraryItem[];
  openMaterial?: (item: LibraryItem) => void;
}>({ library: [] });
