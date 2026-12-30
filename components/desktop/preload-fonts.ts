import { assistantGreeting } from '@/lib/ai-assistant';

/** What appears later in the display font: the settings window's icons, the titles of sheets, the assistant's greeting. */
const titles = '和字燈彩帖景談報彙益◎休決帳險藏註桔雨？新增編輯交易選擇策略價格刪除匯入暫無資料';
const greetings = Object.values(assistantGreeting).map((greeting) => greeting.zh).join('');

/**
 * The web fonts come in slices, and a slice is fetched when one of its characters is first drawn. Each one that
 * arrives lays the page out again, so a view jumped several times when it was first opened. The desktop app
 * fetches them ahead, while the page rests: for the views in the page that do not show yet, each text in its own
 * font; for what is not in the page yet (settings, menus, sheets), `interfaceText` in the font of plain text.
 */
export async function preloadFonts(interfaceText: string) {
  const wanted = new Map<string, Set<string>>();
  const want = (font: string, text: string) => {
    const characters = wanted.get(font) ?? new Set<string>();
    for (const character of text) characters.add(character);
    wanted.set(font, characters);
  };
  const face = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name);
  for (const weight of [400, 500, 700]) want(`${weight} 16px ${face('--wa-f-body')}`, interfaceText);
  want(`700 16px ${face('--wa-f-display')}`, titles);
  want(`400 16px ${face('--wa-f-display')}`, greetings);

  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const { nodeValue, parentElement } = texts.currentNode as Text;
    if (!nodeValue?.trim() || !parentElement) continue;
    const { fontWeight, fontFamily } = getComputedStyle(parentElement);
    want(`${fontWeight} 16px ${fontFamily}`, nodeValue);
  }
  await Promise.all([...wanted].map(([font, characters]) => document.fonts.load(font, [...characters].join('')).catch(() => [])));
}
