/**
 * Lyde i retro-stil, lavet med Web Audio. Tastaturer, mus, computer, diskettedrev, blæser, kontor, gade og rumklang er rigtige optagelser (kilder i src/assets/LYDE.md). Hvert level lyder som sit årstal (`era`):
 * 1984 pc-højttaler, der kun kan én tone ad gangen · 1987 og 1991 FM-lydkort · 1996 klokker og modem · 2000 bløde glastoner.
 * Lounge-musikken er den samme akkordrunde i alle levels, men spilles med årtiets instrumenter, og bliver dramatisk under et hackerangreb.
 * Browseren tillader først lyd efter et klik, så AudioContext laves ved første klik (unlock).
 */
export type Sfx = 'boot' | 'tick' | 'paper' | 'hover' | 'mail' | 'correct' | 'wrong' | 'fanfare' | 'lose' | 'hacker' | 'alarm'
  | 'cash' | 'notify' | 'coffee' | 'open' | 'hire' | 'uhoh';

const KEY = 'btc-sound';
/** Nokia 3310's standardringetone: takt 13-16 af Francisco Tárregas Gran Vals (1902).
 *  Musikken er fri, men Nokia har den som varemærke: byt den ud, hvis spillet skal udgives. */
const GRAN_VALS = 'E6:2 D6:2 Gb5:4 Ab5:4 Db6:2 B5:2 D5:4 E5:4 B5:2 A5:2 Db5:4 E5:4 A5:8';

/** Alle optagelser: keys/<tastatur>/p1.. (tryk), r1.. (slip) og space, pc/<lyd>, amb/<baggrund> og rooms/<rum> (rumklang). */
const RECORDINGS = import.meta.glob<string>('../assets/{keys/*,pc,amb,rooms}/*.{flac,mp3}', { eager: true, query: '?inline', import: 'default' });
const recorded = (prefix: string) => Object.keys(RECORDINGS).filter(p => p.includes(`/${prefix}`)).length;
/** 1984 IBM Model F · 1987 IBM's fjedertaster (Model M) · 1991 ALPS-taster · 1996 kontortastatur med gummitaster · 2000 bærbar */
const BOARDS = ['model-f', 'model-m', 'alps', 'office', 'laptop'];

/** computerens styrke: kontakt, bip, drev og blæser er én optagelse, så de passer sammen */
const PC = 0.42;

class Sound {
  private recordings: Record<string, AudioBuffer> = {};
  /** det, der sendes herind, klinger ud i levelets rum */
  private room?: ConvolverNode;
  private ctx?: AudioContext;
  private master?: GainNode;
  private ambGain?: GainNode;
  private musicGain?: GainNode;
  private musicStop: (() => void)[] = [];
  /** hvilken musik der spiller: lounge i alle levels, drama under et hackerangreb */
  private musicKind: 'lounge' | 'drama' | null = null;
  private noiseBuf?: AudioBuffer;
  private ambStop: (() => void)[] = [];
  /** baggrunde, hvis optagelse ikke er pakket ud endnu */
  private waiting: (() => void)[] = [];
  private ambLevel = 0;
  private running = false;
  /** årtiet, effekterne spiller i: levelets nummer; menuen er 1984 */
  private era = 1;
  /** pc-højttaleren fra 1984: lille og uden bas */
  private speaker?: AudioNode;
  /** baggrundens styrke i dette level (målt, så alle levels ligger nogenlunde lige højt) */
  private ambVolume = 1;
  private ringTimer = 0;
  muted = (() => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } })();
  /** kun baggrundsstøjen slået fra (effekterne spiller stadig) */
  /** samlet lydstyrke 0–1 (skyderen øverst til højre og i indstillingerne) */
  volume = (() => { try { const v = Number(localStorage.getItem(KEY + '-vol') ?? 0.8); return v >= 0 && v <= 1 ? v : 0.8; } catch { return 0.8; } })();
  private get masterLevel(): number { return this.muted ? 0 : 0.75 * this.volume; }
  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    try { localStorage.setItem(KEY + '-vol', String(this.volume)); } catch { /* privat vindue */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.masterLevel, this.ctx.currentTime, 0.05);
  }
  musicOff = (() => { try { return localStorage.getItem(KEY + '-music') === 'off'; } catch { return false; } })();
  musicVolume = (() => { try { const v = Number(localStorage.getItem(KEY + '-mvol') ?? 0.7); return v >= 0 && v <= 1 ? v : 0.7; } catch { return 0.7; } })();
  private get musicLevel(): number { return this.musicOff ? 0 : 1.6 * this.musicVolume; }
  setMusicOff(off: boolean): void {
    this.musicOff = off;
    try { localStorage.setItem(KEY + '-music', off ? 'off' : 'on'); } catch { /* privat vindue */ }
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(this.musicLevel, this.ctx.currentTime, 0.1);
  }
  setMusicVolume(v: number): void {
    this.musicVolume = Math.min(1, Math.max(0, v));
    try { localStorage.setItem(KEY + '-mvol', String(this.musicVolume)); } catch { /* privat vindue */ }
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(this.musicLevel, this.ctx.currentTime, 0.05);
  }
  bgMuted = (() => { try { return localStorage.getItem(KEY + '-bg') === 'off'; } catch { return false; } })();

  /** kaldes ved hvert klik: første gang laves lyden (browserens krav) */
  unlock(): void {
    if (this.ctx || typeof AudioContext === 'undefined') { void this.ctx?.resume(); return; }
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain(); this.master.gain.value = this.masterLevel; this.master.connect(this.ctx.destination);
    this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0; this.ambGain.connect(this.master);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.musicLevel; this.musicGain.connect(this.master);
    this.speaker = this.chainTo(this.master, [], ['highpass', 350], ['lowpass', 5000]);
    const n = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.room = this.ctx.createConvolver(); this.room.normalize = false; this.room.connect(this.master);
    for (const [path, url] of Object.entries(RECORDINGS)) {
      void this.ctx.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)).buffer)
        .then(b => { this.recordings[path.replace(/^.*assets\//, '').replace(/\.\w+$/, '')] = b; if (path.includes('/rooms/')) this.enterRoom(); this.waiting.splice(0).forEach(f => f()); });
    }
    if (this.ambLevel) { const kind = this.musicKind; this.ambience(this.ambLevel, this.running); if (kind === 'drama') this.music('drama'); }
  }

  /** slå alle lyde fra/til */
  setMuted(off: boolean): void {
    this.muted = off;
    try { localStorage.setItem(KEY, off ? 'off' : 'on'); } catch { /* privat vindue: husk ikke valget */ }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.masterLevel, this.ctx.currentTime, 0.05);
  }

  /** slå kun baggrundsstøjen fra/til */
  setBackgroundMuted(off: boolean): void {
    this.bgMuted = off;
    try { localStorage.setItem(KEY + '-bg', off ? 'off' : 'on'); } catch { /* privat vindue */ }
    if (this.ambGain && this.ctx) this.ambGain.gain.setTargetAtTime(off ? 0 : this.ambVolume, this.ctx.currentTime, 0.1);
  }

  // ---------- byggeklodser ----------
  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; to?: number; out?: AudioNode; soft?: boolean } = {}): void {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (opts.at ?? 0), o = c.createOscillator(), g = c.createGain();
    o.type = opts.type ?? 'square'; o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.15, t + (opts.soft ? 0.04 : 0.01));
    if (opts.soft) g.gain.setValueAtTime(opts.vol ?? 0.15, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(opts.out ?? this.master!); o.start(t); o.stop(t + dur + 0.05);
  }

  private noise(dur: number, opts: { freq?: number; type?: BiquadFilterType; q?: number; vol?: number; at?: number; out?: AudioNode } = {}): void {
    const c = this.ctx; if (!c || !this.noiseBuf) return;
    const t = c.currentTime + (opts.at ?? 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    f.type = opts.type ?? 'bandpass'; f.frequency.value = opts.freq ?? 1000; f.Q.value = opts.q ?? 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.1, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(opts.out ?? this.master!); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  /** FM-syntese som i 80'ernes og 90'ernes lydkort: ratio giver klangen, index hvor skarp den er */
  private fm(freq: number, dur: number, o: { ratio: number; index: number; vol: number; at?: number; out?: AudioNode }): void {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (o.at ?? 0), car = c.createOscillator(), mod = c.createOscillator(), dev = c.createGain(), g = c.createGain();
    car.frequency.value = freq; mod.frequency.value = freq * o.ratio;
    dev.gain.setValueAtTime(freq * o.index, t); dev.gain.exponentialRampToValueAtTime(freq * o.index * 0.1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mod.connect(dev).connect(car.frequency); car.connect(g).connect(o.out ?? this.master!);
    for (const x of [car, mod]) { x.start(t); x.stop(t + dur + 0.05); }
  }

  /** én tone spillet på årtiets computer */
  private note(f: number, dur: number, vol: number, at = 0): void {
    switch (this.era) {
      case 1: this.tone(f, dur, { type: 'square', vol: vol * 0.6, at, soft: true, out: this.speaker }); break;
      case 2: this.fm(f, dur * 1.3, { ratio: 1, index: 2.2, vol: vol * 1.2, at }); break;
      case 3: this.fm(f, dur * 1.6, { ratio: 2, index: 1.3, vol: vol * 1.2, at }); break;
      case 4: this.fm(f, dur * 2.2, { ratio: 3.5, index: 0.9, vol: vol * 1.2, at }); break;
      default: this.tone(f, dur * 2, { type: 'sine', vol, at }); this.tone(f * 2, dur * 1.4, { type: 'sine', vol: vol * 0.3, at }); this.tone(f, dur * 2, { type: 'sine', vol: vol * 0.25, at: at + 0.2 });
    }
  }
  /** en akkord; pc-højttaleren kan kun én tone ad gangen, så i 1984 løber den hurtigt gennem tonerne */
  private chord(fs: number[], dur: number, vol: number, at = 0): void {
    if (this.era > 1) { fs.forEach(f => this.note(f, dur, vol, at)); return; }
    for (let i = 0; i * 0.045 < dur; i++) this.note(fs[i % fs.length] * 2, 0.045, vol, at + i * 0.045);
  }
  /** garagen klinger af beton, kontorerne af et almindeligt rum */
  private enterRoom(): void { const b = this.recordings[this.era === 1 ? 'rooms/garage' : 'rooms/kontor']; if (this.room && b && this.room.buffer !== b) this.room.buffer = b; }

  /** spiller en optagelse; wet er, hvor meget af den der klinger ud i rummet, og pan er fra venstre (-1) til højre (1) */
  private recording(name: string, vol: number, o: { at?: number; rate?: number; pan?: number; wet?: number; out?: AudioNode; seconds?: number } = {}): void {
    const c = this.ctx, buffer = this.recordings[name]; if (!c || !buffer) return;
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime + (o.at ?? 0);
    s.buffer = buffer; s.playbackRate.value = o.rate ?? 1; p.pan.value = o.pan ?? 0; g.gain.value = vol;
    s.connect(g).connect(p).connect(o.out ?? this.master!);
    if (!o.out && this.room) { const w = c.createGain(); w.gain.value = o.wet ?? (this.era === 1 ? 0.24 : 0.26); p.connect(w).connect(this.room); }
    s.start(t);
    if (o.seconds) {   // en motor: kører op i fart, i ring, og falder til ro
      s.loop = true; s.playbackRate.setValueAtTime(0.55, t); s.playbackRate.linearRampToValueAtTime(1, t + 0.45);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.3); g.gain.setValueAtTime(vol, t + o.seconds - 0.5); g.gain.linearRampToValueAtTime(0, t + o.seconds); s.stop(t + o.seconds);
    }
  }

  /** en tast på årtiets tastatur, trykket ned (p) eller sluppet (r). Den samme tast lyder ens hver gang, men aldrig helt magen til. */
  private keyClick(vol: number, at = 0, out?: AudioNode, code = String(Math.random()), up = false): void {
    const board = `keys/${BOARDS[this.era - 1]}`, wide = /^(Space|Enter|Backspace|Tab|Shift|CapsLock)/.test(code);
    const n = [...code].reduce((s, ch) => s + ch.charCodeAt(0), 0) % recorded(`${board}/${up ? 'r' : 'p'}`) + 1;
    const x = 'QAZWSXEDCRFVTGBYHNUJMIKOLP'.indexOf(code.replace('Key', ''));   // tastens plads fra venstre mod højre
    this.recording(up ? `${board}/r${n}` : wide ? `${board}/space` : `${board}/p${n}`, vol * (0.78 + Math.random() * 0.22),
      { at, out, pan: code.startsWith('Key') && x >= 0 ? (x / 25 - 0.5) * 0.5 : 0, rate: (wide && !up && code !== 'Space' ? 1.1 : wide && up ? 0.88 : 1) * (0.975 + Math.random() * 0.05) });
  }
  /** spilleren trykker en tast ned eller slipper den; code er KeyboardEvent.code */
  key(code: string, up = false): void { if (!this.muted) this.keyClick(0.58, 0, undefined, code, up); }
  /** spilleren trykker museknappen ned eller slipper den */
  mouse(up: boolean): void { if (!this.muted) this.recording(up ? 'pc/mouse-up' : 'pc/mouse-down', 0.4 + Math.random() * 0.06, { rate: 0.97 + Math.random() * 0.06, pan: 0.12 }); }
  /** diskettedrevets hoved flytter sig: korte trin og af og til en lang søgning */
  private drive(moves: number, vol: number, at = 0, out?: AudioNode): number {
    let t = at;
    for (let i = 0; i < moves; i++) { const far = Math.random() < 0.3, k = 1 + Math.floor(Math.random() * 6), name = `pc/${far ? 'seek' : 'step'}${k}`; this.recording(name, vol, { at: t, out }); t += far ? (this.recordings[name]?.duration ?? 0.4) + 0.05 : 0.09 + Math.random() * 0.12; }
    return t;
  }
  /** modem, der ringer op: bærebølger, som svarer hinanden, og så støj */
  private modem(at: number, vol: number): void {
    const out = this.chainTo(this.master!, [], ['highpass', 400], ['lowpass', 3200]);   // telefonlinjens smalle lyd
    this.tone(2100, 0.45, { type: 'sine', vol, at, soft: true, out });
    [1300, 980, 1650, 1180, 1850].forEach((f, i) => this.tone(f, 0.16, { type: 'square', vol: vol * 0.4, at: at + 0.5 + i * 0.14, soft: true, out }));
    this.noise(0.9, { freq: 1700, q: 0.6, vol: vol * 1.6, at: at + 1.2, out }); this.noise(0.7, { freq: 2600, q: 2, vol: vol * 1.2, at: at + 1.5, out });
  }

  /** en optagelse i ring (computer, blæser, kontor). Filen er et helt antal sekunder plus lidt overlap, så samlingen ikke høres.
   *  sweep: en blæser, der drejer; den er svag og mørk, når den vender væk */
  private runs(name: string, vol: number, o: { at?: number; sweep?: number; out?: AudioNode; spinUp?: boolean } = {}): void {
    const c = this.ctx!, buffer = this.recordings[name];
    if (!buffer) { const level = this.ambLevel; this.waiting.push(() => { if (this.ambLevel === level) this.runs(name, vol, o); }); return; }
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), t = c.currentTime + (o.at ?? 0);
    s.buffer = buffer; s.loop = true; s.loopStart = 0.15; s.loopEnd = 0.15 + Math.floor(buffer.duration); f.frequency.value = 20000;
    if (o.spinUp) { s.playbackRate.setValueAtTime(0.5, t); s.playbackRate.linearRampToValueAtTime(1, t + 1.4); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 1); s.connect(f).connect(g).connect(p).connect(o.out ?? this.ambGain!); s.start(t);
    const all: AudioScheduledSourceNode[] = [s];
    if (o.sweep) {
      const turn = c.createOscillator(); turn.frequency.value = o.sweep; f.frequency.value = 1400;
      for (const [param, depth] of [[g.gain, vol * 0.45], [f.frequency, 950], [p.pan, 0.35]] as [AudioParam, number][]) { const d = c.createGain(); d.gain.value = depth; turn.connect(d).connect(param); }
      turn.start(t); all.push(turn);
    }
    this.ambStop.push(() => all.forEach(x => x.stop()));
  }

  /** gentager en lyd med tilfældigt mellemrum (min–max sek.), så længe levelet kører */
  private every(min: number, max: number, fn: () => void): void {
    let id = 0;
    const next = () => { id = window.setTimeout(() => { fn(); next(); }, (min + Math.random() * (max - min)) * 1000); };
    next();
    this.ambStop.push(() => clearTimeout(id));
  }

  /** rigtige i træk: et lille løb opad, der bliver højere, jo længere rækken er */
  streak(n: number): void {
    if (!this.ctx || this.muted) return;
    const root = 523 * 2 ** (Math.min(n, 8) / 12);
    [1, 1.26, 1.5, 2].forEach((k, i) => this.note(root * k, 0.12, 0.12, i * 0.07));
  }

  // ---------- effekter ----------
  play(s: Sfx): void {
    if (!this.ctx || this.muted) return;
    switch (s) {
      case 'paper':   // avisen: papiret rasler, og så en »breaking news«-jingle (dybere og med en anden melodi end fanfaren)
        for (let i = 0; i < 4; i++) this.noise(0.08, { freq: 1800 + Math.random() * 2500, q: 0.8, vol: 0.05, at: i * 0.06 });
        [[262, 0.3], [392, 0.4], [523, 0.5], [494, 0.68], [523, 0.8]].forEach(([f, at]) => this.note(f, 0.14, 0.1, at));
        this.chord([330, 392, 523, 659], 0.8, 0.06, 0.92);
        break;
      case 'boot': this.boot(); break;
      case 'tick': if (this.era < 4) this.tone(1200, 0.03, { type: 'square', vol: 0.07, out: this.speaker }); else this.noise(0.02, { freq: 2400, q: 6, vol: 0.9 }); break;
      case 'hover': this.tone(this.era < 4 ? 2600 : 1700, 0.018, { type: this.era < 4 ? 'square' : 'sine', vol: 0.03 }); break;
      case 'open': this.note(520, 0.06, 0.08); this.note(780, 0.08, 0.08, 0.06); break;
      case 'mail':   // terminalens klokke, FM-klokker, kontorets ding-dong og til sidst et blødt pling
        ([[[1000, 0], [1000, 0.16]], [[784, 0], [1047, 0.12]], [[659, 0], [880, 0.1], [1319, 0.2]], [[1047, 0], [784, 0.16], [1175, 0.32]], [[1319, 0], [1976, 0.13]]][this.era - 1])
          .forEach(([f, at]) => this.note(f, this.era === 1 ? 0.09 : 0.2, 0.16, at));
        break;
      case 'notify': this.note(990, 0.1, 0.1); break;
      case 'correct': [523, 659, 784].forEach((f, i) => this.note(f, 0.16, 0.12, i * 0.08)); break;
      case 'wrong':   // et dybt »øv«; aldrig skingert
        [220, 165].forEach((f, i) => { if (this.era === 1) this.tone(f, 0.3, { type: 'sawtooth', vol: 0.13, at: i * 0.18 }); else this.fm(f, 0.4, { ratio: 1.01, index: this.era < 4 ? 3 : 1.4, vol: 0.18, at: i * 0.18 }); });
        break;
      case 'uhoh': this.note(440, 0.15, 0.12); this.note(330, 0.3, 0.12, 0.15); break;
      case 'cash':   // kasseapparat: klokke + mønter
        this.tone(2093, 0.5, { type: 'sine', vol: 0.12, at: 0.05 }); this.tone(2637, 0.4, { type: 'sine', vol: 0.08, at: 0.05 });
        for (let i = 0; i < 4; i++) this.noise(0.05, { freq: 6000, q: 4, vol: 0.06, at: 0.12 + i * 0.05 });
        break;
      case 'fanfare':   // tillykke!
        [[523, 0], [523, 0.12], [523, 0.24], [659, 0.36], [784, 0.6], [659, 0.84], [784, 0.96]].forEach(([f, at]) => this.note(f, 0.2, 0.12, at));
        this.chord([523, 659, 784, 1047], 1, 0.08, 1.1);
        break;
      case 'lose': [392, 370, 349].forEach((f, i) => this.note(f, 0.3, 0.12, i * 0.3)); this.tone(330, 1, { type: 'sawtooth', vol: 0.09, at: 0.9, to: 220 }); break;
      case 'hacker':   // nogen ringer ind på jeres modem, og så går sirenen
        this.modem(0, 0.08);
        for (let i = 0; i < 4; i++) this.tone(600, 0.35, { type: 'sawtooth', vol: 0.09, at: 1.9 + i * 0.4, to: 1200 });
        break;
      case 'alarm': for (let i = 0; i < 3; i++) { this.tone(880, 0.15, { vol: 0.12, at: i * 0.3 }); this.tone(660, 0.15, { vol: 0.12, at: i * 0.3 + 0.15 }); } break;
      case 'coffee':   // filterkaffe, der brygger og bobler; på CEO-kontoret en espressomaskine
        if (this.era === 5) { for (let i = 0; i < 30; i++) this.noise(0.03, { freq: 900 + Math.random() * 500, q: 2, vol: 0.12, at: i * 0.025 }); this.noise(1.3, { freq: 4500, q: 0.5, vol: 0.07, at: 0.95 }); break; }
        this.noise(1.2, { freq: 600, type: 'lowpass', vol: 0.12 });
        for (let i = 0; i < 6; i++) this.tone(300 + Math.random() * 300, 0.08, { type: 'sine', vol: 0.08, at: 0.2 + i * 0.15, to: 700 });
        break;
      case 'hire': [392, 523, 784].forEach((f, i) => this.note(f, i === 2 ? 0.25 : 0.1, 0.13, i * 0.1)); break;
    }
  }

  /** computeren kører: IBM PC'en til og med 1991, en maskine med rolig blæser i 1996, og den bærbare er lydløs */
  private computer(at: number): void {
    if (this.era < 4) this.runs('pc/run', PC / this.ambVolume, { at }); else if (this.era === 4) this.runs('pc/run-90', 0.05 / this.ambVolume, { at, spinUp: at > 0 });
  }

  /** computeren tændes, når levelet starter: den røde kontakt fra en IBM PC, og i 1984-1991 en hel optagelse af den, der starter */
  private boot(): void {
    if (this.era === 5) { this.recording('pc/button-down', 0.5); this.recording('pc/button-up', 0.4, { at: 0.16 }); this.chord([220, 330, 494, 659], 1.4, 0.05, 0.3); this.note(988, 0.6, 0.05, 0.8); return; }   // den bærbare vågner
    if (this.era < 4) {   // én optagelse af en IBM PC fra 1981: kontakt, blæser, hukommelsestest, bip og drev, og så kører den
      this.recording('pc/start', PC); this.computer(8.2); return;
    }
    this.recording('pc/switch-on', 0.75); this.computer(0.3);
    if (this.era === 4) {   // modemet ringer op til internettet (tastetoner)
      [[770, 1336], [697, 1209], [852, 1477], [941, 1336], [697, 1477], [770, 1209]].forEach((p, i) => p.forEach(f => this.tone(f, 0.09, { type: 'sine', vol: 0.05, at: 0.5 + i * 0.13, soft: true })));
      this.modem(1.5, 0.045); return;
    }
  }

  /** 80'ernes ringetone: som Motorolas ringechip MC34017-1, der skifter mellem 808 og 1010 Hz 12,5 gange i sekundet */
  private motorola(): number {
    const c = this.ctx!, t = c.currentTime + 0.05, dur = 1.28, o = c.createOscillator(), g = c.createGain();
    o.type = 'square';
    for (let i = 0; i * 0.04 < dur; i++) o.frequency.setValueAtTime(i % 2 ? 808 : 1010, t + i * 0.04);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.085, t + 0.01); g.gain.setValueAtTime(0.085, t + dur - 0.02); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(this.speaker!); o.start(t); o.stop(t + dur + 0.05);
    this.ringStop.push(() => o.stop());
    return dur + 1.2;
  }
  /** Nokia: en lille summer, der kun kan én tone ad gangen. tune: tone og længde i sekstendedele */
  private nokia(tune: string, step: number): number {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); let t = c.currentTime + 0.05; const start = t;
    o.type = 'square'; g.gain.value = 0;
    for (const n of tune.split(' ')) {
      const [, name, octave, len] = /^([A-G]b?)(\d):(\d+)$/.exec(n)!, d = Number(len) * step;
      const semi = ({ C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 } as Record<string, number>)[name];
      o.frequency.setValueAtTime(440 * 2 ** (Number(octave) - 4 + (semi - 9) / 12), t);
      g.gain.setValueAtTime(0.07, t); g.gain.setValueAtTime(0, t + d * 0.86);   // et lille hul mellem tonerne
      t += d;
    }
    o.connect(g).connect(this.speaker!); o.start(start); o.stop(t);
    this.ringStop.push(() => o.stop());
    return t - start + 0.9;
  }

  private ringStop: (() => void)[] = [];
  /** telefonen ringer, så længe ring(true) gælder: Motorola i 80'erne og 1991, Nokia 3310 fra 1996 */
  ring(on: boolean, phone: 'brick' | 'flip' = 'brick'): void {
    clearTimeout(this.ringTimer); this.ringTimer = 0;
    this.ringStop.forEach(f => f()); this.ringStop = [];
    if (!on) return;
    const once = () => {
      this.ringStop = [];
      const wait = !this.ctx || this.muted ? 1 : phone === 'brick' ? this.motorola() : this.nokia(GRAN_VALS, 0.07);
      this.ringTimer = window.setTimeout(once, wait * 1000);
    };
    once();
  }

  // ---------- baggrundslyd pr. level ----------
  /** et filter (eller flere) foran baggrundslyden, fx for at gøre lyden fjern eller til en gammel radio */
  private chain(...f: [BiquadFilterType, number, number?][]): AudioNode { return this.chainTo(this.ambGain!, this.ambStop, ...f); }
  private chainTo(dest: AudioNode, stops: (() => void)[], ...f: [BiquadFilterType, number, number?][]): AudioNode {
    const c = this.ctx!; let out: AudioNode = dest;
    const nodes = f.reverse().map(([type, freq, q]) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.Q.value = q ?? 0.7; n.connect(out); out = n; return n; });
    stops.push(() => nodes.forEach(n => n.disconnect()));
    return out;
  }

  /** et rum med ekko, fx lagerhallen eller marmorgulvet */
  private echo(out: AudioNode, time: number, back: number): AudioNode {
    const c = this.ctx!, d = c.createDelay(1), g = c.createGain(), into = c.createGain();
    d.delayTime.value = time; g.gain.value = back;
    into.connect(out); into.connect(d); d.connect(g).connect(d); g.connect(out);
    this.ambStop.push(() => [into, d, g].forEach(n => n.disconnect()));
    return into;
  }

  /** tastatur: en byge af små klik */
  private typing(out: AudioNode, keys: number, vol: number, speed = 0.09): void {
    for (let i = 0, t = 0; i < keys; i++) {   // hver tast trykkes ned og slippes lidt efter
      const v = vol * (0.6 + Math.random() * 0.4), code = 'Key' + Math.floor(Math.random() * 40); t += speed * (0.7 + Math.random() * 0.9);
      this.keyClick(v, t, out, code); this.keyClick(v * 0.8, t + 0.06 + Math.random() * 0.05, out, code, true);
    }
  }

  /** gentager fn hvert interval sek. med start på lydens ur, så musik holder takten */
  private loop(seconds: number, fn: (at: number) => void, stops = this.ambStop): void {
    let next = 0;
    const tick = () => { const now = this.ctx!.currentTime; if (next < now) next = now + 0.1; while (next < now + 1.5) { fn(next - now); next += seconds; } };
    tick(); const id = window.setInterval(tick, 500);
    stops.push(() => clearInterval(id));
  }

  /** running: computeren er allerede tændt (et gemt spil); ellers tænder boot() den */
  ambience(level: number, running = false): void {
    this.stopAmbience();
    this.ambLevel = level; this.running = running;
    if (level) { this.era = level; this.enterRoom(); }
    if (!this.ctx || !level) return;
    this.ambVolume = ({ 1: 2.5, 2: 4, 3: 4, 4: 4, 5: 3 } as Record<number, number>)[level] ?? 1;
    this.ambGain!.gain.setTargetAtTime(this.bgMuted ? 0 : this.ambVolume, this.ctx.currentTime, 0.3);
    this.music('lounge');
    if (running) this.computer(0);
    const n = (a: number, b: number) => a + Math.floor(Math.random() * (b - a));
    switch (level) {
      case 1: {   // garagen 1984: blæseren på bordet drejer frem og tilbage, og diskettedrevet arbejder af og til
        const muffled = this.chain(['lowpass', 2200]);
        this.runs('amb/fan', 0.036, { sweep: 0.075 });
        this.every(12, 26, () => { const s = this.drive(n(4, 8), 0.07, 0.4, muffled); this.recording('pc/motor', 0.08, { out: muffled, seconds: s + 0.7 }); });
        break;
      }
      case 2: {   // lageret 1987: få mennesker langt væk i en hal med ekko
        const hall = this.echo(this.chain(['lowpass', 1500]), 0.13, 0.35);
        this.runs('amb/office', 0.022, { out: hall });
        this.every(6, 14, () => this.typing(hall, n(8, 20), 0.012));
        break;
      }
      case 3: {   // kontoret 1991: gulvtæppe, kolleger og mange tastaturer
        const room = this.chain(['lowpass', 3200]);
        this.runs('amb/office', 0.03, { out: room });
        this.every(1.5, 4, () => this.typing(room, n(8, 20), 0.02));
        break;
      }
      case 4: {   // open office 1996: hektisk, tastaturer overalt
        this.runs('amb/office', 0.042);
        this.every(0.8, 2.5, () => this.typing(this.ambGain!, n(10, 25), 0.018, 0.07));
        break;
      }
      case 5: {   // CEO-kontoret i New York 2000: gaden langt nede, marmorgulv og en bærbar
        const room = this.echo(this.chain(['lowpass', 3000]), 0.09, 0.3);
        this.runs('amb/street', 0.05, { out: this.chain(['lowpass', 700]) });
        this.every(20, 40, () => this.typing(room, n(6, 12), 0.004));
        break;
      }
    }
  }

  // ---------- musik ----------
  /** lounge-musik i alle levels; under et hackerangreb skifter den til dramatisk musik */
  music(kind: 'lounge' | 'drama'): void {
    if (this.musicKind === kind && this.musicStop.length) return;
    this.musicStop.forEach(f => f()); this.musicStop = [];
    this.musicKind = kind;
    if (!this.ctx || !this.musicGain) return;
    const stops = this.musicStop, out = this.chainTo(this.musicGain, stops, ...(kind === 'drama' ? [['lowpass', 3000]] : this.ambLevel === 1 ? [['highpass', 130], ['lowpass', 2600]] : [['lowpass', 2800]]) as [BiquadFilterType, number][]);
    const t = (f: number, d: number, o: { type?: OscillatorType; vol: number; at: number; soft?: boolean; to?: number }) => this.tone(f, d, { ...o, out });
    if (kind === 'lounge') {
      const era = this.ambLevel || 1, shift = [1, 0.891, 1.122, 0.944, 1.059][era - 1];   // hvert level i sin egen toneart
      const prog = [[146.8, 174.6, 220, 261.6], [98, 123.5, 174.6, 220], [130.8, 164.8, 196, 246.9], [110, 130.8, 164.8, 196]];   // Dm7 G7 Cmaj7 Am7
      const beat = [0.62, 0.66, 0.6, 0.72, 0.52][era - 1], swing = [0, 0, 0.04, 0.09, 0][era - 1] * beat; let bar = 0;
      // trommerne i ottendedele: 1984 bossa på rytmeboks, 1987 tør lilletromme, 1991 fingerknips, 1996 triphop, 2000 lounge-house
      const [kick, snare, hat] = [['x..xx..x', 'x..x..x.', 'xxxxxxxx'], ['x...x..x', '..x...x.', 'x.xxx.xx'], ['x....x..', '..x...x.', 'xxxxxxxx'], ['x..x.x..', '..x...x.', 'xxxxxxxx'], ['x.x.x.x.', '..x...x.', '.x.x.x.x']][era - 1];
      const drum = (at: number, i: number) => {
        if (kick[i] === 'x') t(era === 5 ? 95 : 120, 0.2, { type: 'sine', vol: 0.03, at, to: 45 });
        if (snare[i] === 'x') {
          if (era === 1) t(1750, 0.03, { type: 'triangle', vol: 0.012, at });   // claves
          else this.noise([0, 0.16, 0.06, 0.13, 0.09][era - 1], { freq: [0, 1500, 2300, 1100, 1900][era - 1], q: era === 3 ? 3 : 0.8, vol: [0, 0.016, 0.024, 0.014, 0.01][era - 1], at, out });
        }
        if (hat[i] === 'x') this.noise(era === 5 ? 0.07 : 0.035, { freq: 7000, type: 'highpass', vol: i % 2 ? 0.006 : 0.01, at, out });
      };
      this.loop(beat * 4, at => {
        const ch = prog[bar++ % 4].map(f => f * shift), hi = ch.map(f => f * 2);
        for (let i = 0; i < 8; i++) drum(at + i * beat / 2 + (i % 2 ? swing : 0), i);
        const low = (f: number, d: number, k: number) => t(f / 2, beat * d, { type: era === 4 ? 'sine' : 'triangle', vol: era === 4 ? 0.055 : 0.045, at: at + beat * k });
        low(ch[0], 1.4, 0); low(ch[2], 1, 1.5); low(ch[0], 1, era === 5 ? 2 : 2.5); if (era !== 5) low(ch[1], 0.5, 3.5);
        if (era === 1) hi.forEach((f, i) => [1, 1.006].forEach(k => t(f * k, beat * 3.9, { type: 'sawtooth', vol: 0.0105, at: at + i * 0.02, soft: true })));   // analog synthesizer
        else if (era === 5) { hi.forEach(f => t(f, beat * 3.9, { type: 'sine', vol: 0.015, at, soft: true })); [0.5, 1.5, 3].forEach(k => hi.forEach(f => t(f, 0.16, { type: 'sawtooth', vol: 0.011, at: at + beat * k }))); }   // korte akkorder på bagtakten
        else [0, 2.5].forEach(k => hi.forEach((f, i) => this.fm(f, beat * (era === 4 ? 3 : 2), { ratio: era === 3 ? 2 : 1, index: era === 4 ? 0.6 : 1, vol: era === 4 ? 0.026 : 0.034, at: at + beat * k + i * 0.012, out })));   // elklaver
        if (era === 4) for (let i = 0; i < 5; i++) this.noise(0.006, { freq: 3000, q: 1, vol: 0.01, at: at + Math.random() * beat * 4, out });   // en ridset plade
        if (Math.random() < 0.5) [hi[3], hi[2]].forEach((f, i) => era === 1 ? t(f, beat, { type: 'triangle', vol: 0.018, at: at + beat * (1.5 + i), soft: true }) : this.fm(f * (era === 3 ? 2 : 1), beat * 1.5, { ratio: era === 5 ? 1 : 3.5, index: 0.5, vol: 0.018, at: at + beat * (1.5 + i), out }));
      }, stops);
    } else {
      // dramatisk: pulserende bas i d-mol, korte strygerakkorder, pauker og en stigende tremolo
      const prog = [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [98, 116.5, 146.8], [110, 138.6, 164.8]];   // Dm Bb Gm A
      const step = 0.16; let bar = 0;
      this.loop(step * 16, at => {
        const ch = prog[bar % 4], rise = 1 + (bar % 4) * 0.06; bar++;
        for (let i = 0; i < 16; i++) t(ch[0] / 2, step * 0.8, { type: 'sawtooth', vol: i % 4 === 0 ? 0.035 : 0.022, at: at + i * step });
        for (const k of [0, 6, 10]) ch.forEach(f => t(f * 2, step * 1.5, { type: 'sawtooth', vol: 0.012, at: at + k * step }));
        t(80, 0.6, { type: 'sine', vol: 0.09, at, to: 45 }); t(80, 0.4, { type: 'sine', vol: 0.06, at: at + 8 * step, to: 45 });   // pauker
        for (let i = 0; i < 32; i++) t(ch[2] * 4 * rise, 0.07, { type: 'triangle', vol: 0.006, at: at + i * step / 2 });
      }, stops);
    }
  }

  stopAmbience(): void {
    this.ambStop.forEach(f => f()); this.ambStop = []; this.ambLevel = 0; this.era = 1;
    this.musicStop.forEach(f => f()); this.musicStop = []; this.musicKind = null;
  }
}

export const sound = new Sound();
