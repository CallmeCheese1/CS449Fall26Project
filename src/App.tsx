import { useEffect, useState } from 'react'
import {
  CellState,
  Game,
  GameReplay,
  GameStatus,
  RecordingStatus,
  type BoardType,
  type Coordinate,
} from './game'
import { GameBoard } from './components/GameBoard'
import { GameHeader } from './components/GameHeader'
import { GameReplayPanel } from './components/GameReplayPanel'
import { GameSetupPanel } from './components/GameSetupPanel'
import { GameStatePanel } from './components/GameStatePanel'

function App() {
  const [size, setSize] = useState('7')
  const [boardType, setBoardType] = useState<BoardType>('english')
  const [game, setGame] = useState<Game>(() => new Game(7, 'english'))
  const [selected, setSelected] = useState<Coordinate | null>(null)
  const [replay, setReplay] = useState<GameReplay | null>(null)
  const [isAutoPlaying, setIsAutoPlaying] = useState(false)
  const [isAutoReplaying, setIsAutoReplaying] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [, refresh] = useState(0)

  const isReplayMode = replay !== null
  const activeGame = replay ? replay.game : game
  const numericSize = Number(size)
  const isValidSize =
    Number.isInteger(numericSize) && numericSize >= 7 && numericSize <= 15 && numericSize % 2 === 1
  const isOver = activeGame.gameStatus === GameStatus.GAME_OVER
  const targets = selected && !isReplayMode ? activeGame.board.getValidTargets(selected) : []

  useEffect(() => {
    if (!isAutoPlaying || game.gameStatus === GameStatus.GAME_OVER) return
    const timer = setInterval(() => {
      const moved = game.makeAutoMove()
      refresh((value) => value + 1)
      if (!moved || game.gameStatus === GameStatus.GAME_OVER) {
        setIsAutoPlaying(false)
      }
    }, 350)
    return () => clearInterval(timer)
  }, [isAutoPlaying, game])

  useEffect(() => {
    if (!isAutoReplaying || !replay || replay.isAtEnd) return
    const timer = setInterval(() => {
      try {
        const advanced = replay.stepForward()
        refresh((value) => value + 1)
        if (!advanced || replay.isAtEnd) {
          setIsAutoReplaying(false)
        }
      } catch (err) {
        setIsAutoReplaying(false)
        setErrorMessage(err instanceof Error ? err.message : 'Replay error.')
      }
    }, 450)
    return () => clearInterval(timer)
  }, [isAutoReplaying, replay])

  const startGame = () => {
    if (!isValidSize) return
    setIsAutoPlaying(false)
    setReplay(null)
    setIsAutoReplaying(false)
    setGame(new Game(numericSize, boardType))
    setSelected(null)
    setErrorMessage(null)
  }

  const handleCellClick = (coordinate: Coordinate) => {
    if (isReplayMode || isOver || isAutoPlaying) return
    if (!selected) {
      if (game.board.getCell(coordinate) === CellState.PEG) setSelected(coordinate)
      return
    }
    if (selected.row === coordinate.row && selected.column === coordinate.column) {
      setSelected(null)
      return
    }
    game.move(selected, coordinate)
    refresh((value) => value + 1)
    setSelected(null)
  }

  const handleRandomizeBoard = () => {
    setIsAutoPlaying(false)
    setSelected(null)
    setErrorMessage(null)
    game.randomizeBoard()
    refresh((value) => value + 1)
  }

  const handleAutoMove = () => {
    if (isOver || isAutoPlaying || isReplayMode) return
    setSelected(null)
    game.makeAutoMove()
    refresh((value) => value + 1)
  }

  const handleToggleAutoplay = () => {
    if (isOver && !isAutoPlaying) return
    setSelected(null)
    setIsAutoPlaying((prev) => !prev)
  }

  const handleSaveGame = () => {
    if (game.recordingStatus === RecordingStatus.NOT_STARTED) return
    try {
      const recordText = game.exportRecord()
      const blob = new Blob([recordText], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `peg-solitaire-${game.boardType}-${game.board.size}-${Date.now()}.txt`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save recorded game.')
    }
  }

  const handleLoadGame = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string
        const newReplay = new GameReplay(content)
        setIsAutoPlaying(false)
        setSelected(null)
        setReplay(newReplay)
        setErrorMessage(null)
        refresh((value) => value + 1)
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to load recorded game.')
      }
    }
    reader.onerror = () => {
      setErrorMessage('Failed to read file.')
    }
    reader.readAsText(file)
  }

  const handleReplayStepForward = () => {
    if (!replay || replay.isAtEnd) return
    try {
      replay.stepForward()
      refresh((value) => value + 1)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Replay step error.')
    }
  }

  const handleReplayStepBackward = () => {
    if (!replay || replay.isAtStart) return
    replay.stepBackward()
    refresh((value) => value + 1)
  }

  const handleReplayReset = () => {
    if (!replay) return
    replay.reset()
    setIsAutoReplaying(false)
    refresh((value) => value + 1)
  }

  const handleToggleAutoReplay = () => {
    if (!replay || (replay.isAtEnd && !isAutoReplaying)) return
    setIsAutoReplaying((prev) => !prev)
  }

  const handleExitReplay = () => {
    setReplay(null)
    setIsAutoReplaying(false)
    setErrorMessage(null)
    refresh((value) => value + 1)
  }

  return (
    <main className="h-dvh overflow-hidden bg-[#07111f] px-3 py-3 text-white sm:px-5 sm:py-4">
      <div className="mx-auto flex h-full max-w-7xl flex-col overflow-hidden border border-[#1e3a5f] bg-[#0b1b31] shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
        <GameHeader />

        <section className="grid min-h-0 flex-1 items-center gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(210px,0.75fr)_minmax(380px,1.2fr)_minmax(210px,0.75fr)] lg:gap-8 lg:p-8">
          {isReplayMode && replay ? (
            <GameReplayPanel
              currentStep={replay.currentStep}
              totalSteps={replay.totalSteps}
              isAutoReplaying={isAutoReplaying}
              isAtStart={replay.isAtStart}
              isAtEnd={replay.isAtEnd}
              onStepForward={handleReplayStepForward}
              onStepBackward={handleReplayStepBackward}
              onReset={handleReplayReset}
              onToggleAutoReplay={handleToggleAutoReplay}
              onExitReplay={handleExitReplay}
            />
          ) : (
            <GameSetupPanel
              size={size}
              boardType={boardType}
              isValidSize={isValidSize}
              isAutoPlaying={isAutoPlaying}
              isGameOver={isOver}
              recordingStatus={game.recordingStatus}
              errorMessage={errorMessage}
              onSizeChange={setSize}
              onBoardTypeChange={setBoardType}
              onStartGame={startGame}
              onRandomizeBoard={handleRandomizeBoard}
              onAutoMove={handleAutoMove}
              onToggleAutoplay={handleToggleAutoplay}
              onSaveGame={handleSaveGame}
              onLoadGame={handleLoadGame}
              onClearError={() => setErrorMessage(null)}
            />
          )}

          <div className="mx-auto flex min-h-0 w-full max-w-[min(60vh,620px)] flex-col items-center justify-center">
            <GameBoard
              board={activeGame.board}
              selected={selected}
              targets={targets}
              onCellClick={handleCellClick}
            />
          </div>

          <GameStatePanel
            game={activeGame}
            isOver={isOver}
            hasSelectedPeg={selected !== null}
            isReplay={isReplayMode}
            replayStep={replay?.currentStep}
            replayTotal={replay?.totalSteps}
            replayLastStepType={replay?.lastAppliedStep?.type ?? null}
          />
        </section>
      </div>
    </main>
  )
}

export default App
