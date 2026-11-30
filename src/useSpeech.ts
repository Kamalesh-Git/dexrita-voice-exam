import { useCallback, useEffect, useRef, useState } from "react";

// Minimal typings for the Web Speech API (not in lib.dom.d.ts by default).
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | SpeechRecognitionCtor
    | null;
}

export const speechRecognitionSupported = (): boolean =>
  getRecognitionCtor() !== null;

export interface UseSpeechResult {
  supported: boolean;
  speaking: boolean;
  voices: SpeechSynthesisVoice[];
  cancelSpeech: () => void;
  /**
   * Speak the given text. Resolves when speech ends (or is cancelled).
   * Falls back to a default English voice if no voice matches the language.
   */
  speak: (text: string, lang: string) => Promise<void>;
}

export function useSpeech(): UseSpeechResult {
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const speakingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const loadVoices = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length) setVoices(v);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const cancelSpeech = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    speakingRef.current = false;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  // Returns the current list of voices, waiting for the async
  // onvoiceschanged event if the browser hasn't populated them yet.
  const getVoicesReady = useCallback((): Promise<SpeechSynthesisVoice[]> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !window.speechSynthesis) {
        resolve([]);
        return;
      }
      const existing = window.speechSynthesis.getVoices();
      if (existing.length) {
        resolve(existing);
        return;
      }
      // Voices not loaded yet; wait for the event (with a safety timeout).
      let done = false;
      const finish = (v: SpeechSynthesisVoice[]) => {
        if (done) return;
        done = true;
        window.speechSynthesis.onvoiceschanged = null;
        resolve(v);
      };
      window.speechSynthesis.onvoiceschanged = () => {
        finish(window.speechSynthesis.getVoices());
      };
      window.setTimeout(() => finish(window.speechSynthesis.getVoices()), 1000);
    });
  }, []);

  const speak = useCallback(
    (text: string, lang: string): Promise<void> => {
      return new Promise<void>(async (resolve) => {
        if (typeof window === "undefined" || !window.speechSynthesis) {
          resolve();
          return;
        }
        // Cancel anything queued first so onend of the old utterance fires.
        window.speechSynthesis.cancel();

        // Ensure voices are loaded before picking one (async on some browsers).
        const available = await getVoicesReady();
        if (available.length) setVoices(available);

        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;

        // Pick a voice matching the language code (e.g. Tamil 'ta'),
        // falling back to an English voice so the question is still read aloud.
        const langPrefix = lang.slice(0, 2).toLowerCase();
        const match =
          available.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
          available.find((v) => v.lang.toLowerCase().includes(langPrefix)) ||
          available.find((v) => v.lang.toLowerCase().startsWith("en")) ||
          available.find((v) => v.default) ||
          available[0];
        if (match) utter.voice = match;

        utter.rate = 0.95;
        utter.pitch = 1;

        utter.onend = () => {
          if (speakingRef.current) {
            speakingRef.current = false;
            setSpeaking(false);
          }
          resolve();
        };
        utter.onerror = () => {
          if (speakingRef.current) {
            speakingRef.current = false;
            setSpeaking(false);
          }
          resolve();
        };

        speakingRef.current = true;
        setSpeaking(true);
        window.speechSynthesis.speak(utter);
      });
    },
    [getVoicesReady],
  );

  return { supported: speechRecognitionSupported(), speaking, voices, cancelSpeech, speak };
}

/**
 * Creates a fresh SpeechRecognition instance configured for the given language.
 * Returns null when unsupported.
 */
export function createRecognition(
  lang: string,
  handlers: {
    onResult: (finalTranscript: string, interimTranscript: string) => void;
    onEnd?: () => void;
    onStart?: () => void;
    onError?: (err: any) => void;
  },
): SpeechRecognitionLike | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onstart = () => handlers.onStart?.();

  rec.onresult = (event: any) => {
    let interim = "";
    let final = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const transcript = res[0]?.transcript ?? "";
      if (res.isFinal) final += transcript;
      else interim += transcript;
    }
    handlers.onResult(final, interim);
  };

  rec.onerror = (err: any) => handlers.onError?.(err);
  rec.onend = () => handlers.onEnd?.();

  return rec;
}

export type { SpeechRecognitionLike };
