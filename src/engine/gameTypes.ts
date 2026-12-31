/** Shared types. Squares are numbered 0..63, a1 = 0, h8 = 63. */
export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionType = 'q' | 'r' | 'b' | 'n';
export type Square = number;

/** A movement pattern inherited by capturing (The Mutation). */
export type Ability = Exclude<PieceType, 'k'>;

export interface Piece {
  id: string;
  type: PieceType;
  color: Color;
  moved: boolean;
  abilities: Ability[];
}

export interface Tower {
  square: Square;
  owner: Color;
}

/** Structures (The Architect). Walls and bridges are keyed by the boundary "a-b" with a < b. */
export interface Structures {
  walls: string[];
  bridges: string[];
  towers: Tower[];
}

export interface Position {
  board: (Piece | null)[];
  turn: Color;
  epSquare: Square | null;
  halfmove: number;
  structures: Structures;
  /** Temporary movement rights granted by contracts. */
  pawnDouble: Record<Color, boolean>;
  rookTurn: Record<Color, boolean>;
}

export interface Move {
  from: Square;
  to: Square;
  promotion?: PromotionType;
  capture?: Square;
  castle?: 'k' | 'q';
  doubleStep?: boolean;
  /** True when the move is only possible thanks to a tower or an ambush. */
  boosted?: boolean;
}

export type ModeId = 'mutation' | 'contract' | 'architect' | 'timeDebt' | 'prophecy';

export type ContractId = 'knight' | 'queen' | 'pawn' | 'rook' | 'stand';

export interface Contract {
  id: ContractId;
  used: boolean;
}

export interface ContractState {
  hands: Record<Color, Contract[]>;
  shield: Record<Color, boolean>;
  /** A Knight's Sacrifice bonus waiting for its owner's next turn. */
  owed: Record<Color, boolean>;
}

/** Restrictions on an additional move inside one turn. */
export interface ExtraMove {
  source: 'sacrifice' | 'laststand' | 'loan';
  noCapture?: boolean;
  noCheck?: boolean;
}

export interface TurnState {
  movesMade: number;
  /** Additional moves still available after the next one. */
  extras: ExtraMove[];
  borrowed: number;
}

export interface DebtState {
  debt: Record<Color, number>;
  /** Timeline of turns: who moved, who skipped. */
  timeline: { color: Color; kind: 'move' | 'double' | 'triple' | 'skip' }[];
}

export type StructureAction =
  | { kind: 'wall'; edge: string }
  | { kind: 'tower'; square: Square }
  | { kind: 'bridge'; edge: string }
  | { kind: 'demolish'; target: 'wall' | 'bridge'; edge: string }
  | { kind: 'demolish'; target: 'tower'; square: Square };

export interface ArchitectState {
  points: Record<Color, number>;
}

export type ProphecyKind =
  | 'takeKnight' | 'takeBishop' | 'takeQueen' | 'bishopStrikes' | 'knightStrikes' | 'pawnStrikes'
  | 'pawnFourth' | 'pawnFifth' | 'check' | 'castle' | 'promote' | 'rookFar' | 'knightCentre' | 'queenFlank' | 'kingWalk';

export interface Prophecy {
  kind: ProphecyKind;
  points: number;
  done: boolean;
}

export interface ProphecyState {
  seed: number;
  round: number;
  score: Record<Color, number>;
  secret: Record<Color, Prophecy | null>;
  shared: Prophecy | null;
  /** Own moves made in the current round. */
  moves: Record<Color, number>;
  completed: { color: Color; kind: ProphecyKind; points: number; shared: boolean; round: number }[];
}

export interface GameResult {
  winner: Color | null;
  reason: string;
}

export interface HistoryEntry {
  color: Color;
  text: string;
  turnNumber: number;
  notes: string[];
}

export interface GameState {
  mode: ModeId;
  pos: Position;
  turn: TurnState;
  turnNumber: number;
  history: HistoryEntry[];
  captured: Record<Color, PieceType[]>;
  lastMove: { from: Square; to: Square } | null;
  /** Announcements produced by the latest action. */
  events: string[];
  repetition: string[];
  result: GameResult | null;
  contract?: ContractState;
  architect?: ArchitectState;
  debt?: DebtState;
  prophecy?: ProphecyState;
}

export type GameAction =
  | { kind: 'move'; from: Square; to: Square; promotion?: PromotionType }
  | { kind: 'structure'; action: StructureAction }
  | { kind: 'borrow' }
  | { kind: 'resign'; color: Color };

export interface GameSetup {
  contracts?: Record<Color, ContractId[]>;
  seed?: number;
}

/** What happened in one move; mode rules react to this. */
export interface MoveRecord {
  color: Color;
  move: Move;
  piece: Piece;
  victim: Piece | null;
  bounced: boolean;
  givesCheck: boolean;
}

/** A game mode plugs into the shared core through these hooks. */
export interface ModeRules {
  id: ModeId;
  setup(state: GameState, setup: GameSetup): void;
  afterMove?(state: GameState, record: MoveRecord): void;
  /** Called when a side's scheduled turn has finished (after all its extra moves). */
  endTurn?(state: GameState, mover: Color): void;
  /** Called after the turn has passed to state.pos.turn. May pass it on again. */
  startTurn?(state: GameState): void;
}
