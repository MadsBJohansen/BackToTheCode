import { RULES } from '../config/rules';
import { LEADERS, type LeaderId, type Staff } from '../model/Staff';
import { WEAKNESS } from '../systems/TeamSystem';
import { BIG_PORTRAITS, JAKOB_PHOTO } from './art';
import { esc, kr } from './format';
import { salaryFor } from '../config/rules';
import { L } from '../i18n';

interface Person { id: string; name: string; role: string; image: string; bio: string; strength: string; weakness: string; salary: number; from: number; }

/** Præsentationen af dem, man kan ansætte: store billeder, hvem de er, hvad de kan, og hvad der går galt. */
const PEOPLE: Record<LeaderId | 'jakob', Omit<Person, 'id' | 'salary' | 'from' | 'image' | 'weakness'>> = {
  rasmus: { name: 'Rasmus', role: L('Leder af Analyse', 'Head of Analysis'),
    bio: L('Rasmus elsker en god interessentanalyse, og han har en mening om alt. Han kan fortælle en historie om sin hund til enhver lejlighed.', 'Rasmus loves a good stakeholder analysis, and he has an opinion about everything. He has a story about his dog for every occasion.'),
    strength: L('Systemudvikling, IT og forretningsudvikling: analyser, SWOT, risici og SCRUM.', 'Systems development, IT and business development: analyses, SWOT, risks and SCRUM.') },
  mads: { name: 'Mads', role: L('Leder af Database', 'Head of Database'),
    bio: L('Mads kender hver eneste tabel og hver eneste fremmednøgle. Han drikker for meget kaffe og løber en tur på Turning Chicken, når pulsuret bliver for højt.', 'Mads knows every single table and every single foreign key. He drinks too much coffee and goes for a run at Turning Chicken when his heart rate monitor climbs too high.'),
    strength: L('SQL, ER-diagrammer og normalisering.', 'SQL, ER diagrams and normalization.') },
  gustav: { name: 'Gustav', role: L('Leder af Backend', 'Head of Backend'),
    bio: L('Gustav skriver Java og Spring Boot, som andre trækker vejret. Han er stolt af sine tests, indtil han bliver træt af dem.', 'Gustav writes Java and Spring Boot the way others breathe. He is proud of his tests, until he gets tired of them.'),
    strength: L('Java, objektorienteret programmering og Spring Boot.', 'Java, object-oriented programming and Spring Boot.') },
  al: { name: 'aL', role: L('Leder af Frontend og AI', 'Head of Frontend and AI'),
    bio: L('aL er helt ny i firmaet og kommer fra AI-verdenen. Han kan alt med HTML, CSS og Thymeleaf, og han prompter gerne AI’en først.', 'aL is brand new in the company and comes from the world of AI. He can do anything with HTML, CSS and Thymeleaf, and he likes to prompt the AI first.'),
    strength: L('Frontend: HTML, CSS, Thymeleaf og UX.', 'Frontend: HTML, CSS, Thymeleaf and UX.') },
  jakob: { name: 'Jakob', role: 'CTO',
    bio: L('Jakob er en meget flink mand: hjælpsom, klog og aldrig for travl til at tage telefonen. Han har set mange systemer vokse op og kan se, hvor en fejl gemmer sig, før du har åbnet koden. Når kontoret er gået hjem, spiller han guitar i et lille coverband. Han samler på vinylplader (mest Kim Larsen og Dire Straits) og har altid en playliste klar til en lang fejlsøgning. Han bliver aldrig sur, men han kan blive stille, hvis nogen skynder sig at skrive kode uden at tænke.', 'Jakob is a very kind man: helpful, clever and never too busy to pick up the phone. He has watched many systems grow up and can see where a bug is hiding before you have opened the code. When the office has gone home, he plays guitar in a small cover band. He collects vinyl records (mostly Kim Larsen and Dire Straits) and always has a playlist ready for a long debugging session. He never gets angry, but he can go quiet if someone rushes to write code without thinking.'),
    strength: L('Han har hjulpet dig som livline fra start. Som CTO giver han hele teamet +20 % og hjælper dig, når krakket kommer.', 'He has been your lifeline from the start. As CTO he gives the whole team +20% and helps you when the crash comes.') },
};

export function cast(level: number, staff: Staff): string {
  const cap = RULES.leaderCap[level] ?? 0;
  const candidates = [
    ...LEADERS.filter(l => cap > 0 && !staff.has(l.id) && level >= (RULES.leaderFromLevel[l.id] ?? 0)).map(l => ({ id: l.id as LeaderId | 'jakob', image: `<img src="${BIG_PORTRAITS[l.id][0]}" alt="${esc(l.name)}">`,
      weakness: WEAKNESS[l.id].what, from: RULES.leaderFromLevel[l.id] ?? 2, salary: salaryFor('leader', level) })),
    ...(level >= RULES.cto.availableFromLevel && !staff.cto ? [{ id: 'jakob' as const, image: JAKOB_PHOTO, weakness: L('Ingen. Han er for flink til at have en svaghed.', 'None. He is too kind to have a weakness.'), from: RULES.cto.availableFromLevel, salary: RULES.cto.salaryPerMonth }] : []),
  ];
  candidates.sort((a, b) => +(b.from === level) - +(a.from === level));   // de nye først
  const sentence = cap >= 4 ? L('I det sidste level kan du ansætte alle.', 'In the last level you can hire everyone.') : L(`I level ${level} kan du højst have <b class="amber">${cap} leder${cap === 1 ? '' : 'e'}</b> på holdet (du har ${staff.leaders.size}).`, `In level ${level} you can have at most <b class="amber">${cap} leader${cap === 1 ? '' : 's'}</b> on the team (you have ${staff.leaders.size}).`);
  return `<div class="dialog cast" role="dialog" aria-labelledby="t"><div class="cast-head"><h1 id="t">${L('Mød dem, du kan ansætte', 'Meet the people you can hire')}</h1><button data-cast autofocus>${L(`VIDERE TIL LEVEL ${level}`, `ON TO LEVEL ${level}`)}</button></div>
    <p>${sentence} ${L('Du ansætter dem under ANSÆT / FYR på skærmen, når levelet er i gang. En ansættelse koster en månedsløn.', `You hire them under HIRE / FIRE on the screen once the level is running. Hiring someone costs a month's salary.`)}</p>
    <div class="cast-grid">${candidates.map(c => { const p = PEOPLE[c.id]; return `<div class="cast-card">${c.image}
      <h3>${esc(p.name)} · ${esc(p.role)}${c.from === level ? ` <span class="new">${L('NY', 'NEW')}</span>` : ''}</h3>
      <p>${esc(p.bio)}</p><p><b>${L('Kan:', 'Good at:')}</b> ${esc(p.strength)}</p><p><b class="badtxt">${L('Svaghed:', 'Weakness:')}</b> ${esc(c.weakness)}</p><p class="dim">${kr(c.salary)}${L('/md', '/mo')}</p></div>`; }).join('')}</div></div>`;
}
