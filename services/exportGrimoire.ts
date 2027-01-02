/**
 * Export the Book of Shadows as a printable document: every spell in the
 * library with its intention, steps, ingredients and practice record.
 * Native: renders to a PDF and opens the share sheet. Web: opens the
 * browser's print dialog (where "Save as PDF" lives).
 */

import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { LibraryRitual, Ritual } from './mockData';
import { PracticeCategory } from '../constants/config';

function esc(s: string): string {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function steps(text?: string): string[] {
  return (text || '').split('\n').map(s => s.trim()).filter(Boolean);
}

export function buildGrimoireHtml(
  library: LibraryRitual[],
  rituals: Ritual[],
  categories: PracticeCategory[],
  ownerName?: string,
): string {
  const catName = (r: LibraryRitual) => {
    const ids = r.categories && r.categories.length > 0 ? r.categories : (r.category ? [r.category] : []);
    return ids.map(id => categories.find(c => c.id === id)?.name).filter(Boolean).join(' · ');
  };
  const performedCount = (libId: string) =>
    rituals.filter(r => r.libraryId === libId).reduce((n, r) => n + (r.timesPerformed || 0), 0);

  const spells = library.map(l => {
    const stepList = steps(l.description);
    const times = performedCount(l.id);
    return `
      <section class="spell">
        <h2>${esc(l.name)}</h2>
        ${catName(l) ? `<p class="meta">${esc(catName(l))}</p>` : ''}
        ${l.intention ? `<p class="intention">${esc(l.intention)}</p>` : ''}
        ${l.ingredients && l.ingredients.length > 0 ? `
          <h3>Ingredients &amp; tools</h3>
          <p>${l.ingredients.map(esc).join(', ')}</p>` : ''}
        ${stepList.length > 0 ? `
          <h3>Steps</h3>
          <ol>${stepList.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
        ${times > 0 ? `<p class="record">Worked ${times} time${times === 1 ? '' : 's'}.</p>` : ''}
      </section>`;
  }).join('\n');

  const today = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Book of Shadows</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; color: #2B1B33; margin: 48px; }
  .cover { text-align: center; margin: 120px 0 80px; page-break-after: always; }
  .cover h1 { font-size: 40px; font-weight: normal; letter-spacing: 2px; margin: 0; }
  .cover .sub { font-style: italic; color: #6E5A7A; margin-top: 14px; font-size: 16px; }
  .cover .rule { width: 120px; margin: 26px auto; border: 0; border-top: 1px solid #B9A16B; }
  .spell { page-break-inside: avoid; margin-bottom: 42px; border-bottom: 1px solid #E4D9EA; padding-bottom: 28px; }
  h2 { font-size: 24px; font-weight: normal; margin: 0 0 2px; }
  .meta { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #8A744F; margin: 0 0 10px; }
  .intention { font-style: italic; font-size: 15px; color: #4A3757; margin: 0 0 12px; }
  h3 { font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: #6E5A7A; margin: 16px 0 6px; font-weight: normal; }
  p, li { font-size: 14px; line-height: 1.55; margin: 0 0 4px; }
  ol { margin: 0; padding-left: 20px; }
  .record { margin-top: 12px; font-size: 12px; color: #8A744F; font-style: italic; }
</style>
</head>
<body>
  <div class="cover">
    <h1>Book of Shadows</h1>
    ${ownerName ? `<p class="sub">The workings of ${esc(ownerName)}</p>` : ''}
    <hr class="rule" />
    <p class="sub">${esc(today)} · ${library.length} spell${library.length === 1 ? '' : 's'}</p>
  </div>
  ${spells}
</body>
</html>`;
}

/** Returns null on success, or a short user-facing error message. */
export async function exportGrimoire(
  library: LibraryRitual[],
  rituals: Ritual[],
  categories: PracticeCategory[],
  ownerName?: string,
): Promise<string | null> {
  if (library.length === 0) return 'Your grimoire is empty. Add a spell first.';
  const html = buildGrimoireHtml(library, rituals, categories, ownerName);
  try {
    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return null;
    }
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Book of Shadows' });
    } else {
      await Print.printAsync({ uri });
    }
    return null;
  } catch (e: any) {
    if (String(e?.message || '').toLowerCase().includes('did not complete')) return null; // user closed the dialog
    return 'Could not create the export. Try again.';
  }
}
