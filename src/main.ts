import './ui/game.css';
import { cast } from './ui/cast';
import { Game, type Carry } from './core/Game';
import { JsonTaskRepository } from './repository/JsonTaskRepository';
import { SqlRunner } from './sql/SqlRunner';
import { GameView } from './ui/GameView';
import { sound } from './ui/sound';
import { END_SCENES, TRANSITIONS } from './ui/art';
import { frontPage } from './ui/screens';
import { esc, kr } from './ui/format';
import { MODES, RULES, type Mode } from './config/rules';
import { Company } from './model/Company';
import { Staff } from './model/Staff';
import type { Role } from './model/Role';
import { LocalSaveStore, fromSave, toSave, type SaveGame } from './storage/SaveStore';
import { newSeed, seededRandom } from './core/random';
import { langButtons, menuPage, type MenuPage } from './ui/menu';
import level1 from './assets/level1.jpg';
import level2 from './assets/level2.jpg';
import level3 from './assets/level3.jpg';
import level4 from './assets/level4.jpg';
import level5 from './assets/level5.jpg';
import { L, lang, locale, setLang, type Lang } from './i18n';

interface LevelArt {
  background: string;
  /** skærmglasset i baggrundsbilledet: x, y, bredde, højde i 1280×800 */
  glass: [number, number, number, number];
  phone: 'brick' | 'flip';
  news: string;
  intro: string;
  callers: string[];
  senders: string[];
}

const LEVEL_ART: Record<number, LevelArt> = {
  1: { background: level1, glass: [410, 120, 460, 356], phone: 'brick',
       news: L('COMPUTERWORLD 1984 · Lille garagefirma bygger nyt it-system til Bilabonnement', 'COMPUTERWORLD 1984 · Small garage company builds new IT system for Bilabonnement'),
       intro: L('Du er alene i en garage. Tag opgaver fra SCRUM-boardet, tag telefonen og svar på mails. Hold Bilabonnement glade. Jakob kan hjælpe – men hjælp er aldrig gratis.', 'You are alone in a garage. Take tasks from the SCRUM board, pick up the phone and answer your mail. Keep Bilabonnement happy. Jakob can help – but help is never free.'),
       callers: ['Product Owner'], senders: ['Product Owner', 'Dataregistrering', 'Datatilsynet', 'SKAT'] },
  2: { background: level2, glass: [410, 74, 460, 400], phone: 'brick',
       news: L('BØRSEN 1987 · Bilabonnement åbner i Aarhus – systemet kører stabilt', 'BØRSEN 1987 · Bilabonnement opens in Aarhus – the system runs smoothly'),
       intro: L('Firmaet vokser og er flyttet ind i et lager. Nu kan du ansætte folk, og de skal have løn hver måned. Tre talenter vil gerne arbejde for dig. Og der går rygter fra DTU …', 'The company is growing and has moved into a warehouse. Now you can hire people, and they have to be paid every month. Three talents want to work for you. And there are rumors from DTU …'),
       callers: ['Product Owner', 'Dataregistrering'], senders: ['Product Owner', 'Dataregistrering', 'Datatilsynet', 'SKAT'] },
  3: { background: level3, glass: [410, 75, 460, 360], phone: 'brick',
       news: L('BERLINGSKE 1991 · Claus er tændt: Dansk AI taler med forskerne', 'BERLINGSKE 1991 · Claus is switched on: Danish AI talks to the scientists'),
       intro: L('Claus er tændt – verdens første AI. En mand ved navn aL, der var med til at tænde Claus på DTU, banker på døren. Og nogen derude vil gerne have fat i jeres data …', `Claus is switched on – the world's first AI. A man named aL, who helped switch Claus on at DTU, is knocking on the door. And someone out there wants to get hold of your data …`),
       callers: ['Product Owner', 'Dataregistrering', 'Skadeteam'], senders: ['Product Owner', 'Dataregistrering', 'Skadeteam', 'Datatilsynet', 'SKAT'] },
  4: { background: level4, glass: [425, 89, 430, 334], phone: 'flip',
       news: L('WIRED 1996 · Claus-assistenter skriver nu halvdelen af al kode', 'WIRED 1996 · Claus assistants now write half of all code'),
       intro: L('Claus-assistenter skriver halvdelen af koden, og færre og færre læser den. Det går stærkt. Måske for stærkt.', 'Claus assistants write half the code, and fewer and fewer people read it. Things are moving fast. Maybe too fast.'),
       callers: ['Product Owner', 'Skadeteam', 'Forretningsudvikler'], senders: ['Product Owner', 'Dataregistrering', 'Forretningsudvikler', 'Datatilsynet', 'SKAT'] },
  5: { background: level5, glass: [392, 88, 496, 343], phone: 'flip',
       news: L('WALL STREET JOURNAL 2000 · Bilabonnement er verdens mest omtalte AI-succes', `WALL STREET JOURNAL 2000 · Bilabonnement is the world's most talked-about AI success`),
       intro: L('Du er CEO i New York, aktien flyver, og Jakob vil gerne være din CTO. Hvad kan gå galt?', 'You are CEO in New York, the stock is soaring, and Jakob would like to be your CTO. What could go wrong?'),
       callers: ['Product Owner', 'Forretningsudvikler', 'Ledelsen'], senders: ['Product Owner', 'Forretningsudvikler', 'Ledelsen', 'Datatilsynet', 'SKAT'] },
};

document.documentElement.lang = lang;
const repo = new JsonTaskRepository();
let stage = document.getElementById('stage')!;
const runnerReady = SqlRunner.create();
const saves = new LocalSaveStore();

// skalerer 1280×800-scenen, så den passer til vinduet
const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1280, innerHeight / 800)})`; };
addEventListener('resize', fit); fit();

/** ny, tom scene, så klik-lyttere fra et tidligere level eller menuen ikke hænger ved */
function freshStage(glass: [number, number, number, number]): HTMLElement {
  const next = stage.cloneNode(false) as HTMLElement;
  stage.replaceWith(next); stage = next;
  const [gx, gy, gw, gh] = glass;
  stage.style.cssText = `--gx:${gx}px;--gy:${gy}px;--gw:${gw}px;--gh:${gh}px`;
  fit();
  return stage;
}

/** det spil, der spilles nu: hvilken save det hører til, og sværhedsgraden */
let session: { slotId?: string; name: string; mode: Mode; role?: Role } = { name: L('Træning', 'Training'), mode: 'medium' };
let chosenMode: Mode = 'medium';
/** levelets startpunkt; det er det, der gemmes */
let checkpoint: SaveGame | null = null;
let trainMode: Mode = 'medium';
/** træning kræver password; det huskes, så længe siden er åben */
let trainUnlocked = false;
const TRAINING_PASSWORD = 'gruppe4';   // shortcut: står i klientkoden, kan læses af alle; flyt til serveren i en database-version
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function title(page: MenuPage = 'main', confirmDelete?: string, loginError = false): void {
  if (page === 'login' && trainUnlocked) page = 'train';
  clearInterval(loop);
  sound.stopAmbience(); sound.ring(false);
  const st = freshStage(LEVEL_ART[1].glass);
  st.innerHTML = `<img class="bg" src="${LEVEL_ART[1].background}" alt="">
    <section class="glass zoom title" aria-label="${L('Computerskærm', 'Computer screen')}"><div id="screen">${menuPage(page, saves.list(), repo.levels(), trainMode, confirmDelete, loginError)}</div><div class="langs" role="group" aria-label="Sprog / Language">${langButtons('data-lang', true)}</div></section>
    <div class="ticker"><span class="tag">${L('AVIS', 'NEWS')}</span><span>${esc(LEVEL_ART[1].news)}</span></div>`;
  st.onclick = e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.lang) setLang(d.lang as Lang);
    else if (d.menu) title(d.menu as MenuPage);
    else if ('trainlogin' in d) login();
    else if (d.mode) { chosenMode = d.mode as Mode; title('role'); }
    else if (d.role) { session = { slotId: newId(), name: L(`Spil ${saves.list().length + 1}`, `Game ${saves.list().length + 1}`), mode: chosenMode, role: d.role as Role }; play(1); }
    else if (d.continue || d.load) load(saves.list().find(s => s.id === (d.continue ?? d.load))!);
    else if (d.delete) {
      if (confirmDelete === d.delete) { saves.remove(d.delete); title('load'); } else title('load', d.delete);
    }
    else if (d.trainmode) { trainMode = d.trainmode as Mode; title('train'); }
    else if (d.train) {
      session = { name: L('Træning', 'Training'), mode: trainMode };
      const trainCarry = (level: number): Carry => ({ company: Object.assign(new Company(), { cash: RULES.trainingCash[level - 1] }), staff: new Staff() });
      if (d.train === 'crash') play(5, trainCarry(5), true); else play(+d.train, +d.train > 1 ? trainCarry(+d.train) : undefined);
    }
  };
  const pw = st.querySelector<HTMLInputElement>('#pw');
  const login = () => { if (pw?.value === TRAINING_PASSWORD) { trainUnlocked = true; title('train'); } else title('login', undefined, true); };
  if (pw) { pw.focus(); pw.onkeydown = e => { if (e.key === 'Enter') login(); }; }
  else st.querySelector<HTMLElement>('#screen button')?.focus();
}

function load(save: SaveGame): void {
  session = { slotId: save.id, name: save.name, mode: save.mode, role: save.role };
  play(save.levelId, fromSave(save), save.resume?.crashOnly, save.resume);
}

/** det spil, der fortsætter, når siden er genindlæst på et nyt sprog */
const RESUME = 'back-to-the-code.resume';

let loop = 0;
async function play(levelId: number, carry?: Carry, crashOnly = false, resume?: SaveGame['resume']): Promise<void> {
  const runner = await runnerReady;
  const base = repo.levels().find(l => l.id === levelId)!, art = LEVEL_ART[levelId], mode = session.mode;
  // et tabt level spilles forfra med det firma og team, man havde, da levelet startede
  const snapshot = carry && { cash: carry.company.cash, lines: carry.company.linesShipped };
  // samme seed + samme klik = samme spil; derfor kan et gemt level spilles frem til, hvor man slap
  const seed = resume?.seed ?? newSeed();
  const game = new Game(base, repo, (t, sql) => runner.grade(t, sql), art, carry, { crashOnly, mode, role: session.role, rng: seededRandom(seed) });
  const level = game.level;
  checkpoint = toSave(session.slotId ?? newId(), session.name, levelId, mode, game.carry, Date.now(), session.role);
  if (session.slotId && !resume) saves.put(checkpoint);   // autosave, når et level starter (ikke under træning)
  const menu = {
    save(asNew: boolean): string {
      if (!checkpoint) return L('Der er ikke noget at gemme endnu.', 'There is nothing to save yet.');
      if (asNew || !session.slotId) session = { ...session, slotId: newId(), name: asNew && session.slotId ? L(`${session.name} (kopi)`, `${session.name} (copy)`) : L(`Spil ${saves.list().length + 1}`, `Game ${saves.list().length + 1}`) };
      const now = game.clock.now;
      saves.put({ ...checkpoint, id: session.slotId!, name: session.name, savedAt: Date.now(),
        resume: { seed, now, actions: [...view.actions], crashOnly } });
      return L(`Gemt som »${session.name}« – level ${checkpoint.levelId}, ${Math.floor(now / 60_000)} min. inde.`, `Saved as "${session.name}" – level ${checkpoint.levelId}, ${Math.floor(now / 60_000)} min in.`);
    },
    quit: () => title(),
    language(next: Lang): void {
      menu.save(false);
      try { sessionStorage.setItem(RESUME, session.slotId!); } catch { /* så vælger man selv FORTSÆT i menuen */ }
      setLang(next);
    },
  };
  const view = new GameView(freshStage(art.glass), game, runner.schema(), art, menu);
  game.bus.on('levelEnded', e => ended(e));
  sound.ambience(levelId, !!resume || crashOnly);
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;   // til test i browseren under npm run dev
  if (resume) { view.replay(resume.actions, resume.now); start(game, view); }   // står i kaffepausen, hvor der blev gemt
  else if (crashOnly) start(game, view);   // GameView viser selv krakkets intro, og spillet venter på den
  else {
    const intro = () => {
    view.showOverlay(`<div class="dialog intro" role="dialog" aria-labelledby="t"><h1 id="t">${level.year} · Level ${level.id} · ${esc(level.name)}</h1>
      <div class="paper">${frontPage(art.news.split(` ${level.year}`)[0], art.news.split(' · ')[1], `news-${level.id}-1`, level.year)}</div>
      <p>${esc(art.intro)}</p>
      <p>${L(`Sprint planning: Product Owner har lagt <b class="amber">${level.sprintTasks} tasks</b> på SCRUM-boardet. Løs dem alle for at vinde levelet. Der er ingen tidsgrænse, men en måned varer <b class="amber">${(game.level.monthMs ?? 60_000) / 60_000} minutter</b>, og så skal lønnen betales.`, `Sprint planning: The Product Owner has put <b class="amber">${level.sprintTasks} tasks</b> on the SCRUM board. Solve them all to win the level. There is no time limit, but a month lasts <b class="amber">${(game.level.monthMs ?? 60_000) / 60_000} minutes</b>, and then the salaries are due.`)}</p>
      <p class="dim">${esc(session.name)} · ${MODES[mode].name}${carry ? L(` · egen kapital: ${kr(game.company.cash)}`, ` · equity: ${kr(game.company.cash)}`) : ''}</p>
      <button data-start autofocus>START</button> <button data-quit>${L('HOVEDMENU', 'MAIN MENU')}</button></div>`);
    stage.querySelector<HTMLElement>('[data-quit]')!.onclick = () => title();
    const startBtn = stage.querySelector<HTMLElement>('[data-start]')!;
    startBtn.onclick = () => { view.showOverlay(''); sound.play('boot'); start(game, view); };
    startBtn.focus();
    };
    // før levelet: præsentation af dem, man kan ansætte (store billeder)
    if (level.canHire && cast(level.id, game.staff).includes('cast-card')) {
      view.showOverlay(cast(level.id, game.staff));
      stage.querySelector<HTMLElement>('[data-cast]')!.onclick = intro;
      stage.querySelector<HTMLElement>('[data-cast]')!.focus();
    } else intro();
  }

  function ended({ won, reason, fired }: { won: boolean; reason: string; fired?: boolean }): void {
    clearInterval(loop);
    sound.ring(false); sound.play(won ? 'fanfare' : 'lose');
    const c = game.company, last = levelId === 5, crashLost = !won && !!game.crash?.done;
    const title_ = won ? (last ? L('Du har vundet spillet!', 'You have won the game!') : L(`Level ${level.id} klaret!`, `Level ${level.id} cleared!`)) : fired ? L('GAME OVER – du er fyret!', `GAME OVER – you're fired!`) : crashLost ? L('Bilabonnement gik ned med AI-krakket', 'Bilabonnement went down with the AI crash') : L('Levelet er tabt', 'You lost the level');
    view.showOverlay(`<div class="dialog" role="dialog" aria-labelledby="t"><h1 id="t" class="${won ? '' : fired ? 'badtxt' : 'amber'}">${title_}</h1>
      <img class="scene" src="${won ? (last ? END_SCENES.victory : TRANSITIONS[levelId - 1]) : crashLost ? END_SCENES.crash : END_SCENES.bankrupt}" alt="">
      <p>${esc(reason)}</p><p>${L('Egen kapital:', 'Equity:')} ${kr(c.cash)} · ${L('Kodelinjer:', 'Lines of code:')} ${c.linesShipped.toLocaleString(locale)} · Team: ${game.staff.headcount + 1}</p>
      ${game.score.total ? `<div class="grade"><b>${game.score.grade.mark}</b><span>${esc(game.score.grade.text)}<br><small>${L(`${game.score.right} af ${game.score.total} svar rigtige · længste række: ${game.score.best}`, `${game.score.right} of ${game.score.total} answers right · longest streak: ${game.score.best}`)}</small>
        ${game.score.practice.length ? `<br><small>${L('Øv dig på:', 'Practice:')} ${esc(game.score.practice.join(', '))}</small>` : ''}</span></div>` : ''}
      ${won && last ? `<p>${L('Fra en garage i 1984 til Manhattan i 2000. Da AI’en lavede kludder i det hele, var du udvikleren, der stadig forstod koden. Back To the Code!', 'From a garage in 1984 to Manhattan in 2000. When the AI made a mess of everything, you were the developer who still understood the code. Back To the Code!')}</p>` : ''}
      <button data-next autofocus>${won ? (last ? L('HOVEDMENU', 'MAIN MENU') : L(`VIDERE TIL LEVEL ${levelId + 1}`, `ON TO LEVEL ${levelId + 1}`)) : crashLost ? L('PRØV KRAKKET IGEN', 'TRY THE CRASH AGAIN') : L('PRØV LEVELET IGEN', 'TRY THE LEVEL AGAIN')}</button>
      ${won && last ? '' : `<button data-quit>${L('HOVEDMENU', 'MAIN MENU')}</button>`}</div>`);
    const quit = stage.querySelector<HTMLElement>('[data-quit]');
    if (quit) quit.onclick = () => title();
    const next = stage.querySelector<HTMLElement>('[data-next]')!;
    next.onclick = () => {
      if (won) return last ? title() : play(levelId + 1, game.carry);
      if (crashLost) { game.company.cash = game.crashCash; return play(5, game.carry, true); }
      if (carry && snapshot) { carry.company.cash = snapshot.cash; carry.company.linesShipped = snapshot.lines; }
      play(levelId, carry);
    };
    next.focus();
  }
}

function start(game: Game, view: GameView): void {
  let last = performance.now();
  clearInterval(loop);
  loop = window.setInterval(() => {
    const now = performance.now();
    game.clock.paused = document.hidden || view.paused;   // står stille, når fanen er skjult eller man holder kaffepause
    game.clock.tick(now - last); last = now;
    view.tick();
  }, 250);
}

// Under udvikling (npm run dev): #level-3 eller ?level=3 starter direkte i et level, #crash i AI-krakket.
// I det byggede spil går træning kun gennem menuen med password.
const dev = import.meta.env.DEV;
const wanted = !dev ? 0 : Number(location.hash.match(/^#level-(\d)$/)?.[1] ?? new URLSearchParams(location.search).get('level'));
if (dev && (location.hash === '#crash' || new URLSearchParams(location.search).has('crash'))) play(5, undefined, true);
else if (wanted >= 1 && wanted <= 5) play(wanted);
else {
  let id: string | null = null;
  try { id = sessionStorage.getItem(RESUME); sessionStorage.removeItem(RESUME); } catch { /* ingen adgang */ }
  const save = saves.list().find(s => s.id === id);
  if (save) load(save); else title();
}

document.addEventListener('pointerdown', () => { sound.unlock(); sound.mouse(false); }, true);
document.addEventListener('pointerup', () => sound.mouse(true), true);
document.addEventListener('keydown', e => { sound.unlock(); if (!e.repeat) sound.key(e.code); }, true);
document.addEventListener('keyup', e => sound.key(e.code, true), true);
// A, B og C (eller 1, 2 og 3) vælger et svar, når man ikke er ved at skrive i et felt
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.target as Element).matches('input, textarea') || document.querySelector('#overlay.on')) return;
  const i = e.key.length === 1 ? 'abc123'.indexOf(e.key.toLowerCase()) : -1;
  if (i >= 0) document.querySelectorAll<HTMLButtonElement>('#screen .opt')[i % 3]?.click();
});
let hovered: Element | null = null;
document.addEventListener('mouseover', e => {   // et lille klik, når musen kommer ind over en knap (ikke for hvert barn-element)
  const b = (e.target as Element).closest?.('button:not([disabled]), summary');
  if (b && b !== hovered) sound.play('hover');
  hovered = b ?? null;
});

