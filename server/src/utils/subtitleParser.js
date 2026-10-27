/**
 * Utility to parse SRT and WebVTT subtitle files into normalized transcript segments:
 * [{ startTime: number, endTime: number, text: string }]
 */

function parseTimestamp(timeString) {
  if (!timeString) return 0;
  const cleaned = timeString.trim().replace(",", ".");
  const parts = cleaned.split(":");
  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  if (parts.length === 3) {
    hours = parseFloat(parts[0]) || 0;
    minutes = parseFloat(parts[1]) || 0;
    seconds = parseFloat(parts[2]) || 0;
  } else if (parts.length === 2) {
    minutes = parseFloat(parts[0]) || 0;
    seconds = parseFloat(parts[1]) || 0;
  } else {
    seconds = parseFloat(parts[0]) || 0;
  }

  return Math.round((hours * 3600 + minutes * 60 + seconds) * 1000) / 1000;
}

function cleanSubtitleText(rawText) {
  return rawText
    .replace(/<[^>]*>/g, "") // strip HTML tags
    .replace(/\{[^}]*\}/g, "") // strip SSA/ASS styling
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSubtitles(content) {
  if (!content || typeof content !== "string") return [];

  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const segments = [];

  // Match: 00:00:01.000 --> 00:00:04.000 or 00:00:01,000 --> 00:00:04,000
  const timeRegex = /((?:\d{1,2}:)?\d{1,2}:\d{2}[,.]\d{2,3})\s*-->\s*((?:\d{1,2}:)?\d{1,2}:\d{2}[,.]\d{2,3})/;

  let currentStart = null;
  let currentEnd = null;
  let textLines = [];

  function commitSegment() {
    if (currentStart !== null && currentEnd !== null) {
      const text = cleanSubtitleText(textLines.join(" "));
      if (text && currentEnd > currentStart) {
        segments.push({
          startTime: currentStart,
          endTime: currentEnd,
          text,
        });
      }
    }
    currentStart = null;
    currentEnd = null;
    textLines = [];
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Skip WEBVTT header, NOTE comments, or numeric index lines
    if (!line) {
      commitSegment();
      continue;
    }
    if (/^WEBVTT/i.test(line) || /^NOTE\b/i.test(line)) {
      continue;
    }

    const timeMatch = line.match(timeRegex);
    if (timeMatch) {
      commitSegment();
      currentStart = parseTimestamp(timeMatch[1]);
      currentEnd = parseTimestamp(timeMatch[2]);
    } else if (currentStart !== null) {
      textLines.push(line);
    }
  }

  commitSegment();
  return segments;
}
