import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Alert } from "../../../components/ui/alert.jsx";
import { Button } from "../../../components/ui/button.jsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../components/ui/dialog.jsx";
import { useGenerateQuestionsMutation } from "../hooks/useReadings.js";

const LEVEL_OPTIONS = ["TOEIC A2", "TOEIC B1", "TOEIC B2", "TOEIC C1", "IELTS 5.0-6.0", "IELTS 6.5+"];
const COUNT_PRESETS = [3, 5, 8];

/**
 * onGenerated(questions, mode) — parent appends or replaces question list.
 * contentText — plain text of the article body (for sending to AI).
 * defaultLevel — inherited from the form's current level field.
 */
export default function ReadingQuizGeneratorDialog({ contentText, defaultLevel, defaultProvider, onGenerated }) {
  const [isOpen, setIsOpen] = useState(false);
  const [count, setCount] = useState(3);
  const [customCount, setCustomCount] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [level, setLevel] = useState(defaultLevel || "TOEIC B1");
  const [mode, setMode] = useState("replace"); // "replace" | "append"
  const [provider, setProvider] = useState(defaultProvider || "openai");

  const mutation = useGenerateQuestionsMutation();

  const resolvedCount = useCustom ? Math.min(10, Math.max(1, Number(customCount) || 3)) : count;
  const hasContent = (contentText || "").trim().split(/\s+/).filter(Boolean).length >= 50;

  async function handleGenerate() {
    const result = await mutation.mutateAsync({
      content: contentText,
      count: resolvedCount,
      level,
      provider,
    });
    onGenerated(result.questions, mode);
    setIsOpen(false);
    mutation.reset();
  }

  function handleOpenChange(open) {
    setIsOpen(open);
    if (!open) mutation.reset();
  }

  const errorMessage =
    mutation.error?.response?.data?.message ||
    (mutation.error ? "Không thể kết nối với dịch vụ AI. Vui lòng thử lại sau giây lát." : null);

  return (
    <Dialog onOpenChange={handleOpenChange} open={isOpen}>
      <DialogTrigger asChild>
        <Button
          disabled={!hasContent}
          size="sm"
          title={!hasContent ? "Bài viết cần tối thiểu 50 từ để tạo câu hỏi" : "AI tạo câu hỏi"}
          type="button"
          variant="outline"
        >
          <Sparkles size={15} /> AI tạo câu hỏi
        </Button>
      </DialogTrigger>

      <DialogContent className="z-[70] max-w-sm">
        <DialogHeader>
          <DialogTitle>Cấu hình AI tạo câu hỏi</DialogTitle>
          <DialogDescription>
            AI sẽ sinh câu hỏi trắc nghiệm 4 đáp án kèm dẫn chứng từ bài đọc.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Provider */}
          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-[0.12em] text-ink-muted">AI Provider</p>
            <div className="flex gap-2">
              {[
                { value: "openai", label: "GPT (OpenAI)" },
                { value: "deepseek", label: "DeepSeek" },
              ].map(({ value, label }) => (
                <button
                  className={`flex-1 rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                    provider === value
                      ? "border-coral bg-coral text-white"
                      : "border-[#c8c4be] bg-canvas text-coal hover:bg-cream-soft dark:border-[#2e2b27] dark:bg-[#1a1917] dark:text-[#faf9f5]"
                  }`}
                  key={value}
                  onClick={() => setProvider(value)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Count */}
          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-[0.12em] text-ink-muted">Số lượng câu hỏi</p>
            <div className="flex flex-wrap gap-2">
              {COUNT_PRESETS.map((n) => (
                <button
                  className={`rounded-lg border px-4 py-1.5 text-sm font-semibold transition ${
                    !useCustom && count === n
                      ? "border-coral bg-coral text-white"
                      : "border-[#c8c4be] bg-canvas text-coal hover:bg-cream-soft"
                  }`}
                  key={n}
                  onClick={() => { setCount(n); setUseCustom(false); }}
                  type="button"
                >
                  {n} câu
                </button>
              ))}
              <button
                className={`rounded-lg border px-4 py-1.5 text-sm font-semibold transition ${
                  useCustom
                    ? "border-coral bg-coral text-white"
                    : "border-[#c8c4be] bg-canvas text-coal hover:bg-cream-soft"
                }`}
                onClick={() => setUseCustom(true)}
                type="button"
              >
                Tùy chọn
              </button>
            </div>
            {useCustom && (
              <input
                className="mt-2 h-9 w-full rounded-lg border border-[#c8c4be] bg-canvas px-3 text-sm font-semibold text-coal outline-none focus:border-coral"
                max={10}
                min={1}
                onChange={(e) => setCustomCount(e.target.value)}
                placeholder="1 – 10"
                type="number"
                value={customCount}
              />
            )}
          </div>

          {/* Level */}
          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-[0.12em] text-ink-muted">Cấp độ</p>
            <select
              className="h-10 w-full rounded-lg border border-[#c8c4be] bg-canvas px-3 text-sm font-semibold text-coal outline-none focus:border-coral dark:border-[#2e2b27] dark:bg-[#1a1917] dark:text-[#faf9f5]"
              onChange={(e) => setLevel(e.target.value)}
              value={level}
            >
              {LEVEL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          {/* Insert mode */}
          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-[0.12em] text-ink-muted">Chế độ chèn</p>
            <div className="flex flex-col gap-2">
              {[
                { value: "replace", label: "Ghi đè danh sách câu hỏi cũ" },
                { value: "append", label: "Thêm tiếp vào danh sách hiện có" },
              ].map(({ value, label }) => (
                <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold" key={value}>
                  <input
                    checked={mode === value}
                    className="accent-coral"
                    name="insert-mode"
                    onChange={() => setMode(value)}
                    type="radio"
                    value={value}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

          <Button
            className="w-full"
            disabled={mutation.isPending}
            isLoading={mutation.isPending}
            onClick={handleGenerate}
            type="button"
          >
            <Sparkles size={15} />
            {mutation.isPending ? "Đang sinh câu hỏi..." : "Bắt đầu sinh câu hỏi"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
