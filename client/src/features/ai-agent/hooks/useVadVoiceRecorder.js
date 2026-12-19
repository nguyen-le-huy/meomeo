import { useCallback, useEffect, useRef, useState } from "react";

function getSupportedMimeType() {
  if (typeof window === "undefined" || !window.MediaRecorder) return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export function useVadVoiceRecorder({ autoVad = true, silenceMs = 1750, maxDurationSec = 60, onRecorded } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [hasDetectedSpeech, setHasDetectedSpeech] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bars, setBars] = useState(() => Array(16).fill(0.08));
  const [error, setError] = useState("");

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const timerRef = useRef(null);
  const chunksRef = useRef([]);
  const cancelRef = useRef(false);
  const autoVadRef = useRef(autoVad);
  const onRecordedRef = useRef(onRecorded);

  const startedAtRef = useRef(0);
  const speechActiveFramesRef = useRef(0);
  const hasSpokenRef = useRef(false);
  const lastVoiceAtRef = useRef(0);

  useEffect(() => {
    autoVadRef.current = autoVad;
  }, [autoVad]);

  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  const cleanupAudioResources = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setBars(Array(16).fill(0.08));
  }, []);

  const stopRecording = useCallback(({ cancel = false } = {}) => {
    cancelRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      return;
    }
    cleanupAudioResources();
    setIsRecording(false);
    setHasDetectedSpeech(false);
  }, [cleanupAudioResources]);

  const startRecording = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("Trình duyệt không hỗ trợ thu âm trực tiếp.");
      return false;
    }

    try {
      setError("");
      chunksRef.current = [];
      cancelRef.current = false;
      speechActiveFramesRef.current = 0;
      hasSpokenRef.current = false;
      setHasDetectedSpeech(false);
      setElapsedSec(0);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType = getSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data?.size) chunksRef.current.push(e.data);
      };

      recorder.onerror = () => {
        setError("Lỗi thu âm. Vui lòng thử lại.");
        cleanupAudioResources();
        setIsRecording(false);
      };

      recorder.onstop = () => {
        const wasCanceled = cancelRef.current;
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const recordedChunks = chunksRef.current;
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupAudioResources();
        setIsRecording(false);
        setHasDetectedSpeech(false);

        if (wasCanceled || !recordedChunks.length) return;

        const blob = new Blob(recordedChunks, { type: recorder.mimeType || "audio/webm" });
        const localAudioUrl = URL.createObjectURL(blob);
        onRecordedRef.current?.({ blob, localAudioUrl, durationSec });
      };

      // Setup Web Audio Analyser for VAD + Live Waveform
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      const timeData = new Uint8Array(analyser.fftSize);
      const freqData = new Uint8Array(analyser.frequencyBinCount);

      startedAtRef.current = Date.now();
      lastVoiceAtRef.current = Date.now();
      recorder.start();
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= maxDurationSec) {
          stopRecording({ cancel: false });
        }
      }, 400);

      const tick = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteTimeDomainData(timeData);
        analyser.getByteFrequencyData(freqData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const norm = (timeData[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / timeData.length);

        const nextBars = Array.from({ length: 16 }, (_, idx) => {
          const bin = Math.min(freqData.length - 1, idx * 3 + 2);
          return Math.max(0.08, Math.min(1, freqData[bin] / 210));
        });
        setBars(nextBars);

        const now = Date.now();
        if (rms > 0.026) {
          speechActiveFramesRef.current += 1;
          lastVoiceAtRef.current = now;
          if (speechActiveFramesRef.current >= 10 && !hasSpokenRef.current) {
            hasSpokenRef.current = true;
            setHasDetectedSpeech(true);
          }
        } else {
          speechActiveFramesRef.current = Math.max(0, speechActiveFramesRef.current - 1);
        }

        if (
          autoVadRef.current &&
          hasSpokenRef.current &&
          now - startedAtRef.current > 1600 &&
          now - lastVoiceAtRef.current > silenceMs
        ) {
          stopRecording({ cancel: false });
          return;
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
      return true;
    } catch (err) {
      cleanupAudioResources();
      setIsRecording(false);
      setError(
        err?.name === "NotAllowedError"
          ? "Vui lòng cấp quyền Microphone trên trình duyệt để vào phòng thi."
          : "Không mở được Microphone. Hãy kiểm tra thiết bị âm thanh.",
      );
      return false;
    }
  }, [cleanupAudioResources, maxDurationSec, silenceMs, stopRecording]);

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
      cleanupAudioResources();
    };
  }, [cleanupAudioResources]);

  return {
    isRecording,
    hasDetectedSpeech,
    elapsedSec,
    bars,
    error,
    startRecording,
    stopRecording,
  };
}
