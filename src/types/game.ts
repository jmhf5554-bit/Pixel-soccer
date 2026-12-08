export type Position = 'GOL' | 'ZAG' | 'VOL' | 'MEI' | 'PON' | 'ATA';

export type HairStyle = 'short' | 'fade' | 'mohawk' | 'afro' | 'curly' | 'bald' | 'long' | 'spiky';

export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'sash' | 'half';

export type StadiumTier = 'varzea' | 'medium' | 'arena';

export interface PlayerAppearance {
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  bootColor: string;
  beard?: boolean;
}

export interface PlayerAttributes {
  pace: number;      // VEL
  shooting: number;  // CHU
  passing: number;   // PAS
  dribbling: number; // DRI
  defending: number; // DEF
  physical: number;  // FIS
}

export interface PixelPlayer {
  id: string;
  name: string;
  nationality: string;
  age: number;
  number: number;
  position: Position;
  ovr: number;
  potential: number;
  value: number; // in thousands of BRL/EUR
  wage: number;
  appearance: PlayerAppearance;
  attributes: PlayerAttributes;
  goals?: number;
  assists?: number;
  matches?: number;
  isYouth?: boolean;
}

export interface KitStyle {
  primary: string;
  secondary: string;
  accent: string;
  shorts: string;
  socks: string;
  pattern: KitPattern;
  gkColor: string;
}

export interface Club {
  id: string;
  shortName: string; // 3-letter tag e.g. BAH, BOT, RMA
  name: string;
  country: string;
  leagueId: string;
  stadiumName: string;
  stadiumTier: StadiumTier;
  rating: number;
  budget: number;
  kit: KitStyle;
  players: PixelPlayer[];
}

export interface League {
  id: string;
  name: string;
  country: string;
  tier: number; // 1 = top flight, 2 = lower div, 0 = international cup
  accentColor: string;
  clubIds: string[];
}

export type GameScreen =
  | 'HOME'
  | 'CAREER_HUB'
  | 'MANAGER_HUB'
  | 'TOURNAMENTS'
  | 'FREE_TRAINING'
  | 'QUICK_MATCH_SETUP'
  | 'PRE_MATCH'
  | 'MATCH_PLAY';

export type FormationType = '1-1-1' | '2-0-1' | '1-0-2';

export type TacticStyle = 'OFENSIVO' | 'EQUILIBRADO' | 'CONTRA_ATAQUE' | 'RETRANCADO';

export interface MatchSettings {
  durationSeconds: number; // e.g., 90s, 120s, 180s
  difficulty: 'FACIL' | 'MEDIO' | 'DIFICIL' | 'LENDA';
  showWarmup: boolean;
  autoReplay: boolean;
  controlMode: 'TEAM' | 'PRO'; // PRO = control only your career player
  cameraZoom: 'NORMAL' | 'CLOSE';
  formation?: FormationType;
  tactic?: TacticStyle;
}

export interface MatchConfig {
  id: string;
  title: string; // e.g., "FINAL DA CHAMPIONS", "BRASILEIRÃO · RODADA 4", "PENEIRA SUB-17"
  competitionName: string;
  homeClub: Club;
  awayClub: Club;
  playerSide: 'home' | 'away';
  careerPlayerId?: string;
  isKnockout?: boolean; // goes to penalty shootout if draw
  startInPenaltyMode?: boolean;
  settings: MatchSettings;
  onComplete?: (result: MatchResult) => void;
}

export interface MatchResult {
  homeGoals: number;
  awayGoals: number;
  penaltyHome?: number;
  penaltyAway?: number;
  scorers: { playerId: string; playerName: string; team: 'home' | 'away'; minute: number }[];
  careerPlayerGoals: number;
  careerPlayerAssists: number;
  careerPlayerRating: number;
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  passesHome?: number;
  passesAway?: number;
  yellowCardsHome?: number;
  yellowCardsAway?: number;
}

export interface ReplayEntity {
  id: string;
  team: 'home' | 'away';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number; // -1 left, 1 right
  isGk: boolean;
  isKicking: boolean;
  isDiving: number; // -1 up, 1 down, 0 none
  isSliding?: boolean;
  number: number;
  appearance: PlayerAppearance;
}

export interface ReplayFrame {
  tick: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballRot: number;
  players: ReplayEntity[];
}

export type CareerStage = 'CREATE' | 'PENEIRA' | 'BASE' | 'PRO_CONTRACT' | 'OPEN_WORLD';

export interface CareerContract {
  clubId: string;
  salaryWeekly: number;
  yearsLeft: number;
  role: 'BASE' | 'RESERVA' | 'ROTACAO' | 'TITULAR' | 'ESTRELA';
  releaseClause: number;
}

export interface CareerTrophy {
  id: string;
  name: string;
  season: number;
  clubName: string;
}

export interface CareerState {
  stage: CareerStage;
  player: PixelPlayer;
  coins: number;
  energy: number; // 0-100
  respect: number; // street / fan reputation 0-100
  season: number;
  week: number;
  peneiraStep: number; // 0: shoot test, 1: dribble/pass test, 2: tryout match, 3: done
  peneiraScores: number[];
  baseMatchesPlayed: number;
  baseGoals: number;
  contract: CareerContract | null;
  unlockedBoots: string[];
  trophies: CareerTrophy[];
  leagueTable: Record<string, { played: number; wins: number; draws: number; losses: number; gf: number; ga: number; pts: number }>;
  newsFeed: { id: string; week: number; headline: string; type: 'info' | 'offer' | 'milestone' }[];
  pendingOffers: CareerContract[];
  cutsceneQueue: CareerCutscene[];
}

export interface CareerCutscene {
  id: string;
  speaker: string;
  role: string;
  avatarHair: HairStyle;
  avatarSkin: string;
  avatarColor: string;
  title: string;
  dialogue: string;
  choices: {
    label: string;
    effectText: string;
    apply: 'TRAIN_BOOST' | 'FAN_BOOST' | 'ENERGY_REST' | 'SCOUT_ATTENTION';
  }[];
}
