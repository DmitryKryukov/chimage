import type { CoverType } from '../types/cover';

const labels: Record<CoverType, string> = {
  list: 'bullets',
  plaintext: 'plaintext',
  tagline: 'tagline',
};

export function coverFileName(type: CoverType, date: string) {
  return `changelog-${labels[type]}-${date}.png`;
}
