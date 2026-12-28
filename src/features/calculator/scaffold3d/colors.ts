import type { ElementId } from '@/domain/scaffold'

/** Колір за типом, щоб відрізняти елементи на схемі. Це не колір фарби. */
export const ELEMENT_COLOR: Record<ElementId, string> = {
  'frame-end': '#1d3f8f',
  'frame-pass': '#4c86d9',
  diagonal: '#e07b1a',
  horizontal: '#0f9184',
  deck: '#c89a5b',
  'deck-support': '#7b4fb3',
  jack: '#33302e',
  anchor: '#c2189b',
}
