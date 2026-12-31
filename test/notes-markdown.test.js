import test from 'node:test';
import assert from 'node:assert/strict';
import { noteBlocks, noteInline } from '../ui/notes-markdown.js';

test('recognizes headings, consecutive lists and code blocks without interpreting HTML', () => {
  const blocks = noteBlocks('# Hoje\r\n\r\n- Café\r\n- Revisão\r\n\r\n```js\r\n<b>literal</b>\r\n```\r\n<script>não executar</script>');
  assert.deepEqual(blocks, [
    { type: 'heading', level: 1, text: 'Hoje' },
    { type: 'ul', items: ['Café', 'Revisão'] },
    { type: 'code', text: '<b>literal</b>' },
    { type: 'p', text: '<script>não executar</script>' },
  ]);
});
test('only parses supported inline decoration and keeps URL-like syntax as inert text', () => {
  assert.deepEqual(noteInline('**Foco** · *agora* · `x` · [inseguro](javascript:alert(1))'), [
    { type: 'strong', text: 'Foco' }, { type: 'text', text: ' · ' },
    { type: 'em', text: 'agora' }, { type: 'text', text: ' · ' },
    { type: 'code', text: 'x' }, { type: 'text', text: ' · [inseguro](javascript:alert(1))' },
  ]);
});
