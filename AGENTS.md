# AGENTS.md

## Project Overview

This repository contains a Peg Solitaire (BrainVita) web application built with React, TypeScript, Vite, Tailwind CSS v4, and Vitest.

The application supports three board geometries:

- English: centered cross-shaped board
- Diamond: Manhattan-distance diamond
- Hexagon: axial-style hexagonal board

Users choose an odd board size from 7 through 15, select a board type, and play by selecting a peg and then a valid target hole. Orthogonal and diagonal jumps are supported. The game ends when no valid moves remain and assigns a rating based on the number of remaining pegs.

## Commands

Run commands from the repository root:

```text
npm install
npm run dev
npm run build
npm run lint
npm run test -- --run
npm run preview
```

Command purposes:

- `npm run dev`: start the Vite development server.
- `npm run build`: run the TypeScript project build and then create a production Vite build.
- `npm run lint`: run ESLint across the project.
- `npm run test -- --run`: run the Vitest suite once. Use this for validation and CI-style checks.
- `npm run test`: start Vitest in watch mode.
- `npm run preview`: serve the production build locally.

## Source Layout

- `src/main.tsx`: React entry point. Imports global styles and mounts `App`.
- `src/App.tsx`: top-level UI coordinator. Owns setup state, the current `Game`, selected coordinate, target derivation, and user event orchestration.
- `src/index.css`: Tailwind v4 import, theme font definitions, and minimal global base styles.
- `src/components/GameHeader.tsx`: centered application title.
- `src/components/GameSetupPanel.tsx`: board-size input, board-type select, validation feedback, and new-game action.
- `src/components/GameBoard.tsx`: renders the engine grid and dispatches clicked coordinates. Contains presentation-only board rendering logic, including the visual HexagonBoard row offset.
- `src/components/GameStatePanel.tsx`: displays status, instructions, peg count, board dimensions, and final rating.
- `src/game/Board.ts`: abstract base class for grid state, initialization, coordinate access, peg counting, move discovery, and move execution.
- `src/game/EnglishBoard.ts`: English cross geometry.
- `src/game/DiamondBoard.ts`: diamond geometry.
- `src/game/HexagonBoard.ts`: hexagon geometry.
- `src/game/Game.ts`: game controller, board factory, lifecycle status, game-over detection, and ratings.
- `src/game/index.ts`: public exports for the engine.
- `src/game/Board.test.ts`: board initialization and move acceptance tests.
- `src/game/Game.test.ts`: controller, game-over, and rating tests.

The `src/assets` directory contains scaffold/media assets and is not part of the game engine. Avoid adding application logic there.

## Architecture Rules

### Engine/UI separation

Keep game rules in `src/game`. React components must not duplicate board geometry, coordinate math, move validation, peg counting, or rating logic.

React may:

- Store form values and selected coordinates.
- Read snapshots and values from the engine.
- Call engine methods with coordinates.
- Trigger rerenders after a mutable engine operation.

React must not decide whether a move is legal. Use `Game.move`, `Board.executeMove`, `Board.getValidTargets`, and `Board.getAvailableMoves` instead.

### OOP design

`Board` is the abstract shared implementation. Board subclasses override only `isValidCell(row, column)` to define geometry. `Game` depends on the abstract `Board` type and creates concrete boards through its board factory.

When adding a board geometry:

1. Add a subclass of `Board`.
2. Implement only its valid-cell predicate unless geometry-specific behavior is genuinely required.
3. Add it to `Game.createBoard` and the public exports in `src/game/index.ts`.
4. Add initialization tests and move tests for the new geometry.
5. Update the UI board-type options if users should be able to select it.

### Board invariants

- Board sizes must be odd integers from 7 through 15 inclusive.
- The grid is always `size x size`.
- Invalid cells use `CellState.INVALID`.
- Every valid cell starts with `CellState.PEG` except the exact center, which starts as `CellState.EMPTY`.
- A valid jump moves exactly two cells in one of eight directions.
- The adjacent cell must contain a peg and the destination must be empty.
- A successful move clears the source and jumped cells, fills the destination, and decreases the peg count by one.
- Invalid moves must not mutate the grid or peg count.
- `getGrid()` returns copied rows; callers must not mutate engine state directly.
- `Game` rejects moves after `GAME_OVER`.
- Ratings are `Outstanding` for 1 peg, `Very Good` for 2, `Good` for 3, and `Average` for 4 or more.

`Board.setCell` is protected and currently exists for test fixture setup in `Game.test.ts`; it is not part of normal gameplay. Do not expose it publicly just to simplify UI code.

## UI Conventions

- Use Tailwind utility classes. Tailwind v4 is configured through `@tailwindcss/vite`; there is no separate Tailwind config file.
- Preserve the compact, dark blue, white, and blue visual direction unless a design request changes it.
- Keep the interface within the viewport where practical; the current layout uses `h-dvh` and `overflow-hidden`.
- Preserve square board/cell dimensions and circular pegs. Use `aspect-square` when changing board or peg presentation.
- Keep the title centered in the header.
- Keep setup controls left of the board and game state/instructions right of the board on large screens. Responsive stacking is expected on narrow screens.
- Continue extracting meaningful UI sections into components rather than expanding `App.tsx` with presentation markup.
- Component props should carry values and callbacks; game rules belong in the engine.

## Testing Expectations

Tests are intentionally focused on the pure TypeScript engine and do not render React DOM. Extend `Board.test.ts` or `Game.test.ts` when changing game rules, geometry, move mechanics, lifecycle, or ratings.

At minimum, preserve coverage for:

- Center-hole initialization and expected peg counts.
- Supported and unsupported board sizes.
- Orthogonal and diagonal valid jumps.
- Invalid jumps preserving state.
- Valid target discovery.
- Game-over detection.
- All rating thresholds.

For UI-only changes, run the engine tests plus `npm run build` and `npm run lint`. Add component tests only if a UI behavior becomes complex enough that manual verification is insufficient.

## Configuration Notes

- `vite.config.ts` enables the React and Tailwind Vite plugins.
- `vitest.config.ts` uses the Node environment and includes `src/**/*.test.ts`.
- `tsconfig.app.json` uses bundler module resolution, JSX transform, no emit, and no-unused checks.
- `index.html` contains the document shell and the `Peg Solitaire` title.
- The Vite scaffold favicon was removed; do not reintroduce it unless a deliberate app icon is requested.

## Change Guidance

Before editing:

1. Read the local implementation and nearby tests.
2. Identify whether the requested behavior belongs in the engine or UI.
3. Preserve existing user changes and avoid unrelated refactors.

After editing:

1. Run the narrowest relevant test first.
2. Run `npm run test -- --run`, `npm run build`, and `npm run lint` for completed changes when practical.
3. Do not commit or create branches unless explicitly requested.
4. Do not modify project reports or documents for normal application work.

## Out of Scope Unless Requested

- Backend services or APIs
- Persistence, accounts, or saved games
- Server-side rendering
- Changes to project reports and document files
- Replacing the engine with non-OOP rule logic
- React DOM test infrastructure solely for cosmetic changes
- Unrelated cleanup of generated files, dependencies, or scaffold assets
