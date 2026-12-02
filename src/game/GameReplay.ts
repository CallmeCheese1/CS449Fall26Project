import { CellState, type Coordinate } from './Board'
import { Game, type BoardType } from './Game'

export interface RecordedMove {
  type: 'move'
  from: Coordinate
  to: Coordinate
}

export interface RecordedRandomize {
  type: 'randomize'
  grid: CellState[][]
}

export type RecordedStep = RecordedMove | RecordedRandomize

export interface GameRecord {
  version: number
  boardType: BoardType
  boardSize: number
  initialGrid: CellState[][]
  moves: RecordedStep[]
  date?: string
}

function isValidCellState(value: unknown): value is CellState {
  return (
    value === CellState.INVALID ||
    value === CellState.EMPTY ||
    value === CellState.PEG
  )
}

function cloneGrid(grid: CellState[][]): CellState[][] {
  return grid.map((row) => [...row])
}

function cloneStep(step: RecordedStep): RecordedStep {
  if (step.type === 'move') {
    return {
      type: 'move',
      from: { ...step.from },
      to: { ...step.to },
    }
  }
  return {
    type: 'randomize',
    grid: cloneGrid(step.grid),
  }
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

  public get lastAppliedStep(): RecordedStep | null {
    return this.stepIndex > 0 ? cloneStep(this.record.moves[this.stepIndex - 1]) : null
  }

  public stepForward(): boolean {
    if (this.isAtEnd) {
      return false
    }
    const step = this.record.moves[this.stepIndex]
    this.applyStep(this.activeGame, step, this.stepIndex)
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
      this.applyStep(newGame, this.record.moves[i], i)
    }
    this.activeGame = newGame
    this.stepIndex = targetStep
    return true
  }

  private applyStep(game: Game, step: RecordedStep, index: number): void {
    if (step.type === 'move') {
      const success = game.move(step.from, step.to)
      if (!success) {
        throw new Error(
          `Corrupted replay: move ${index + 1} from (${step.from.row}, ${step.from.column}) to (${step.to.row}, ${step.to.column}) is illegal.`,
        )
      }
      return
    }
    const success = game.applyRecordedRandomize(step.grid)
    if (!success) {
      throw new Error(
        `Corrupted replay: randomize step ${index + 1} cannot be applied in the current game state.`,
      )
    }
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
    const boardSize = rec.boardSize as number
    if (!Array.isArray(rec.initialGrid) || rec.initialGrid.length !== boardSize) {
      throw new Error('Invalid initial grid dimensions in record.')
    }
    for (let r = 0; r < boardSize; r += 1) {
      const row = rec.initialGrid[r]
      if (!Array.isArray(row) || row.length !== boardSize) {
        throw new Error(`Invalid initial grid row ${r} in record.`)
      }
      for (let c = 0; c < boardSize; c += 1) {
        if (!isValidCellState(row[c])) {
          throw new Error(`Invalid initial grid cell at (${r}, ${c}) in record.`)
        }
      }
    }
    if (!Array.isArray(rec.moves)) {
      throw new Error('Invalid moves array in record.')
    }

    const normalizedMoves: RecordedStep[] = []
    for (let i = 0; i < rec.moves.length; i += 1) {
      const m = rec.moves[i] as unknown
      if (!m || typeof m !== 'object') {
        throw new Error(`Invalid move entry at index ${i} in record.`)
      }
      const stepType = (m as { type?: unknown }).type
      if (stepType === 'randomize') {
        const grid = (m as { grid?: unknown }).grid
        if (!Array.isArray(grid) || grid.length !== boardSize) {
          throw new Error(`Invalid randomize entry at index ${i} in record.`)
        }
        for (let r = 0; r < boardSize; r += 1) {
          const row = grid[r]
          if (!Array.isArray(row) || row.length !== boardSize) {
            throw new Error(`Invalid randomize entry at index ${i} in record.`)
          }
          for (let c = 0; c < boardSize; c += 1) {
            if (!isValidCellState(row[c])) {
              throw new Error(`Invalid randomize entry at index ${i} in record.`)
            }
          }
        }
        normalizedMoves.push({
          type: 'randomize',
          grid: cloneGrid(grid as CellState[][]),
        })
      } else if (stepType === undefined || stepType === 'move') {
        const moveCandidate = m as {
          from?: { row?: unknown; column?: unknown }
          to?: { row?: unknown; column?: unknown }
        }
        if (
          !moveCandidate.from ||
          !moveCandidate.to ||
          typeof moveCandidate.from.row !== 'number' ||
          typeof moveCandidate.from.column !== 'number' ||
          typeof moveCandidate.to.row !== 'number' ||
          typeof moveCandidate.to.column !== 'number'
        ) {
          throw new Error(`Invalid move entry at index ${i} in record.`)
        }
        normalizedMoves.push({
          type: 'move',
          from: { row: moveCandidate.from.row, column: moveCandidate.from.column },
          to: { row: moveCandidate.to.row, column: moveCandidate.to.column },
        })
      } else {
        throw new Error(`Invalid step type at index ${i} in record.`)
      }
    }

    return {
      version: rec.version,
      boardType: rec.boardType,
      boardSize,
      initialGrid: cloneGrid(rec.initialGrid),
      moves: normalizedMoves,
      ...(rec.date !== undefined ? { date: rec.date } : {}),
    }
  }
}
