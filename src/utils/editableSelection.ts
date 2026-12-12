import { PARAGRAPH_BREAK } from './plaintext';

// В обычном InlineText один блок. В плейнтексте каждый дочерний div —
// отдельный абзац, а textContent и Range.toString() пропускают их границы.
function blocksOf(root: HTMLElement): Node[] {
  if (root.dataset.field !== 'plaintext' || !root.querySelector(':scope > div')) return [root];
  return Array.from(root.childNodes);
}

export function editableText(root: HTMLElement): string {
  return blocksOf(root).map(block => block.textContent).join(PARAGRAPH_BREAK);
}

export function editableSelection(root: HTMLElement) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;
  const blocks = blocksOf(root);
  const prefix = document.createRange();
  prefix.selectNodeContents(root);
  const offsetOf = (node: Node, offset: number) => {
    prefix.setEnd(node, offset);
    let block = node;
    while (block !== root && block.parentNode !== root) block = block.parentNode!;
    const index = block === root ? Math.min(offset, blocks.length - 1) : blocks.indexOf(block);
    return prefix.toString().length + Math.max(0, index);
  };
  return {
    start: offsetOf(range.startContainer, range.startOffset),
    end: offsetOf(range.endContainer, range.endOffset),
  };
}

export function setEditableSelection(root: HTMLElement, start: number, end = start) {
  const selection = window.getSelection();
  if (!selection) return;
  const blocks = blocksOf(root);
  const locate = (offset: number): [Node, number] => {
    for (const block of blocks) {
      const length = block.textContent?.length ?? 0;
      if (offset > length) {
        offset -= length + 1;
        continue;
      }
      if (block.nodeType === Node.TEXT_NODE) return [block, offset];
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const size = node.textContent?.length ?? 0;
        if (offset <= size) return [node, offset];
        offset -= size;
      }
      return [block, 0];
    }
    return [root, root.childNodes.length];
  };
  const range = document.createRange();
  range.setStart(...locate(start));
  if (end !== start) range.setEnd(...locate(end));
  selection.removeAllRanges();
  selection.addRange(range);
}
