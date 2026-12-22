// ERD i 80'er-terminal-stil: tabeller som grønne bokse, relationer som crow's foot-streger.
import type { ErdRelation, ErdTable, Cardinality } from '../sql/SqlRunner';
import { esc } from './format';
import { L } from '../i18n';

/** placering i et 4×3-gitter, så relaterede tabeller ligger tæt */
const POS: Record<string, [col: number, row: number]> = {
  customer: [1, 1], zip_code: [2, 1], location: [3, 1], contract: [2, 2], car: [3, 2], car_status_log: [4, 2],
  damage: [1, 3], damage_report: [2, 3], user: [3, 3],
};
const SYM: Record<Cardinality, string> = { one: L('præcis én', 'exactly one'), zeroOne: L('nul eller én', 'zero or one'), zeroMany: L('nul eller mange', 'zero or many') };

export function erdHtml(tables: ErdTable[], highlight: string[]): string {
  const cards = tables.map(t => {
    const [c, r] = POS[t.name] ?? [];
    const rows = t.columns.map(col => {
      const key = [col.pk && 'PK', col.fk && 'FK', col.unique && 'UQ'].filter(Boolean).join(',');
      return `<div class="er"><span class="k">${key}</span><span class="${col.pk ? 'amber' : ''}">${esc(col.name)}</span><span class="dim">${esc(col.type)}${col.nullable ? ' NULL' : ''}</span></div>`;
    }).join('');
    return `<div class="et ${highlight.includes(t.name) ? 'hot' : ''}" data-t="${esc(t.name)}" ${c ? `style="grid-area:${r}/${c}"` : ''}><h4>${esc(t.name)}</h4>${rows}</div>`;
  }).join('');
  const legend = (['one', 'zeroOne', 'zeroMany'] as Cardinality[]).map(k =>
    `<div><svg width="46" height="16" viewBox="0 0 46 16" aria-hidden="true"><g class="rel">${symbol({ x: 4, y: 8 }, { x: 1, y: 0 }, k)}<line x1="4" y1="8" x2="46" y2="8"/></g></svg> ${SYM[k]}</div>`).join('');
  return `<div class="erd" id="erd"><svg class="erdlines" aria-hidden="true"></svg>${cards}
    <div class="et legend" style="grid-area:1/4"><h4>NOTATION</h4>${legend}<div class="dim">${L('PK primærnøgle · FK fremmednøgle · UQ unik', 'PK primary key · FK foreign key · UQ unique')}</div>
    ${highlight.length ? `<div class="amber">${L('Gult = tabeller i opgaven', 'Yellow = tables in the task')}</div>` : ''}</div></div>`;
}

/** Tegner stregerne, når boksene er lagt ud. Divideres med skalaen, fordi hele scenen er skaleret med CSS. */
export function drawRelations(box: HTMLElement, relations: ErdRelation[]): void {
  const svg = box.querySelector('svg.erdlines')!;
  const o = box.getBoundingClientRect(), k = o.width / box.offsetWidth || 1;
  const rect = (t: string) => {
    const r = box.querySelector(`.et[data-t="${t}"]`)!.getBoundingClientRect();
    return { l: (r.left - o.left) / k, r: (r.right - o.left) / k, t: (r.top - o.top) / k, b: (r.bottom - o.top) / k };
  };
  svg.innerHTML = relations.map(rel => {
    const a = rect(rel.child), b = rect(rel.parent), ov = (a1: number, a2: number, b1: number, b2: number) => [Math.max(a1, b1), Math.min(a2, b2)];
    const [y1, y2] = ov(a.t, a.b, b.t, b.b), [x1, x2] = ov(a.l, a.r, b.l, b.r);
    let p, q;
    if (y2 - y1 > 30) { const y = (y1 + Math.min(y2, y1 + 120)) / 2, left = a.r <= b.l; p = { x: left ? a.r : a.l, y }; q = { x: left ? b.l : b.r, y }; }
    else if (x2 - x1 > 30) { const x = (x1 + x2) / 2, above = a.b <= b.t; p = { x, y: above ? a.b : a.t }; q = { x, y: above ? b.t : b.b }; }
    else { const right = a.r <= b.l, below = a.t >= b.b; p = { x: right ? a.r : a.l, y: below ? a.t + 14 : a.b - 14 }; q = { x: right ? b.l : b.r, y: below ? b.b - 14 : b.t + 14 }; }
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1, u = { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
    return `<g class="rel"><title>${esc(`${rel.child}.${rel.col} → ${rel.parent}.${rel.to}`)}</title><path d="M${p.x} ${p.y}L${q.x} ${q.y}"/>${symbol(p, u, rel.childSym)}${symbol(q, { x: -u.x, y: -u.y }, rel.parentSym)}</g>`;
  }).join('');
}

/** crow's foot ved et linjeende: p = punkt på tabellens kant, u = retning væk fra tabellen */
function symbol(p: { x: number; y: number }, u: { x: number; y: number }, kind: Cardinality): string {
  const n = { x: -u.y, y: u.x }, at = (d: number) => ({ x: p.x + u.x * d, y: p.y + u.y * d });
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
  const bar = (d: number) => { const c = at(d); return line({ x: c.x + n.x * 6, y: c.y + n.y * 6 }, { x: c.x - n.x * 6, y: c.y - n.y * 6 }); };
  const ring = (d: number) => { const c = at(d); return `<circle cx="${c.x}" cy="${c.y}" r="4"/>`; };
  const foot = () => { const t = at(12); return line(t, { x: p.x + n.x * 7, y: p.y + n.y * 7 }) + line(t, p) + line(t, { x: p.x - n.x * 7, y: p.y - n.y * 7 }); };
  return kind === 'one' ? bar(7) + bar(12) : kind === 'zeroOne' ? bar(7) + ring(17) : foot() + ring(18);
}
