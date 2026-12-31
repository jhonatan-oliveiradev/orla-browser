import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chapters, type ChapterShots } from './chapters';

/**
 * Real screenshots of the app replace the drawn chapter in "Inside Orla" when they exist.
 * Save them as public/orla-screens/<chapter>.webp (see public/orla-screens/README.md).
 */
export function chapterShots(): ChapterShots {
  const shots: ChapterShots = {};
  for (const { key } of chapters) {
    if (existsSync(join(process.cwd(), 'public', 'orla-screens', key + '.webp'))) shots[key] = '/orla-screens/' + key + '.webp';
  }
  return shots;
}
