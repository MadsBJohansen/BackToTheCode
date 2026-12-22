import { MODES, type Mode } from '../config/rules';
import { ROLES, type Role } from '../model/Role';
import type { LevelConfig } from '../model/types';
import type { SaveGame } from '../storage/SaveStore';
import { esc, kr } from './format';
import { L, LANGS, lang, locale, type Lang } from '../i18n';

/** Startskærmen i Back To the Code er computeren på skrivebordet, zoomet ind. Siderne er ren HTML; main.ts håndterer klik. */
export type MenuPage = 'main' | 'new' | 'role' | 'load' | 'story' | 'login' | 'train';

const back = `<button data-menu="main">${L('TILBAGE', 'BACK')}</button>`;
const date = (ms: number) => new Date(ms).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const modeButtons = (act: string, chosen?: Mode) => (Object.keys(MODES) as Mode[]).map(m =>
  `<button class="big mode ${m === chosen ? 'chosen' : ''}" data-${act}="${m}">${MODES[m].name}</button>`).join('');

/** Dansk / English; det valgte sprog er grønt */
export const langButtons = (attr: string) => (Object.keys(LANGS) as Lang[]).map(l =>
  `<button ${attr}="${l}" lang="${l}" class="${l === lang ? 'ok' : ''}" aria-pressed="${l === lang}">${LANGS[l]}</button>`).join(' ');

export function menuPage(page: MenuPage, saves: SaveGame[], levels: LevelConfig[], trainMode: Mode, confirmDelete?: string, loginError = false): string {
  const head = (path: string) => `<div class="dim">C:\\BILABONNEMENT&gt; ${path}<span class="blink">_</span></div>`;
  switch (page) {
    case 'main': {
      const last = saves[0];
      return `${head('menu')}
        <pre class="logo">BACK TO
THE CODE</pre>
        <p class="dim center">${L('Året er 1984. Du er selvstændig softwareudvikler og har lige fået din første opgave. Du skal bygge Bilabonnements interne it-system. Kan du holde til presset?', 'The year is 1984. You are a freelance software developer and have just been given your first job. You are going to build the internal IT system for Bilabonnement, a Danish car subscription company. Can you handle the pressure?')}</p>
        <div class="home">
          ${last ? `<button class="big" data-continue="${last.id}">▶ ${L('FORTSÆT', 'CONTINUE')}<small>${esc(last.name)} · level ${last.levelId} · ${MODES[last.mode].name} · ${kr(last.company.cash)}</small></button>` : ''}
          <button class="big" data-menu="new">${L('NYT SPIL', 'NEW GAME')}</button>
          <button class="big" data-menu="load">${L('INDLÆS SPIL', 'LOAD GAME')}<small>${saves.length ? L(`${saves.length} gemte spil`, `${saves.length} saved ${saves.length === 1 ? 'game' : 'games'}`) : L('Ingen gemte spil endnu', 'No saved games yet')}</small></button>
          <div class="menu2"><button data-menu="story">${L('HISTORIEN', 'THE STORY')}</button><button data-menu="login">${L('TRÆNING', 'TRAINING')}</button></div>
          <div class="menu2" role="group" aria-label="Sprog / Language">${langButtons('data-lang')}</div>
        </div>`;
    }
    case 'new':
      return `${head(L('nyt-spil', 'new-game'))}<h2>${L('Vælg sværhedsgrad', 'Choose difficulty')}</h2><div class="home">${modeButtons('mode')}</div>${back}`;
    case 'role':
      return `${head(L('vaelg-rolle', 'choose-role'))}<h2>${L('Hvilken CEO-type er du?', 'What kind of CEO are you?')}</h2>
        <p class="dim">${L('Din rolle bestemmer, hvilke opgaver du får flest af, og giver dig en fordel og en ulempe.', 'Your role decides which tasks you get the most of and gives you one advantage and one disadvantage.')}</p>
        <div class="roles">${(Object.keys(ROLES) as Role[]).map(r => `<button class="role" data-role="${r}"><b>${ROLES[r].name}</b>
          <small>${ROLES[r].tagline}</small>
          <span>${L('Flest opgaver:', 'Most tasks:')} <span class="amber">${ROLES[r].focus}</span></span>
          <span class="goodtxt">+ ${ROLES[r].perk}</span><span class="badtxt">− ${ROLES[r].con}</span></button>`).join('')}</div>
        <button data-menu="new">${L('TILBAGE', 'BACK')}</button>`;
    case 'load':
      return `${head(L('gemte-spil', 'saved-games'))}<h2>${L('Gemte spil', 'Saved games')}</h2>
        ${saves.length ? `<div class="saves">${saves.map(s => `<div class="tcard"><b>${esc(s.name)}</b>
          <span class="dim">Level ${s.levelId} · ${esc(levels[s.levelId - 1].name)} ${levels[s.levelId - 1].year} · ${MODES[s.mode].name}${s.role ? ` · ${ROLES[s.role].name}` : ''}</span>
          <span class="dim">${L('Egen kapital', 'Equity')} ${kr(s.company.cash)} · team ${s.staff.leaders.length + s.staff.employees.reduce((a, [, n]) => a + n, 0) + s.staff.outsourced + 1} · ${L(`gemt ${date(s.savedAt)}`, `saved ${date(s.savedAt)}`)}</span>
          <span class="dim">${s.resume ? L(`Midt i levelet (${Math.floor(s.resume.now / 60_000)} min. inde)`, `In the middle of the level (${Math.floor(s.resume.now / 60_000)} min in)`) : L('Fra starten af levelet', 'From the start of the level')}</span>
          <span class="row"><button data-load="${s.id}">${L('INDLÆS', 'LOAD')}</button>
          <button class="danger" data-delete="${s.id}">${confirmDelete === s.id ? L('SIKKER? SLET', 'SURE? DELETE') : L('SLET', 'DELETE')}</button></span></div>`).join('')}</div>`
          : `<p class="dim">${L('Ingen gemte spil endnu. Spillet gemmes automatisk, hver gang et nyt level starter, og i kaffepausen kan du gemme præcis, hvor du er.', 'No saved games yet. The game is saved automatically every time a new level starts, and in the coffee break you can save exactly where you are.')}</p>`}
        ${back}`;
    case 'story':
      return `${head(L('historien', 'the-story'))}<h2>${L('Historien', 'The story')}</h2><div class="story">
        <p>${L('Danmark, 1984. Computere har grønne skærme, koden gemmes på disketter, og Kim Larsen topper hitlisterne.', 'Denmark, 1984. Computers have green screens, code is saved on floppy disks, and Kim Larsen tops the Danish charts.')}</p>
        <p>${L('Internettet er ikke opfundet endnu. Hvis du sidder fast, kan du ikke google svaret. Du må ringe til en kollega, bladre i en tyk manual eller tænke selv.', `The web hasn't been invented yet. If you get stuck, you can't google the answer. You have to call a colleague, leaf through a thick manual or think for yourself.`)}</p>
        <p>${L('Du har en garage, en kaffemaskine og en kunde, der mest af alt vil slippe for sine kartotekskort og papirbunker.', 'You have a garage, a coffee machine and a client who most of all wants to get rid of index cards and piles of paper.')}</p>
        <p>${L('Men det her er ikke helt den fortid, du kender. Ude på DTU arbejder nogle forskere på noget, som ingen tror på endnu …', `But this isn't quite the past you know. Out at DTU, the Technical University of Denmark, some researchers are working on something nobody believes in yet …`)}</p>
        <p class="amber">${L('Hvor langt når du?', 'How far will you get?')}</p></div>${back}`;
    case 'login':
      return `${head(L('traening', 'training'))}<h2>${L('Træning', 'Training')}</h2><p class="dim">${L('Træning er kun for udviklerne. Skriv password.', 'Training is only for the developers. Enter the password.')}</p>
        <p><input id="pw" type="password" autocomplete="off" aria-label="Password"> <button data-trainlogin>${L('LOG IND', 'LOG IN')}</button></p>
        ${loginError ? `<p class="amber">${L('Forkert password.', 'Wrong password.')}</p>` : ''}${back}`;
    case 'train':
      return `${head(L('traening', 'training'))}<h2>${L('Træning', 'Training')}</h2><p class="dim">${L('Start direkte i et level eller i AI-krakket. Træning gemmes kun, hvis du selv gemmer i kaffepausen.', 'Start directly in a level or in the AI crash. Training is only saved if you save it yourself in the coffee break.')}</p>
        <div class="menu2">${modeButtons('trainmode', trainMode).replace(/class="big mode/g, 'class="mode')}</div>
        <div class="levels">${levels.map(l => `<button class="big" data-train="${l.id}">LEVEL ${l.id}<small>${esc(l.name)} ${l.year}</small></button>`).join('')}
        <button class="big danger" data-train="crash">${L('AI-KRAKKET', 'THE AI CRASH')}<small>${L('Slut-bossen år 2000', 'The final boss, year 2000')}</small></button></div>${back}`;
  }
}
