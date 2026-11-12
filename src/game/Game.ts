import { Board, CellState, type Coordinate, type Move } from './Board'
import { DiamondBoard } from './DiamondBoard'
import { EnglishBoard } from './EnglishBoard'
import { HexagonBoard } from './HexagonBoard'
import type { GameRecord, RecordedMove } from './GameReplay'

export type BoardType = 'english' | 'hexagon' | 'diamond'

export enum GameStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  GAME_OVER = 'GAME_OVER',
}

export type Rating = 'Outstanding' | 'Very Good' | 'Good' | 'Average'

export class Game {
  public readonly board: Board
  public readonly boardType: BoardType
  private initialGridSnapshot: CellState[][]
  private moveHistory: RecordedMove[]
  private status: GameStatus
  private rating: Rating | null

  public constructor(
    sizeOrBoard: number | Board,
    boardType: BoardType = 'english',
    initialGrid?: CellState[][],
  ) {
    if (typeof sizeOrBoard === 'number') {
      this.boardType = boardType
      this.board = Game.createBoard(sizeOrBoard, boardType, initialGrid)
    } else {
      this.board = sizeOrBoard
      this.boardType = Game.resolveBoardType(sizeOrBoard)
    }
    this.initialGridSnapshot = initialGrid ? initialGrid.map((row) => [...row]) : this.board.getGrid()
    this.moveHistory = []
    this.status = GameStatus.IN_PROGRESS
    this.rating = null
    this.updateStatus()
  }

  public get gameStatus(): GameStatus {
    return this.status
  }

  public get finalRating(): Rating | null {
    return this.rating
  }

  public getInitialGrid(): CellState[][] {
    return this.initialGridSnapshot.map((row) => [...row])
  }

  public getHistory(): RecordedMove[] {
    return this.moveHistory.map((m) => ({
      from: { ...m.from },
      to: { ...m.to },
    }))
  }

  public move(from: Coordinate, to: Coordinate): boolean {
    if (this.status === GameStatus.GAME_OVER) {
      return false
    }
    const moved = this.board.executeMove(from, to)
    if (moved) {
      this.moveHistory.push({
        from: { row: from.row, column: from.column },
        to: { row: to.row, column: to.column },
      })
      this.updateStatus()
    }
    return moved
  }

  public makeAutoMove(selector?: (moves: Move[]) => Move): boolean {
    if (this.status === GameStatus.GAME_OVER) {
      return false
    }
    const availableMoves = this.board.getAvailableMoves()
    if (availableMoves.length === 0) {
      this.updateStatus()
      return false
    }
    const chosenMove = selector
      ? selector(availableMoves)
      : availableMoves[Math.floor(Math.random() * availableMoves.length)]

    return this.move(chosenMove.from, chosenMove.to)
  }

  public randomizeBoard(rng?: () => number): void {
    this.board.randomize(rng)
    this.initialGridSnapshot = this.board.getGrid()
    this.moveHistory = []
    this.status = GameStatus.IN_PROGRESS
    this.rating = null
    this.updateStatus()
  }

  public exportRecord(): string {
    const record: GameRecord = {
      version: 1,
      boardType: this.boardType,
      boardSize: this.board.size,
      initialGrid: this.initialGridSnapshot,
      moves: this.getHistory(),
      date: new Date().toISOString(),
    }
    return JSON.stringify(record, null, 2)
  }

  private updateStatus(): void {
    if (this.board.getAvailableMoves().length === 0) {
      this.status = GameStatus.GAME_OVER
      this.rating = Game.ratingFor(this.board.remainingPegs)
    }
  }

  private static createBoard(
    size: number,
    boardType: BoardType,
    initialGrid?: CellState[][],
  ): Board {
    switch (boardType) {
      case 'english':
        return new EnglishBoard(size, initialGrid)
      case 'hexagon':
        return new HexagonBoard(size, initialGrid)
      case 'diamond':
        return new DiamondBoard(size, initialGrid)
      default:
        throw new Error(`Unknown board type: ${boardType}`)
    }
  }

  private static resolveBoardType(board: Board): BoardType {
    if (board instanceof EnglishBoard) return 'english'
    if (board instanceof HexagonBoard) return 'hexagon'
    if (board instanceof DiamondBoard) return 'diamond'
    return 'english'
  }

  private static ratingFor(remainingPegs: number): Rating {
    switch (remainingPegs) {
      case 1:
        return 'Outstanding'
      case 2:
        return 'Very Good'
      case 3:
        return 'Good'
      default:
        return 'Average'
    }
  }
}
