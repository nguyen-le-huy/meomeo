import { ChevronLeft, ChevronRight, Eye, Pause, Play, RotateCcw } from "lucide-react";
import {
  compactActiveButtonClass,
  compactButtonClass,
  difficulties,
  toolbarButtonClass,
} from "../constants/videoLearning.constants.js";
import DictationResult from "./DictationResult.jsx";
import InlineDictationInputs from "./InlineDictationInputs.jsx";
import { ExplainSentenceButton } from "../../ai-agent/components/SegmentExplainDialog.jsx";
import DictationAiCoachPanel from "../../ai-agent/components/DictationAiCoachPanel.jsx";
import DictationProgressCoachPanel from "../../ai-agent/components/DictationProgressCoachPanel.jsx";

export default function DictationPractice({
  answer = "",
  checkMutation,
  correctPraise,
  currentIndex,
  difficulty,
  hasStarted,
  inlineWordAnswers,
  isPlayerPlaying,
  isYoutubeReady,
  onChangeDifficulty,
  onChangeInlineWord,
  onMoveAndPlay,
  onNext,
  onRevealAllWords,
  onRevealInlineWord,
  onReplayCurrentSegment,
  onStartFirstSegment,
  onSubmit,
  onToggleCurrentSegmentPlayback,
  progressPercent,
  revealedWordIndexes,
  segment,
  segmentsCount,
}) {
  const currentStep = segmentsCount ? Math.min(currentIndex + 1, segmentsCount) : 0;

  return (
    <form className="space-y-5 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:space-y-3" onSubmit={onSubmit}>
      <div className="rounded-xl border border-[#e5e3df] bg-white p-4 shadow-[0_12px_30px_rgba(20,20,19,0.06)] dark:border-[#2e2b27] dark:bg-[#1f1e1b] xl:hidden">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Tiến độ</span>
            <p className="mt-0.5 text-sm font-semibold text-coal">
              {currentStep || 0}/{segmentsCount || 0}
            </p>
          </div>
          <span className="rounded-full bg-coal px-2.5 py-1 text-xs font-semibold text-canvas dark:bg-[#252320] dark:text-[#faf9f5] dark:border dark:border-[#2e2b27]">
            {progressPercent}%
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-cream-soft dark:bg-[#252320]">
          <div className="h-full rounded-full bg-coral transition-all" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5 rounded-lg border border-[#e5e3df] bg-cream-soft/80 p-1 shadow-inner shadow-coal/[0.03]">
          {difficulties.map((item) => (
            <button
              className={difficulty === item ? compactActiveButtonClass : compactButtonClass}
              key={item}
              onClick={() => onChangeDifficulty(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
        <ExplainSentenceButton segment={segment} />
      </div>

      <div className="hidden items-center justify-between rounded-xl border border-[#e5e3df] bg-white px-4 py-3 shadow-[0_12px_30px_rgba(20,20,19,0.05)] dark:border-[#2e2b27] dark:bg-[#1f1e1b] xl:flex">
        <div className="flex items-center gap-1">
          <button className={toolbarButtonClass} disabled={currentIndex === 0 || !isYoutubeReady} onClick={() => onMoveAndPlay(-1)} type="button">
            <ChevronLeft size={17} />
          </button>
          <button className={toolbarButtonClass} disabled={!segment || !isYoutubeReady} onClick={onReplayCurrentSegment} type="button">
            <RotateCcw size={17} />
          </button>
          <button className={toolbarButtonClass} disabled={!segment || !isYoutubeReady} onClick={onToggleCurrentSegmentPlayback} type="button">
            {isPlayerPlaying ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button
            className={toolbarButtonClass}
            disabled={!segment || !isYoutubeReady}
            onClick={onNext}
            type="button"
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <p className="hidden text-xs font-semibold text-ink-muted 2xl:block">Nghe từng đoạn, nhập lại câu bạn nghe được.</p>
      </div>

      <p className="text-sm text-ink-muted xl:hidden">Điền trực tiếp vào các ô trống. Bấm mắt để hiện từ đó.</p>
      {segment ? (
        <div className="xl:hidden">
          <InlineDictationInputs
            difficulty={difficulty}
            inlineWordAnswers={inlineWordAnswers}
            onChangeWord={onChangeInlineWord}
            onRevealWord={onRevealInlineWord}
            revealedWordIndexes={revealedWordIndexes}
            text={segment.text}
          />
          <div className="mt-3">
            <DictationAiCoachPanel
              revealedWordIndexes={revealedWordIndexes}
              segment={segment}
              userAnswer={answer}
            />
          </div>
          <div className="mt-2.5 border-t border-[#e5e3df] pt-3 dark:border-[#2e2b27]">
            <DictationProgressCoachPanel refreshKey={segment._id} />
          </div>
        </div>
      ) : null}

      {correctPraise ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#bed9c4] bg-[#e3f2e5] px-4 py-3 text-sm font-semibold text-[#356b42] shadow-[0_12px_28px_rgba(53,107,66,0.08)] dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-300">
          <span className="min-w-0 flex-1">{correctPraise}</span>
        </div>
      ) : null}

      {segment ? (
        <div className="hidden rounded-xl border border-[#e5e3df] bg-white p-4 shadow-[0_16px_38px_rgba(20,20,19,0.05)] dark:border-[#2e2b27] dark:bg-[#1f1e1b] xl:block xl:shrink">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-ink-muted">Gõ những gì bạn nghe được</p>
            <p className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-xs font-semibold text-ink-muted">
              <span><kbd className="rounded border border-[#c8c4be] bg-cream-soft px-1.5 py-0.5 font-mono text-[11px] text-coal dark:border-[#2e2b27] dark:bg-[#252320]">Space</kbd> ô tiếp</span>
              <span><kbd className="rounded border border-[#c8c4be] bg-cream-soft px-1.5 py-0.5 font-mono text-[11px] text-coal dark:border-[#2e2b27] dark:bg-[#252320]">Shift + Space</kbd> ô trước</span>
            </p>
          </div>
          <InlineDictationInputs
            autoAdvanceOnSpace
            difficulty={difficulty}
            inlineWordAnswers={inlineWordAnswers}
            onChangeWord={onChangeInlineWord}
            onRevealWord={onRevealInlineWord}
            revealedWordIndexes={revealedWordIndexes}
            text={segment.text}
            variant="plain"
          />
          <p className="mt-2 text-sm text-ink-muted">Các từ được tiết lộ sẽ bị tính là lỗi và ảnh hưởng đến điểm số của bạn.</p>
          <div className="mt-3">
            <DictationAiCoachPanel
              revealedWordIndexes={revealedWordIndexes}
              segment={segment}
              userAnswer={answer}
            />
          </div>
          <div className="mt-2.5 border-t border-[#e5e3df] pt-3 dark:border-[#2e2b27]">
            <DictationProgressCoachPanel refreshKey={segment._id} />
          </div>
        </div>
      ) : null}

      <button
        className="hidden h-11 w-full rounded-lg border border-coral/30 bg-white text-sm font-bold text-coral-dark shadow-sm transition hover:border-coral/50 hover:bg-coral/5 dark:border-coral/40 dark:bg-[#1f1e1b] dark:text-coral dark:hover:bg-coral/10 xl:block"
        onClick={onRevealAllWords}
        type="button"
      >
        <Eye className="mr-2 inline" size={17} />
        Hiện tất cả từ
      </button>
      <button
        className="hidden h-12 w-full rounded-lg bg-coal text-sm font-bold text-canvas shadow-[0_14px_30px_rgba(20,20,19,0.18)] transition hover:bg-coral-dark disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#faf9f5] dark:text-[#181715] xl:block"
        disabled={!segment || !isYoutubeReady}
        onClick={onNext}
        type="button"
      >
        Tiếp theo <ChevronRight className="inline" size={18} />
      </button>
      <button className="sr-only" disabled={!segment || checkMutation.isPending} type="submit">
        {checkMutation.isPending ? "Đang kiểm tra..." : "Kiểm tra"}
      </button>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e5e3df] bg-white/95 p-3 shadow-[0_-18px_36px_rgba(20,20,19,0.10)] backdrop-blur dark:border-[#2e2b27] dark:bg-[#181715]/95 xl:hidden">
        {hasStarted ? (
          <div className="grid grid-cols-4 gap-2">
            <button
              className="inline-flex h-14 items-center justify-center rounded-xl bg-coal text-canvas shadow-lg disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#faf9f5] dark:text-[#181715]"
              disabled={!segment || !isYoutubeReady}
              onClick={onToggleCurrentSegmentPlayback}
              type="button"
            >
              {isPlayerPlaying ? <Pause size={19} /> : <Play size={19} />}
            </button>
            <button
              className="inline-flex h-14 items-center justify-center rounded-xl border border-[#e5e3df] bg-white text-coal shadow-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e2b27] dark:bg-[#252320] dark:text-[#faf9f5]"
              disabled={!segment || !isYoutubeReady}
              onClick={onReplayCurrentSegment}
              type="button"
            >
              <RotateCcw size={19} />
            </button>
            <button
              className="inline-flex h-14 items-center justify-center rounded-xl border border-[#e5e3df] bg-white text-coal shadow-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e2b27] dark:bg-[#252320] dark:text-[#faf9f5]"
              disabled={currentIndex === 0 || !isYoutubeReady}
              onClick={() => onMoveAndPlay(-1)}
              type="button"
            >
              <ChevronLeft size={19} />
            </button>
            <button
              className="inline-flex h-14 items-center justify-center rounded-xl border border-[#e5e3df] bg-white text-coal shadow-sm disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e2b27] dark:bg-[#252320] dark:text-[#faf9f5]"
              disabled={!segment || !isYoutubeReady}
              onClick={onNext}
              type="button"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        ) : (
          <button
            className="h-14 w-full rounded-xl bg-coal text-base font-bold text-canvas shadow-lg disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#faf9f5] dark:text-[#181715]"
            disabled={!segment || !isYoutubeReady}
            onClick={onStartFirstSegment}
            type="button"
          >
            <Play className="mr-2 inline" size={17} /> Bắt đầu
          </button>
        )}
      </div>

      {checkMutation.data?.data?.data ? <DictationResult result={checkMutation.data.data.data} /> : null}
    </form>
  );
}
