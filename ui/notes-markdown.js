// Deliberately limited Markdown for plain local workspace notes. Raw HTML,
// embedded images and clickable links are not part of this preview.
export function noteBlocks(source) {
  const blocks = [];
  let fence = null;
  for (const line of source.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*```/.test(line)) {
      const last = blocks.at(-1);
      if (last?.adjacent) last.adjacent = false;
      if (fence) { blocks.push({ type: 'code', text: fence.join('\n') }); fence = null; }
      else fence = [];
      continue;
    }
    if (fence) { fence.push(line); continue; }
    if (!line.trim()) {
      const last = blocks.at(-1);
      if (last?.adjacent) last.adjacent = false;
      continue;
    }
    let match = /^(#{1,3})\s+(.+)$/.exec(line);
    if (match) { blocks.push({ type: 'heading', level: match[1].length, text: match[2] }); continue; }
    match = /^\s*(?:([-+*])|\d+[.)])\s+(.+)$/.exec(line);
    if (match) {
      const type = match[1] ? 'ul' : 'ol';
      const last = blocks.at(-1);
      if (last?.type === type && last.adjacent) last.items.push(match[2]);
      else blocks.push({ type, items: [match[2]], adjacent: true });
      continue;
    }
    const last = blocks.at(-1);
    if (last?.adjacent) last.adjacent = false;
    match = /^>\s*(.*)$/.exec(line);
    blocks.push({ type: match ? 'blockquote' : 'p', text: match ? match[1] : line });
  }
  if (fence) blocks.push({ type: 'code', text: fence.join('\n') });
  return blocks.map(({ adjacent, ...block }) => block);
}

export function noteInline(source) {
  const tokens = [];
  const markup = /(`)([^`\n]+)`|(\*\*)([^*\n]+)\*\*|(\*)([^*\n]+)\*/g;
  let offset = 0;
  for (const match of source.matchAll(markup)) {
    if (offset < match.index) tokens.push({ type: 'text', text: source.slice(offset, match.index) });
    const type = match[1] ? 'code' : match[3] ? 'strong' : 'em';
    tokens.push({ type, text: match[2] ?? match[4] ?? match[6] });
    offset = match.index + match[0].length;
  }
  if (offset < source.length) tokens.push({ type: 'text', text: source.slice(offset) });
  return tokens;
}

export function renderNotesMarkdown(source, destination) {
  const doc = destination.ownerDocument;
  const fragment = doc.createDocumentFragment();
  function inline(text, element) {
    for (const part of noteInline(text)) {
      if (part.type === 'text') element.append(doc.createTextNode(part.text));
      else {
        const node = doc.createElement(part.type);
        node.textContent = part.text;
        element.append(node);
      }
    }
  }
  for (const block of noteBlocks(source)) {
    const node = doc.createElement(block.type === 'heading' ? 'h' + (block.level + 2) : block.type === 'code' ? 'pre' : block.type);
    if (block.items) {
      for (const item of block.items) {
        const li = doc.createElement('li');
        inline(item, li);
        node.append(li);
      }
    } else if (block.type === 'code') {
      const code = doc.createElement('code');
      code.textContent = block.text;
      node.append(code);
    } else inline(block.text, node);
    fragment.append(node);
  }
  if (!fragment.childNodes.length) {
    const empty = doc.createElement('p');
    empty.textContent = 'Escreva algo para ver a prévia.';
    fragment.append(empty);
  }
  destination.replaceChildren(fragment);
}
