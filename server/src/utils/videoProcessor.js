import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const execFileAsync = promisify(execFile);

export async function probeVideoDuration(filePath) {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    const duration = parseFloat(stdout.trim());
    return Number.isFinite(duration) ? Math.round(duration) : 0;
  } catch (error) {
    console.warn("[VideoProcessor] Could not probe video duration with ffprobe:", error.message);
    return 0;
  }
}

export async function extractThumbnail(filePath, targetTime = 1) {
  const tempDir = os.tmpdir();
  const outputPath = path.join(tempDir, `thumb-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`);

  try {
    // Try seeking to targetTime, fallback to 0.1s if video is very short
    await execFileAsync("ffmpeg", [
      "-ss",
      String(targetTime),
      "-i",
      filePath,
      "-vframes",
      "1",
      "-q:v",
      "2",
      "-y",
      outputPath,
    ]);

    const buffer = await fs.readFile(outputPath);
    await fs.unlink(outputPath).catch(() => undefined);
    return buffer;
  } catch (error) {
    // Fallback: seek to beginning
    try {
      await execFileAsync("ffmpeg", [
        "-ss",
        "0.1",
        "-i",
        filePath,
        "-vframes",
        "1",
        "-q:v",
        "2",
        "-y",
        outputPath,
      ]);
      const buffer = await fs.readFile(outputPath);
      await fs.unlink(outputPath).catch(() => undefined);
      return buffer;
    } catch (fallbackError) {
      console.warn("[VideoProcessor] Could not extract thumbnail with ffmpeg:", fallbackError.message);
      await fs.unlink(outputPath).catch(() => undefined);
      return null;
    }
  }
}
