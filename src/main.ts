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
import { menuPage, type MenuPage } from './ui/menu';
import level1 from './assets/level1.jpg';
import level2 from './assets/level2.jpg';
import level3 from './assets/level3.jpg';
import level4 from './assets/level4.jpg';
import level5 from './assets/level5.jpg';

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
       news: 'COMPUTERWORLD 1984 · Lille garagefirma bygger nyt it-system til Bilabonnement',
       intro: 'Du er alene i en garage. Tag opgaver fra SCRUM-boardet, tag telefonen og svar på mails. Hold Bilabonnement glade. Jakob kan hjælpe – men hjælp er aldrig gratis.',
       callers: ['Product Owner'], senders: ['Product Owner', 'Dataregistrering', 'Datatilsynet', 'SKAT'] },
  2: { background: level2, glass: [410, 74, 460, 400], phone: 'brick',
       news: 'BØRSEN 1987 · Bilabonnement åbner i Aarhus – systemet kører stabilt',
       intro: 'Firmaet vokser og er flyttet ind i et lager. Nu kan du ansætte folk, og de skal have løn hver måned. Tre talenter vil gerne arbejde for dig. Og der går rygter fra DTU …',
       callers: ['Product Owner', 'Dataregistrering'], senders: ['Product Owner', 'Dataregistrering', 'Datatilsynet', 'SKAT'] },
  3: { background: level3, glass: [410, 75, 460, 360], phone: 'brick',
       news: 'BERLINGSKE 1991 · Claus er tændt: Dansk AI taler med forskerne',
       intro: 'Claus er tændt – verdens første AI. En mand ved navn aL, der var med til at tænde Claus på DTU, banker på døren. Og nogen derude vil gerne have fat i jeres data …',
       callers: ['Product Owner', 'Dataregistrering', 'Skadeteam'], senders: ['Product Owner', 'Dataregistrering', 'Skadeteam', 'Datatilsynet', 'SKAT'] },
  4: { background: level4, glass: [425, 89, 430, 334], phone: 'flip',
       news: 'WIRED 1996 · Claus-assistenter skriver nu halvdelen af al kode',
       intro: 'Claus-assistenter skriver halvdelen af koden, og færre og færre læser den. Det går stærkt. Måske for stærkt.',
       callers: ['Product Owner', 'Skadeteam', 'Forretningsudvikler'], senders: ['Product Owner', 'Dataregistrering', 'Forretningsudvikler', 'Datatilsynet', 'SKAT'] },
  5: { background: level5, glass: [392, 88, 496, 343], phone: 'flip',
       news: 'WALL STREET JOURNAL 2000 · Bilabonnement er verdens mest omtalte AI-succes',
       intro: 'Du er CEO i New York, aktien flyver, og Jakob vil gerne være din CTO. Hvad kan gå galt?',
       callers: ['Product Owner', 'Forretningsudvikler', 'Ledelsen'], senders: ['Product Owner', 'Forretningsudvikler', 'Ledelsen', 'Datatilsynet', 'SKAT'] },
};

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
let session: { slotId?: string; name: string; mode: Mode; role?: Role } = { name: 'Træning', mode: 'medium' };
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
    <section class="glass zoom title" aria-label="Computerskærm"><div id="screen">${menuPage(page, saves.list(), repo.levels(), trainMode, confirmDelete, loginError)}</div></section>
    <div class="ticker"><span class="tag">AVIS</span><span>${esc(LEVEL_ART[1].news)}</span></div>`;
  st.onclick = e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.menu) title(d.menu as MenuPage);
    else if ('trainlogin' in d) login();
    else if (d.mode) { chosenMode = d.mode as Mode; title('role'); }
    else if (d.role) { session = { slotId: newId(), name: `Spil ${saves.list().length + 1}`, mode: chosenMode, role: d.role as Role }; play(1); }
    else if (d.continue || d.load) {
      const save = saves.list().find(s => s.id === (d.continue ?? d.load))!;
      session = { slotId: save.id, name: save.name, mode: save.mode, role: save.role };
      play(save.levelId, fromSave(save), save.resume?.crashOnly, save.resume);
    }
    else if (d.delete) {
      if (confirmDelete === d.delete) { saves.remove(d.delete); title('load'); } else title('load', d.delete);
    }
    else if (d.trainmode) { trainMode = d.trainmode as Mode; title('train'); }
    else if (d.train) {
      session = { name: 'Træning', mode: trainMode };
      const trainCarry = (level: number): Carry => ({ company: Object.assign(new Company(), { cash: RULES.trainingCash[level - 1] }), staff: new Staff() });
      if (d.train === 'crash') play(5, trainCarry(5), true); else play(+d.train, +d.train > 1 ? trainCarry(+d.train) : undefined);
    }
  };
  const pw = st.querySelector<HTMLInputElement>('#pw');
  const login = () => { if (pw?.value === TRAINING_PASSWORD) { trainUnlocked = true; title('train'); } else title('login', undefined, true); };
  if (pw) { pw.focus(); pw.onkeydown = e => { if (e.key === 'Enter') login(); }; }
  else st.querySelector<HTMLElement>('#screen button')?.focus();
}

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
      if (!checkpoint) return 'Der er ikke noget at gemme endnu.';
      if (asNew || !session.slotId) session = { ...session, slotId: newId(), name: asNew && session.slotId ? `${session.name} (kopi)` : `Spil ${saves.list().length + 1}` };
      const now = game.clock.now;
      saves.put({ ...checkpoint, id: session.slotId!, name: session.name, savedAt: Date.now(),
        resume: { seed, now, actions: [...view.actions], crashOnly } });
      return `Gemt som »${session.name}« – level ${checkpoint.levelId}, ${Math.floor(now / 60_000)} min. inde.`;
    },
    quit: () => title(),
  };
  const view = new GameView(freshStage(art.glass), game, runner.schema(), art, menu);
  game.bus.on('levelEnded', e => ended(e));
  sound.ambience(levelId);
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;   // til test i browseren under npm run dev
  if (resume) { view.replay(resume.actions, resume.now); start(game, view); }   // står i kaffepausen, hvor der blev gemt
  else if (crashOnly) start(game, view);   // GameView viser selv krakkets intro, og spillet venter på den
  else {
    const intro = () => {
    view.showOverlay(`<div class="dialog intro" role="dialog" aria-labelledby="t"><h1 id="t">${level.year} · Level ${level.id} · ${esc(level.name)}</h1>
      <div class="paper">${frontPage(art.news.split(` ${level.year}`)[0], art.news.split(' · ')[1], `news-${level.id}-1`, level.year)}</div>
      <p>${esc(art.intro)}</p>
      <p>Sprint planning: Product Owner har lagt <b class="amber">${level.sprintTasks} tasks</b> på SCRUM-boardet. Løs dem alle for at vinde levelet. Der er ingen tidsgrænse, men en måned varer <b class="amber">${(game.level.monthMs ?? 60_000) / 60_000} minutter</b>, og så skal lønnen betales.</p>
      <p class="dim">${esc(session.name)} · ${MODES[mode].name}${carry ? ` · egen kapital: ${kr(game.company.cash)}` : ''}</p>
      <button data-start autofocus>START</button> <button data-quit>HOVEDMENU</button></div>`);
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
    const title_ = won ? (last ? 'Du har vundet spillet!' : `Level ${level.id} klaret!`) : fired ? 'GAME OVER – du er fyret!' : crashLost ? 'Bilabonnement gik ned med AI-krakket' : 'Levelet er tabt';
    view.showOverlay(`<div class="dialog" role="dialog" aria-labelledby="t"><h1 id="t" class="${won ? '' : fired ? 'badtxt' : 'amber'}">${title_}</h1>
      <img class="scene" src="${won ? (last ? END_SCENES.victory : TRANSITIONS[levelId - 1]) : crashLost ? END_SCENES.crash : END_SCENES.bankrupt}" alt="">
      <p>${esc(reason)}</p><p>Egen kapital: ${kr(c.cash)} · Kodelinjer: ${c.linesShipped.toLocaleString('da-DK')} · Team: ${game.staff.headcount + 1}</p>
      ${game.score.total ? `<div class="grade"><b>${game.score.grade.mark}</b><span>${esc(game.score.grade.text)}<br><small>${game.score.right} af ${game.score.total} svar rigtige · længste række: ${game.score.best}</small>
        ${game.score.practice.length ? `<br><small>Øv dig på: ${esc(game.score.practice.join(', '))}</small>` : ''}</span></div>` : ''}
      ${won && last ? '<p>Fra en garage i 1984 til Manhattan i 2000. Da AI’en lavede kludder i det hele, var du udvikleren, der stadig forstod koden. Back To the Code!</p>' : ''}
      <button data-next autofocus>${won ? (last ? 'HOVEDMENU' : `VIDERE TIL LEVEL ${levelId + 1}`) : crashLost ? 'PRØV KRAKKET IGEN' : 'PRØV LEVELET IGEN'}</button>
      ${won && last ? '' : '<button data-quit>HOVEDMENU</button>'}</div>`);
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
else title();

document.addEventListener('pointerdown', () => sound.unlock(), true);
document.addEventListener('keydown', () => sound.unlock(), true);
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
document.addEventListener('click', e => { if ((e.target as Element).closest?.('button, summary')) sound.play('click'); }, true);

