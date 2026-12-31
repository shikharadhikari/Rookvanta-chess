/** Player-facing text for every mode. The rules themselves live beside each mode. */
import type { ModeId } from '../engine/gameTypes';

export interface ModeInfo {
  id: ModeId;
  name: string;
  category: string;
  blurb: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  goal: string;
  rules: string[];
  tips: string;
}

export const MODES: ModeInfo[] = [
  {
    id: 'mutation',
    name: 'The Mutation',
    category: 'Evolution / Strategy',
    blurb: 'Every capture teaches your piece the way its victim moved.',
    difficulty: 2,
    goal: 'Checkmate.',
    rules: [
      'Play starts from the usual chess position.',
      'A piece that captures also learns to move like the captured piece, and keeps its own movement.',
      'A piece may hold at most two inherited abilities. They last for the whole match.',
      'A piece does not learn what it can already do (a queen gains nothing from a rook).',
      'Kings never inherit. A pawn that inherits keeps its pawn movement.',
      'Inherited pawn movement is one step forward or a diagonal capture. Only true pawns get the double step, en passant and promotion.',
      'A promoted pawn keeps what it learned. Only knight movement can jump.',
    ],
    tips: 'Think about which piece makes the capture, not only what it captures. A mutated piece is also a richer prize.',
  },
  {
    id: 'contract',
    name: 'The Contract',
    category: 'Bluffing / Psychological Warfare',
    blurb: 'Sign two secret contracts. Spring them when your opponent walks into one.',
    difficulty: 3,
    goal: 'Checkmate.',
    rules: [
      'Before play, each player secretly chooses two of the five contracts.',
      'A contract activates by itself when its condition is met, is announced to both players, and works once.',
      "Knight's Sacrifice: after your knight is captured, you make two moves. The second may not capture.",
      "Queen's Gambit: after your queen captures, your shield turns away the next capture against you. The attacker stays put and loses the move. A capture that escapes check cannot be shielded.",
      "Pawn's Revenge: after your pawn is captured, your next pawn move may be a double step from any rank.",
      "Rook's Ambush: after your rook captures, your next rook move may slide, turn a corner and go one square more. (A rook already slides any distance, so the extra square bends.) This also gives check along that bent path while it is ready.",
      'Last Stand: when you are put in check and can escape, you also get a second move that may neither capture nor give check.',
      'A move that gives check ends your turn, and any unused bonus move is lost. No contract can leave a king exposed.',
    ],
    tips: 'An unrevealed card is a threat in itself. Your opponent does not know which piece is safe to take.',
  },
  {
    id: 'architect',
    name: 'The Architect',
    category: 'Territory / Battlefield Construction',
    blurb: 'Raise walls, towers and bridges until the board becomes a battlefield.',
    difficulty: 4,
    goal: 'Checkmate. A side that can still build its way out is not mated.',
    rules: [
      'Each player has 5 construction points. On your turn, either move or build or demolish.',
      'Wall (1 point): stands between two neighbouring empty squares and stops anything crossing. Knights jump it. A diagonal step is blocked only if walls close both ways round the corner.',
      'Tower (2 points): fills an empty square. Pieces cannot enter or pass through it, though knights jump it.',
      'Your pieces within one square of your own tower may go one square further: pawns may double step or capture two diagonally; kings may step two (never to capture); knights add one straight step after the jump; rooks, bishops and queens may turn once for a final step.',
      'The extra step needs a clear path and never excuses leaving your king in check.',
      'Bridge (2 points): laid over a wall, it lets pieces cross there.',
      'Demolish (1 point): remove a wall or bridge one of your pieces stands against, or a tower next to one of your pieces.',
      'You may not build if it would leave your king in check, seal off any part of the board, or leave your opponent with no legal move.',
    ],
    tips: 'A wall in front of a bishop costs one point and can blunt it for the rest of the game.',
  },
  {
    id: 'timeDebt',
    name: 'The Time Debt',
    category: 'Time / Risk / Strategy',
    blurb: 'Borrow moves from your future. The clock always collects.',
    difficulty: 3,
    goal: 'Checkmate.',
    rules: [
      'You normally make one move per turn and start with no debt.',
      'On your turn you may borrow up to two extra moves, then play them one after another.',
      'Each extra move played is one debt. Each debt is repaid by skipping one of your turns, automatically.',
      'You cannot borrow while in debt or while in check.',
      'A move that gives check ends your turn at once. Borrowed moves you did not play are not charged.',
      'If you are in check you must play your turn and escape. The debt waits for a later turn.',
    ],
    tips: 'Is an extra move now worth a free turn for your opponent later? It usually is when it wins the queen.',
  },
  {
    id: 'prophecy',
    name: 'The Prophecy',
    category: 'Prediction / Strategy',
    blurb: 'Make the foretold come true. Ten points wins, mate or no mate.',
    difficulty: 3,
    goal: 'First to 10 prophecy points, or checkmate if it comes first.',
    rules: [
      'A round lasts five moves by each player.',
      'Each round you receive one secret prophecy. One further prophecy is public and goes to whoever fulfils it first.',
      'Fulfil a prophecy within the round to score its points. Unfulfilled prophecies expire.',
      'A prophecy is only dealt if it could be done within three of your own moves from the current position, assuming your opponent does not interfere.',
      'Your opponent can still prevent it. That is the game.',
      'Reaching 10 points wins at once. Checkmate also wins at once.',
    ],
    tips: 'Watch for odd moves from your opponent. They may tell you what has been foretold.',
  },
];

export const modeInfo = (id: ModeId) => MODES.find((m) => m.id === id)!;
