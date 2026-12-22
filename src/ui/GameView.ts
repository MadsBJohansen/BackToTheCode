import type { PlayerAction } from '../storage/SaveStore';
import type { Game } from '../core/Game';
import { FixTask } from '../model/tasks/FixTask';
import type { StatementTask } from '../model/tasks/StatementTask';
import { ROLES } from '../model/Role';
import { RULES, salaryFor, type Improvement } from '../config/rules';
import { HINT_NAMES } from '../systems/InvestorHintSystem';
import * as S from './screens';
import type { ScreenView } from './screens';
import { esc, kr, mmss, pct } from './format';
import { sound } from './sound';
import { setUiScale, uiScale } from './uiScale';
import { BRICK_PHONE, FLIP_PHONE, JAKOB, PORTRAITS, TEAM_PORTRAITS } from './art';
import { LEADERS, type LeaderId } from '../model/Staff';
import { drawRelations, erdHtml } from './erd';
import type { ErdRelation, ErdTable } from '../sql/SqlRunner';
import { L, lang, locale, type Lang } from '../i18n';

interface Notice { title: string; text: string; until: number; mailId?: number; }

/** Tegner spillet og sender klik videre til systemerne. Indeholder ingen spilregler. */
export class GameView {
  private view: ScreenView = { kind: 'backlog' };
  private shownScreen = '';
  /** kaffepause: main.ts sætter uret på pause, så længe den er true */
  coffee = false;
  /** lederen, man har spurgt to gange: dialogen står fremme, til man har valgt bonus eller ej */
  private pendingLeader?: LeaderId;
  /** spillet står stille under kaffepause og mens man skal vælge bonus eller ej */
  settingsOpen = false;
  get paused(): boolean { return this.coffee || this.settingsOpen || this.view.kind === 'result' || !!this.pendingLeader || this.game.investors.waiting || this.crashIntro === 'open' || this.popupOpen; }
  /** popups (ny leder, svaghed), der venter på at blive vist; spillet står stille, mens en popup er åben */
  private popups: string[] = [];
  private popupOpen = false;
  /** dialogen med investorernes tilbud står fremme */
  private investorDialog = false;
  /** intro til AI-krakket: vises én gang, når krakket starter */
  private crashIntro: 'none' | 'open' | 'done' = 'none';
  /** hvilket krak-trin tekstfeltet hører til */
  private crashStep = -1;
  private jakobText?: string;
  /** hvem der gav rådet, når det ikke var Jakob */
  private advisor?: S.Advisor;
  private sql = '';
  private hint = false;
  private showErd = false;
  private notice: Notice | null = null;
  private el: Record<string, HTMLElement> = {};

  constructor(private root: HTMLElement, private game: Game, private schema: { tables: ErdTable[]; relations: ErdRelation[] }, private level: { background: string; news: string; glass: [number, number, number, number]; phone: 'brick' | 'flip' },
              /** gem spillet og gå til hovedmenuen; kommer fra main.ts */
              private menu?: { save(asNew: boolean): string; quit(): void; language(next: Lang): void }) {
    const [gx, gy, gw, gh] = level.glass;
    root.style.cssText += `--gx:${gx}px;--gy:${gy}px;--gw:${gw}px;--gh:${gh}px`;
    root.innerHTML = `
      <img class="bg" src="${level.background}" alt="">
      <div class="col left"><details class="card fold hud" id="hudL"><summary id="hudLS"></summary><div class="fbody" id="hudLB"></div></details><div class="card" id="jakobCard"></div></div>
      <div class="col right"><div class="topbtns"><button class="teambtn coffee" data-act="coffee">☕ ${L('KAFFEPAUSE', 'COFFEE BREAK')}</button><button class="teambtn coffee" data-act="settings">⚙ ${L('INDSTILLINGER', 'SETTINGS')}</button></div><details class="card fold baro" id="satCard"><summary id="satCardS"></summary><div class="fbody" id="satCardB"></div></details><details class="card fold" id="teamCard"><summary id="teamCardS"></summary><div class="fbody" id="teamCardB"></div></details></div>
      <section class="glass" id="glass" aria-label="${L('Computerskærm', 'Computer screen')}"><div id="screen"></div><div id="toast"></div></section>
      <div id="phone" aria-live="assertive"></div>
      <div class="ticker" id="ticker"><span class="tag">${L('AVIS', 'NEWS')}</span><span>${esc(level.news)}</span></div>
      <div id="overlay"></div>`;
    for (const id of ['hudL', 'satCard', 'jakobCard', 'teamCard', 'glass', 'screen', 'toast', 'phone', 'overlay', 'ticker']) this.el[id] = root.querySelector('#' + id)!;
    // fold-ud-kortene i siderne: overskriften står altid fremme, detaljerne foldes ud ved klik
    for (const id of ['hudL', 'satCard', 'teamCard']) { this.el[id + 'S'] = root.querySelector(`#${id}S`)!; this.el[id + 'B'] = root.querySelector(`#${id}B`)!; }

    root.addEventListener('click', e => this.onClick(e));
    root.addEventListener('keydown', e => { const t = e.target as HTMLElement; if ((e.key === 'Enter' || e.key === ' ') && t.matches('div[data-act]')) { e.preventDefault(); this.onClick(e); } });
    root.style.setProperty('--ui', String(uiScale()));
    // lydstyrke: skyderen øverst til højre og den i indstillingerne følges ad
    root.addEventListener('input', e => {
      const t = e.target as HTMLInputElement;
      if (t.classList.contains('mvol')) { sound.setMusicVolume(+t.value / 100); return; }
      if (!t.classList.contains('vol')) return;
      sound.setVolume(+t.value / 100);
    });
    root.addEventListener('change', e => { const c = (e.target as HTMLElement).classList; if (c.contains('vol') || c.contains('mvol')) sound.play('click'); });
    root.addEventListener('keydown', e => { const id = (e.target as HTMLElement).id; if ((id === 'sql' || id === 'fixline') && e.key.length === 1) sound.play('key'); });
    // SQL-feltet og ret-koden-linjen deler tekst: kun én af dem er på skærmen ad gangen
    root.addEventListener('input', e => { const t = e.target as HTMLInputElement; if (t.id === 'sql' || t.id === 'fixline') this.sql = t.value; });
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'fixline') { this.act('answerFix'); e.preventDefault(); } });
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (e.target as HTMLElement).id === 'sql') { this.act('run'); e.preventDefault(); } });

    game.bus.on('changed', () => this.render());
    game.bus.on('news', ({ item, effect, gain }) => { if (!this.replaying) sound.play('paper'); this.popup(S.newsPopup(item, effect, gain, game.level.year)); });
    game.bus.on('crisis', () => { sound.play('alarm'); this.popup(S.crisisPopup()); });
    game.bus.on('sprintDone', () => { sound.play('correct'); this.popup(S.review(game)); });
    game.bus.on('weakness', e => { sound.play('uhoh'); this.popup(S.weaknessPopup(e.who, e.minutes, e.why)); });
    game.bus.on('result', r => {
      if (!this.replaying) sound.play(r.quiet ? (r.correct ? 'notify' : 'uhoh') : r.correct ? 'correct' : 'wrong');
      if (!this.replaying && r.correct && r.amount) setTimeout(() => sound.play('cash'), 350);
      if (r.quiet || game.tasks.active || game.calls.active || game.hacker.busy || game.investors.busy || game.crash?.active) this.notify(r.title, r.text);
      else { this.view = { kind: 'result', ...r, streak: this.streakText(r.correct) }; this.jakobText = undefined; this.advisor = undefined; }
    });
    game.bus.on('mailReceived', ({ id }) => {
      if (!this.replaying) sound.play('mail');
      const m = game.mails.mails.find(x => x.id === id)!;
      this.notify(L(`✉ Ny mail fra ${m.from}`, `✉ New mail from ${m.from}`), m.kind === 'request' ? L(`Ønske: ${m.title}`, `Request: ${m.title}`) : m.kind === 'investor' ? L(`Tilbud: ${Math.round(m.amount / 1000)}.000 kr i investering`, `Offer: ${Math.round(m.amount / 1000)},000 kr investment`) : m.task.title, id);
    });
    this.render();
  }

  private lastStreak = 0;
  /** fortæller om rækken af rigtige svar, når den vokser eller bliver brudt */
  private streakText(correct: boolean): string | undefined {
    const { streak, bonus } = this.game.score, before = this.lastStreak;
    this.lastStreak = streak;
    if (correct && streak > 1) { if (!this.replaying) setTimeout(() => sound.streak(streak), 250); return L(`🔥 ${streak} rigtige i træk! Næste opgave betaler +${Math.round(bonus * 100)} %.`, `🔥 ${streak} right in a row! The next task pays +${Math.round(bonus * 100)}%.`); }
    return !correct && before > 1 ? L(`Rækken på ${before} rigtige er brudt. Start en ny!`, `Your streak of ${before} is broken. Start a new one!`) : undefined;
  }

  private lastTick = 0;
  /** de sidste 10 sekunder: bjælken bliver rød, og uret tikker */
  private hurry(bar: HTMLElement, left: number): void {
    const low = left > 0 && left <= 10_000, s = Math.ceil(left / 1000);
    bar.parentElement!.classList.toggle('low', low);
    if (low && s !== this.lastTick && !this.paused && !this.replaying) { this.lastTick = s; sound.play('tick'); }
  }

  /** Kaldes 4 gange i sekundet: tæller ned uden at tegne hele skærmen om. */
  tick(): void {
    const now = this.game.clock.now;
    this.root.querySelectorAll<HTMLElement>('[data-deadline]').forEach(e => { e.textContent = mmss(+e.dataset.deadline! - now); });
    this.root.querySelectorAll<HTMLElement>('[data-bar]').forEach(e => { e.style.width = Math.max(0, (+e.dataset.bar! - now) / +e.dataset.total! * 100) + '%'; this.hurry(e, +e.dataset.bar! - now); });
    if (this.notice && now > this.notice.until) { this.notice = null; this.renderToast(); }
    this.renderHud();
  }

  showOverlay(html: string): void {
    this.el.overlay.innerHTML = html; this.el.overlay.classList.toggle('on', !!html);
    if (html.includes('npbox')) { fitHeadlines(this.el.overlay); this.el.overlay.querySelector<HTMLElement>('.np')?.focus(); }
  }

  private notify(title: string, text: string, mailId?: number): void {
    this.notice = { title, text, mailId, until: this.game.clock.now + RULES.mails.toastFor };
    this.renderToast();
  }

  private render(): void {
    const g = this.game;
    if (g.crash?.active) this.setView({ kind: 'crash' });
    else if (g.tasks.active) this.setView({ kind: 'task' });
    else if (g.calls.active) this.setView({ kind: 'call' });
    else if (g.hacker.busy) this.setView({ kind: 'hack' });
    else if (g.investors.busy) this.setView({ kind: 'invest' });
    else if (['task', 'call', 'hack', 'invest', 'crash'].includes(this.view.kind)) this.setView({ kind: 'backlog' });
    if (g.crash?.active && this.crashStep !== g.crash.step) { this.crashStep = g.crash.step; this.sql = ''; }
    if (g.crash?.active && this.crashIntro === 'none') { this.crashIntro = 'open'; this.showOverlay(S.crashIntro(g)); }
    if (g.state === 'playing' && g.investors.waiting && !this.investorDialog) { this.investorDialog = true; this.showOverlay(S.investorOffer(g)); }
    this.nextPopup();
    this.renderHud();
    this.renderSide();
    this.renderPhone();
    this.renderScreen();
    this.tick();
  }

  private setView(v: ScreenView): void {
    if (v.kind !== this.view.kind && !this.replaying && ['hack', 'crash', 'call', 'task'].includes(v.kind)) sound.play(v.kind === 'hack' ? 'hacker' : v.kind === 'crash' ? 'alarm' : 'open');
    if (v.kind !== this.view.kind && (v.kind === 'hack' || this.view.kind === 'hack')) sound.music(v.kind === 'hack' ? 'drama' : 'lounge');   // hackerangreb: dramatisk musik
    if (v.kind !== this.view.kind) { this.jakobText = undefined; this.advisor = undefined; if (v.kind === 'call' || v.kind === 'invest') { this.sql = ''; this.hint = false; } }
    this.view = v;
  }

  private renderScreen(force = false): void {
    const g = this.game, v = this.view;
    // ny ret-koden-opgave: tekstfeltet starter med den forkerte linje
    const fix = v.kind === 'task' ? g.tasks.active?.item : undefined;
    if (fix && fix.task instanceof FixTask && this.fixFor !== fix.id) { this.fixFor = fix.id; this.sql = fix.task.data.line; }
    const sqlTask = v.kind === 'call' ? g.calls.active?.task : v.kind === 'invest' ? g.investors.offer?.task
      : v.kind === 'crash' && g.crash?.current && 'tables' in g.crash.current.task ? g.crash.current.task : undefined;
    const highlight = sqlTask?.tables ?? [];
    const html = S.header(g, v) + `<div class="body">${
      this.showErd ? erdHtml(this.schema.tables, highlight) + `<button data-act="erd" autofocus>${L('LUK ERD', 'CLOSE ERD')}</button>`
      : v.kind === 'task' ? S.task(g, this.jakobText, this.advisor, this.sql)
      : v.kind === 'call' ? S.call(g, this.sql, this.hint, this.jakobText, this.advisor)
      : v.kind === 'board' ? S.board(g)
      : v.kind === 'done' ? S.doneLog(g)
      : v.kind === 'hack' ? S.hack(g, this.jakobText, this.advisor)
      : v.kind === 'invest' ? S.invest(g, this.sql, this.hint)
      : v.kind === 'crash' ? S.crash(g, this.sql)
      : v.kind === 'inbox' ? S.inbox(g)
      : v.kind === 'mail' ? S.mail(g, g.mails.mails.find(m => m.id === v.id)!, this.jakobText, this.advisor)
      : v.kind === 'result' ? S.result(v)
      : v.kind === 'team' ? S.team(g)
      : S.home(g)}</div>`;
    if (!force && html === this.shownScreen) return;   // tegn ikke om, så fokus og tekstfeltet bevares
    const old = this.el.screen.querySelector<HTMLTextAreaElement>('textarea, #fixline'), caret = old && [old.selectionStart, old.selectionEnd];
    this.shownScreen = html;
    this.el.screen.innerHTML = html;
    this.el.glass.classList.toggle('zoom', v.kind !== 'backlog' || this.showErd);
    this.el.glass.classList.toggle('erdopen', this.showErd);
    this.el.glass.classList.toggle('hacked', !!g.hacker.pending || !!g.crash?.active);
    if (this.showErd) {   // stregerne tegnes, når boksene har fundet deres plads (også efter zoom-animationen)
      const draw = () => { const box = this.root.querySelector<HTMLElement>('#erd'); if (box) drawRelations(box, this.schema.relations); };
      requestAnimationFrame(draw); setTimeout(draw, 400);
    }
    const input = this.el.screen.querySelector<HTMLInputElement>('textarea, #fixline, [autofocus]');
    input?.focus();
    // tegnes skærmen om, mens man skriver (fx fordi der kommer en mail), bliver markøren stående
    if (caret && input && input.id === old!.id) input.setSelectionRange(caret[0], caret[1]);
    else if (input && 'setSelectionRange' in input && input.id === 'fixline') input.setSelectionRange(input.value.length, input.value.length);
  }

  /** KASSE tæller op eller ned, mens tallet er forstørret og lyser grønt (indtægt) eller rødt (udgift) */
  private cashEl = Object.assign(document.createElement('span'), { className: 'cashval' });
  private cashShown?: number;
  private cashTarget?: number;
  private cashRaf = 0;
  private countCash(target: number): void {
    const el = this.cashEl;
    if (target === this.cashTarget) return;
    const from = this.cashShown ?? target;
    this.cashTarget = target;
    cancelAnimationFrame(this.cashRaf);
    const show = (v: number) => { this.cashShown = v; el.textContent = kr(v); el.classList.toggle('neg', v < 0); };
    if (this.fastForward || from === target) { el.classList.remove('up', 'down'); show(target); return; }
    const start = performance.now(), ms = Math.min(1800, 700 + Math.abs(target - from) / 400);
    el.classList.remove('up', 'down'); el.classList.add(target > from ? 'up' : 'down');
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      show(Math.round(from + (target - from) * (1 - (1 - t) ** 3)));
      if (t < 1) this.cashRaf = requestAnimationFrame(tick); else el.classList.remove('up', 'down');
    };
    this.cashRaf = requestAnimationFrame(tick);
  }

  private renderHud(): void {
    const g = this.game, c = g.company;
    const sat = Math.round(c.satisfaction), crisis = sat < RULES.satisfaction.crisisBelow;
    const mood = crisis ? L('KRISE!', 'CRISIS!') : sat < 30 ? L('Sur', 'Angry') : sat < 60 ? L('Utilfreds', 'Unhappy') : sat < 80 ? L('Tilfreds', 'Satisfied') : L('Begejstret', 'Thrilled');
    this.el.hudLS.innerHTML = `<div><small>${L('EGEN KAPITAL', 'EQUITY')}</small><span class="cashslot"></span></div><div class="exp"><small>${L('UDGIFTER/MD', 'EXPENSES/MO')}</small>${kr(g.payroll.monthly)}</div>`;
    this.el.hudLB.innerHTML = `<div class="rows"><div class="row"><small>${L('heraf løn · drift', 'salaries · overhead')}</small><small>${kr(g.payroll.salaries)} · ${kr(g.payroll.overhead)}</small></div>
      <div class="row"><small>${L('Næste regning om', 'Next bill in')}</small><small>${mmss(g.payroll.nextPayday - g.clock.now)}</small></div>
      ${c.investorShare ? `<div class="row"><small>${L(`Investorer (${Math.round(c.investorShare * 100)} % af overskud)`, `Investors (${Math.round(c.investorShare * 100)}% of profit)`)}</small><small>${kr(-g.payroll.lastDividend)}</small></div>` : ''}
      ${g.staff.isEmpty ? '' : `<div class="row"><small>${L('Teamet fakturerede sidste md.', 'Team invoiced last month')}</small><small>${kr(g.team.lastMonth.earned)}</small></div>`}</div>
      <div><small>${L('ÅR', 'YEAR')}</small>${g.level.year}</div><div><small>LEVEL</small>${g.level.id} · ${esc(g.level.name)}</div>${g.role ? `<div><small>${L('ROLLE', 'ROLE')}</small>${ROLES[g.role].name}</div>` : ''}
      <div><small>${L('KODELINJER', 'LINES OF CODE')}</small>${c.linesShipped.toLocaleString(locale)}</div><div><small>${L('TID BRUGT', 'TIME SPENT')}</small>${mmss(g.elapsed)}</div>`;
    this.el.hudLS.querySelector('.cashslot')!.appendChild(this.cashEl);
    this.countCash(c.cash);
    // tilfredsheden er et barometer for sig: 20 felter, krisezonen under 10 % er rød
    const cells = Array.from({ length: 20 }, (_, i) => `<i class="${i * 5 < sat ? (i < 2 ? 'r' : i < 6 ? 'o' : i < 12 ? 'y' : 'g') : ''}"></i>`).join('');
    this.el.satCard.classList.toggle('crisis', crisis);
    this.el.satCardS.innerHTML = `<div class="row"><small>${L('TILFREDSHED', 'SATISFACTION')}</small><b class="${crisis ? 'badtxt blink' : ''}">${pct(sat)}</b></div>
      <div class="cells" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${sat}" aria-label="${L('Tilfredshed', 'Satisfaction')}">${cells}</div>`;
    this.el.satCardB.innerHTML = `<div class="row"><span>${L('Bilabonnement er', 'Bilabonnement is')}</span><b class="${crisis ? 'badtxt' : ''}">${mood}</b></div><div class="dim">${L('0 % = du bliver fyret', `0% = you're fired`)}</div>`;
  }

  private renderSide(): void {
    const g = this.game, st = g.staff, now = g.clock.now, j = g.jakob, n = g.news.current;
    this.el.ticker.innerHTML = g.crash?.active
      ? `<span class="tag">${L('AVIS', 'NEWS')}</span><span>WSJ ${g.level.year} · ${L('AI-krakket: maskinerne har lavet kludder i alt', 'The AI crash: the machines have made a mess of everything')}</span>`
      : `<span class="tag">${L('AVIS', 'NEWS')}</span><span>${esc(n ? `${n.paper} ${g.level.year} · ${n.headline}` : this.level.news)}</span>${g.news.boosted
        ? `<span class="boost">+${pct(Math.round((g.news.boostFactor - 1) * 100))} ${g.news.boostKind === 'euphoria' ? L('TILFREDSHED', 'SATISFACTION') : L('INDTJENING', 'EARNINGS')} · <span data-deadline="${g.news.boostUntil}"></span></span>` : ''}`;
    this.el.jakobCard.innerHTML = `<div class="jk"><span class="av big">${JAKOB}</span><div>${j.isCto ? 'Jakob · CTO' : L('Spørg Jakob', 'Ask Jakob')}<br><small>${
      !j.isCto ? L(`${j.left} af ${j.max} tilbage i dette level`, `${j.left} of ${j.max} left in this level`)
      : j.stressed ? `<span class="badtxt">${L('STRESSET', 'STRESSED')}</span> · ${L('tilbage om', 'back in')} <span data-deadline="${j.stressedUntil}"></span>`
      : L('Spørg løs, men ikke 3 opgaver i træk', 'Ask away, but not 3 tasks in a row')}</small></div></div>`;
    const rows = LEADERS.filter(l => st.has(l.id)).map(l => {
      const weak = st.isWeak(l.id, now);
      return `<div class="member"><img src="${TEAM_PORTRAITS[l.id][weak ? 1 : 0]}" alt=""><span>${esc(l.name)} <small>· ${esc(g.departments.find(d => d.id === l.departmentId)!.name.split(' ')[0])} +${st.employeesIn(l.departmentId)}</small></span>${weak ? `<small class="amber">${L('svaghed!', 'weakness!')}</small>` : ''}</div>`;
    }).join('');
    const loose = LEADERS.filter(l => !st.has(l.id) && st.employeesIn(l.departmentId)).map(l => `${st.employeesIn(l.departmentId)} i ${g.departments.find(d => d.id === l.departmentId)!.name.split(' ')[0]}`);
    this.el.teamCardS.innerHTML = `<div class="row"><span>TEAM (${st.headcount + 1}${st.outsourced ? ` + ${st.outsourced} ${L('outsourcet', 'outsourced')}` : ''})</span></div>`;
    this.el.teamCardB.innerHTML = `${g.level.canHire ? `${rows}${loose.length ? `<small>${L('Uden leder:', 'Without a leader:')} ${esc(loose.join(', '))}</small>` : ''}
        ${st.outsourced ? `<div class="member"><img src="${TEAM_PORTRAITS.outsourced[0]}" alt=""><span>${L('Outsourcet (Indien)', 'Outsourced (India)')} ×${st.outsourced}</span></div>` : ''}
        ${st.fullTeam ? `<small class="amber">${L('★ Hele teamet ansat: stort boost', '★ Whole team hired: big boost')}</small>` : ''}
        ${rows || loose.length || st.outsourced ? '' : `<small class="dim">${L('Ingen ansatte endnu. Ansæt på skærmen.', 'No employees yet. Hire on the screen.')}</small>`}`
      : `<small>${L('Du er alene i level 1. Fra level 2 kan du ansætte ledere og medarbejdere.', 'You are alone in level 1. From level 2 you can hire leaders and employees.')}</small>`}`;
  }

  private ringing = false;
  private renderPhone(): void {
    const r = this.game.calls.ringing;
    const loud = !!r && !r.onHold;
    if (loud !== this.ringing) { this.ringing = loud; sound.ring(loud && !this.replaying, this.level.phone); }
    this.el.phone.classList.toggle('on', !!r);
    if (!r) { this.el.phone.innerHTML = ''; return; }
    const busy = !!(this.game.tasks.active || this.game.calls.active);
    const pic = PORTRAITS[r.from];
    this.el.phone.innerHTML = `<div class="ring">${this.level.phone === 'flip' ? FLIP_PHONE : BRICK_PHONE}</div><div class="pinfo">
      <div class="row amber"><b>${r.onHold ? L('VENTER PÅ DIG', 'WAITING FOR YOU') : 'RRRING!'}</b>${r.onHold ? '' : `<span data-deadline="${r.ringsUntil}"></span>`}</div>
      <div class="caller">${pic ? `<img src="${pic}" alt="">` : ''}<span>${esc(r.from)}<br><small>Bilabonnement</small></span></div>
      <div class="btns"><button class="ok" data-act="accept" ${busy ? L('disabled title="Afslut opgaven på skærmen først"', 'disabled title="Finish the task on the screen first"') : ''}>${L('Tag den', 'Answer')}</button>
      <button class="danger" data-act="decline">${L('Afvis', 'Reject')}</button></div>${busy ? `<small>${L('Gør opgaven færdig. Så længe venter de i røret.', 'Finish the task. They will hold until then.')}</small>` : ''}</div>`;
  }

  private renderToast(): void {
    const n = this.notice;
    this.el.toast.classList.toggle('on', !!n);
    this.el.toast.innerHTML = n ? `<button class="toastbtn" data-act="${n.mailId ? 'mail' : 'closeToast'}" ${n.mailId ? `data-id="${n.mailId}"` : ''}>
      <div class="row amber"><b>${esc(n.title)}</b><span data-deadline="${n.until}"></span></div><div>${esc(n.text)}</div></button>` : '';
  }

  private onClick(e: Event): void {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    this.act(b.dataset.act!, b.dataset.id ? +b.dataset.id : undefined, b.dataset.val, b.dataset.key);
  }

  /** Alt, spilleren har gjort i levelet, med spillets tid. Med samme seed genskaber replay() præcis samme spil. */
  readonly actions: PlayerAction[] = [];

  /** spil et gemt level frem til, hvor det blev gemt */
  replay(actions: PlayerAction[], until: number): void {
    const clock = this.game.clock;
    this.replaying = true;   // bekræftelser blev givet, da spillet blev spillet første gang
    this.fastForward = true;
    for (const x of actions) {
      clock.tick(x.t - clock.now);
      if (x.sql !== undefined) this.sql = x.sql;
      this.act(x.a, x.id, x.val, x.key);
    }
    clock.tick(until - clock.now);
    this.replaying = this.fastForward = false;
    this.render();
  }

  private replaying = false;
  /** et gemt spil spilles frem: kassen skal ikke tælle */
  private fastForward = false;
  private backToBoard = false;
  private fixFor = -1;
  /** klikket, der venter på JA i bekræftelsen */
  private pendingConfirm?: { a: string; id?: number; val?: string; key?: string; restore: string };

  /** Klik med konsekvenser skal bekræftes. Returnerer spørgsmålet, eller undefined hvis klikket ikke skal bekræftes. */
  private confirmText(a: string, id?: number, val?: string, key?: string): string | undefined {
    const g = this.game, lv = g.level.id, name = (k?: string) => LEADERS.find(l => l.id === k)?.name ?? '';
    const dept = (k?: string) => g.departments.find(d => d.id === k)?.name ?? '';
    switch (a) {
      case 'investorAccept': { const m = g.mails.mails.find(x => x.id === id); return m?.kind === 'investor' ? L(`Tag imod ${m.from}s investering på ${kr(m.amount)}? Han får ${Math.round(m.share * 100)} % af overskuddet hver måned resten af spillet.`, `Accept ${m.from}'s investment of ${kr(m.amount)}? He gets ${Math.round(m.share * 100)}% of the profit every month for the rest of the game.`) : undefined; }
      case 'investorDecline': return L('Sig nej tak? Tilbuddet kommer ikke igen.', `Say no thanks? The offer won't come back.`);
      case 'requestReject': return g.bonus.effects.rejectCosts ? L('Afvis ønsket? Det koster dyrt på tilfredsheden hos Bilabonnement.', 'Reject the request? It takes a heavy toll on satisfaction at Bilabonnement.') : L('Afvis ønsket?', 'Reject the request?');
      case 'decline': return L('Afvis opkaldet? Det koster tilfredshed hos Bilabonnement.', 'Reject the call? It costs satisfaction at Bilabonnement.');
      case 'hangup': return L('Læg på? Opkaldet tæller som ikke løst.', 'Hang up? The call counts as unsolved.');
      case 'crashSkip': return L('Spring trinet over? Det tæller som forkert og koster penge.', 'Skip the step? It counts as wrong and costs money.');
      case 'investGiveUp': return L('Giv op? Så får du ikke pengene fra Jaron og Jannick.', `Give up? Then you won't get the money from Jaron and Jannick.`);
      case 'hireLeader': return L(`Ansæt ${name(key)} for ${kr(g.staff.leaderSalary(key as LeaderId, lv))} om måneden? Rekruttering koster ${kr(g.hiring.fee('leader'))} én gang.`, `Hire ${name(key)} for ${kr(g.staff.leaderSalary(key as LeaderId, lv))} a month? Recruiting costs ${kr(g.hiring.fee('leader'))} once.`);
      case 'fireLeader': return L(`Fyr ${name(key)}? Du mister hans fordele.`, `Fire ${name(key)}? You lose his advantages.`);
      case 'hireEmp': return L(`Ansæt en medarbejder i ${dept(key)} for ${kr(salaryFor('employee', lv))} om måneden? Rekruttering koster ${kr(g.hiring.fee('employee'))} én gang.`, `Hire an employee in ${dept(key)} for ${kr(salaryFor('employee', lv))} a month? Recruiting costs ${kr(g.hiring.fee('employee'))} once.`);
      case 'fireEmp': return L(`Fyr en medarbejder i ${dept(key)}?`, `Fire an employee in ${dept(key)}?`);
      case 'hireOut': return L(`Outsource til Indien for ${kr(salaryFor('outsourced', lv))} om måneden? Kvaliteten svinger. Aftalen koster ${kr(g.hiring.fee('outsourced'))} at sætte op.`, `Outsource to India for ${kr(salaryFor('outsourced', lv))} a month? The quality varies. The deal costs ${kr(g.hiring.fee('outsourced'))} to set up.`);
      case 'fireOut': return L('Stop en outsourcing-aftale?', 'End an outsourcing deal?');
      case 'hireCto': return L(`Ansæt Jakob som CTO for ${kr(RULES.cto.salaryPerMonth)} om måneden? Rekruttering koster ${kr(g.hiring.fee('cto'))} én gang.`, `Hire Jakob as CTO for ${kr(RULES.cto.salaryPerMonth)} a month? Recruiting costs ${kr(g.hiring.fee('cto'))} once.`);
      case 'fireCto': return L('Fyr Jakob som CTO?', 'Fire Jakob as CTO?');
      case 'bonus': return L(`Giv ${name(key)} en engangsbonus på ${kr(g.advisors.bonusFor(key as LeaderId))}?`, `Give ${name(key)} a one-time bonus of ${kr(g.advisors.bonusFor(key as LeaderId))}?`);
      case 'save': return L('Gem spillet? Det overskriver det, du gemte sidst.', 'Save the game? It overwrites your last save.');
      case 'quit': return L('Gå til hovedmenuen? Alt, hvad du har lavet, siden du sidst gemte, forsvinder.', 'Go to the main menu? Everything you have done since you last saved will be lost.');
    }
  }

  private act(a: string, id?: number, val?: string, key?: string): void {
    const g = this.game;
    if (a === 'confirmYes' || a === 'confirmNo') {
      const p = this.pendingConfirm;
      this.pendingConfirm = undefined;
      this.showOverlay(p?.restore ?? '');   // tilbage til den dialog, man klikkede i (fx kaffepausen eller retrospective)
      if (a === 'confirmYes' && p) { this.replaying = true; this.act(p.a, p.id, p.val, p.key); this.replaying = false; }
      else this.render();
      return;
    }
    const question = this.replaying ? undefined : this.confirmText(a, id, val, key);
    if (question) {
      this.pendingConfirm = { a, id, val, key, restore: this.el.overlay.classList.contains('on') ? this.el.overlay.innerHTML : '' };
      this.showOverlay(`<div class="dialog"><h1>${L('Er du sikker?', 'Are you sure?')}</h1><p>${esc(question)}</p>
        <button data-act="confirmYes" autofocus>${L('JA', 'YES')}</button> <button data-act="confirmNo">${L('NEJ', 'NO')}</button></div>`);
      return;
    }
    // gem og hovedmenu ændrer ikke spillet, så de skal ikke med, når et gemt spil genskabes
    // indstillinger ændrer kun lyd og visning, ikke spillet
    // avisen foldes op: kun visning, ændrer ikke spillet
    if (a === 'npOpen') {
      const d = this.el.overlay.querySelector('.dialog.newspaper');
      if (d && !d.classList.contains('open')) { d.classList.add('open'); sound.play('open'); d.querySelector<HTMLElement>('.nptext button')?.focus(); }
      return;
    }
    // nyt sprog: spillet gemmes i en kaffepause og fortsætter der, når siden er genindlæst
    if (a === 'setLang') {
      if (val === lang) return;
      this.settingsOpen = false;
      this.act('coffee');
      this.menu?.language(val as Lang);
      return;
    }
    if (['settings', 'settingsClose', 'setSound', 'setBg', 'setMusic', 'setScale'].includes(a)) {
      if (a === 'setMusic') sound.setMusicOff(val === 'off');
      if (a === 'setSound') sound.setMuted(val === 'off');
      if (a === 'setBg') sound.setBackgroundMuted(val === 'off');
      if (a === 'setScale') { setUiScale(+val!); this.root.style.setProperty('--ui', val!); }
      this.settingsOpen = a !== 'settingsClose';
      this.showOverlay(this.settingsOpen ? S.settings(sound, uiScale()) : '');
      if (!this.settingsOpen) this.nextPopup();
      return;
    }
    if (!['save', 'saveNew', 'quit'].includes(a)) this.actions.push({ t: g.clock.now, a, id, val, key, sql: a === 'run' || a === 'answerFix' ? this.sql : undefined });
    switch (a) {
      case 'take': g.tasks.take(id!); this.backToBoard = true; break;
      case 'takeSql': g.tasks.takeSql(id!); this.backToBoard = true; break;
      case 'delegate': g.tasks.delegate(id!, key as LeaderId); break;
      case 'answerChoice': g.tasks.answerChoice(+val!); break;
      case 'answerFix': g.tasks.answerFix(this.sql); break;
      case 'accept': g.calls.accept(); break;
      case 'decline': g.calls.decline(); break;
      case 'hangup': g.calls.hangUp(); break;
      case 'run':
        if (this.view.kind === 'invest') g.investors.submit(this.sql);
        else if (this.view.kind === 'crash') g.crash?.submitSql(this.sql);
        else g.calls.submit(this.sql);
        break;
      case 'hackOpen': if (!g.tasks.active && !g.calls.active) { g.hacker.open(); this.notice = null; this.renderToast(); } break;
      case 'hackAnswer': g.hacker.answer(+val!); break;
      case 'investAccept': this.investorDialog = false; this.showOverlay(''); g.investors.accept(); break;
      case 'investDecline': this.investorDialog = false; this.showOverlay(''); g.investors.decline(); break;
      case 'investGiveUp': g.investors.giveUp(); break;
      case 'crashGo': this.crashIntro = 'done'; this.showOverlay(''); break;
      case 'crashAnswer': g.crash?.answerChoice(+val!); break;
      case 'crashSkip': g.crash?.skip(); break;
      case 'crashNext': g.crash?.next(); break;
      case 'hint': this.hint = true; break;
      case 'erd': this.showErd = !this.showErd; break;
      case 'inbox': if (!g.tasks.active && !g.calls.active && !g.hacker.busy && !g.investors.busy && !g.crash?.active) this.view = { kind: 'inbox' }; break;
      case 'mail': if (!g.tasks.active && !g.calls.active && !g.hacker.busy && !g.investors.busy && !g.crash?.active) { this.view = { kind: 'mail', id: id! }; this.jakobText = undefined; this.advisor = undefined; this.notice = null; this.renderToast(); } break;
      case 'mailAnswer': g.mails.answer(id!, +val!); break;
      case 'requestAccept': g.requests.accept(id!); break;
      case 'investorAccept': g.shareholders.accept(id!); break;
      case 'investorDecline': g.shareholders.decline(id!); break;
      case 'requestReject': g.requests.reject(id!); break;
      case 'retroOpen': this.showOverlay(S.retro(g)); return;
      case 'retroPick': this.popupOpen = false; this.showOverlay(''); g.finishSprint(key as Improvement); return;
      // efter en opgave fra SCRUM-boardet går VIDERE tilbage til boardet; man lukker det selv
      case 'back': this.view = this.backToBoard && this.view.kind === 'result' ? { kind: 'board' } : { kind: 'backlog' }; this.backToBoard = false; break;
      case 'coffee': sound.play('coffee'); this.coffee = true; this.showOverlay(S.coffee(!!this.menu)); return;
      case 'save': case 'saveNew': {
        const msg = this.menu?.save(a === 'saveNew');
        this.showOverlay(S.coffee(!!this.menu, msg));
        return;
      }
      case 'quit': this.menu?.quit(); return;
      case 'coffeeEnd': this.coffee = false; this.showOverlay(''); this.nextPopup(); return;
      case 'team': if (!g.tasks.active && !g.calls.active && !g.hacker.busy && !g.investors.busy && !g.crash?.active) this.view = { kind: 'team' }; break;
      case 'hireLeader': { sound.play('hire');
        const had = g.staff.has(key as LeaderId);
        g.hiring.hireLeader(key as LeaderId);
        if (!had && g.staff.has(key as LeaderId)) this.popup(S.hired(g, key as LeaderId));
        break;
      }
      case 'popupClose': this.popupOpen = false; this.showOverlay(''); this.nextPopup(); return;
      case 'doneLog': this.view = { kind: 'done' }; break;
      case 'board': if (!g.tasks.active && !g.calls.active && !g.hacker.busy && !g.investors.busy && !g.crash?.active) this.view = { kind: 'board' }; break;
      case 'fireLeader': g.hiring.fireLeader(key as never); break;
      case 'hireEmp': sound.play('hire'); g.hiring.hireEmployee(key!); break;
      case 'fireEmp': g.hiring.fireEmployee(key!); break;
      case 'hireOut': sound.play('hire'); g.hiring.hireOutsourced(); break;
      case 'fireOut': g.hiring.fireOutsourced(); break;
      case 'hireCto': sound.play('hire'); g.hiring.hireCto(); break;
      case 'fireCto': g.hiring.fireCto(); break;
      case 'closeToast': this.notice = null; this.renderToast(); break;
      case 'jakob': this.jakobText = S.ASK; this.advisor = undefined; break;
      case 'askLeader': this.askLeader(); break;
      case 'askInvestor': this.askInvestor(); break;
      case 'againBonus': {   // lederens svar står i samme popup; rådet kommer først, når den lukkes
        const who = this.pendingLeader; if (!who || !g.advisors.canBonus(who)) break;
        g.advisors.giveBonus(who);
        this.showOverlay(S.leaderThanks(LEADERS.find(l => l.id === who)!));
        return;
      }
      case 'againWeak': case 'againClose':
        if (!this.pendingLeader) break;
        this.pendingLeader = undefined; this.showOverlay(''); this.askLeader(true);
        break;
      case 'bonus': g.advisors.giveBonus(key as never); break;
      case 'jakobYes': this.askJakob(); break;
      case 'jakobNo': this.jakobText = undefined; this.advisor = undefined; break;
    }
    this.render();
    this.renderScreen(true);
  }

  /** department for opgaven på skærmen (SQL-opkald hører til database) */
  private currentDept(): string {
    const g = this.game, v = this.view;
    if (v.kind === 'task' && g.tasks.active) return g.tasks.active.item.task.topic.departmentId;
    if (v.kind === 'mail') { const m = g.mails.mails.find(x => x.id === v.id)!; return m.kind === 'question' ? m.task.topic.departmentId : 'analysis'; }
    if (v.kind === 'hack') return 'backend';
    return 'database';
  }

  private popup(html: string): void { this.popups.push(html); this.nextPopup(); }

  /** viser næste popup, når der ikke står en anden dialog fremme */
  private nextPopup(): void {
    if (this.game.state !== 'playing') return;   // slutskærmen må ikke blive dækket af en avis, der stod i kø
    if (this.popupOpen || !this.popups.length || this.pendingConfirm || this.coffee || this.settingsOpen || this.pendingLeader || this.investorDialog || this.crashIntro === 'open') return;
    this.popupOpen = true;
    this.showOverlay(this.popups.shift()!);
  }

  private askLeader(force = false): void {
    const g = this.game, v = this.view;
    const leader = g.advisors.leaderFor(this.currentDept());
    if (!force && leader && g.advisors.wouldTriggerWeakness(this.currentDept())) {
      this.pendingLeader = leader.id;
      this.showOverlay(S.leaderAgain(leader, g.advisors.bonusFor(leader.id), g.advisors.canBonus(leader.id)));
      return;
    }
    let text: string | null = null, dept = 'database';
    if (v.kind === 'task' && g.tasks.active) { const it = g.tasks.active.item; dept = it.task.topic.departmentId; text = g.advisors.adviceForStatement(it, it.task, it.option, it.choices); }
    else if (v.kind === 'call' && g.calls.active) text = g.advisors.adviceForSql(g.calls.active, g.calls.active.task);
    else if (v.kind === 'mail') { const m = g.mails.mails.find(x => x.id === v.id)!; if (m.kind === 'question') { dept = m.task.topic.departmentId; text = g.advisors.adviceForStatement(m, m.task, 0, m.choices); } }
    else if (v.kind === 'hack' && g.hacker.pending) { dept = 'backend'; text = g.advisors.adviceForChoice(g.hacker.pending, g.hacker.pending.task); }
    if (text) { this.jakobText = text; this.advisor = g.advisors.leaderFor(dept); }
  }

  /** gratis hint fra Jannick eller Jaron; kun én gang pr. opgave */
  private askInvestor(): void {
    const g = this.game, v = this.view;
    let on: object | undefined, t: StatementTask | FixTask | undefined;
    if (v.kind === 'task' && g.tasks.active) { on = g.tasks.active.item; t = g.tasks.active.item.task as StatementTask | FixTask; }
    else if (v.kind === 'mail') { const m = g.mails.mails.find(x => x.id === v.id); if (m?.kind === 'question') { on = m; t = m.task; } }
    const h = on && t ? g.investorHints.hint(on, t) : null;
    if (h) { this.jakobText = h.text; this.advisor = { id: h.who, name: HINT_NAMES[h.who] }; }
  }

  private askJakob(): void {
    this.advisor = undefined;
    const g = this.game, v = this.view;
    if (v.kind === 'task' && g.tasks.active) { const it = g.tasks.active.item; this.jakobText = g.jakob.adviceForStatement(it, it.task, it.option, it.choices) ?? undefined; }
    else if (v.kind === 'call' && g.calls.active) this.jakobText = g.jakob.adviceForSql(g.calls.active, g.calls.active.task) ?? undefined;
    else if (v.kind === 'mail') { const m = g.mails.mails.find(x => x.id === v.id)!; if (m.kind === 'question') this.jakobText = g.jakob.adviceForStatement(m, m.task, 0, m.choices) ?? undefined; }
    else if (v.kind === 'hack' && g.hacker.pending) this.jakobText = g.jakob.adviceForChoice(g.hacker.pending, g.hacker.pending.task) ?? undefined;
  }
}

/** avisens overskrift: så stor som muligt, men inden for det tomme felt på avisen.
 *  Måles igen, når skriften eller billedet er hentet og overskriften skifter størrelse. */
function fitHeadlines(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.npbox.head').forEach(box => {
    const b = box.querySelector<HTMLElement>('b')!;
    const tooBig = () => b.offsetHeight > box.clientHeight - 4 || b.scrollWidth > box.clientWidth - 16;
    const shrink = () => { let size = parseFloat(b.style.fontSize) || 40; while (size > 12 && tooBig()) b.style.fontSize = `${--size}px`; };
    const refit = () => { b.style.fontSize = '40px'; shrink(); };
    refit();
    void document.fonts.ready.then(refit);   // avisens egen skrift kan være smallere end reserven
    new ResizeObserver(shrink).observe(b);
    new ResizeObserver(refit).observe(box);
  });
}
