import { describe, expect, it } from 'vitest'
import { Game, GameReplay, type GameRecord } from './index'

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
    expect(parsed.moves[0].from).toEqual(move.from)
    expect(parsed.moves[0].to).toEqual(move.to)
  })

  it('AC 4.2: exports a valid record for a randomized game including customized layout', () => {
    const game = new Game(7, 'diamond')
    game.randomizeBoard()

    const recordJson = game.exportRecord()
    const parsed = JSON.parse(recordJson) as GameRecord

    expect(parsed.boardType).toBe('diamond')
    expect(parsed.initialGrid).toEqual(game.getInitialGrid())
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
      moves: [{ from: { row: 0, column: 0 }, to: { row: 0, column: 2 } }],
    }

    const replayWithIllegalMove = new GameReplay(illegalRecord)
    expect(() => replayWithIllegalMove.stepForward()).toThrow()
  })
})
