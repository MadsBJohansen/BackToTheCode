import { MODES, type Mode } from '../config/rules';
import { ROLES, type Role } from '../model/Role';
import type { LevelConfig } from '../model/types';
import type { SaveGame } from '../storage/SaveStore';
import { esc, kr } from './format';

/** Startskærmen i Back To the Code er computeren på skrivebordet, zoomet ind. Siderne er ren HTML; main.ts håndterer klik. */
export type MenuPage = 'main' | 'new' | 'role' | 'load' | 'story' | 'login' | 'train';

const back = '<button data-menu="main">TILBAGE</button>';
const date = (ms: number) => new Date(ms).toLocaleString('da-DK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const modeButtons = (act: string, chosen?: Mode) => (Object.keys(MODES) as Mode[]).map(m =>
  `<button class="big mode ${m === chosen ? 'chosen' : ''}" data-${act}="${m}">${MODES[m].name}</button>`).join('');

export function menuPage(page: MenuPage, saves: SaveGame[], levels: LevelConfig[], trainMode: Mode, confirmDelete?: string, loginError = false): string {
  const head = (path: string) => `<div class="dim">C:\\BILABONNEMENT&gt; ${path}<span class="blink">_</span></div>`;
  switch (page) {
    case 'main': {
      const last = saves[0];
      return `${head('menu')}
        <pre class="logo">BACK TO
THE CODE</pre>
        <p class="dim center">Året er 1984. Du er selvstændig softwareudvikler og har lige fået din første opgave. Du skal bygge Bilabonnements interne it-system. Kan du holde til presset?</p>
        <div class="home">
          ${last ? `<button class="big" data-continue="${last.id}">▶ FORTSÆT<small>${esc(last.name)} · level ${last.levelId} · ${MODES[last.mode].name} · ${kr(last.company.cash)}</small></button>` : ''}
          <button class="big" data-menu="new">NYT SPIL</button>
          <button class="big" data-menu="load">INDLÆS SPIL<small>${saves.length ? `${saves.length} gemte spil` : 'Ingen gemte spil endnu'}</small></button>
          <div class="menu2"><button data-menu="story">HISTORIEN</button><button data-menu="login">TRÆNING</button></div>
        </div>`;
    }
    case 'new':
      return `${head('nyt-spil')}<h2>Vælg sværhedsgrad</h2><div class="home">${modeButtons('mode')}</div>${back}`;
    case 'role':
      return `${head('vaelg-rolle')}<h2>Hvilken CEO-type er du?</h2>
        <p class="dim">Din rolle bestemmer, hvilke opgaver du får flest af, og giver dig en fordel og en ulempe.</p>
        <div class="roles">${(Object.keys(ROLES) as Role[]).map(r => `<button class="role" data-role="${r}"><b>${ROLES[r].name}</b>
          <small>${ROLES[r].tagline}</small>
          <span>Flest opgaver: <span class="amber">${ROLES[r].focus}</span></span>
          <span class="goodtxt">+ ${ROLES[r].perk}</span><span class="badtxt">− ${ROLES[r].con}</span></button>`).join('')}</div>
        <button data-menu="new">TILBAGE</button>`;
    case 'load':
      return `${head('gemte-spil')}<h2>Gemte spil</h2>
        ${saves.length ? `<div class="saves">${saves.map(s => `<div class="tcard"><b>${esc(s.name)}</b>
          <span class="dim">Level ${s.levelId} · ${esc(levels[s.levelId - 1].name)} ${levels[s.levelId - 1].year} · ${MODES[s.mode].name}${s.role ? ` · ${ROLES[s.role].name}` : ''}</span>
          <span class="dim">Egen kapital ${kr(s.company.cash)} · team ${s.staff.leaders.length + s.staff.employees.reduce((a, [, n]) => a + n, 0) + s.staff.outsourced + 1} · gemt ${date(s.savedAt)}</span>
          <span class="dim">${s.resume ? `Midt i levelet (${Math.floor(s.resume.now / 60_000)} min. inde)` : 'Fra starten af levelet'}</span>
          <span class="row"><button data-load="${s.id}">INDLÆS</button>
          <button class="danger" data-delete="${s.id}">${confirmDelete === s.id ? 'SIKKER? SLET' : 'SLET'}</button></span></div>`).join('')}</div>`
          : '<p class="dim">Ingen gemte spil endnu. Spillet gemmes automatisk, hver gang et nyt level starter, og i kaffepausen kan du gemme præcis, hvor du er.</p>'}
        ${back}`;
    case 'story':
      return `${head('historien')}<h2>Historien</h2><div class="story">
        <p>Danmark, 1984. Computere har grønne skærme, koden gemmes på disketter, og Kim Larsen topper hitlisterne.</p>
        <p>Internettet er ikke opfundet endnu. Hvis du sidder fast, kan du ikke google svaret. Du må ringe til en kollega, bladre i en tyk manual eller tænke selv.</p>
        <p>Du har en garage, en kaffemaskine og en kunde, der mest af alt vil slippe for sine kartotekskort og papirbunker.</p>
        <p>Men det her er ikke helt den fortid, du kender. Ude på DTU arbejder nogle forskere på noget, som ingen tror på endnu …</p>
        <p class="amber">Hvor langt når du?</p></div>${back}`;
    case 'login':
      return `${head('traening')}<h2>Træning</h2><p class="dim">Træning er kun for udviklerne. Skriv password.</p>
        <p><input id="pw" type="password" autocomplete="off" aria-label="Password"> <button data-trainlogin>LOG IND</button></p>
        ${loginError ? '<p class="amber">Forkert password.</p>' : ''}${back}`;
    case 'train':
      return `${head('traening')}<h2>Træning</h2><p class="dim">Start direkte i et level eller i AI-krakket. Træning gemmes kun, hvis du selv gemmer i kaffepausen.</p>
        <div class="menu2">${modeButtons('trainmode', trainMode).replace(/class="big mode/g, 'class="mode')}</div>
        <div class="levels">${levels.map(l => `<button class="big" data-train="${l.id}">LEVEL ${l.id}<small>${esc(l.name)} ${l.year}</small></button>`).join('')}
        <button class="big danger" data-train="crash">AI-KRAKKET<small>Slut-bossen år 2000</small></button></div>${back}`;
  }
}
