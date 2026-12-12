import type { Bullet, Paragraph, TaglineItem } from '../types/cover';

let counter = 0;

export function createId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

export function bullet(prefix: string, text: string): Bullet {
  return { id: createId('bullet'), prefix, text };
}

export function paragraph(text: string): Paragraph {
  return { id: createId('para'), text };
}

export function taglineItem(title: string, text: string): TaglineItem {
  return { id: createId('tagline'), title, text };
}
