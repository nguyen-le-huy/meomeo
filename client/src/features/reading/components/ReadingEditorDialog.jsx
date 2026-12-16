import { Edit3, FilePlus2, Heading2, ImagePlus, Languages, ListPlus, Plus, Quote, RemoveFormatting, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../../../utils/cn.js";
import { Alert } from "../../../components/ui/alert.jsx";
import { Button } from "../../../components/ui/button.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { Toast } from "../../../components/ui/toast.jsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../components/ui/dialog.jsx";
import { Input } from "../../../components/ui/input.jsx";
import { Textarea } from "../../../components/ui/textarea.jsx";
import { useCleanFormatMutation, useTranslateArticleMutation } from "../hooks/useReadings.js";
import ReadingPreviewDiffModal from "./ReadingPreviewDiffModal.jsx";
import ReadingQuizGeneratorDialog from "./ReadingQuizGeneratorDialog.jsx";
import ReadingTranslationModal from "./ReadingTranslationModal.jsx";

const emptyQuestion = {
  prompt: "",
  choicesText: "Option A\nOption B\nOption C\nOption D",
  answerIndex: 0,
  explanation: "",
};

const emptyForm = {
  title: "",
  slug: "",
  summary: "",
  translatedTitle: "",
  translatedSummary: "",
  author: "Meo Meo English",
  authorRole: "Biên tập viên",
  level: "TOEIC A2",
  publishedAt: new Date().toISOString().slice(0, 10),
  imageUrl: "",
  imageCredit: "LangPro Library",
  imageCaption: "",
  secondaryImageUrl: "",
  secondaryImageCredit: "LangPro Library",
  secondaryImageCaption: "",
  paragraphsText: "",
  bodyHtml: "",
  translatedBodyHtml: "",
  translatedParagraphsText: "",
  isPublished: true,
};

const readingWordsPerMinute = 200;
const editorFontSizes = [
  { label: "14", value: "14px" },
  { label: "16", value: "16px" },
  { label: "18", value: "18px" },
  { label: "21", value: "21px" },
  { label: "24", value: "24px" },
  { label: "28", value: "28px" },
  { label: "32", value: "32px" },
];

function parseParagraphs(value) {
  return value
    .split(/\n{2,}|\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function countWords(value) {
  return String(value || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function getReadingStats(form) {
  const paragraphs = parseParagraphs(form.paragraphsText);
  const wordCount = countWords([form.summary, ...paragraphs].join(" "));
  const minutes = Math.max(1, Math.ceil(wordCount / readingWordsPerMinute));
  return { minutes, paragraphs, wordCount };
}

function toForm(reading) {
  if (!reading) return emptyForm;
  return {
    title: reading.title || "",
    slug: reading.slug || "",
    summary: reading.summary || "",
    translatedTitle: reading.translatedTitle || "",
    translatedSummary: reading.translatedSummary || "",
    author: reading.author || "Meo Meo English",
    authorRole: reading.authorRole || "Biên tập viên",
    level: reading.level || "TOEIC A2",
    publishedAt: reading.publishedAt ? new Date(reading.publishedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
    imageUrl: reading.imageUrl || "",
    imageCredit: reading.imageCredit || "LangPro Library",
    imageCaption: reading.imageCaption || "",
    secondaryImageUrl: reading.secondaryImageUrl || "",
    secondaryImageCredit: reading.secondaryImageCredit || "LangPro Library",
    secondaryImageCaption: reading.secondaryImageCaption || "",
    paragraphsText: (reading.paragraphs || []).join("\n\n"),
    bodyHtml: reading.bodyHtml || "",
    translatedBodyHtml: reading.translatedBodyHtml || "",
    translatedParagraphsText: (reading.translatedParagraphs || []).join("\n\n"),
    isPublished: reading.isPublished ?? true,
  };
}

function toQuestionForm(question) {
  if (!question) return emptyQuestion;
  const choices = question.choices || [];
  return {
    prompt: question.prompt || "",
    choicesText: choices.join("\n"),
    answerIndex: Math.max(0, choices.findIndex((choice) => choice === question.answer)),
    explanation: question.explanation || "",
  };
}

function deriveParagraphsFromHtml(html) {
  const text = String(html || "")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>\s*/gi, "\n\n")
    .replace(/<br\s*\/?>\s*/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return text
    .split(/\n{2,}|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function buildPayload(form, questions, currentEditorHtml, activeLangTab = "en", otherBodyHtml = "") {
  const enHtml = activeLangTab === "en" ? (currentEditorHtml || form.bodyHtml) : (otherBodyHtml || form.bodyHtml);
  const viHtml = activeLangTab === "vi" ? (currentEditorHtml || form.translatedBodyHtml) : (otherBodyHtml || form.translatedBodyHtml);

  const paragraphs = enHtml
    ? deriveParagraphsFromHtml(enHtml)
    : parseParagraphs(form.paragraphsText);

  const translatedParagraphs = viHtml
    ? deriveParagraphsFromHtml(viHtml)
    : parseParagraphs(form.translatedParagraphsText || "");

  return {
    title: form.title,
    slug: form.slug || undefined,
    summary: form.summary,
    author: form.author,
    authorRole: form.authorRole,
    level: form.level,
    publishedAt: form.publishedAt,
    imageUrl: form.imageUrl,
    imageCredit: form.imageCredit,
    imageCaption: form.imageCaption,
    secondaryImageUrl: form.secondaryImageUrl,
    secondaryImageCredit: form.secondaryImageCredit,
    secondaryImageCaption: form.secondaryImageCaption,
    paragraphs: paragraphs.length ? paragraphs : ["Nội dung bài viết"],
    bodyHtml: enHtml || undefined,
    translatedTitle: form.translatedTitle || undefined,
    translatedSummary: form.translatedSummary || undefined,
    translatedBodyHtml: viHtml || undefined,
    translatedParagraphs: translatedParagraphs.length ? translatedParagraphs : undefined,
    questions: questions
      .map((question) => {
        const choices = question.choicesText
          .split("\n")
          .map((choice) => choice.trim())
          .filter(Boolean);
        return {
          prompt: question.prompt,
          choices,
          answer: choices[Number(question.answerIndex)] || choices[0],
          explanation: question.explanation,
        };
      })
      .filter((question) => question.prompt && question.choices.length >= 2 && question.answer),
    isPublished: form.isPublished,
  };
}

function extractValidationMessages(error) {
  const errors = error?.response?.data?.errors;
  if (!errors) return [];

  const messages = [];
  if (Array.isArray(errors)) {
    messages.push(...errors.map((item) => item?.message).filter(Boolean));
  }
  if (errors.formErrors?.length) messages.push(...errors.formErrors);
  if (errors.fieldErrors) {
    for (const [field, fieldMessages] of Object.entries(errors.fieldErrors)) {
      for (const message of fieldMessages || []) {
        messages.push(`${field}: ${message}`);
      }
    }
  }

  return [...new Set(messages)];
}

export default function ReadingEditorDialog({
  createReadingMutation,
  onClose,
  onSaved,
  open = false,
  reading = null,
  updateReadingMutation,
}) {
  const [form, setForm] = useState(emptyForm);
  const [questions, setQuestions] = useState([]);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [aiCleanResult, setAiCleanResult] = useState(null);
  const [translationModalOpen, setTranslationModalOpen] = useState(false);
  const [aiTranslateResult, setAiTranslateResult] = useState(null);
  const [toast, setToast] = useState(null);
  const getEditorBodyFromReading = (r) => r?.bodyHtml || (r?.paragraphs || []).map((p) => `<p>${p}</p>`).join("") || "";
  const getTranslatedBodyFromReading = (r) => r?.translatedBodyHtml || (r?.translatedParagraphs || []).map((p) => `<p>${p}</p>`).join("") || "";
  const [editorBody, setEditorBody] = useState("");
  const [translatedEditorBody, setTranslatedEditorBody] = useState("");
  const [activeLangTab, setActiveLangTab] = useState("en"); // "en" | "vi"
  const isEditing = Boolean(reading?._id);
  const readingStats = useMemo(() => getReadingStats(form), [form]);
  const bodyEditorRef = useRef(null);
  const hydrationDoneRef = useRef(false);
  const savedEditorRangeRef = useRef(null);
  const cleanFormatMutation = useCleanFormatMutation();
  const translateMutation = useTranslateArticleMutation();
  const [aiProvider, setAiProvider] = useState("openai");

  useEffect(() => {
    if (!open) {
      hydrationDoneRef.current = false;
      return;
    }

    setForm(toForm(reading));
    setQuestions(reading?.questions?.length ? reading.questions.map(toQuestionForm) : []);
    const nextHtml = getEditorBodyFromReading(reading);
    const nextViHtml = getTranslatedBodyFromReading(reading);
    setEditorBody(nextHtml);
    setTranslatedEditorBody(nextViHtml);
    setActiveLangTab("en");
    hydrationDoneRef.current = false;

    if (bodyEditorRef.current) {
      bodyEditorRef.current.innerHTML = nextHtml;
      hydrationDoneRef.current = true;
    }
  }, [open, reading?._id]);

  useEffect(() => {
    if (!open) return undefined;

    const saveSelection = () => {
      const editor = bodyEditorRef.current;
      const selection = window.getSelection();
      if (!editor || !selection?.rangeCount) return;
      const range = selection.getRangeAt(0);
      if (!editor.contains(range.commonAncestorContainer)) return;
      savedEditorRangeRef.current = range.cloneRange();
    };

    document.addEventListener("selectionchange", saveSelection);
    return () => document.removeEventListener("selectionchange", saveSelection);
  }, [open]);

  const setupBodyEditorRef = (node) => {
    bodyEditorRef.current = node;
    if (node && !hydrationDoneRef.current) {
      const initialHtml = activeLangTab === "en" ? editorBody : translatedEditorBody;
      if (initialHtml) {
        node.innerHTML = initialHtml;
        hydrationDoneRef.current = true;
      }
    }
  };

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function switchLangTab(newTab) {
    if (newTab === activeLangTab) return;
    const currentDomHtml = bodyEditorRef.current?.innerHTML || "";

    if (activeLangTab === "en") {
      setEditorBody(currentDomHtml);
      setActiveLangTab("vi");
      const targetHtml = translatedEditorBody;
      if (bodyEditorRef.current) {
        bodyEditorRef.current.innerHTML = targetHtml;
      }
    } else {
      setTranslatedEditorBody(currentDomHtml);
      setActiveLangTab("en");
      const targetHtml = editorBody;
      if (bodyEditorRef.current) {
        bodyEditorRef.current.innerHTML = targetHtml;
      }
    }
  }

  function appendParagraphTemplate(template = "") {
    const currentHtml = bodyEditorRef.current?.innerHTML || (activeLangTab === "en" ? editorBody : translatedEditorBody) || "";
    const nextHtml = `${currentHtml.trim()}${currentHtml.trim() ? "\n\n" : ""}${template}`.trimStart();
    if (activeLangTab === "en") {
      setEditorBody(nextHtml);
      setForm((current) => ({ ...current, paragraphsText: (bodyEditorRef.current?.textContent || current.paragraphsText || "") }));
    } else {
      setTranslatedEditorBody(nextHtml);
      setForm((current) => ({ ...current, translatedParagraphsText: (bodyEditorRef.current?.textContent || current.translatedParagraphsText || "") }));
    }
    requestAnimationFrame(() => {
      if (bodyEditorRef.current) bodyEditorRef.current.innerHTML = nextHtml;
      bodyEditorRef.current?.focus();
      window.getSelection()?.collapseToEnd?.();
    });
  }

  function updateEditorStateFromDom() {
    const editor = bodyEditorRef.current;
    if (!editor) return;
    if (activeLangTab === "en") {
      setEditorBody(editor.innerHTML || "");
      updateField("paragraphsText", editor.textContent || "");
    } else {
      setTranslatedEditorBody(editor.innerHTML || "");
      updateField("translatedParagraphsText", editor.textContent || "");
    }
  }

  function restoreEditorSelection() {
    const editor = bodyEditorRef.current;
    const range = savedEditorRangeRef.current;
    if (!editor || !range || !editor.contains(range.commonAncestorContainer)) return null;

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return range;
  }

  function formatSelectionAsNormalText() {
    const editor = bodyEditorRef.current;
    if (!editor) return;

    editor.focus();
    restoreEditorSelection();
    document.execCommand("removeFormat");
    document.execCommand("formatBlock", false, "p");
    updateEditorStateFromDom();
  }

  function applyFontSizeToSelection(fontSize) {
    const editor = bodyEditorRef.current;
    if (!editor || !fontSize) return;

    editor.focus();
    const range = restoreEditorSelection();
    if (!range || range.collapsed) return;

    const wrapper = document.createElement("span");
    wrapper.style.fontSize = fontSize;
    wrapper.appendChild(range.extractContents());
    range.insertNode(wrapper);

    const selection = window.getSelection();
    selection.removeAllRanges();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    selection.addRange(nextRange);
    savedEditorRangeRef.current = nextRange.cloneRange();
    updateEditorStateFromDom();
  }

  function generateSummary() {
    const firstParagraph = parseParagraphs(form.paragraphsText)[0] || "";
    updateField("summary", firstParagraph.split(" ").slice(0, 32).join(" "));
  }

  function updateQuestion(index, field, value) {
    setQuestions((current) => current.map((question, questionIndex) => (questionIndex === index ? { ...question, [field]: value } : question)));
  }

  async function handleAiCleanFormat() {
    const rawContent = bodyEditorRef.current?.innerHTML || editorBody || "";
    if (!rawContent.trim()) return;
    const result = await cleanFormatMutation.mutateAsync({ rawContent, provider: aiProvider });
    setAiCleanResult(result);
    setDiffModalOpen(true);
  }

  function handleDiffApply(result, applyMeta) {
    if (!result?.cleanedHtml) return;
    const nextHtml = result.cleanedHtml;
    setEditorBody(nextHtml);

    if (bodyEditorRef.current) {
      bodyEditorRef.current.innerHTML = nextHtml;
    }
    requestAnimationFrame(() => {
      if (bodyEditorRef.current) {
        bodyEditorRef.current.innerHTML = nextHtml;
      }
    });

    const plainText =
      deriveParagraphsFromHtml(nextHtml).join("\n\n") ||
      nextHtml.replace(/<[^>]*>/g, "").trim();

    setForm((current) => ({
      ...current,
      bodyHtml: nextHtml,
      paragraphsText: plainText,
      ...(applyMeta
        ? {
            title: result.metadata?.suggestedTitle || current.title,
            summary: result.metadata?.suggestedSummary || current.summary,
            level: result.metadata?.suggestedLevel || current.level,
          }
        : {}),
    }));

    setDiffModalOpen(false);
    cleanFormatMutation.reset();

    const metaNote = applyMeta ? " Tiêu đề, tóm tắt và cấp độ đã được cập nhật." : "";
    showToast(`Nội dung đã được chuẩn hóa thành công.${metaNote}`, "success");
  }

  async function handleAiTranslate() {
    const currentDomHtml = bodyEditorRef.current?.innerHTML || "";
    const englishContent = activeLangTab === "en" ? (currentDomHtml || editorBody || "") : (editorBody || "");
    if (!englishContent.trim()) {
      showToast("Vui lòng nhập nội dung bản gốc tiếng Anh trước khi dịch.", "warning");
      return;
    }
    try {
      const result = await translateMutation.mutateAsync({
        content: englishContent,
        title: form.title,
        summary: form.summary,
        provider: aiProvider,
      });
      setAiTranslateResult(result);
      setTranslationModalOpen(true);
    } catch (err) {
      const msg = err?.response?.data?.message || "Không thể kết nối với dịch vụ AI để dịch bài.";
      showToast(msg, "error");
    }
  }

  function handleTranslationApply({ html, mode, translatedTitle, translatedSummary, translatedHtml, applyMeta }) {
    if (mode === "separate") {
      const viHtml = translatedHtml || html;
      setTranslatedEditorBody(viHtml);
      const viText = deriveParagraphsFromHtml(viHtml).join("\n\n");

      setForm((current) => ({
        ...current,
        translatedBodyHtml: viHtml,
        translatedParagraphsText: viText,
        ...(applyMeta && translatedTitle ? { translatedTitle } : {}),
        ...(applyMeta && translatedSummary ? { translatedSummary } : {}),
      }));

      // Switch to VI tab and load translation into DOM editor
      setActiveLangTab("vi");
      if (bodyEditorRef.current) {
        bodyEditorRef.current.innerHTML = viHtml;
      }
      requestAnimationFrame(() => {
        if (bodyEditorRef.current) bodyEditorRef.current.innerHTML = viHtml;
      });

      setTranslationModalOpen(false);
      translateMutation.reset();
      showToast("✅ Đã lưu bản dịch vào Bản tiếng Việt (VI) thành công! Bản gốc tiếng Anh (EN) vẫn được giữ nguyên vẹn.", "success");
    } else if (mode === "bilingual") {
      setEditorBody(html);
      setForm((current) => ({
        ...current,
        bodyHtml: html,
        paragraphsText: deriveParagraphsFromHtml(html).join("\n\n"),
      }));
      if (activeLangTab === "en" && bodyEditorRef.current) {
        bodyEditorRef.current.innerHTML = html;
      }
      setTranslationModalOpen(false);
      translateMutation.reset();
      showToast("✅ Đã áp dụng nội dung song ngữ thành công.", "success");
    } else {
      // replace
      if (activeLangTab === "en") {
        setEditorBody(html);
      } else {
        setTranslatedEditorBody(html);
      }
      if (bodyEditorRef.current) {
        bodyEditorRef.current.innerHTML = html;
      }
      setTranslationModalOpen(false);
      translateMutation.reset();
      showToast("✅ Đã thay thế nội dung thành công.", "success");
    }
  }

  function showToast(message, variant = "success") {
    setToast({ message, variant });
    setTimeout(() => setToast(null), 4000);
  }

  function handleQuizGenerated(aiQuestions, mode) {
    // Convert API shape { prompt, choices, answer, explanation } → internal form shape
    const toQuestionFormFromAi = (q) => {
      const choiceIndex = q.choices.indexOf(q.answer);
      return {
        prompt: q.prompt,
        choicesText: q.choices.join("\n"),
        answerIndex: choiceIndex >= 0 ? choiceIndex : 0,
        explanation: q.explanation,
      };
    };
    const incoming = aiQuestions.map(toQuestionFormFromAi);
    if (mode === "append") {
      setQuestions((current) => [...current, ...incoming]);
    } else {
      setQuestions(incoming);
    }
    showToast(`✅ Đã tạo ${incoming.length} câu hỏi thành công.`, "success");
  }

  async function submitReading(event) {
    event.preventDefault();
    const currentDomHtml = bodyEditorRef.current?.innerHTML || "";
    const currentEditorHtml = currentDomHtml;
    const otherBodyHtml = activeLangTab === "en" ? translatedEditorBody : editorBody;
    const payload = buildPayload(form, questions, currentEditorHtml, activeLangTab, otherBodyHtml);

    try {
      if (isEditing) {
        const response = await updateReadingMutation.mutateAsync({ id: reading._id, data: payload });
        const updated = response?.data?.data?.reading || null;
        if (updated) {
          setForm(toForm(updated));
          setQuestions(updated.questions?.length ? updated.questions.map(toQuestionForm) : questions);
          const nextHtml = getEditorBodyFromReading(updated);
          const nextViHtml = getTranslatedBodyFromReading(updated);
          setEditorBody(nextHtml);
          setTranslatedEditorBody(nextViHtml);
          if (bodyEditorRef.current) {
            bodyEditorRef.current.innerHTML = activeLangTab === "en" ? nextHtml : nextViHtml;
          }
          onSaved?.(updated);
        }
        showToast("Lưu bài viết thành công (đã cập nhật 2 phiên bản EN & VI).", "success");
      } else {
        const response = await createReadingMutation.mutateAsync(payload);
        const created = response?.data?.data?.reading || null;
        onSaved?.(created);
        showToast("Tạo bài viết mới thành công.", "success");
        onClose?.();
      }
    } catch (err) {
      const msg = err?.response?.data?.message || "Không lưu được bài viết. Vui lòng kiểm tra lại.";
      showToast(msg, "error");
    }
  }

  const activeError =
    createReadingMutation?.error?.response?.data?.message ||
    updateReadingMutation?.error?.response?.data?.message ||
    cleanFormatMutation?.error?.response?.data?.message ||
    translateMutation?.error?.response?.data?.message ||
    "";
  const validationMessages = extractValidationMessages(createReadingMutation?.error).concat(
    extractValidationMessages(updateReadingMutation?.error)
  );
  const isPending = Boolean(createReadingMutation?.isPending || updateReadingMutation?.isPending);

  return (
    <>
      {toast && <Toast message={toast.message} onClose={() => setToast(null)} variant={toast.variant} />}
      <Dialog
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            if (diffModalOpen || translationModalOpen) return;
            onClose?.();
          }
        }}
        open={open}
      >
        <DialogContent
          className="bottom-2 left-2 right-2 top-2 max-h-none w-auto max-w-none translate-x-0 translate-y-0 gap-0 overflow-y-auto overflow-x-hidden rounded-lg p-0 sm:bottom-4 sm:left-4 sm:right-4 sm:top-4"
          onEscapeKeyDown={(event) => {
            if (diffModalOpen || translationModalOpen) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            event.preventDefault();
          }}
          showCloseButton={false}
        >
        <DialogHeader className="sticky top-0 z-20 flex-row items-start justify-between gap-4 space-y-0 border-b border-[#e5e3df] bg-canvas px-5 py-4 dark:border-[#2e2b27]">
          <div className="space-y-1.5">
            <DialogTitle>{isEditing ? "Chỉnh sửa bài viết" : "Viết bài mới"}</DialogTitle>
            <DialogDescription>Soạn nội dung blog, thiết lập thông tin xuất bản và tạo câu hỏi đọc hiểu trong cùng một nơi.</DialogDescription>
          </div>
          <Button
            aria-label="Đóng"
            className="shrink-0"
            onClick={() => onClose?.()}
            size="icon"
            title="Đóng"
            type="button"
            variant="outline"
          >
            <X size={18} />
          </Button>
        </DialogHeader>

        <form className="mx-auto w-full max-w-[1320px] space-y-6 p-4 sm:p-5" onSubmit={submitReading}>
          {activeError ? <Alert variant="error">{activeError}</Alert> : null}
          {validationMessages.length ? (
            <Alert variant="warning">
              <div className="space-y-1">
                <p className="font-semibold">Chi tiết validation</p>
                <ul className="list-disc space-y-1 pl-5">
                  {validationMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            </Alert>
          ) : null}

          <section className="overflow-hidden rounded-lg border border-[#c8c4be] bg-[#fbfaf6] shadow-[0_18px_60px_rgba(20,20,19,0.06)] dark:bg-[#1a1917]">
            <div className="border-b border-[#e5e3df] bg-canvas px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-[0.12em] text-ink-muted">Studio biên tập</h3>
                    <p className="mt-1 text-sm font-medium text-ink-muted">Quản lý 2 phiên bản bài viết: Bản gốc tiếng Anh và Bản dịch tiếng Việt.</p>
                  </div>

                  {/* Language Version Switcher */}
                  <div className="flex items-center rounded-lg border border-[#c8c4be] bg-cream-soft p-1 dark:border-[#38342f] dark:bg-[#181715]">
                    <button
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition",
                        activeLangTab === "en"
                          ? "bg-coal text-white shadow-xs dark:bg-coral dark:text-white"
                          : "text-ink-muted hover:text-coal dark:hover:text-[#faf9f5]",
                      )}
                      onClick={() => switchLangTab("en")}
                      type="button"
                    >
                      <span>🇺🇸 Bản gốc (EN)</span>
                    </button>
                    <button
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition",
                        activeLangTab === "vi"
                          ? "bg-coral text-white shadow-xs"
                          : "text-ink-muted hover:text-coal dark:hover:text-[#faf9f5]",
                      )}
                      onClick={() => switchLangTab("vi")}
                      type="button"
                    >
                      <span>🇻🇳 Bản dịch (VI)</span>
                      {form.translatedTitle || form.translatedBodyHtml ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="Đã có bản dịch" />
                      ) : (
                        <span className="rounded bg-white/70 px-1 text-[10px] font-normal text-ink-muted dark:bg-[#252320]">Chưa có</span>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs font-black text-ink-muted">
                  <span className="rounded-full bg-cream px-3 py-1">{readingStats.wordCount} từ</span>
                  <span className="rounded-full bg-cream px-3 py-1">{readingStats.paragraphs.length} đoạn</span>
                  <span className="rounded-full bg-cream px-3 py-1">{readingStats.minutes} phút đọc</span>
                </div>
              </div>
            </div>

            <div className="grid min-w-0 gap-0 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-4 p-4 sm:p-5">
                <div className="rounded-lg border border-[#e5e3df] bg-canvas p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-xs font-black uppercase tracking-[0.12em] text-ink-muted">
                      Thông tin xuất bản · {activeLangTab === "en" ? "🇺🇸 Bản gốc (EN)" : "🇻🇳 Bản dịch (VI)"}
                    </p>
                    <span className="rounded-full bg-cream-soft px-3 py-1 text-xs font-bold text-ink-muted">Cài đặt bài viết</span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {activeLangTab === "en" ? (
                      <Input onChange={(event) => updateField("title", event.target.value)} placeholder="Tiêu đề tiếng Anh (Bản gốc)" required value={form.title} />
                    ) : (
                      <Input onChange={(event) => updateField("translatedTitle", event.target.value)} placeholder="Tiêu đề tiếng Việt (Bản dịch)" value={form.translatedTitle || ""} />
                    )}
                    <Input onChange={(event) => updateField("slug", event.target.value)} placeholder="duong-dan-bai-viet" value={form.slug} />
                    <Input onChange={(event) => updateField("level", event.target.value)} placeholder="IELTS / TOEIC A2" value={form.level} />
                    <div className="flex h-10 items-center rounded-lg border border-[#c8c4be] bg-cream-soft px-3.5 text-sm font-semibold text-ink-muted">
                      {readingStats.minutes} phút đọc, tự tính theo số từ
                    </div>
                    <Input onChange={(event) => updateField("author", event.target.value)} placeholder="Tên tác giả" value={form.author} />
                    <Input onChange={(event) => updateField("authorRole", event.target.value)} placeholder="Vai trò tác giả" value={form.authorRole} />
                    <Input onChange={(event) => updateField("publishedAt", event.target.value)} type="date" value={form.publishedAt} />
                    <label className="flex items-center gap-2 rounded-lg border border-[#c8c4be] px-3 text-sm font-semibold">
                      <input checked={form.isPublished} onChange={(event) => updateField("isPublished", event.target.checked)} type="checkbox" />
                      Xuất bản bài viết
                    </label>
                  </div>
                </div>

                <div className="rounded-lg border border-[#e5e3df] bg-canvas p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-xs font-black uppercase tracking-[0.12em] text-ink-muted">
                      Mô tả ngắn · {activeLangTab === "en" ? "🇺🇸 Bản gốc (EN)" : "🇻🇳 Bản dịch (VI)"}
                    </p>
                    {activeLangTab === "en" ? (
                      <Button onClick={generateSummary} size="sm" type="button" variant="outline">
                        Tạo từ đoạn đầu
                      </Button>
                    ) : null}
                  </div>
                  {activeLangTab === "en" ? (
                    <Textarea className="min-h-24 text-base leading-7" onChange={(event) => updateField("summary", event.target.value)} placeholder="Tóm tắt nội dung hiển thị trên danh sách bài viết (tiếng Anh)" required value={form.summary} />
                  ) : (
                    <Textarea className="min-h-24 text-base leading-7" onChange={(event) => updateField("translatedSummary", event.target.value)} placeholder="Tóm tắt nội dung bản tiếng Việt (tùy chọn)" value={form.translatedSummary || ""} />
                  )}
                </div>

                <div className="rounded-lg border border-[#e5e3df] bg-canvas p-4 shadow-sm">
                  <p className="mb-3 text-xs font-black uppercase tracking-[0.12em] text-ink-muted">Hình ảnh</p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <Input onChange={(event) => updateField("imageUrl", event.target.value)} placeholder="URL ảnh đại diện" required value={form.imageUrl} />
                    <Input onChange={(event) => updateField("imageCredit", event.target.value)} placeholder="Nguồn ảnh đại diện" value={form.imageCredit} />
                    <Input onChange={(event) => updateField("secondaryImageUrl", event.target.value)} placeholder="URL ảnh phụ" value={form.secondaryImageUrl} />
                    <Input onChange={(event) => updateField("secondaryImageCredit", event.target.value)} placeholder="Nguồn ảnh phụ" value={form.secondaryImageCredit} />
                  </div>
                  <Textarea className="mt-3" onChange={(event) => updateField("imageCaption", event.target.value)} placeholder="Chú thích ảnh đại diện" value={form.imageCaption} />
                  <Textarea className="mt-3" onChange={(event) => updateField("secondaryImageCaption", event.target.value)} placeholder="Chú thích ảnh phụ" value={form.secondaryImageCaption} />
                </div>

                <div className="flex h-[620px] min-w-0 flex-col overflow-hidden rounded-lg border border-[#ded8ce] bg-[#fffdf8] shadow-[0_18px_60px_rgba(20,20,19,0.08)] dark:border-[#2e2b27] dark:bg-[#1f1e1b] sm:h-[680px] xl:h-[calc(100vh-14rem)] xl:min-h-[560px]">
                  <div className="z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#eee8df] bg-[#fffdf8]/95 px-4 py-3 backdrop-blur dark:border-[#2e2b27] dark:bg-[#1f1e1b]/95">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#c8c4be] text-lg font-light text-ink-muted">+</span>
                      <span className="truncate text-xs font-black uppercase tracking-[0.14em] text-ink-muted">
                        {activeLangTab === "en" ? "Nội dung bài viết (Bản gốc EN)" : "Nội dung bài viết (Bản dịch VI)"}
                      </span>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-[10px] font-bold uppercase",
                          activeLangTab === "en"
                            ? "bg-cream text-coal dark:bg-[#252320] dark:text-[#faf9f5]"
                            : "bg-coral text-white",
                        )}
                      >
                        {activeLangTab === "en" ? "EN" : "VI"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={formatSelectionAsNormalText} size="sm" type="button" variant="ghost">
                        <RemoveFormatting size={15} /> Normal
                      </Button>
                      <select
                        aria-label="AI Provider"
                        className="h-8 rounded-md border border-[#c8c4be] bg-canvas px-2 text-xs font-bold text-coal outline-none transition hover:bg-cream-soft focus:border-coral dark:border-[#2e2b27] dark:bg-[#1a1917] dark:text-[#faf9f5]"
                        onChange={(e) => setAiProvider(e.target.value)}
                        value={aiProvider}
                      >
                        <option value="openai">GPT</option>
                        <option value="deepseek">DeepSeek</option>
                      </select>
                      <Button
                        disabled={cleanFormatMutation.isPending || !(editorBody || "").trim()}
                        isLoading={cleanFormatMutation.isPending}
                        onClick={handleAiCleanFormat}
                        size="sm"
                        title="Làm sạch HTML rác và chuẩn hóa format bằng AI"
                        type="button"
                        variant="outline"
                      >
                        {!cleanFormatMutation.isPending && <Sparkles size={15} />}
                        AI Format
                      </Button>
                      <Button
                        disabled={translateMutation.isPending || !(editorBody || "").trim()}
                        isLoading={translateMutation.isPending}
                        onClick={handleAiTranslate}
                        size="sm"
                        title="Dịch bài viết sang tiếng Việt bằng AI"
                        type="button"
                        variant="outline"
                      >
                        {!translateMutation.isPending && <Languages size={15} />}
                        Dịch AI
                      </Button>
                      <select
                        aria-label="Cỡ chữ"
                        className="h-9 rounded-lg border border-transparent bg-transparent px-2 text-sm font-bold text-coal outline-none transition hover:bg-cream-soft focus:border-[#c8c4be] focus:bg-white dark:focus:bg-[#252320]"
                        defaultValue=""
                        onChange={(event) => {
                          applyFontSizeToSelection(event.target.value);
                          event.target.value = "";
                        }}
                      >
                        <option value="">Cỡ chữ</option>
                        {editorFontSizes.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <Button onClick={() => appendParagraphTemplate("New paragraph...")} size="sm" type="button" variant="ghost">
                        <ListPlus size={15} /> Đoạn văn
                      </Button>
                      <Button onClick={() => appendParagraphTemplate("Subheading")} size="sm" type="button" variant="ghost">
                        <Heading2 size={15} /> Tiêu đề phụ
                      </Button>
                      <Button onClick={() => appendParagraphTemplate("“Pull quote or important idea.”")} size="sm" type="button" variant="ghost">
                        <Quote size={15} /> Trích dẫn
                      </Button>
                      <Button onClick={() => appendParagraphTemplate("![Image caption](https://example.com/image.jpg)")} size="sm" type="button" variant="ghost">
                        <ImagePlus size={15} /> Ghi chú ảnh
                      </Button>
                    </div>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    <div className="mx-auto min-w-0 max-w-[720px] px-5 py-8 sm:px-8">
                      <div className="mb-8 border-b border-[#eee8df] pb-6 dark:border-[#2e2b27]">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8b8176] dark:text-[#a09d96]">{form.level || "Reading"}</p>
                        <h2 className="mt-3 font-serif text-4xl font-medium leading-[1.08] tracking-[-0.03em] text-[#242424] dark:text-[#faf9f5] sm:text-5xl">
                          {activeLangTab === "en" ? (form.title || "Tiêu đề bài viết (EN)") : (form.translatedTitle || "Tiêu đề bài viết (VI)")}
                        </h2>
                        <p className="mt-4 text-xl leading-8 text-[#6b6b6b] dark:text-[#a09d96]">
                          {activeLangTab === "en"
                            ? (form.summary || "Viết mô tả ngắn ở phía trên, sau đó bắt đầu soạn nội dung bên dưới.")
                            : (form.translatedSummary || "Viết mô tả ngắn tiếng Việt ở phía trên, hoặc bấm [Dịch AI] để tự sinh.")}
                        </p>
                      </div>

                      {activeLangTab === "vi" && !translatedEditorBody.trim() && (
                        <div className="mb-6 rounded-lg border border-dashed border-coral/40 bg-coral/5 p-5 text-center">
                          <p className="text-sm font-bold text-coral">Chưa có nội dung bản dịch tiếng Việt</p>
                          <p className="mt-1 text-xs text-ink-muted">
                            Bạn có thể tự gõ nội dung tiếng Việt bên dưới hoặc bấm nút bên dưới để dịch tự động từ bản gốc tiếng Anh.
                          </p>
                          <Button
                            className="mt-3"
                            disabled={translateMutation.isPending || !(editorBody || "").trim()}
                            isLoading={translateMutation.isPending}
                            onClick={handleAiTranslate}
                            size="sm"
                            type="button"
                          >
                            {!translateMutation.isPending && <Languages size={15} />}
                            Dịch từ bản gốc tiếng Anh bằng AI
                          </Button>
                        </div>
                      )}

                      <div
                        aria-label="Article body editor"
                        className="medium-editor-body min-h-[420px] whitespace-pre-wrap pb-24 font-serif text-[21px] leading-[1.72] text-[#242424] outline-none empty:before:pointer-events-none empty:before:text-[#a8a29a] empty:before:content-[attr(data-placeholder)] dark:text-[#faf9f5] dark:empty:before:text-[#6c6a64]"
                        contentEditable
                        data-placeholder={activeLangTab === "en" ? "Bắt đầu viết nội dung (tiếng Anh)..." : "Bắt đầu viết nội dung bản dịch (tiếng Việt)..."}
                        onInput={(event) => {
                          const nextHtml = event.currentTarget.innerHTML || "";
                          const nextText = event.currentTarget.textContent || "";
                          if (activeLangTab === "en") {
                            setEditorBody(nextHtml);
                            updateField("paragraphsText", nextText);
                          } else {
                            setTranslatedEditorBody(nextHtml);
                            updateField("translatedParagraphsText", nextText);
                          }
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          const selection = window.getSelection();
                          if (!selection.rangeCount) return;
                          const range = selection.getRangeAt(0);
                          range.deleteContents();
                          const breakNode = document.createTextNode("\n\n");
                          range.insertNode(breakNode);
                          range.setStartAfter(breakNode);
                          range.collapse(true);
                          selection.removeAllRanges();
                          selection.addRange(range);
                          const editor = event.currentTarget;
                          const nextHtml = editor.innerHTML || "";
                          const nextText = editor.textContent || "";
                          if (activeLangTab === "en") {
                            setEditorBody(nextHtml);
                            updateField("paragraphsText", nextText);
                          } else {
                            setTranslatedEditorBody(nextHtml);
                            updateField("translatedParagraphsText", nextText);
                          }
                        }}
                        ref={setupBodyEditorRef}
                        role="textbox"
                        suppressContentEditableWarning
                      />
                    </div>
                  </div>
                </div>
              </div>

              <aside className="hidden border-t border-[#e5e3df] bg-canvas p-4 xl:block xl:border-l xl:border-t-0">
                <div className="sticky top-4 space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black uppercase tracking-[0.12em] text-ink-muted">Xem trước bài viết</p>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                          activeLangTab === "en" ? "bg-cream text-coal dark:bg-[#252320] dark:text-[#faf9f5]" : "bg-coral text-white"
                        )}
                      >
                        {activeLangTab === "en" ? "Bản EN" : "Bản VI"}
                      </span>
                    </div>
                    <h4 className="mt-2 line-clamp-3 text-2xl font-black leading-tight">
                      {activeLangTab === "en" ? (form.title || "Bài viết chưa có tiêu đề") : (form.translatedTitle || "Chưa có tiêu đề tiếng Việt")}
                    </h4>
                    <p className="mt-2 line-clamp-4 text-sm leading-6 text-ink-muted">
                      {activeLangTab === "en" ? (form.summary || "Mô tả ngắn sẽ hiển thị tại đây.") : (form.translatedSummary || "Mô tả tiếng Việt sẽ hiển thị tại đây.")}
                    </p>
                  </div>
                  {form.imageUrl ? (
                    <figure className="overflow-hidden rounded-lg border border-[#e5e3df]">
                      <img alt="" className="aspect-[16/10] w-full object-cover" src={form.imageUrl} />
                      <figcaption className="bg-cream-soft px-3 py-2 text-xs font-semibold text-ink-muted">{form.imageCaption || form.imageCredit}</figcaption>
                    </figure>
                  ) : (
                    <div className="flex aspect-[16/10] items-center justify-center rounded-lg border border-dashed border-[#c8c4be] bg-cream-soft text-sm font-bold text-ink-muted">
                      Xem trước ảnh đại diện
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-cream-soft p-3">
                      <p className="text-lg font-black">{readingStats.wordCount}</p>
                      <p className="text-[11px] font-bold uppercase text-ink-muted">Từ</p>
                    </div>
                    <div className="rounded-lg bg-cream-soft p-3">
                      <p className="text-lg font-black">{readingStats.paragraphs.length}</p>
                      <p className="text-[11px] font-bold uppercase text-ink-muted">Đoạn</p>
                    </div>
                    <div className="rounded-lg bg-cream-soft p-3">
                      <p className="text-lg font-black">{readingStats.minutes}</p>
                      <p className="text-[11px] font-bold uppercase text-ink-muted">Phút</p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </section>

          <section className="rounded-lg border border-[#c8c4be] bg-canvas p-4 shadow-[0_12px_36px_rgba(20,20,19,0.05)] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e3df] pb-4">
              <div>
                <h3 className="text-sm font-black uppercase tracking-[0.12em] text-ink-muted">Câu hỏi đọc hiểu</h3>
                <p className="mt-1 text-sm font-medium text-ink-muted">Tạo câu hỏi đọc hiểu riêng, mỗi đáp án một dòng và chọn đáp án đúng bằng số thứ tự.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ReadingQuizGeneratorDialog
                  contentText={form.paragraphsText || (bodyEditorRef.current?.textContent ?? "")}
                  defaultLevel={form.level}
                  defaultProvider={aiProvider}
                  onGenerated={handleQuizGenerated}
                />
                <Button onClick={() => setQuestions((current) => [...current, emptyQuestion])} size="sm" type="button" variant="outline">
                  <Plus size={15} /> Thêm câu hỏi
                </Button>
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              {!questions.length ? (
                <div className="rounded-lg border border-dashed border-[#c8c4be] bg-[#fbfaf6] px-4 py-8 text-center dark:bg-[#1a1917]">
                  <p className="text-sm font-bold text-coal">Chưa có câu hỏi nào</p>
                  <p className="mt-1 text-sm font-medium text-ink-muted">Blog sẽ mặc định không hiển thị phần câu hỏi đọc hiểu.</p>
                </div>
              ) : null}
              {questions.map((question, index) => {
                const choiceCount = question.choicesText.split("\n").filter((choice) => choice.trim()).length || 1;
                return (
                  <div className="rounded-lg border border-[#e5e3df] bg-[#fbfaf6] p-4 shadow-sm dark:bg-[#1a1917]" key={index}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-coal px-2 text-xs font-black text-white dark:bg-[#faf9f5] dark:text-[#181715]">
                          {index + 1}
                        </span>
                        <p className="text-sm font-black">Câu hỏi {index + 1}</p>
                      </div>
                      <Button
                        onClick={() => setQuestions((current) => current.filter((_, questionIndex) => questionIndex !== index))}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <Trash2 size={14} /> Xoá
                      </Button>
                    </div>
                    <Textarea className="mt-4 min-h-20 bg-canvas text-base font-semibold leading-7" onChange={(event) => updateQuestion(index, "prompt", event.target.value)} placeholder="Nội dung câu hỏi" value={question.prompt} />
                    <Textarea
                      className="mt-3 min-h-32 bg-canvas font-mono text-sm leading-6"
                      onChange={(event) => updateQuestion(index, "choicesText", event.target.value)}
                      placeholder="Mỗi dòng là một đáp án"
                      value={question.choicesText}
                    />
                    <div className="mt-3 grid gap-3 md:grid-cols-[180px_1fr]">
                      <Input
                        max={Math.max(1, choiceCount)}
                        min="1"
                        onChange={(event) => updateQuestion(index, "answerIndex", Number(event.target.value) - 1)}
                        type="number"
                        value={Number(question.answerIndex) + 1}
                      />
                      <Input onChange={(event) => updateQuestion(index, "explanation", event.target.value)} placeholder="Giải thích đáp án (không bắt buộc)" value={question.explanation} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex justify-end gap-2">
            <Button onClick={onClose} type="button" variant="outline">
              Huỷ
            </Button>
            <Button disabled={isPending} type="submit">
              {isPending ? <Spinner size="sm" /> : isEditing ? <Edit3 size={16} /> : <FilePlus2 size={16} />}
              {isPending ? "Đang lưu..." : isEditing ? "Lưu bài viết" : "Xuất bản bài viết"}
            </Button>
          </div>
        </form>

        {/* AI Clean Format — Preview Diff Modal (rendered inside DialogContent to stay within Radix portal & focus trap) */}
        <ReadingPreviewDiffModal
          isOpen={diffModalOpen}
          onApply={handleDiffApply}
          onClose={() => {
            setDiffModalOpen(false);
            cleanFormatMutation.reset();
          }}
          originalHtml={bodyEditorRef.current?.innerHTML || editorBody}
          result={aiCleanResult}
        />

        {/* AI Translation — Preview & Apply Modal */}
        <ReadingTranslationModal
          isOpen={translationModalOpen}
          onApply={handleTranslationApply}
          onClose={() => {
            setTranslationModalOpen(false);
            translateMutation.reset();
          }}
          originalHtml={bodyEditorRef.current?.innerHTML || editorBody}
          result={aiTranslateResult}
        />
      </DialogContent>
    </Dialog>
    </>
  );
}

