export function formatReadingDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export function normalizeReading(reading) {
  if (!reading) return null;
  return {
    ...reading,
    displayDate: reading.displayDate || formatReadingDate(reading.publishedAt || reading.createdAt),
    durationLabel: reading.durationLabel || "5 phút",
    level: reading.level || "TOEIC A2",
    imageCredit: reading.imageCredit || "LangPro Library",
    secondaryImageCredit: reading.secondaryImageCredit || "LangPro Library",
    paragraphs: reading.paragraphs || [],
    bodyHtml: reading.bodyHtml || "",
    translatedTitle: reading.translatedTitle || "",
    translatedSummary: reading.translatedSummary || "",
    translatedBodyHtml: reading.translatedBodyHtml || "",
    translatedParagraphs: reading.translatedParagraphs || [],
    questions: reading.questions || [],
  };
}

