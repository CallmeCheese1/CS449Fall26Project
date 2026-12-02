import { describe, expect, it } from 'vitest'
import {
  CellState,
  DiamondBoard,
  EnglishBoard,
  Game,
  GameStatus,
  HexagonBoard,
  RecordingStatus,
} from './index'

describe('User Story: Randomizing the state of the board during a manual game', () => {
  it('AC 1.1: preserves invalid geometry cells when randomizing English, Diamond, and Hexagon boards', () => {
    const geometries = [
      new EnglishBoard(7),
      new EnglishBoard(9),
      new DiamondBoard(7),
      new DiamondBoard(9),
      new HexagonBoard(7),
      new HexagonBoard(9),
    ]

    for (const board of geometries) {
      const originalGrid = board.getGrid()
      board.randomize()
      const randomizedGrid = board.getGrid()

      for (let r = 0; r < board.size; r += 1) {
        for (let c = 0; c < board.size; c += 1) {
          if (originalGrid[r][c] === CellState.INVALID) {
            expect(randomizedGrid[r][c]).toBe(CellState.INVALID)
          } else {
            expect([CellState.PEG, CellState.EMPTY]).toContain(randomizedGrid[r][c])
          }
        }
      }
    }
  })

  it('AC 1.2: keeps remainingPegs synchronized with the count of pegs on the grid', () => {
    const game = new Game(7, 'english')
    game.randomizeBoard()

    let countedPegs = 0
    const grid = game.board.getGrid()
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        if (grid[r][c] === CellState.PEG) {
          countedPegs += 1
        }
      }
    }

    expect(game.board.remainingPegs).toBe(countedPegs)
  })

  it('AC 1.3: synchronizes game status and assigns rating if no moves remain after randomization', () => {
    // Custom RNG that makes almost all valid cells empty except two separated pegs that cannot jump
    let callCount = 0
    const sparseRng = () => {
      callCount += 1
      return callCount === 1 ? 0.1 : 0.9 // only first cell gets a peg
    }

    const game = new Game(7, 'english')
    game.randomizeBoard(sparseRng)

    // With only 1 or 2 isolated pegs, no moves can exist
    expect(game.board.getAvailableMoves().length).toBe(0)
    expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
    expect(game.finalRating).toBeDefined()
    expect(game.finalRating).toBe('Outstanding') // 1 peg remaining
  })

  it('AC 1.4: allows legal manual jumps after randomizing when valid moves exist', () => {
    // Custom RNG that sets a predictable sequence with a valid jump
    const game = new Game(7, 'diamond')

    // Find a state that has moves by trying random seeds or deterministically
    let found = false
    for (let attempt = 0; attempt < 20; attempt += 1) {
      game.randomizeBoard()
      const availableMoves = game.board.getAvailableMoves()
      if (availableMoves.length > 0) {
        found = true
        const initialPegs = game.board.remainingPegs
        const move = availableMoves[0]

        const success = game.move(move.from, move.to)
        expect(success).toBe(true)
        expect(game.board.remainingPegs).toBe(initialPegs - 1)
        expect(game.board.getCell(move.from)).toBe(CellState.EMPTY)
        expect(game.board.getCell(move.over)).toBe(CellState.EMPTY)
        expect(game.board.getCell(move.to)).toBe(CellState.PEG)
        break
      }
    }
    expect(found).toBe(true)
  })

  it('AC 1.5: randomizing on a fresh board resets initial snapshot and keeps recording NOT_STARTED', () => {
    const game = new Game(7, 'english')
    const originalSnapshot = game.getInitialGrid()

    let step = 0
    const playableRng = () => {
      const value = step % 3 !== 2 ? 0.1 : 0.9
      step += 1
      return value
    }

    game.randomizeBoard(playableRng)
    expect(game.getHistory().length).toBe(0)
    expect(game.moveCount).toBe(0)
    expect(game.recordingStatus).toBe(RecordingStatus.NOT_STARTED)
    expect(game.getInitialGrid()).toEqual(game.board.getGrid())
    expect(game.getInitialGrid()).not.toEqual(originalSnapshot)
    expect(game.board.remainingPegs).toBeGreaterThan(0)
  })

  it('AC 1.6: randomizing during an ongoing game preserves initial snapshot, prior moves, and records randomize step', () => {
    const game = new Game(7, 'english')
    const startingSnapshot = game.getInitialGrid()

    const firstMove = game.board.getAvailableMoves()[0]
    expect(game.move(firstMove.from, firstMove.to)).toBe(true)
    expect(game.recordingStatus).toBe(RecordingStatus.RECORDING)
    expect(game.moveCount).toBe(1)

    let step = 0
    const playableRng = () => {
      const value = step % 3 !== 2 ? 0.1 : 0.9
      step += 1
      return value
    }

    game.randomizeBoard(playableRng)
    const randomizedGrid = game.board.getGrid()

    expect(game.getInitialGrid()).toEqual(startingSnapshot)
    expect(game.moveCount).toBe(1)
    expect(game.getHistory().length).toBe(2)
    expect(game.getHistory()[0]).toEqual({
      type: 'move',
      from: firstMove.from,
      to: firstMove.to,
    })
    expect(game.getHistory()[1]).toEqual({
      type: 'randomize',
      grid: randomizedGrid,
    })

    const nextMoves = game.board.getAvailableMoves()
    expect(nextMoves.length).toBeGreaterThan(0)
    expect(game.move(nextMoves[0].from, nextMoves[0].to)).toBe(true)
    expect(game.moveCount).toBe(2)
    expect(game.getHistory().length).toBe(3)
  })

  it('AC 1.7: randomizing during an ongoing game into a 0-move board ends recording and preserves history', () => {
    const game = new Game(7, 'english')
    const firstMove = game.board.getAvailableMoves()[0]
    expect(game.move(firstMove.from, firstMove.to)).toBe(true)

    let callCount = 0
    const sparseRng = () => {
      callCount += 1
      return callCount === 1 ? 0.1 : 0.9
    }

    game.randomizeBoard(sparseRng)

    expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
    expect(game.finalRating).toBe('Outstanding')
    expect(game.recordingStatus).toBe(RecordingStatus.ENDED)
    expect(game.getHistory().length).toBe(2)
    expect(game.getHistory()[0].type).toBe('move')
    expect(game.getHistory()[1].type).toBe('randomize')
  })

  it('AC 1.8: randomizing after GAME_OVER starts a fresh unstarted board', () => {
    const game = new Game(7, 'english')
    const firstMove = game.board.getAvailableMoves()[0]
    expect(game.move(firstMove.from, firstMove.to)).toBe(true)

    let callCount = 0
    const sparseRng = () => {
      callCount += 1
      return callCount === 1 ? 0.1 : 0.9
    }
    game.randomizeBoard(sparseRng)
    expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
    expect(game.recordingStatus).toBe(RecordingStatus.ENDED)

    let step = 0
    const playableRng = () => {
      const value = step % 3 !== 2 ? 0.1 : 0.9
      step += 1
      return value
    }
    game.randomizeBoard(playableRng)

    expect(game.gameStatus).toBe(GameStatus.IN_PROGRESS)
    expect(game.finalRating).toBeNull()
    expect(game.recordingStatus).toBe(RecordingStatus.NOT_STARTED)
    expect(game.getHistory().length).toBe(0)
    expect(game.moveCount).toBe(0)
    expect(game.getInitialGrid()).toEqual(game.board.getGrid())
  })
})
