import { useRef } from 'react'
import { RecordingStatus, type BoardType } from '../game'

interface GameSetupPanelProps {
  size: string
  boardType: BoardType
  isValidSize: boolean
  isAutoPlaying: boolean
  isGameOver: boolean
  recordingStatus: RecordingStatus
  errorMessage: string | null
  onSizeChange: (size: string) => void
  onBoardTypeChange: (boardType: BoardType) => void
  onStartGame: () => void
  onRandomizeBoard: () => void
  onAutoMove: () => void
  onToggleAutoplay: () => void
  onSaveGame: () => void
  onLoadGame: (file: File) => void
  onClearError: () => void
}

const boardOptions: Array<{ value: BoardType; label: string }> = [
  { value: 'english', label: 'English' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'diamond', label: 'Diamond' },
]

export function GameSetupPanel({
  size,
  boardType,
  isValidSize,
  isAutoPlaying,
  isGameOver,
  recordingStatus,
  errorMessage,
  onSizeChange,
  onBoardTypeChange,
  onStartGame,
  onRandomizeBoard,
  onAutoMove,
  onToggleAutoplay,
  onSaveGame,
  onLoadGame,
  onClearError,
}: GameSetupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      onLoadGame(file)
    }
    event.target.value = ''
  }

  return (
    <div className="flex flex-col gap-3.5 overflow-y-auto pr-1">
      <div>
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#60a5fa]">
          Game Setup
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="flex flex-col text-[10px] font-bold text-[#bfdbfe]">
            Board size
            <input
              className="mt-1 box-border h-8 w-full rounded-md border border-[#28517f] bg-[#102844] px-2.5 text-sm text-white outline-none focus:border-[#60a5fa] focus:ring-2 focus:ring-[#60a5fa]/25"
              type="number"
              min="7"
              max="15"
              step="2"
              value={size}
              onChange={(event) => onSizeChange(event.target.value)}
              disabled={isAutoPlaying}
            />
          </label>
          <label className="flex flex-col text-[10px] font-bold text-[#bfdbfe]">
            Board type
            <select
              className="mt-1 box-border h-8 w-full rounded-md border border-[#28517f] bg-[#102844] px-2.5 text-sm text-white outline-none focus:border-[#60a5fa] focus:ring-2 focus:ring-[#60a5fa]/25"
              value={boardType}
              onChange={(event) => onBoardTypeChange(event.target.value as BoardType)}
              disabled={isAutoPlaying}
            >
              {boardOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!isValidSize && (
          <p className="mt-1 text-[10px] text-[#fda4af]">Use an odd size from 7 to 15.</p>
        )}
        <button
          className="mt-2.5 flex h-9 w-full cursor-pointer items-center justify-center rounded-md bg-[#2563eb] px-3 text-center text-xs font-bold text-white transition hover:bg-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          onClick={onStartGame}
          disabled={!isValidSize || isAutoPlaying}
        >
          Start New Game
        </button>
      </div>

      <div className="border-t border-[#1e3a5f] pt-3">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#60a5fa]">
          Board Actions
        </p>
        <button
          className="mt-2 flex h-9 w-full cursor-pointer items-center justify-center rounded-md bg-[#2563eb] px-3 text-center text-xs font-bold text-white transition hover:bg-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          onClick={onRandomizeBoard}
          disabled={isAutoPlaying}
        >
          Randomize Board State
        </button>
      </div>

      <div className="border-t border-[#1e3a5f] pt-3">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#60a5fa]">
          Autoplay
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            className="flex h-9 cursor-pointer items-center justify-center rounded-md bg-[#2563eb] px-2 text-center text-xs font-bold text-white transition hover:bg-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            onClick={onAutoMove}
            disabled={isGameOver || isAutoPlaying}
          >
            Auto Step
          </button>
          <button
            className={`flex h-9 cursor-pointer items-center justify-center rounded-md px-2 text-center text-xs font-bold text-white transition ${
              isAutoPlaying
                ? 'bg-[#d97706] hover:bg-[#b45309]'
                : 'bg-[#2563eb] hover:bg-[#3b82f6]'
            } disabled:cursor-not-allowed disabled:opacity-50`}
            type="button"
            onClick={onToggleAutoplay}
            disabled={isGameOver && !isAutoPlaying}
          >
            {isAutoPlaying ? 'Pause' : 'Autoplay'}
          </button>
        </div>
      </div>

      <div className="border-t border-[#1e3a5f] pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#60a5fa]">
            Recording & Replay
          </p>
          <span className="font-mono text-[9px] font-semibold text-[#93c5fd]">
            {recordingStatus === RecordingStatus.NOT_STARTED
              ? 'Starts on first move'
              : recordingStatus === RecordingStatus.RECORDING
                ? 'Recording active'
                : 'Recording complete'}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            className="flex h-9 cursor-pointer items-center justify-center rounded-md bg-[#2563eb] px-2 text-center text-xs font-bold text-white transition hover:bg-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            onClick={onSaveGame}
            disabled={isAutoPlaying || recordingStatus === RecordingStatus.NOT_STARTED}
          >
            Save (.txt)
          </button>
          <button
            className="flex h-9 cursor-pointer items-center justify-center rounded-md bg-[#2563eb] px-2 text-center text-xs font-bold text-white transition hover:bg-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAutoPlaying}
          >
            Load Replay
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {errorMessage && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/40 p-2 text-[11px] text-[#fda4af]">
          <div className="flex items-start justify-between">
            <span className="font-semibold">{errorMessage}</span>
            <button
              type="button"
              className="ml-2 cursor-pointer font-mono text-xs text-rose-300 hover:text-white"
              onClick={onClearError}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
