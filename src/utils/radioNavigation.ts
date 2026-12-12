import type { KeyboardEvent } from 'react';

/** Один Tab на группу. Стрелки перемещают фокус вместе с выбором. */
export function radioNavigation(index: number, count: number, select: (index: number) => void) {
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    let next: number;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp': next = (index + count - 1) % count; break;
      case 'ArrowRight':
      case 'ArrowDown': next = (index + 1) % count; break;
      case 'Home': next = 0; break;
      case 'End': next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
    if (next !== index) select(next);
  };
}
