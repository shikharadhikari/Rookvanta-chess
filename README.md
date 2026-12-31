# Rookvanta, the Unorthodox Chess Club

Five experimental chess games for two players, on one device or online with a party code. No accounts.

## Web Link

[Game](https://rookvanta.shikharadhikari7.workers.dev/)

## Game modes

| Mode | Category | Difficulty | How you win |
|---|---|---|---|
| The Mutation | Evolution / Strategy | 2 / 5 | Checkmate |
| The Contract | Bluffing / Psychological Warfare | 3 / 5 | Checkmate |
| The Architect | Territory / Battlefield Construction | 4 / 5 | Checkmate |
| The Time Debt | Time / Risk / Strategy | 3 / 5 | Checkmate |
| The Prophecy | Prediction / Strategy | 3 / 5 | 10 prophecy points or checkmate |

### The Mutation

Every capture teaches your piece the way its victim moved.

- A capturing piece keeps its own movement and gains the captured piece's movement.
- Each piece can inherit at most two abilities, which last for the whole match.
- Kings never inherit. Pawns keep their pawn movement, and promoted pawns keep what they learned.
- Small badges on the board show what each piece has inherited.

### The Contract

Sign two secret contracts and spring them when your opponent walks into one.

Each player chooses two of five cards. Each card activates by itself and works once.

| Contract | Triggers when | Effect |
|---|---|---|
| Knight's Sacrifice | Your knight is captured | You make two moves; the second may not capture |
| Queen's Gambit | Your queen captures | A shield turns away the next capture against you |
| Pawn's Revenge | Your pawn is captured | Your next pawn move may be a double step from any rank |
| Rook's Ambush | Your rook captures | Your next rook move may turn a corner for one extra square |
| Last Stand | Your king is put in check | After escaping, you make one move with no capture or check |

### The Architect

Raise walls, towers and bridges until the board becomes a battlefield.

- Each player has 5 construction points. A turn is either a move, a build or a demolition.
- **Wall (1 point):** blocks movement between two squares. Knights jump it.
- **Tower (2 points):** fills a square. Your pieces next to it may go one step further.
- **Bridge (2 points):** opens a wall so pieces can cross.
- **Demolish (1 point):** removes a structure next to one of your pieces.

### The Time Debt

Borrow moves from your future. The clock always collects.

- Borrow up to two extra moves on your turn.
- Each extra move played costs you one future turn.
- You cannot borrow while in debt or in check.
- A move that gives check ends your turn at once.

### The Prophecy

Make the foretold come true.

- A round is five moves by each player.
- Each round you get one secret prophecy, and one public prophecy is open to both players.
- Each prophecy is worth points, for example capturing a knight, castling or promoting a pawn.
- The first player to 10 points wins. Checkmate also wins at once.

## What is included

- Home, Game Modes, Play Online, About, Rules and Credits pages.
- Online play with a six-character party code or invite link, reconnection, take-back and draw offers, and rematch.
- Drag and drop (mouse and touch) or click to move; right-click arrows and square marks.
- Legal-move display, captures, check, checkmate, stalemate, repetition, fifty-move and material draws.
- Castling, en passant and promotion with a piece chooser.
- Undo, restart, new game, resign, flip board, move history, captured pieces, end-game dialog.
- Layouts for desktop and phone.
- Move and capture sounds (synthesised in the browser), with an on/off button.

## House rules chosen where the brief left room

- **Tower / Rook's Ambush.** A sliding piece already goes any distance, so "one square further" lets it
  turn once for a final step (a bishop turns to the other diagonal). Other pieces get a longer step.
  Rook's Ambush also threatens along that bent path while it is ready.
- **Knight's Sacrifice.** The bonus is a two-move turn right after the capture; the second move may not capture.
- **Queen's Gambit shield.** The attacker stays put and loses the move. It cannot block a capture that escapes check.
- **Last Stand.** After escaping check you get one more move with no capture and no check.
- **Architect.** A side in check may build a structure that blocks it, so it is only mated if neither a move
  nor a build works. A build may not seal off squares or leave the opponent without a legal move.
  A diagonal step is blocked only if walls close both ways round the corner.
- **Time Debt.** A move that gives check ends the turn; only borrowed moves actually played are owed.
  A player in check must play, and the debt waits.
- **Prophecy.** A round is five moves each, with one secret prophecy per player and one public one.
  "Achievable" means possible within three of your own moves if the opponent does nothing.

## Known limitations

- No computer opponent, clocks, chat, matchmaking or ratings.
- Same-device matches are kept in memory: reloading loses them. Online tables last until a day passes without a move.
- Online seats are held by the browser. Clearing its storage, or switching device, gives up the seat.
- Nothing limits how many rooms one visitor may open. Heavy abuse could use up the free daily allowance.
- On one device, secret cards rely on players looking away. Online, the other player's secrets are never
  sent to your browser.
- Contracts and difficulty ratings have not been balanced through human play-testing.
- Walls are thin targets on small phones; the Works office panel also lists them.
- Fonts come from Google Fonts; offline, the site falls back to system serifs.
