import type { BoardType, CellState, Coordinate } from './index'
import { Game } from './Game'

export interface RecordedMove {
  from: Coordinate
  to: Coordinate
}

export interface GameRecord {
  version: number
  boardType: BoardType
  boardSize: number
  initialGrid: CellState[][]
  moves: RecordedMove[]
  date?: string
}

export class GameReplay {
  public readonly record: GameRecord
  private stepIndex: number
  private activeGame: Game

  public constructor(recordOrText: GameRecord | string) {
    this.record =
      typeof recordOrText === 'string'
        ? GameReplay.parseRecord(recordOrText)
        : GameReplay.validateRecord(recordOrText)

    this.stepIndex = 0
    this.activeGame = this.createNewGame()
  }

  public get currentStep(): number {
    return this.stepIndex
  }

  public get totalSteps(): number {
    return this.record.moves.length
  }

  public get game(): Game {
    return this.activeGame
  }

  public get isAtStart(): boolean {
    return this.stepIndex === 0
  }

  public get isAtEnd(): boolean {
    return this.stepIndex === this.record.moves.length
  }

  public stepForward(): boolean {
    if (this.isAtEnd) {
      return false
    }
    const move = this.record.moves[this.stepIndex]
    const success = this.activeGame.move(move.from, move.to)
    if (!success) {
      throw new Error(
        `Corrupted replay: move ${this.stepIndex + 1} from (${move.from.row}, ${move.from.column}) to (${move.to.row}, ${move.to.column}) is illegal.`,
      )
    }
    this.stepIndex += 1
    return true
  }

  public stepBackward(): boolean {
    if (this.isAtStart) {
      return false
    }
    return this.jumpToStep(this.stepIndex - 1)
  }

  public reset(): void {
    this.jumpToStep(0)
  }

  public jumpToStep(targetStep: number): boolean {
    if (targetStep < 0 || targetStep > this.totalSteps) {
      return false
    }
    const newGame = this.createNewGame()
    for (let i = 0; i < targetStep; i += 1) {
      const move = this.record.moves[i]
      const ok = newGame.move(move.from, move.to)
      if (!ok) {
        throw new Error(
          `Corrupted replay: move ${i + 1} from (${move.from.row}, ${move.from.column}) to (${move.to.row}, ${move.to.column}) is illegal.`,
        )
      }
    }
    this.activeGame = newGame
    this.stepIndex = targetStep
    return true
  }

  private createNewGame(): Game {
    return new Game(this.record.boardSize, this.record.boardType, this.record.initialGrid)
  }

  public static parseRecord(recordText: string): GameRecord {
    if (typeof recordText !== 'string' || recordText.trim() === '') {
      throw new Error('Record content is empty or not a valid string.')
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(recordText)
    } catch {
      throw new Error('Record content is not valid JSON.')
    }
    return GameReplay.validateRecord(parsed)
  }

  public static validateRecord(data: unknown): GameRecord {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid game record: expected an object.')
    }
    const rec = data as Partial<GameRecord>

    if (rec.version !== 1) {
      throw new Error(`Unsupported record version: ${rec.version}`)
    }
    if (rec.boardType !== 'english' && rec.boardType !== 'hexagon' && rec.boardType !== 'diamond') {
      throw new Error(`Invalid board type in record: ${rec.boardType}`)
    }
    if (
      !Number.isInteger(rec.boardSize) ||
      (rec.boardSize as number) < 7 ||
      (rec.boardSize as number) > 15 ||
      (rec.boardSize as number) % 2 === 0
    ) {
      throw new Error(`Invalid board size in record: ${rec.boardSize}`)
    }
    if (!Array.isArray(rec.initialGrid) || rec.initialGrid.length !== rec.boardSize) {
      throw new Error('Invalid initial grid dimensions in record.')
    }
    for (let r = 0; r < (rec.boardSize as number); r += 1) {
      if (!Array.isArray(rec.initialGrid[r]) || rec.initialGrid[r].length !== rec.boardSize) {
        throw new Error(`Invalid initial grid row ${r} in record.`)
      }
    }
    if (!Array.isArray(rec.moves)) {
      throw new Error('Invalid moves array in record.')
    }
    for (let i = 0; i < rec.moves.length; i += 1) {
      const m = rec.moves[i]
      if (
        !m ||
        !m.from ||
        !m.to ||
        typeof m.from.row !== 'number' ||
        typeof m.from.column !== 'number' ||
        typeof m.to.row !== 'number' ||
        typeof m.to.column !== 'number'
      ) {
        throw new Error(`Invalid move entry at index ${i} in record.`)
      }
    }

    return rec as GameRecord
  }
}
