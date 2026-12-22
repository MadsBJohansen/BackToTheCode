import { ALL_REQUESTERS } from '../model/Requester';
import jakob from '../assets/jakob.jpg';
import jakobBig from '../assets/jakob_big.jpg';
import jannick from '../assets/jannick.jpg';
import jaron from '../assets/jaron.jpg';
import skadeteam from '../assets/skadeteam.jpg';
import forretningsudvikler from '../assets/forretningsudvikler.jpg';
import ledelsen from '../assets/ledelsen.jpg';
import hackerScene from '../assets/hacker.jpg';
import trans1 from '../assets/trans1.jpg';
import trans2 from '../assets/trans2.jpg';
import trans3 from '../assets/trans3.jpg';
import trans4 from '../assets/trans4.jpg';
import po from '../assets/po.jpg';
import dataregistrering from '../assets/dataregistrering.jpg';
import mads_a from '../assets/mads_a.jpg';
import mads_b from '../assets/mads_b.jpg';
import rasmus_a from '../assets/rasmus_a.jpg';
import rasmus_b from '../assets/rasmus_b.jpg';
import gustav_a from '../assets/gustav_a.jpg';
import gustav_b from '../assets/gustav_b.jpg';
import al_a from '../assets/al_a.jpg';
import al_b from '../assets/al_b.jpg';
import outsourced_a from '../assets/outsourced_a.jpg';
import outsourced_b from '../assets/outsourced_b.jpg';
import mads_a_big from '../assets/mads_a_big.jpg';
import mads_b_big from '../assets/mads_b_big.jpg';
import rasmus_a_big from '../assets/rasmus_a_big.jpg';
import rasmus_b_big from '../assets/rasmus_b_big.jpg';
import gustav_a_big from '../assets/gustav_a_big.jpg';
import gustav_b_big from '../assets/gustav_b_big.jpg';
import al_a_big from '../assets/al_a_big.jpg';
import al_b_big from '../assets/al_b_big.jpg';
import phoneBrick from '../assets/phone_brick.png';
import phoneFlip from '../assets/phone_flip.png';
import news1985 from '../assets/news_1985.jpg';
import news1992 from '../assets/news_1992.jpg';
import news1998 from '../assets/news_1998.jpg';
import endVictory from '../assets/end_victory.jpg';
import endBankrupt from '../assets/end_bankrupt.jpg';
import endCrash from '../assets/end_dotcom_crash.jpg';
/** portrætter af almindelige ansatte hos Bilabonnement (emp00 … emp15) */
const STAFF = Object.fromEntries(Object.entries(import.meta.glob<string>('../assets/staff/*.jpg', { eager: true, import: 'default' }))
  .map(([path, url]) => [path.split('/').pop()!.replace('.jpg', ''), url]));


export const JAKOB = `<img src="${jakob}" alt="Jakob">`;
export const JAKOB_PHOTO = `<img src="${jakobBig}" alt="Jakob">`;
export const INVESTORS: Record<'jannick' | 'jaron', string> = {
  jannick: `<img src="${jannick}" alt="Jannick">`, jaron: `<img src="${jaron}" alt="Jaron">`,
};
/** hackerangrebet og overgangen mellem to levels (index 0 = fra level 1 til 2) */
export const HACKER_SCENE = hackerScene;
export const TRANSITIONS = [trans1, trans2, trans3, trans4];

/** Portrætter af personerne hos Bilabonnement, slået op på navn. */
const BASE_PORTRAITS: Record<string, string> = {
  'Product Owner': po, 'Dataregistrering': dataregistrering, 'Skadeteam': skadeteam, 'Forretningsudvikler': forretningsudvikler, 'Ledelsen': ledelsen,
  ...STAFF,
};
export const PORTRAITS: Record<string, string> = {
  ...BASE_PORTRAITS,
  ...Object.fromEntries(ALL_REQUESTERS.filter(r => r.portrait).map(r => [r.label, BASE_PORTRAITS[r.portrait!]])),
};

/** Mobiltelefon fra 80'erne */
export const BRICK_PHONE = `<img class="phoneimg" src="${phoneBrick}" alt="">`;

/** Portrætter af holdet: [normal, under en svaghed] */
export const TEAM_PORTRAITS: Record<string, [string, string]> = {
  mads: [mads_a, mads_b], rasmus: [rasmus_a, rasmus_b], gustav: [gustav_a, gustav_b], al: [al_a, al_b], outsourced: [outsourced_a, outsourced_b],
};

/** store portrætter til popups: [normal, når svagheden slår til] */
export const BIG_PORTRAITS: Record<string, [string, string]> = {
  mads: [mads_a_big, mads_b_big], rasmus: [rasmus_a_big, rasmus_b_big], gustav: [gustav_a_big, gustav_b_big], al: [al_a_big, al_b_big],
};

/** Klaptelefon fra 90'erne */
export const FLIP_PHONE = `<img class="phoneimg" src="${phoneFlip}" alt="">`;

/** avisen fra levelets tid: 80'erne, starten af 90'erne og slutningen af 90'erne */
export const NEWSPAPER = (year: number): string => year < 1990 ? news1985 : year < 1995 ? news1992 : news1998;
/** billeder til avisforsiderne (assets/news/<id>.jpg); mangler et billede, står feltet tomt */
export const NEWS_PHOTOS: Record<string, string> = Object.fromEntries(Object.entries(import.meta.glob<string>('../assets/news/*.jpg', { eager: true, import: 'default' }))
  .map(([path, url]) => [path.split('/').pop()!.replace('.jpg', ''), url]));
/** forsidens hjørner på avisbilledet (målt i 650 x 870): øverst til venstre, øverst til højre, nederst til venstre.
 *  Papiret er tomt, og hele forsiden lægges på som ét stykke, så overskrift og foto altid har avisens hældning. */
export const NEWSPAPER_PAGE = (year: number): number[][] =>
  year < 1990 ? [[104, 148], [536, 148], [104, 746]]
  : year < 1995 ? [[122, 100], [526, 166], [-6, 686]]
  : [[74, 164], [460, 118], [137, 734]];
/** slutscener: spillet vundet, firmaet gik konkurs/du blev fyret, AI-krakket */
export const END_SCENES = { victory: endVictory, bankrupt: endBankrupt, crash: endCrash };
