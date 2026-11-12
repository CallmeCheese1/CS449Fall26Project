# Sprint 3 Architectural Audit Report: Peg Solitaire (BrainVita)

**Auditor:** Senior Software Architecture Auditing Agent  
**Date:** November 10, 2026  
**Repository:** [CS449Fall26Project](file:///c:/Users/tomie/General/Github/CS449Fall26Project)  
**Target Scope:** Sprint 3 Architecture & Features (Game Recording & Replay, Board Randomization, Autoplay, Dual-Mode UI) and Core System Architecture  
**Audit Standard:** Modularity, High Cohesion, Loose Coupling, Encapsulation & Information Hiding  

---

## Executive Summary

This architectural audit thoroughly inspects the **Peg Solitaire (BrainVita)** web application, evaluating the structural integrity of both the core engine and the newly implemented **Sprint 3 enhancements**:
1. **Game Recording & Serialization** (`Game.exportRecord`, `GameRecord` schema).
2. **Interactive Game Replay Engine** (`GameReplay`, bi-directional scrubbing, corruption detection).
3. **Board Randomization** (`Board.randomize`, `Game.randomizeBoard`).
4. **Autoplay Mechanics** (`Game.makeAutoMove`, pluggable move selector, game-over auto-termination).
5. **Dual-Mode UI Integration** (`GameSetupPanel`, `GameReplayPanel`, `GameBoard`, `App.tsx`).

### Audit Scorecard

| Architectural Dimension | Grade | Status | Key Highlights |
| :--- | :---: | :---: | :--- |
| **1. Modularity** | **A** | **Exceptional** | Strict separation of concerns between pure TypeScript game engine (`src/game`) and presentation layer (`src/components`, `src/App.tsx`). Replay functionality is segregated into a dedicated controller (`GameReplay`). |
| **2. Cohesion** | **A-** | **Strong** | High functional cohesion across classes. `Board` encapsulates grid operations, `Game` governs lifecycle/scoring, and `GameReplay` isolates playback. Minor opportunity to extract serialization logic. |
| **3. Coupling** | **B+** | **Good** | Clean unidirectional dependency flow (UI $\rightarrow$ Engine). Zero leakage of React or browser APIs into domain models. Slight presentation coupling via `instanceof HexagonBoard` in `GameBoard.tsx`. |
| **4. Encapsulation** | **A** | **Exceptional** | Robust information hiding with private and protected access modifiers, defensive copying of internal 2D grid arrays and move histories, and strict invariant validation at all entry points. |

### Overall Architectural Verdict
**Verdict: PRODUCTION READY / ARCHITECTURALLY SOUND.**  
The codebase exemplifies classical Object-Oriented Software Engineering principles. The design maintains clean boundaries, enforces domain invariants atomically, and cleanly integrates advanced capabilities (time travel replay, randomization, and autoplay) without compromising core engine isolation.

---

## System Architecture Overview

The system follows a layered architecture with an Object-Oriented Domain Engine at the foundation and a reactive React/Tailwind user interface on top. The engine is completely decoupled from the web runtime, making it portable to any environment (CLI, Node.js, Web Worker, or desktop wrappers).

```mermaid
flowchart TD
    subgraph UI_Subsystem["UI Presentation Subsystem (src/components, src/App.tsx)"]
        App["App Coordinator (src/App.tsx)"]
        Header["GameHeader.tsx"]
        BoardUI["GameBoard.tsx"]
        SetupUI["GameSetupPanel.tsx"]
        ReplayUI["GameReplayPanel.tsx"]
        StateUI["GameStatePanel.tsx"]
        
        App --> Header
        App --> SetupUI
        App --> ReplayUI
        App --> BoardUI
        App --> StateUI
    end

    subgraph Engine_Subsystem["Game Engine Subsystem (src/game)"]
        API["Public Barrel Facade (src/game/index.ts)"]
        GameController["Game (Controller / Aggregate Root)"]
        ReplayController["GameReplay (Playback Controller)"]
        
        subgraph Board_Hierarchy["Board Domain Model"]
            AbstractBoard["Board (Abstract Base)"]
            EnglishBoard["EnglishBoard"]
            DiamondBoard["DiamondBoard"]
            HexagonBoard["HexagonBoard"]
            
            EnglishBoard --|> AbstractBoard
            DiamondBoard --|> AbstractBoard
            HexagonBoard --|> AbstractBoard
        end
        
        API --> GameController
        API --> ReplayController
        API --> AbstractBoard
        
        GameController --> AbstractBoard
        GameController -. creates .-> EnglishBoard
        GameController -. creates .-> DiamondBoard
        GameController -. creates .-> HexagonBoard
        
        ReplayController --> GameController
    end

    App --> API
```

---

## 1. Modularity Analysis

Modularity measures the degree to which a system's components are separated and recombined, emphasizing decomposition into well-defined, interchangeable subsystems with minimal cross-boundary interference.

### 1.1 Pure OOP Game Engine vs. React UI Subsystem

The codebase exhibits an exemplary decomposition into two distinct subsystems:
1. **The Game Engine Subsystem (`src/game`)**:
   - Written in 100% pure TypeScript.
   - Free of dependencies on React, browser APIs (such as `window`, `document`, or `Blob`), or styling systems.
   - Encapsulates all domain types, geometry definitions, move mechanics, game rules, rating thresholds, and playback logic.
   - All 37 unit and integration tests run entirely against `src/game` in a headless Node environment in under 2 seconds without mounting a single DOM element.
2. **The UI Presentation Subsystem (`src/components`, `src/App.tsx`)**:
   - Implemented with React 19 and Tailwind CSS v4.
   - Consumes the engine solely through its exported public interface (`src/game/index.ts`).
   - Owns user interactions, input parsing, timer loops (`setInterval`), browser file downloads (`Blob`, `URL.createObjectURL`), and file uploads (`FileReader`).

```mermaid
flowchart LR
    subgraph Engine_Layer["Pure OOP Domain Engine (src/game)"]
        direction TB
        B["Board.ts"]
        G["Game.ts"]
        GR["GameReplay.ts"]
        EB["EnglishBoard.ts"]
        DB["DiamondBoard.ts"]
        HB["HexagonBoard.ts"]
    end

    subgraph UI_Layer["React UI Subsystem (src/components)"]
        direction TB
        AppComp["App.tsx"]
        GB["GameBoard.tsx"]
        GSP["GameSetupPanel.tsx"]
        GRP["GameReplayPanel.tsx"]
        GStP["GameStatePanel.tsx"]
    end

    UI_Layer -->|Consumes domain models & methods| Engine_Layer
    Engine_Layer -.->|ZERO imports or knowledge| UI_Layer
```

### 1.2 Separation of Replay Subsystem (`GameReplay.ts`)

A critical modularity decision in Sprint 3 was the separation of the replay mechanism. Instead of bloating [`Game.ts`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Game.ts) with replay indexing, scrubbing, and history playback state, a dedicated controller class [`GameReplay`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/GameReplay.ts#L18-L163) was created in its own file.

**Strengths:**
- **Separation of Concerns:** `Game` manages the state of an active match; `GameReplay` acts as a driver/session manager over a sequence of moves.
- **Independent Testability:** As demonstrated in [`RecordReplay.test.ts`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/RecordReplay.test.ts), `GameReplay` can be tested against valid, corrupted, or malicious recorded payloads without instantiating any UI components.
- **Non-Invasive Architecture:** The introduction of replay required zero structural rewrites of `Board.ts` and only added passive history recording to `Game.ts`.

### 1.3 Public API Facade (`src/game/index.ts`)

The engine provides a clean barrel facade in [`src/game/index.ts`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/index.ts#L1-L9):
```typescript
export { Board, CellState } from './Board'
export type { Coordinate, Move } from './Board'
export { DiamondBoard } from './DiamondBoard'
export { EnglishBoard } from './EnglishBoard'
export { Game, GameStatus } from './Game'
export type { BoardType, Rating } from './Game'
export { HexagonBoard } from './HexagonBoard'
export { GameReplay } from './GameReplay'
export type { GameRecord, RecordedMove } from './GameReplay'
```
Callers never import from deep file paths like `src/game/internals/XYZ`. This isolates client code from any internal restructuring within `src/game/`.

### 1.4 UI Decomposition

The UI subsystem demonstrates granular component decomposition:
- [`GameHeader.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameHeader.tsx): Pure title presentation.
- [`GameBoard.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameBoard.tsx): Grid projection, styling, and cell selection dispatching.
- [`GameSetupPanel.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameSetupPanel.tsx): Setup controls, randomization triggers, autoplay controls, and recording I/O.
- [`GameReplayPanel.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameReplayPanel.tsx): Replay scrubbing, step counters, forward/backward buttons, and auto-playback toggle.
- [`GameStatePanel.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameStatePanel.tsx): Metric readouts (pegs remaining, board dimensions, moves/step tally, final rating).
- [`App.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/App.tsx): Top-level coordinator that swops between `GameSetupPanel` (Play Mode) and `GameReplayPanel` (Replay Mode) seamlessly.

---

## 2. Cohesion Analysis

Cohesion measures how strongly related and focused the responsibilities of a single class or module are. High cohesion implies each entity has a single, well-defined purpose.

### 2.1 Domain Class Responsibilities (SRP Evaluation)

| Class / Component | Primary Responsibility | Cohesion Assessment |
| :--- | :--- | :---: |
| [`Board`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Board.ts#L18) | 2D grid matrix state, move validity rules, peg counting, grid generation, cell randomizer, and grid loader. | **High** |
| [`EnglishBoard`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/EnglishBoard.ts#L4) | Evaluates cross geometry predicate `isValidCell(r, c)`. | **High (Single Responsibility)** |
| [`DiamondBoard`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/DiamondBoard.ts#L4) | Evaluates Manhattan distance geometry predicate `isValidCell(r, c)`. | **High (Single Responsibility)** |
| [`HexagonBoard`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/HexagonBoard.ts#L4) | Evaluates axial distance geometry predicate `isValidCell(r, c)`. | **High (Single Responsibility)** |
| [`Game`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Game.ts#L16) | Match coordinator: tracks game lifecycle (`GameStatus`), ratings, history logging, board factory, serialization, and auto-move execution. | **High** |
| [`GameReplay`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/GameReplay.ts#L18) | Replay session manager: validates serialized record schema, reconstructs board states, and coordinates forward/backward time-travel steps. | **High** |
| [`GameBoard`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameBoard.tsx#L13) | Renders the cell grid, displays active selections and targets, and dispatches clicks. Contains no move rule logic. | **High** |

### 2.2 Deep Dive into Sprint 3 Class Responsibilities

#### `Board.ts`: Randomization and Custom Grid Loading
In Sprint 3, [`Board.ts`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Board.ts#L45-L108) added `loadGrid(customGrid)` and `randomize(rng)`.
- `loadGrid` enables a board to be hydrated from a snapshot while maintaining coordinate geometry validation (ensuring invalid geometry cells are never converted to pegs or empty cells).
- `randomize` iterates over valid coordinates, sets cells based on an optional injectable pseudo-random generator `rng`, guarantees at least one peg exists, and keeps `this.pegCount` strictly synchronized.
- **Cohesion Evaluation:** Highly cohesive. Both operations manipulate the underlying `this.grid` and maintain the fundamental board invariant that `pegCount === countOfPegs(grid)`.

```typescript
// From src/game/Board.ts - highly cohesive state & invariant management
public randomize(rng: () => number = Math.random): void {
  let count = 0
  const validCoords: Coordinate[] = []
  // ... collects valid coords, preserves geometry ...
  for (const { row, column } of validCoords) {
    const state = rng() < 0.5 ? CellState.PEG : CellState.EMPTY
    this.grid[row][column] = state
    if (state === CellState.PEG) count += 1
  }
  // Guarantees game is playable (at least one peg, not 100% full)
  if (count === 0) { /* ... */ }
  this.pegCount = count
}
```

#### `Game.ts`: Autoplay and Export
[`Game.ts`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Game.ts#L77-L112) introduced `makeAutoMove` and `exportRecord`.
- `makeAutoMove(selector?)`: Queries `this.board.getAvailableMoves()`, invokes the provided selector (or chooses randomly), and delegates execution to `this.move()`. This maintains cohesion because `Game` is the controller that coordinates gameplay decisions.
- `exportRecord()`: Packages the initial snapshot, board type, board size, date, and move history into a JSON string conforming to `GameRecord`.
- **Architectural Observation:** While having `exportRecord` inside `Game` is practical and convenient, in an enterprise setting serialization could be extracted to a separate `GameSerializer` class. In this project's scope, however, placing it on `Game` is natural because `Game` is the Aggregate Root holding the snapshot and history.

#### `GameReplay.ts`: Time-Travel & Corrupted Move Detection
`GameReplay` encapsulates replay mechanics with complete isolation:
- Step-by-step navigation (`stepForward`, `stepBackward`, `reset`, `jumpToStep`).
- Defensive reconstitution: Rather than storing an array of all historical board matrices (which consumes excessive memory on large boards), it stores `GameRecord` and reconstitutes the game by executing moves sequentially up to `targetStep` via `createNewGame()`.
- Built-in validation: If any recorded move is illegal or cannot be executed on the current board state, it immediately raises an exception (`Corrupted replay: move N is illegal`).

---

## 3. Coupling & Dependency Analysis

Coupling measures the degree of interdependence between software modules. Loose coupling ensures that modifications in one module have minimal ripple effects on others.

### 3.1 Direction of Dependencies

The dependency graph between the UI subsystem and the Game Engine subsystem is strictly **unidirectional**:
$$\text{UI Subsystem} \longrightarrow \text{Game Engine Subsystem}$$

- `src/game/` does not import a single symbol from `src/components/`, `src/App.tsx`, or any UI library.
- The Engine has zero awareness of React hooks, JSX, or the DOM.
- Communication from Engine to UI is purely query-driven: the UI reads snapshots (`getGrid()`, `remainingPegs`, `getHistory()`, `gameStatus`, `finalRating`).
- Communication from UI to Engine is strictly command-driven: the UI invokes domain methods (`game.move(from, to)`, `game.makeAutoMove()`, `replay.stepForward()`).

```mermaid
classDiagram
    direction TB
    class App {
        -game: Game
        -replay: GameReplay | null
        -selected: Coordinate | null
        +handleCellClick(coord)
        +handleAutoMove()
        +handleSaveGame()
    }

    class Game {
        +board: Board
        +boardType: BoardType
        +gameStatus: GameStatus
        +finalRating: Rating | null
        +move(from, to): boolean
        +makeAutoMove(selector): boolean
        +randomizeBoard(rng): void
        +exportRecord(): string
    }

    class GameReplay {
        +record: GameRecord
        +currentStep: number
        +totalSteps: number
        +game: Game
        +stepForward(): boolean
        +stepBackward(): boolean
        +jumpToStep(step): boolean
    }

    class Board {
        <<abstract>>
        +size: number
        +remainingPegs: number
        +getCell(coord): CellState
        +getGrid(): CellState[][]
        +getAvailableMoves(): Move[]
        +getValidTargets(from): Coordinate[]
        +executeMove(from, to): boolean
        +randomize(rng): void
    }

    App --> Game : owns and commands
    App --> GameReplay : owns and commands
    GameReplay --> Game : creates and controls
    Game --> Board : delegates rules & moves
```

### 3.2 Coupling in Move Validation (Engine/UI Boundary)

The architecture strictly adheres to the project's non-negotiable rule: **React components must not decide whether a move is legal.**

Inspect [`App.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/App.tsx#L33):
```typescript
// Targets are derived dynamically from the engine, not calculated in React
const targets = selected && !isReplayMode ? activeGame.board.getValidTargets(selected) : []
```
And in [`GameBoard.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameBoard.tsx#L25-L35):
```typescript
const isTarget = targets.some((target) => sameCoordinate(target, coordinate))
// Button only enables clicking if it is a peg or an engine-certified target
disabled={state === CellState.INVALID || (!isPeg && !isTarget)}
```
The React component only knows whether a cell is present in the `targets` array supplied by the engine. It has zero knowledge of Manhattan distances, jumped cell formulas, or grid bounds.

### 3.3 Factory Decoupling in `Game.ts`

`Game` creates concrete boards using a private factory method:
```typescript
private static createBoard(size: number, boardType: BoardType, initialGrid?: CellState[][]): Board {
  switch (boardType) {
    case 'english': return new EnglishBoard(size, initialGrid)
    case 'hexagon': return new HexagonBoard(size, initialGrid)
    case 'diamond': return new DiamondBoard(size, initialGrid)
    default: throw new Error(`Unknown board type: ${boardType}`)
  }
}
```
Client code does not need to instantiate `new EnglishBoard(7)` directly; it simply calls `new Game(7, 'english')`.

### 3.4 Coupling Smells & Areas for Improvement

> [!NOTE]
> **Identified Coupling Smell in `GameBoard.tsx`:**  
> In [`src/components/GameBoard.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameBoard.tsx#L15), the component checks:
> ```typescript
> const isHexagon = board instanceof HexagonBoard
> ```
> This creates a direct dependency between the generic presentation component and the concrete subclass `HexagonBoard` to calculate CSS row skewing (`translateX(${(rowIndex - board.center) * 50}%)`).  
> **Recommendation:** Invert this dependency by exposing a `boardType` property or layout metadata (e.g. `board.rowOffsetMultiplier(row)`) on the abstract `Board` class or via props.

---

## 4. Encapsulation & Information Hiding Analysis

Encapsulation ensures that an object's internal representation is hidden from the outside, preventing uncontrolled mutations and maintaining class invariants.

### 4.1 Access Modifier Audit

| Class | Member | Visibility | Purpose & Protection Assessment |
| :--- | :--- | :---: | :--- |
| `Board` | `size` | `public readonly` | Immutable scalar value. Safe to expose publicly. |
| `Board` | `grid` | `protected readonly` | The 2D array reference is immutable. Hidden from external clients; accessible only to subclasses. |
| `Board` | `pegCount` | `private` | **Critical Invariant**: Completely hidden from all callers and subclasses. Can only be read via the `remainingPegs` getter. Synchronized atomically inside `generateGrid`, `loadGrid`, `randomize`, and `executeMove`. |
| `Board` | `setCell` | `protected` | Reserved strictly for test harness setup (used by `FinishedBoard` in `Game.test.ts`). Not exposed on public API. |
| `Board` | `directions` | `private static readonly` | Jump offsets (`[-1, -1]`, etc.) are hidden internally. |
| `Board` | `isInBounds`, `isCoordinate`, `sameMove` | `private` | Internal validation primitives are private helpers. |
| `Game` | `board` | `public readonly` | Read-only reference to the active `Board`. |
| `Game` | `initialGridSnapshot` | `private` | Private baseline grid state, cloned upon instantiation. |
| `Game` | `moveHistory` | `private` | Internal sequence of executed moves. |
| `Game` | `status`, `rating` | `private` | Private lifecycle fields, exposed via read-only getters `gameStatus` and `finalRating`. |
| `GameReplay` | `record` | `public readonly` | Immutable snapshot of loaded match data. |
| `GameReplay` | `stepIndex`, `activeGame` | `private` | Internal playback cursor and active game instance. Clients must use `stepForward`, `stepBackward`, `jumpToStep`, or `reset`. |

### 4.2 Defensive Copying Analysis

Directly exposing internal arrays or objects allows callers to mutate internal state without triggering class validation. The codebase handles this defensively across all touchpoints:

#### 1. Grid Defense in `Board.getGrid()`
```typescript
// src/game/Board.ts line 141
public getGrid(): CellState[][] {
  return this.grid.map((row) => [...row])
}
```
Every invocation creates a brand-new outer array and shallow copies each row array. A caller executing `game.board.getGrid()[0][0] = CellState.EMPTY` will mutate only their local copy, leaving the engine's internal `this.grid` completely untouched.

#### 2. Snapshot Defense in `Game.getInitialGrid()`
```typescript
// src/game/Game.ts line 51
public getInitialGrid(): CellState[][] {
  return this.initialGridSnapshot.map((row) => [...row])
}
```
Ensures callers cannot tamper with the initial game baseline.

#### 3. History Defense in `Game.getHistory()`
```typescript
// src/game/Game.ts line 55
public getHistory(): RecordedMove[] {
  return this.moveHistory.map((m) => ({
    from: { ...m.from },
    to: { ...m.to },
  }))
}
```
Each coordinate object (`from`, `to`) is cloned into a new object. Mutating the history returned to the UI cannot corrupt the recorded moves list in the game controller.

### 4.3 Invariant Protection & Fail-Safe Design

The codebase enforces robust domain invariants:

```mermaid
flowchart TD
    MoveRequest["Caller calls game.move(from, to)"]
    CheckStatus{"Is game status GAME_OVER?"}
    RejectOver["Return false (No-op)"]
    
    CheckCoords{"Are coordinates integers within bounds?"}
    RejectBounds["Return false (No-op)"]
    
    CheckDelta{"Is jump delta exactly 2 in orthogonal/diagonal?"}
    RejectDelta["Return false (No-op)"]
    
    CheckAvailable{"Is move in board.getAvailableMoves()?"}
    RejectIllegal["Return false (No-op)"]
    
    MutateGrid["Mutate Grid Atomically:\n1. from = EMPTY\n2. over = EMPTY\n3. to = PEG\n4. pegCount -= 1\n5. append to moveHistory\n6. updateStatus()"]
    
    MoveRequest --> CheckStatus
    CheckStatus -- Yes --> RejectOver
    CheckStatus -- No --> CheckCoords
    CheckCoords -- No --> RejectBounds
    CheckCoords -- Yes --> CheckDelta
    CheckDelta -- No --> RejectDelta
    CheckDelta -- Yes --> CheckAvailable
    CheckAvailable -- No --> RejectIllegal
    CheckAvailable -- Yes --> MutateGrid
```

1. **Board Size Invariant:** Enforced via `Board.validateSize(size)`. Rejects non-integers, even sizes, and sizes outside $[7, 15]$.
2. **Move Execution Invariant:** If `executeMove` fails at any validation gate (bounds check, distance check, empty target check, jumped peg check), the method returns `false` and **guarantees zero mutation to the grid or peg count**.
3. **Game Over Lockout:** `Game.move` and `Game.makeAutoMove` both verify `this.status !== GameStatus.GAME_OVER` before delegating to the board. Once a game has concluded, further moves are rejected.
4. **Replay Validation Invariant:** `GameReplay.validateRecord` verifies that:
   - Record version is supported (`version === 1`).
   - Board type is recognized (`english`, `hexagon`, `diamond`).
   - Board size is an odd integer $7 \le s \le 15$.
   - Initial grid is a 2D matrix matching `size x size`.
   - Moves array contains valid coordinate objects.
   - Any illegal jump encountered during playback throws a runtime error preventing state corruption.

---

## 5. Architectural Evaluation of Sprint 3 Features

### 5.1 Feature 1: Board Randomization
- **Implementation:** [`Board.randomize`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Board.ts#L70) & [`Game.randomizeBoard`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Game.ts#L93).
- **Design Pattern:** Inversion of Control via optional dependency injection (`rng?: () => number`).
- **Architectural Strengths:**
  - Injectable RNG allows 100% deterministic unit testing (see [`Randomization.test.ts`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Randomization.test.ts#L50-L65)).
  - Preserves underlying geometry invariants: non-board cells remain `CellState.INVALID`.
  - Atomically updates `initialGridSnapshot`, clears `moveHistory`, and recalculates game-over status and rating.

### 5.2 Feature 2: Autoplay & Automated Game Moves
- **Implementation:** [`Game.makeAutoMove`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Game.ts#L77).
- **Design Pattern:** Strategy Pattern hook via `selector?: (moves: Move[]) => Move`.
- **Architectural Strengths:**
  - High extensibility: Defaults to uniform random choice among available legal moves, but permits callers or AI agents to supply heuristic selectors (e.g., minimax, greedy, or corner-preserving strategies).
  - Reuses `this.move(chosenMove.from, chosenMove.to)`, ensuring that autoplay moves pass through the exact same validation, history recording, status updating, and rating routines as manual user moves.
  - Integration with React: Driven via a clean `setInterval` timer in `App.tsx` that terminates as soon as `makeAutoMove` returns `false` or the game reaches `GAME_OVER`.

### 5.3 Feature 3: Game Recording & Serialization
- **Implementation:** [`Game.exportRecord`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/Game.ts#L102), [`GameRecord`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/GameReplay.ts#L9) schema.
- **Architectural Strengths:**
  - Standardized JSON format recording schema version, board type, board dimensions, full initial grid matrix, and chronological move sequence.
  - Recording the `initialGrid` matrix ensures full fidelity for both standard center-hole games and randomized custom layouts.
  - Text export is triggered in `App.tsx` via standard browser `Blob` download without coupling `Game.ts` to web APIs.

### 5.4 Feature 4: Interactive Game Replay Engine
- **Implementation:** [`GameReplay`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/game/GameReplay.ts#L18) class.
- **Design Pattern:** Deterministic Replay / Memento Pattern.
- **Architectural Strengths:**
  - Fast forward / backward stepping and arbitrary step jumping (`jumpToStep`).
  - Active game delegation: Drives an internal `Game` instance using the recorded initial grid and move sequence, ensuring that the visual display reflects identical state transitions.
  - Fail-safe validation: Catches tampered or impossible moves and notifies the UI with clear error descriptions.

### 5.5 Feature 5: Dual-Mode UI Integration
- **Implementation:** Dynamic panel swapping in [`App.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/App.tsx#L183-L214).
- **Architectural Strengths:**
  - Clean state machine: In Play Mode, `GameSetupPanel` is rendered; in Replay Mode, `GameReplayPanel` is rendered.
  - Shared visual representation: Both modes reuse [`GameBoard`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameBoard.tsx) and [`GameStatePanel`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameStatePanel.tsx), achieving high UI reuse without duplicating board presentation logic.
  - Safe board interaction: In Replay Mode, clicks on the board are disabled (`if (isReplayMode) return`), preventing accidental mutations during review.

---

## 6. Synthesis & Strategic Recommendations

### 6.1 Architectural Trade-Off Analysis

| Design Choice | Architectural Benefit | Potential Trade-Off | Verdict |
| :--- | :--- | :--- | :---: |
| **Mutable OOP Engine with React Bridge** | High performance, clear domain model, deterministic unit testing in Vitest. | Requires React to use manual refresh triggering (`refresh(v => v + 1)`). | **Sound & Effective** |
| **Replay Reconstitution on Step-Back** | Zero memory overhead; no need to store full matrix clones for every historical step. | $O(N)$ re-execution cost on `stepBackward` or `jumpToStep`. | **Optimal** (Max moves $\le 100$) |
| **Single Facade Export (`index.ts`)** | Minimal surface area exposed to UI; clean imports. | Internal module changes do not affect outer consumers. | **Best Practice** |
| **Randomize Inside `Board`** | Direct atomic access to `grid` and `pegCount` while enforcing geometry. | Adds minor utility code to core `Board` base class. | **Justified & Cohesive** |

### 6.2 Recommended Refactoring Roadmap

#### Recommendation 1: Decouple Hexagonal Row Skewing in `GameBoard.tsx`
- **Issue:** [`GameBoard.tsx` line 15](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/components/GameBoard.tsx#L15) checks `board instanceof HexagonBoard`.
- **Solution:** Add a `layoutStyle` or `rowOffsetMultiplier(row: number): number` method to `Board`:
  ```typescript
  // In Board.ts
  public getRowOffset(row: number): number { return 0 }
  
  // In HexagonBoard.ts
  public override getRowOffset(row: number): number { return (row - this.center) * 50 }
  ```
  This eliminates the `instanceof` check in the UI, fully respecting the Open-Closed Principle and Polymorphism.

#### Recommendation 2: Encapsulate React-Engine Synchronization into Custom Hooks
- **Issue:** In [`App.tsx`](file:///c:/Users/tomie/General/Github/CS449Fall26Project/src/App.tsx#L25-L62), `setInterval` autoplay and replay loops are mixed with direct component state and a `const [, refresh] = useState(0)` force-refresh trigger.
- **Solution:** Extract these into dedicated React hooks:
  - `useAutoplay(game, refresh)`
  - `useGameReplay(replay, refresh)`
  This keeps `App.tsx` strictly focused on layout composition and top-level routing.

#### Recommendation 3: Abstract Board Registration (Open-Closed Factory)
- **Issue:** `Game.createBoard` and `Game.resolveBoardType` use static switch statements and `instanceof` checks.
- **Solution:** Maintain a board type registry map:
  ```typescript
  type BoardConstructor = new (size: number, initialGrid?: CellState[][]) => Board
  const boardRegistry = new Map<BoardType, BoardConstructor>()
  ```
  New board shapes could then be added without modifying `Game.ts`.

---

## 7. Conclusion

The Sprint 3 architecture for the Peg Solitaire project adheres to standard software engineering best practices. The codebase demonstrates:
- High modularity with clean subsystem isolation between domain and UI.
- Strong cohesion where classes have single, well-defined responsibilities.
- Loose coupling with unidirectional dependencies and strict engine/UI boundary enforcement.
- Impeccable encapsulation through access control, defensive copying, and comprehensive invariant validation.

The newly introduced features—**Game Recording & Replay**, **Board Randomization**, and **Autoplay**—integrate seamlessly into the existing structure, leaving the codebase clean, robust, and easily extensible.
