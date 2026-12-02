interface GameReplayPanelProps {
  currentStep: number
  totalSteps: number
  isAutoReplaying: boolean
  isAtStart: boolean
  isAtEnd: boolean
  onStepForward: () => void
  onStepBackward: () => void
  onReset: () => void
  onToggleAutoReplay: () => void
  onExitReplay: () => void
}

export function GameReplayPanel({
  currentStep,
  totalSteps,
  isAutoReplaying,
  isAtStart,
  isAtEnd,
  onStepForward,
  onStepBackward,
  onReset,
  onToggleAutoReplay,
  onExitReplay,
}: GameReplayPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#38bdf8]">
          Replay Mode
        </p>
        <span className="rounded bg-[#0284c7]/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#38bdf8]">
          RECORDED GAME
        </span>
      </div>

      <p className="text-xs leading-5 text-[#93a8c2]">
        Review moves from this recorded match. Step through manually or let it play back.
      </p>

      <div className="rounded-md border border-[#1e3a5f] bg-[#0c1e36] p-2.5">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-[10px] text-[#7690ae]">STEP PROGRESS</span>
          <span className="font-mono text-xs font-bold text-white">
            {currentStep} / {totalSteps}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#102844]">
          <div
            className="h-full bg-[#38bdf8] transition-all duration-200"
            style={{ width: `${totalSteps > 0 ? (currentStep / totalSteps) * 100 : 0}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          className="cursor-pointer rounded-md border border-[#28517f] bg-[#102844] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#18395f] disabled:cursor-not-allowed disabled:opacity-40"
          type="button"
          onClick={onStepBackward}
          disabled={isAtStart || isAutoReplaying}
        >
          ◀ Prev step
        </button>
        <button
          className="cursor-pointer rounded-md border border-[#28517f] bg-[#102844] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#18395f] disabled:cursor-not-allowed disabled:opacity-40"
          type="button"
          onClick={onStepForward}
          disabled={isAtEnd || isAutoReplaying}
        >
          Next step ▶
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          className="cursor-pointer rounded-md border border-[#28517f] bg-[#102844] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#18395f] disabled:cursor-not-allowed disabled:opacity-40"
          type="button"
          onClick={onReset}
          disabled={isAtStart || isAutoReplaying}
        >
          ⏮ Reset
        </button>
        <button
          className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-bold text-white transition ${
            isAutoReplaying
              ? 'bg-[#d97706] hover:bg-[#b45309]'
              : 'bg-[#0284c7] hover:bg-[#0369a1]'
          } disabled:cursor-not-allowed disabled:opacity-40`}
          type="button"
          onClick={onToggleAutoReplay}
          disabled={isAtEnd && !isAutoReplaying}
        >
          {isAutoReplaying ? '⏸ Pause' : '▶ Auto play'}
        </button>
      </div>

      <button
        className="mt-1 w-full cursor-pointer rounded-md border border-[#475569] bg-[#1e293b] px-3 py-2 text-xs font-semibold text-[#cbd5e1] transition hover:bg-[#334155] disabled:cursor-not-allowed"
        type="button"
        onClick={onExitReplay}
      >
        ✕ Exit replay
      </button>
    </div>
  )
}
