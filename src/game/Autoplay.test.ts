import { describe, expect, it } from 'vitest'
import { CellState, EnglishBoard, Game, GameStatus } from './index'

describe('Autoplay & Automated Game User Stories', () => {
  describe('User Story: Making a move in an automated game', () => {
    it('AC 2.1: selects and executes a legal jump from available moves', () => {
      const game = new Game(7, 'english')
      const availableBefore = game.board.getAvailableMoves()
      expect(availableBefore.length).toBeGreaterThan(0)

      const initialPegs = game.board.remainingPegs
      const moved = game.makeAutoMove()

      expect(moved).toBe(true)
      expect(game.board.remainingPegs).toBe(initialPegs - 1)
    })

    it('AC 2.2: properly updates the moving peg, jumped peg, and landing hole', () => {
      const game = new Game(7, 'english')
      const chosenTargetMove = game.board.getAvailableMoves()[0]

      // Pass deterministic selector
      const moved = game.makeAutoMove(() => chosenTargetMove)
      expect(moved).toBe(true)

      expect(game.board.getCell(chosenTargetMove.from)).toBe(CellState.EMPTY)
      expect(game.board.getCell(chosenTargetMove.over)).toBe(CellState.EMPTY)
      expect(game.board.getCell(chosenTargetMove.to)).toBe(CellState.PEG)
    })

    it('AC 2.3: appends the automated move to the game history', () => {
      const game = new Game(7, 'english')
      expect(game.getHistory().length).toBe(0)

      const firstMove = game.board.getAvailableMoves()[0]
      game.makeAutoMove(() => firstMove)

      const history = game.getHistory()
      expect(history.length).toBe(1)
      expect(history[0].type).toBe('move')
      if (history[0].type === 'move') {
        expect(history[0].from).toEqual(firstMove.from)
        expect(history[0].to).toEqual(firstMove.to)
      }
    })
  })

  describe('User Story: Detecting when an automated game is over', () => {
    it('AC 3.1 & AC 3.2: detects game over when no moves remain and assigns rating', () => {
      class TestBoard extends EnglishBoard {
        public constructor() {
          super(7)
          // Set only 2 isolated pegs that cannot jump
          for (let r = 0; r < 7; r += 1) {
            for (let c = 0; c < 7; c += 1) {
              if (this.isValidCell(r, c)) {
                this.setCell({ row: r, column: c }, CellState.EMPTY)
              }
            }
          }
          this.setCell({ row: 3, column: 2 }, CellState.PEG)
          this.setCell({ row: 3, column: 4 }, CellState.PEG)
        }
      }

      const board = new TestBoard()
      const game = new Game(board)

      expect(game.board.remainingPegs).toBe(2)
      expect(game.board.getAvailableMoves().length).toBe(0)

      const moved = game.makeAutoMove()
      expect(moved).toBe(false)
      expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
      expect(game.finalRating).toBe('Very Good') // 2 pegs remaining
    })

    it('AC 3.3: returns false and prevents state mutation if game is already over', () => {
      class SolvedBoard extends EnglishBoard {
        public constructor() {
          super(7)
          for (let r = 0; r < 7; r += 1) {
            for (let c = 0; c < 7; c += 1) {
              if (this.isValidCell(r, c)) {
                this.setCell({ row: r, column: c }, CellState.EMPTY)
              }
            }
          }
          this.setCell({ row: 3, column: 3 }, CellState.PEG)
        }
      }

      const game = new Game(new SolvedBoard())
      expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
      expect(game.finalRating).toBe('Outstanding')

      const movedAgain = game.makeAutoMove()
      expect(movedAgain).toBe(false)
      expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
      expect(game.board.remainingPegs).toBe(1)
    })

    it('AC 3.4: autoplay runs in a loop until reaching game over', () => {
      const game = new Game(7, 'english')
      let steps = 0
      const maxSteps = 100

      while (game.gameStatus === GameStatus.IN_PROGRESS && steps < maxSteps) {
        const success = game.makeAutoMove()
        if (!success) break
        steps += 1
      }

      expect(game.gameStatus).toBe(GameStatus.GAME_OVER)
      expect(game.finalRating).toBeDefined()
      expect(['Outstanding', 'Very Good', 'Good', 'Average']).toContain(game.finalRating)
      expect(game.board.getAvailableMoves().length).toBe(0)
    })
  })
})
