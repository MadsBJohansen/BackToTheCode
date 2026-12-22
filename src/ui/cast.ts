import { RULES } from '../config/rules';
import { LEADERS, type LeaderId, type Staff } from '../model/Staff';
import { WEAKNESS } from '../systems/TeamSystem';
import { BIG_PORTRAITS, JAKOB_PHOTO } from './art';
import { esc, kr } from './format';
import { salaryFor } from '../config/rules';

interface Person { id: string; name: string; role: string; image: string; bio: string; strength: string; weakness: string; salary: number; from: number; }

/** Præsentationen af dem, man kan ansætte: store billeder, hvem de er, hvad de kan, og hvad der går galt. */
const PEOPLE: Record<LeaderId | 'jakob', Omit<Person, 'id' | 'salary' | 'from' | 'image' | 'weakness'>> = {
  rasmus: { name: 'Rasmus', role: 'Leder af Analyse',
    bio: 'Rasmus elsker en god interessentanalyse, og han har en mening om alt. Han kan fortælle en historie om sin hund til enhver lejlighed.',
    strength: 'Systemudvikling, IT og forretningsudvikling: analyser, SWOT, risici og SCRUM.' },
  mads: { name: 'Mads', role: 'Leder af Database',
    bio: 'Mads kender hver eneste tabel og hver eneste fremmednøgle. Han drikker for meget kaffe og løber en tur på Turning Chicken, når pulsuret bliver for højt.',
    strength: 'SQL, ER-diagrammer og normalisering.' },
  gustav: { name: 'Gustav', role: 'Leder af Backend',
    bio: 'Gustav skriver Java og Spring Boot, som andre trækker vejret. Han er stolt af sine tests, indtil han bliver træt af dem.',
    strength: 'Java, objektorienteret programmering og Spring Boot.' },
  al: { name: 'aL', role: 'Leder af Frontend og AI',
    bio: 'aL er helt ny i firmaet og kommer fra AI-verdenen. Han kan alt med HTML, CSS og Thymeleaf, og han prompter gerne AI’en først.',
    strength: 'Frontend: HTML, CSS, Thymeleaf og UX.' },
  jakob: { name: 'Jakob', role: 'CTO',
    bio: 'Jakob er en meget flink mand: hjælpsom, klog og aldrig for travl til at tage telefonen. Han har set mange systemer vokse op og kan se, hvor en fejl gemmer sig, før du har åbnet koden. Når kontoret er gået hjem, spiller han guitar i et lille coverband. Han samler på vinylplader (mest Kim Larsen og Dire Straits) og har altid en playliste klar til en lang fejlsøgning. Han bliver aldrig sur, men han kan blive stille, hvis nogen skynder sig at skrive kode uden at tænke.',
    strength: 'Han har hjulpet dig som livline fra start. Som CTO giver han hele teamet +20 % og hjælper dig, når krakket kommer.' },
};

export function cast(level: number, staff: Staff): string {
  const cap = RULES.leaderCap[level] ?? 0;
  const candidates = [
    ...LEADERS.filter(l => cap > 0 && !staff.has(l.id) && level >= (RULES.leaderFromLevel[l.id] ?? 0)).map(l => ({ id: l.id as LeaderId | 'jakob', image: `<img src="${BIG_PORTRAITS[l.id][0]}" alt="${esc(l.name)}">`,
      weakness: WEAKNESS[l.id].what, from: RULES.leaderFromLevel[l.id] ?? 2, salary: salaryFor('leader', level) })),
    ...(level >= RULES.cto.availableFromLevel && !staff.cto ? [{ id: 'jakob' as const, image: JAKOB_PHOTO, weakness: 'Ingen. Han er for flink til at have en svaghed.', from: RULES.cto.availableFromLevel, salary: RULES.cto.salaryPerMonth }] : []),
  ];
  candidates.sort((a, b) => +(b.from === level) - +(a.from === level));   // de nye først
  const sentence = cap >= 4 ? 'I det sidste level kan du ansætte alle.' : `I level ${level} kan du højst have <b class="amber">${cap} leder${cap === 1 ? '' : 'e'}</b> på holdet (du har ${staff.leaders.size}).`;
  return `<div class="dialog cast" role="dialog" aria-labelledby="t"><div class="cast-head"><h1 id="t">Mød dem, du kan ansætte</h1><button data-cast autofocus>VIDERE TIL LEVEL ${level}</button></div>
    <p>${sentence} Du ansætter dem under ANSÆT / FYR på skærmen, når levelet er i gang. En ansættelse koster en månedsløn.</p>
    <div class="cast-grid">${candidates.map(c => { const p = PEOPLE[c.id]; return `<div class="cast-card">${c.image}
      <h3>${esc(p.name)} · ${esc(p.role)}${c.from === level ? ' <span class="new">NY</span>' : ''}</h3>
      <p>${esc(p.bio)}</p><p><b>Kan:</b> ${esc(p.strength)}</p><p><b class="badtxt">Svaghed:</b> ${esc(c.weakness)}</p><p class="dim">${kr(c.salary)}/md</p></div>`; }).join('')}</div></div>`;
}
