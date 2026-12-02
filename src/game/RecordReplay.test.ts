import { describe, expect, it } from 'vitest'
import {
  CellState,
  EnglishBoard,
  Game,
  GameReplay,
  GameStatus,
  RecordingStatus,
  type GameRecord,
} from './index'

describe('Game Recording & Replay Features', () => {
  it('AC 4.1: exports a valid serialized text record for a standard game', () => {
    const game = new Game(7, 'english')
    const move = game.board.getAvailableMoves()[0]
    game.move(move.from, move.to)

    const recordJson = game.exportRecord()
    expect(typeof recordJson).toBe('string')

    const parsed = JSON.parse(recordJson) as GameRecord
    expect(parsed.version).toBe(1)
    expect(parsed.boardType).toBe('english')
    expect(parsed.boardSize).toBe(7)
    expect(parsed.initialGrid).toBeDefined()
    expect(parsed.initialGrid.length).toBe(7)
    expect(parsed.moves.length).toBe(1)
    expect(parsed.moves[0]).toEqual({
      type: 'move',
      from: move.from,
      to: move.to,
    })
  })

  it('AC 4.2: exports a valid record for a pre-game randomized board once first move is made', () => {
    const game = new Game(7, 'diamond')
    let step = 0
    game.randomizeBoard(() => {
      const value = step % 3 !== 2 ? 0.1 : 0.9
      step += 1
      return value
    })
    const randomizedInitialGrid = game.getInitialGrid()
    const move = game.board.getAvailableMoves()[0]
    expect(move).toBeDefined()
    expect(game.move(move.from, move.to)).toBe(true)

    const recordJson = game.exportRecord()
    const parsed = JSON.parse(recordJson) as GameRecord

    expect(parsed.boardType).toBe('diamond')
    expect(parsed.initialGrid).toEqual(randomizedInitialGrid)
    expect(parsed.moves).toEqual([{ type: 'move', from: move.from, to: move.to }])
  })

  it('AC 4.3: loads recorded game and replays moves step by step', () => {
    const game = new Game(7, 'hexagon')
    // Play 3 moves
    for (let i = 0; i < 3; i += 1) {
      const moves = game.board.getAvailableMoves()
      if (moves.length === 0) break
      game.move(moves[0].from, moves[0].to)
    }

    const recordJson = game.exportRecord()
    const replay = new GameReplay(recordJson)

    expect(replay.totalSteps).toBe(game.getHistory().length)
    expect(replay.currentStep).toBe(0)
    expect(replay.isAtStart).toBe(true)
    expect(replay.isAtEnd).toBe(false)

    // Step forward all moves
    while (!replay.isAtEnd) {
      const advanced = replay.stepForward()
      expect(advanced).toBe(true)
    }

    expect(replay.currentStep).toBe(replay.totalSteps)
    expect(replay.isAtEnd).toBe(true)
    // Board states must match
    expect(replay.game.board.getGrid()).toEqual(game.board.getGrid())
    expect(replay.game.board.remainingPegs).toBe(game.board.remainingPegs)
  })

  it('AC 4.4: supports stepBackward and jumpToStep during replay', () => {
    const game = new Game(7, 'english')
    for (let i = 0; i < 4; i += 1) {
      const moves = game.board.getAvailableMoves()
      if (moves.length === 0) break
      game.move(moves[0].from, moves[0].to)
    }

    const recordJson = game.exportRecord()
    const replay = new GameReplay(recordJson)

    // Jump to step 2
    replay.jumpToStep(2)
    expect(replay.currentStep).toBe(2)

    // Step backward to step 1
    const steppedBack = replay.stepBackward()
    expect(steppedBack).toBe(true)
    expect(replay.currentStep).toBe(1)

    // Reset to start
    replay.reset()
    expect(replay.currentStep).toBe(0)
    expect(replay.isAtStart).toBe(true)
  })

  it('AC 4.5: rejects malformed or corrupted game records gracefully', () => {
    expect(() => new GameReplay('')).toThrow('Record content is empty')
    expect(() => new GameReplay('not json')).toThrow('not valid JSON')
    expect(() => new GameReplay(JSON.stringify({ version: 2 }))).toThrow('Unsupported record version')
    expect(
      () =>
        new GameReplay(
          JSON.stringify({
            version: 1,
            boardType: 'invalid-type',
            boardSize: 7,
            initialGrid: [],
            moves: [],
          }),
        ),
    ).toThrow('Invalid board type')

    // Illegal move in record
    const illegalRecord: GameRecord = {
      version: 1,
      boardType: 'english',
      boardSize: 7,
      initialGrid: new Game(7, 'english').getInitialGrid(),
      moves: [{ type: 'move', from: { row: 0, column: 0 }, to: { row: 0, column: 2 } }],
    }

    const replayWithIllegalMove = new GameReplay(illegalRecord)
    expect(() => replayWithIllegalMove.stepForward()).toThrow()
  })

  it('AC 4.6: enforces recording lifecycle (starts on first valid move, ends on win/lose)', () => {
    class NearWinBoard extends EnglishBoard {
      public constructor() {
        super(7)
        for (let r = 0; r < 7; r += 1) {
          for (let c = 0; c < 7; c += 1) {
            if (this.isValidCell(r, c)) {
              this.setCell({ row: r, column: c }, CellState.EMPTY)
            }
          }
        }
        this.setCell({ row: 3, column: 1 }, CellState.PEG)
        this.setCell({ row: 3, column: 2 }, CellState.PEG)
      }
    }

    const game = new Game(new NearWinBoard())
    expect(game.recordingStatus).toBe(RecordingStatus.NOT_STARTED)
    expect(() => game.exportRecord()).toThrow('Cannot export a game before the first move')

    // Invalid move does not start recording
    expect(game.move({ row: 3, column: 0 }, { row: 3, column: 2 })).toBe(false)
    expect(game.recordingStatus).toBe(RecordingStatus.NOT_STARTED)

    // First valid move starts recording and wins the game (1 peg remaining)
    expect(game.move({ row: 3, column: 1 }, { row: 3, column: 3 })).toBe(true)
    expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
    expect(game.finalRating).toBe('Outstanding')
    expect(game.recordingStatus).toBe(RecordingStatus.ENDED)

    // Export works once game has started/ended
    const parsed = JSON.parse(game.exportRecord()) as GameRecord
    expect(parsed.moves.length).toBe(1)

    // Subsequent moves are blocked
    expect(game.move({ row: 3, column: 3 }, { row: 3, column: 1 })).toBe(false)
  })

  it('AC 4.7: exports and replays a full game containing mid-game randomizations', () => {
    const game = new Game(7, 'english')
    const initialSnapshot = game.getInitialGrid()

    // Move 1
    const m1 = game.board.getAvailableMoves()[0]
    expect(game.move(m1.from, m1.to)).toBe(true)
    const afterMove1Grid = game.board.getGrid()

    // Mid-game randomization (step 2)
    let step = 0
    game.randomizeBoard(() => {
      const value = step % 3 !== 2 ? 0.1 : 0.9
      step += 1
      return value
    })
    const afterRandomizeGrid = game.board.getGrid()

    // Move 2 (step 3)
    const m2 = game.board.getAvailableMoves()[0]
    expect(m2).toBeDefined()
    expect(game.move(m2.from, m2.to)).toBe(true)

    const recordJson = game.exportRecord()
    const replay = new GameReplay(recordJson)

    expect(replay.record.initialGrid).toEqual(initialSnapshot)
    expect(replay.totalSteps).toBe(3)
    expect(replay.lastAppliedStep).toBeNull()

    // Step 1: Move 1
    expect(replay.stepForward()).toBe(true)
    expect(replay.lastAppliedStep?.type).toBe('move')
    expect(replay.game.board.getGrid()).toEqual(afterMove1Grid)

    // Step 2: Mid-game randomize
    expect(replay.stepForward()).toBe(true)
    expect(replay.lastAppliedStep?.type).toBe('randomize')
    expect(replay.game.board.getGrid()).toEqual(afterRandomizeGrid)

    // Step 3: Post-randomize move
    expect(replay.stepForward()).toBe(true)
    expect(replay.lastAppliedStep?.type).toBe('move')
    expect(replay.isAtEnd).toBe(true)
    expect(replay.game.board.getGrid()).toEqual(game.board.getGrid())
    expect(replay.game.board.remainingPegs).toBe(game.board.remainingPegs)

    // Step backward across randomize boundary
    expect(replay.stepBackward()).toBe(true)
    expect(replay.currentStep).toBe(2)
    expect(replay.lastAppliedStep?.type).toBe('randomize')
    expect(replay.game.board.getGrid()).toEqual(afterRandomizeGrid)

    expect(replay.stepBackward()).toBe(true)
    expect(replay.currentStep).toBe(1)
    expect(replay.lastAppliedStep?.type).toBe('move')
    expect(replay.game.board.getGrid()).toEqual(afterMove1Grid)

    // Jump and reset
    expect(replay.jumpToStep(3)).toBe(true)
    expect(replay.game.board.getGrid()).toEqual(game.board.getGrid())
    replay.reset()
    expect(replay.currentStep).toBe(0)
    expect(replay.lastAppliedStep).toBeNull()
    expect(replay.game.board.getGrid()).toEqual(initialSnapshot)
  })

  it('AC 4.8: replays a game where mid-game randomization triggers GAME_OVER', () => {
    const game = new Game(7, 'english')
    const m1 = game.board.getAvailableMoves()[0]
    expect(game.move(m1.from, m1.to)).toBe(true)

    let callCount = 0
    game.randomizeBoard(() => {
      callCount += 1
      return callCount === 1 ? 0.1 : 0.9
    })

    expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
    expect(game.recordingStatus).toBe(RecordingStatus.ENDED)

    const replay = new GameReplay(game.exportRecord())
    expect(replay.totalSteps).toBe(2)
    expect(replay.stepForward()).toBe(true)
    expect(replay.stepForward()).toBe(true)
    expect(replay.game.gameStatus).toBe(GameStatus.GAME_OVER)
    expect(replay.game.finalRating).toBe(game.finalRating)
    expect(replay.game.board.getGrid()).toEqual(game.board.getGrid())
  })

  it('AC 4.9: remains backwards-compatible with legacy v1 records omitting step type', () => {
    const initialGrid = new Game(7, 'english').getInitialGrid()
    const move = new Game(7, 'english').board.getAvailableMoves()[0]
    const legacyJson = JSON.stringify({
      version: 1,
      boardType: 'english',
      boardSize: 7,
      initialGrid,
      moves: [{ from: move.from, to: move.to }],
    })

    const replay = new GameReplay(legacyJson)
    expect(replay.totalSteps).toBe(1)
    expect(replay.stepForward()).toBe(true)
    expect(replay.lastAppliedStep).toEqual({
      type: 'move',
      from: move.from,
      to: move.to,
    })
  })

  it('AC 4.10: rejects corrupted randomize steps and out-of-lifecycle randomizations', () => {
    const initialGrid = new Game(7, 'english').getInitialGrid()

    // Malformed randomize grid
    expect(
      () =>
        new GameReplay(
          JSON.stringify({
            version: 1,
            boardType: 'english',
            boardSize: 7,
            initialGrid,
            moves: [{ type: 'randomize', grid: [] }],
          }),
        ),
    ).toThrow('Invalid randomize entry at index 0')

    // Unknown step type
    expect(
      () =>
        new GameReplay(
          JSON.stringify({
            version: 1,
            boardType: 'english',
            boardSize: 7,
            initialGrid,
            moves: [{ type: 'teleport' }],
          }),
        ),
    ).toThrow('Invalid step type at index 0')

    // Randomize step at index 0 (before first move)
    const earlyRandomizeReplay = new GameReplay({
      version: 1,
      boardType: 'english',
      boardSize: 7,
      initialGrid,
      moves: [{ type: 'randomize', grid: initialGrid }],
    })
    expect(() => earlyRandomizeReplay.stepForward()).toThrow('randomize step 1 cannot be applied')

    // Randomize step after GAME_OVER
    const finishedGame = new Game(7, 'english')
    const firstMove = finishedGame.board.getAvailableMoves()[0]
    finishedGame.move(firstMove.from, firstMove.to)
    let callCount = 0
    finishedGame.randomizeBoard(() => {
      callCount += 1
      return callCount === 1 ? 0.1 : 0.9
    })
    const exported = JSON.parse(finishedGame.exportRecord()) as GameRecord
    exported.moves.push({ type: 'randomize', grid: initialGrid })

    const postGameOverReplay = new GameReplay(exported)
    expect(postGameOverReplay.stepForward()).toBe(true)
    expect(postGameOverReplay.stepForward()).toBe(true)
    expect(() => postGameOverReplay.stepForward()).toThrow('randomize step 3 cannot be applied')
  })
})
