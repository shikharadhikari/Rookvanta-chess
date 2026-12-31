# Rookvanta, the Unorthodox Chess Club

Five experimental chess games for two players, on one device or online with a party code. No accounts.
To put it on the internet, follow [DEPLOY.md](DEPLOY.md).

## Install and run

Needs Node.js 20 or newer.

    npm install
    npm run dev        # development server, address printed in the terminal (usually http://localhost:5173)
    npm run build      # type-check, then write a self-contained dist/index.html
    npm run preview    # serve the built site
    npm test           # rule and room tests, including a comparison with chess.js
    npm run online     # build, then run the site with its game server at http://localhost:8787
    npm run deploy     # build and upload to your Cloudflare account

`dist/index.html` also opens directly from disk.

Optional browser test: after `npm run build`, run `node scripts/e2e.mjs`. It needs Playwright
(`npm i -D playwright && npx playwright install chromium`).

## What is included

- Home, Game Modes, Play Online, About, Rules and Credits pages.
- Online play with a six-character party code or invite link, reconnection, take-back and draw offers, and rematch.
- The Mutation, The Contract, The Architect, The Time Debt and The Prophecy.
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

## Folder structure

    src/
      engine/       gameTypes, chessEngine (movement), moveValidation (legality), gameState (turns, results)
      games/        one rules.ts per mode, index.ts (registry), catalog.ts (player-facing text)
      components/   ChessBoard, ChessPiece, GameCard, GameHeader, GameControls, PlayerPanel, MoveHistory,
                    and one panel per mode
      pages/        Home, GameSelection, GamePage, Online, OnlineRoom, Rules, About
      online/       protocol, room.ts (the referee), useRoom (browser connection)
      assets/       icons/ (logo), illustrations/ (mode artwork)
      audio/        move and capture sounds
      styles/       theme.css, global.css
    worker/         Cloudflare Worker and the Durable Object that holds each room
    tests/          rule and room tests
    scripts/        browser tests

## Extending

- **New mode:** add its id to `ModeId`, write `games/<name>/rules.ts` using the `ModeRules` hooks,
  register it, add its text to `catalog.ts` and a panel in `GamePage.tsx`. A new kind of movement
  also needs a change in `chessEngine.ts`.
- **Online rules:** `src/online/room.ts` calls the same `applyAction` as local play. A new mode with secrets
  must hide them in `redact`.

## About chess.js

Movement is custom, because mutations, walls and towers change how pieces move, which chess.js cannot express.
chess.js is used in the tests to confirm that ordinary moves match standard chess.
