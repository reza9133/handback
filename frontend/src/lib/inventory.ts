/** Port of scripts/handback_tools.py check_inventory plus builders for inventory and report documents. */

export const MAX_ITEMS = 8;

export function checkInventory(text: string, itemCount: number): string[] {
  const problems: string[] = [];
  for (let n = 1; n <= itemCount; n += 1) {
    const hits = (text.match(new RegExp(`^\\s*(?:[-*]\\s*)?I${n}\\b`, 'gm')) ?? []).length;
    if (hits === 0) problems.push(`item I${n} is not listed at the start of any line`);
    else if (hits > 1) problems.push(`item I${n} appears at the start of ${hits} lines`);
  }
  const extra = new Set<number>();
  for (const m of text.matchAll(/^\s*(?:[-*]\s*)?I(\d+)\b/gm)) {
    const n = Number(m[1]);
    if (n > itemCount || n < 1) extra.add(n);
  }
  [...extra]
    .sort((a, b) => a - b)
    .forEach((n) => problems.push(`item I${n} is outside the declared range I1..I${itemCount}`));
  return problems;
}

export interface DraftItem {
  name: string;
  condition: string;
}

/** Wraps text at ~92 columns with a hanging indent so documents stay readable in a raw file view. */
function wrap(prefix: string, text: string, indent = '    '): string {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = prefix;
  for (const word of words) {
    if (line.length + word.length + 1 > 92 && line.trim().length > prefix.trim().length) {
      lines.push(line);
      line = indent + word;
    } else {
      line += (line.endsWith(' ') || line === prefix ? '' : ' ') + word;
    }
  }
  lines.push(line);
  return lines.join('\n');
}

export function buildInventoryDoc(title: string, items: DraftItem[], preamble?: string): string {
  const head = [
    `# Handover inventory - ${title.trim() || 'untitled loan'}`,
    '',
    wrap(
      '',
      preamble?.trim() ||
        `Recorded by the owner and acknowledged by the holder at handover. Every item is labelled I1 to I${items.length}. The condition written here is the agreed starting point.`,
      '',
    ),
    '',
  ];
  const body = items.map((item, index) => wrap(`I${index + 1}: ${item.name.trim()} - `, item.condition));
  return [...head, ...body, ''].join('\n');
}

export function buildReportDoc(kind: 'owner' | 'holder', loanId: string, items: { n: number; text: string }[], intro?: string): string {
  const who = kind === 'owner' ? 'Return inspection by the owner' : 'Condition report by the holder';
  const head = [`# ${who} (loan ${loanId.trim() || '—'})`, '', wrap('', intro?.trim() || 'Observations per item, referring to items as I1..In.', ''), ''];
  const body = items.map((item) => wrap(`I${item.n}: `, item.text));
  return [...head, ...body, ''].join('\n');
}
