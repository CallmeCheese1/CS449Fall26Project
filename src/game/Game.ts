import { Board, CellState, type Coordinate, type Move } from './Board'
import { DiamondBoard } from './DiamondBoard'
import { EnglishBoard } from './EnglishBoard'
import { HexagonBoard } from './HexagonBoard'
import type { GameRecord, RecordedStep } from './GameReplay'

export type BoardType = 'english' | 'hexagon' | 'diamond'

export enum GameStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  GAME_OVER = 'GAME_OVER',
}

export enum RecordingStatus {
  NOT_STARTED = 'NOT_STARTED',
  RECORDING = 'RECORDING',
  ENDED = 'ENDED',
}

export type Rating = 'Outstanding' | 'Very Good' | 'Good' | 'Average'

export class Game {
  public readonly board: Board
  public readonly boardType: BoardType
  private initialGridSnapshot: CellState[][]
  private history: RecordedStep[]
  private recordingState: RecordingStatus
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
    this.history = []
    this.recordingState = RecordingStatus.NOT_STARTED
    this.status = GameStatus.IN_PROGRESS
    this.rating = null
    this.updateStatus()
  }

  public get gameStatus(): GameStatus {
    return this.status
  }

  public get recordingStatus(): RecordingStatus {
    return this.recordingState
  }

  public get finalRating(): Rating | null {
    return this.rating
  }

  public get moveCount(): number {
    return this.history.filter((step) => step.type === 'move').length
  }

  public getInitialGrid(): CellState[][] {
    return this.initialGridSnapshot.map((row) => [...row])
  }

  public getHistory(): RecordedStep[] {
    return this.history.map((step) =>
      step.type === 'move'
        ? {
            type: 'move',
            from: { ...step.from },
            to: { ...step.to },
          }
        : {
            type: 'randomize',
            grid: step.grid.map((row) => [...row]),
          },
    )
  }

  public move(from: Coordinate, to: Coordinate): boolean {
    if (this.status === GameStatus.GAME_OVER) {
      return false
    }
    const moved = this.board.executeMove(from, to)
    if (moved) {
      if (this.recordingState === RecordingStatus.NOT_STARTED) {
        this.recordingState = RecordingStatus.RECORDING
      }
      this.history.push({
        type: 'move',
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
    if (this.recordingState === RecordingStatus.RECORDING && this.status === GameStatus.IN_PROGRESS) {
      this.history.push({
        type: 'randomize',
        grid: this.board.getGrid(),
      })
      this.updateStatus()
      return
    }
    this.initialGridSnapshot = this.board.getGrid()
    this.history = []
    this.recordingState = RecordingStatus.NOT_STARTED
    this.status = GameStatus.IN_PROGRESS
    this.rating = null
    this.updateStatus()
  }

  public applyRecordedRandomize(grid: CellState[][]): boolean {
    if (this.status === GameStatus.GAME_OVER || this.recordingState !== RecordingStatus.RECORDING) {
      return false
    }
    this.board.loadGrid(grid)
    this.history.push({
      type: 'randomize',
      grid: this.board.getGrid(),
    })
    this.updateStatus()
    return true
  }

  public exportRecord(): string {
    if (this.recordingState === RecordingStatus.NOT_STARTED) {
      throw new Error('Cannot export a game before the first move has been made.')
    }
    const record: GameRecord = {
      version: 1,
      boardType: this.boardType,
      boardSize: this.board.size,
      initialGrid: this.getInitialGrid(),
      moves: this.getHistory(),
      date: new Date().toISOString(),
    }
    return JSON.stringify(record, null, 2)
  }

  private updateStatus(): void {
    if (this.board.getAvailableMoves().length === 0) {
      this.status = GameStatus.GAME_OVER
      this.rating = Game.ratingFor(this.board.remainingPegs)
      if (this.recordingState === RecordingStatus.RECORDING) {
        this.recordingState = RecordingStatus.ENDED
      }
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
