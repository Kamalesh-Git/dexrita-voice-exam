import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff, Volume2, Globe, CheckCircle2, X } from "lucide-react";
import {
  translations,
  sttLangMap,
  ttsLangMap,
  type Lang,
  type Translation,
} from "@/translations";
import {
  useSpeech,
  createRecognition,
  speechRecognitionSupported,
  type SpeechRecognitionLike,
} from "@/useSpeech";
import { detectCommand, stripCommand, type CommandKey } from "@/commands";

type Phase = "start" | "exam" | "submit" | "done";

const TOTAL_QUESTIONS = 3;

// Which command buttons exist during the exam (for flashing).
const FLASHABLE: CommandKey[] = [
  "repeat",
  "backspace",
  "clear",
  "prev",
  "next",
];

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [phase, setPhase] = useState<Phase>("start");
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>(["", "", ""]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [flash, setFlash] = useState<Record<string, boolean>>({});
  const [showModal, setShowModal] = useState(false);

  const t: Translation = translations[lang];

  const { speak, cancelSpeech, speaking } = useSpeech();
  const supported = speechRecognitionSupported();

  // Refs to keep handlers in sync without re-creating the recognition object.
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const currentAnswerRef = useRef("");
  const qIndexRef = useRef(0);
  const answersRef = useRef<string[]>(["", "", ""]);
  const langRef = useRef<Lang>("en");
  const phaseRef = useRef<Phase>("start");
  const listeningRef = useRef(false);
  const wantListeningRef = useRef(false);
  const afterSpeakRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    currentAnswerRef.current = currentAnswer;
  }, [currentAnswer]);
  useEffect(() => {
    qIndexRef.current = qIndex;
  }, [qIndex]);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    listeningRef.current = listening;
  }, [listening]);

  // ---- Flash helper -------------------------------------------------------
  const triggerFlash = useCallback((key: CommandKey | "yes" | "no") => {
    setFlash((f) => ({ ...f, [key]: true }));
    window.setTimeout(() => {
      setFlash((f) => ({ ...f, [key]: false }));
    }, 500);
  }, []);

  // ---- Command execution --------------------------------------------------
  const saveCurrentAnswer = useCallback(() => {
    const idx = qIndexRef.current;
    const text = currentAnswerRef.current.trim();
    setAnswers((prev) => {
      const next = [...prev];
      next[idx] = text;
      return next;
    });
    answersRef.current[qIndexRef.current] = text;
  }, []);

  const goPrev = useCallback(() => {
    if (qIndexRef.current <= 0) return;
    saveCurrentAnswer();
    const newIdx = qIndexRef.current - 1;
    setQIndex(newIdx);
    qIndexRef.current = newIdx;
    // CRITICAL: blank the text box for the new (previous) question.
    const saved = answersRef.current[newIdx] ?? "";
    setCurrentAnswer(saved);
    currentAnswerRef.current = saved;
    stopRecognition();
    readQuestion(newIdx);
  }, [saveCurrentAnswer]);

  const goNext = useCallback(() => {
    saveCurrentAnswer();
    if (qIndexRef.current >= TOTAL_QUESTIONS - 1) {
      // Last question -> submit modal.
      stopRecognition();
      setShowModal(true);
      // Speak the modal question shortly after.
      const tr = translations[langRef.current];
      speak(`${tr.submitQuestion}`, ttsLangMap[langRef.current]).then(() => {
        // Keep listening for yes/no while modal is open.
        startRecognition();
      });
      return;
    }
    const newIdx = qIndexRef.current + 1;
    setQIndex(newIdx);
    qIndexRef.current = newIdx;
    // Load the previously saved answer for this question (if any) so that
    // navigating back and forth preserves what the user already spoke.
    const saved = answersRef.current[newIdx] ?? "";
    setCurrentAnswer(saved);
    currentAnswerRef.current = saved;
    stopRecognition();
    readQuestion(newIdx);
  }, [saveCurrentAnswer, speak]);

  const doRepeat = useCallback(() => {
    stopRecognition();
    setCurrentAnswer((cur) => cur); // keep text
    readQuestion(qIndexRef.current);
  }, []);

  const doBackspace = useCallback(() => {
    setCurrentAnswer((prev) => {
      const parts = prev.trim().split(/\s+/).filter(Boolean);
      parts.pop();
      const next = parts.join(" ");
      currentAnswerRef.current = next;
      return next;
    });
  }, []);

  const doClear = useCallback(() => {
    setCurrentAnswer("");
    currentAnswerRef.current = "";
  }, []);

  const executeCommand = useCallback(
    (key: CommandKey): boolean => {
      triggerFlash(key);
      switch (key) {
        case "next":
          goNext();
          return true;
        case "prev":
          goPrev();
          return true;
        case "repeat":
          doRepeat();
          return true;
        case "clear":
          doClear();
          return true;
        case "backspace":
          doBackspace();
          return true;
        case "yes":
          if (phaseRef.current === "submit") {
            confirmSubmit();
            return true;
          }
          return false;
        case "no":
          if (phaseRef.current === "submit") {
            closeModal();
            return true;
          }
          return false;
        default:
          return false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [triggerFlash, goNext, goPrev, doRepeat, doClear, doBackspace],
  );

  // ---- Speech recognition -------------------------------------------------
  const handleResult = useCallback(
    (finalChunk: string, interim: string) => {
      // Combine final chunk with interim so commands mid-speech are caught.
      const fullRaw = `${finalChunk} ${interim}`.trim();
      if (!fullRaw) return;

      const cmd = detectCommand(fullRaw);
      if (cmd) {
        // Strip the command word from BOTH streams before applying.
        const cleanedFinal = stripCommand(finalChunk, cmd.matchedWord);
        const cleanedInterim = stripCommand(interim, cmd.matchedWord);

        // If there is leftover answer text in the final chunk, append it first.
        if (cleanedFinal) {
          setCurrentAnswer((prev) => {
            const merged = (prev + " " + cleanedFinal).replace(/\s+/g, " ").trim();
            currentAnswerRef.current = merged;
            return merged;
          });
        }
        // Execute the command.
        executeCommand(cmd.key);
        // Any remaining interim (non-command) is discarded so it never leaks
        // into the next question's answer.
        return;
      }

      // No command: append final transcript to the saved answer.
      if (finalChunk) {
        setCurrentAnswer((prev) => {
          const merged = (prev + " " + finalChunk).replace(/\s+/g, " ").trim();
          currentAnswerRef.current = merged;
          return merged;
        });
      }
      // Interim text is shown live but NOT persisted until finalized.
      interimRef.current = interim;
    },
    [executeCommand],
  );

  const interimRef = useRef("");

  const startRecognition = useCallback(() => {
    if (!supported) return;
    // Tear down any existing instance so handlers are fresh.
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }

    const rec = createRecognition(sttLangMap[langRef.current], {
      onResult: handleResult,
      onStart: () => {
        listeningRef.current = true;
        setListening(true);
      },
      onEnd: () => {
        listeningRef.current = false;
        setListening(false);
        // Auto-restart if we still want to be listening (recognition stops
        // periodically on its own).
        if (wantListeningRef.current && phaseRef.current !== "start" && phaseRef.current !== "done" && recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch {
            /* ignore */
          }
        }
      },
      onError: () => {
        // errors like "no-speech" are fine; onend will handle restart.
      },
    });
    if (!rec) return;
    recognitionRef.current = rec;
    wantListeningRef.current = true;
    try {
      rec.start();
    } catch {
      /* already started */
    }
  }, [supported, handleResult]);

  const stopRecognition = useCallback(() => {
    wantListeningRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        /* ignore */
      }
    }
    setListening(false);
  }, []);

  // ---- Question reading (TTS) --------------------------------------------
  const readQuestion = useCallback(
    (idx: number) => {
      const tr = translations[langRef.current];
      const label = tr.questionLabel(idx + 1, TOTAL_QUESTIONS);
      const question = tr.questions[idx];
      const text = `${label}. ${question}`;
      interimRef.current = "";
      speak(text, ttsLangMap[langRef.current]).then(() => {
        // Auto-start listening after TTS finishes (onend).
        if (phaseRef.current === "exam") {
          startRecognition();
        }
      });
    },
    [speak, startRecognition],
  );

  // ---- Submit flow --------------------------------------------------------
  const confirmSubmit = useCallback(() => {
    stopRecognition();
    cancelSpeech();
    saveCurrentAnswer();
    setShowModal(false);
    setPhase("done");
    phaseRef.current = "done";
    const tr = translations[langRef.current];
    speak(tr.submittedTitle, ttsLangMap[langRef.current]);
  }, [stopRecognition, cancelSpeech, saveCurrentAnswer, speak]);

  const closeModal = useCallback(() => {
    setShowModal(false);
    stopRecognition();
    // Return to exam mode on Q3 and re-read the question.
    phaseRef.current = "exam";
    setPhase("exam");
    readQuestion(qIndexRef.current);
  }, [stopRecognition, readQuestion]);

  // ---- Phase transitions --------------------------------------------------
  const startExam = useCallback(() => {
    setAnswers(["", "", ""]);
    answersRef.current = ["", "", ""];
    setQIndex(0);
    qIndexRef.current = 0;
    setCurrentAnswer("");
    currentAnswerRef.current = "";
    setShowModal(false);
    setPhase("exam");
    phaseRef.current = "exam";
    // Slight delay so state settles, then read Q1 (TTS onend auto-starts mic).
    window.setTimeout(() => readQuestion(0), 50);
  }, [readQuestion]);

  const startAgain = useCallback(() => {
    stopRecognition();
    cancelSpeech();
    setAnswers(["", "", ""]);
    answersRef.current = ["", "", ""];
    setQIndex(0);
    qIndexRef.current = 0;
    setCurrentAnswer("");
    currentAnswerRef.current = "";
    setShowModal(false);
    setPhase("start");
    phaseRef.current = "start";
  }, [stopRecognition, cancelSpeech]);

  // ---- Modal voice handling ----------------------------------------------
  // Keep modal phase flag in sync for the yes/no command path.
  useEffect(() => {
    if (showModal) {
      phaseRef.current = "submit";
    } else if (phaseRef.current === "submit") {
      phaseRef.current = "exam";
    }
  }, [showModal]);

  // ---- Cleanup on unmount -------------------------------------------------
  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          /* ignore */
        }
      }
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  // ---- Language change: re-speak current question if in exam --------------
  const onLangChange = useCallback(
    (next: Lang) => {
      setLang(next);
      langRef.current = next;
      if (phaseRef.current === "exam" || phaseRef.current === "submit") {
        stopRecognition();
        // Update recognition language by restarting with new lang.
        // Re-read the current question so the user hears the new language.
        readQuestion(qIndexRef.current);
      }
    },
    [stopRecognition, readQuestion],
  );

  // ---- Derived ------------------------------------------------------------
  const interimText = interimRef.current;

  const displayedText = useMemo(() => {
    const base = currentAnswer.trim();
    const inter = interimRef.current.trim();
    if (inter) return `${base} ${inter}`.replace(/\s+/g, " ").trim();
    return base;
  }, [currentAnswer, interimText]);

  // =========================================================================
  return (
    <div className="min-h-screen bg-white text-black flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-5 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center font-bold text-lg">
            D
          </div>
          <span className="text-2xl font-bold tracking-tight">{t.appName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Globe className="w-6 h-6 text-gray-600" aria-hidden />
          <select
            value={lang}
            onChange={(e) => onLangChange(e.target.value as Lang)}
            className="text-lg font-semibold border-2 border-gray-300 rounded-xl px-4 py-2 bg-white text-black focus:outline-none focus:ring-4 focus:ring-yellow-400 cursor-pointer"
            aria-label="Select language"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="ta">தமிழ்</option>
          </select>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-10">
        {!supported && (
          <div className="max-w-xl text-center">
            <p className="text-2xl font-semibold text-red-600">
              {t.voiceUnsupported}
            </p>
          </div>
        )}

        {supported && phase === "start" && (
          <StartScreen t={t} onStart={startExam} />
        )}

        {supported && phase === "exam" && (
          <ExamScreen
            t={t}
            qIndex={qIndex}
            currentAnswer={displayedText}
            listening={listening}
            speaking={speaking}
            flash={flash}
            onRepeat={doRepeat}
            onBackspace={doBackspace}
            onClear={doClear}
            onPrev={goPrev}
            onNext={goNext}
            onToggleMic={() => (listening ? stopRecognition() : startRecognition())}
          />
        )}

        {supported && phase === "done" && (
          <DoneScreen
            t={t}
            answers={answers}
            onStartAgain={startAgain}
          />
        )}
      </main>

      {/* Submit confirmation modal */}
      {showModal && supported && (
        <SubmitModal
          t={t}
          flash={flash}
          onConfirm={confirmSubmit}
          onCancel={closeModal}
        />
      )}
    </div>
  );
}

// =========================================================================
// Sub-views
// =========================================================================

function StartScreen({
  t,
  onStart,
}: {
  t: Translation;
  onStart: () => void;
}) {
  return (
    <div className="max-w-3xl text-center flex flex-col items-center gap-8">
      <div className="w-24 h-24 rounded-3xl bg-black text-white flex items-center justify-center">
        <Mic className="w-12 h-12" />
      </div>
      <div>
        <h1 className="text-6xl font-bold tracking-tight mb-4">{t.appName}</h1>
        <p className="text-3xl text-gray-600 font-medium">{t.tagline}</p>
      </div>
      <p className="text-xl text-gray-500 max-w-xl">
        {t.micPermission}
      </p>
      <button
        onClick={onStart}
        className="mt-4 px-12 py-6 bg-black text-white text-2xl font-bold rounded-2xl hover:bg-gray-800 transition-all hover:scale-105 active:scale-95 shadow-lg"
      >
        {t.startExam}
      </button>
    </div>
  );
}

function ExamScreen({
  t,
  qIndex,
  currentAnswer,
  listening,
  speaking,
  flash,
  onRepeat,
  onBackspace,
  onClear,
  onPrev,
  onNext,
  onToggleMic,
}: {
  t: Translation;
  qIndex: number;
  currentAnswer: string;
  listening: boolean;
  speaking: boolean;
  flash: Record<string, boolean>;
  onRepeat: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleMic: () => void;
}) {
  const question = t.questions[qIndex];
  const label = t.questionLabel(qIndex + 1, TOTAL_QUESTIONS);

  return (
    <div className="w-full max-w-4xl flex flex-col items-center gap-10">
      {/* Mic status */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMic}
          className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${
            listening
              ? "bg-red-600 text-white animate-pulse"
              : "bg-gray-200 text-gray-700"
          }`}
          aria-label={listening ? t.notListening : t.listening}
        >
          {listening ? <Mic className="w-7 h-7" /> : <MicOff className="w-7 h-7" />}
        </button>
        <span className="text-xl font-semibold">
          {listening ? t.listening : speaking ? "..." : t.notListening}
        </span>
      </div>

      {/* Question */}
      <div className="text-center w-full">
        <p className="text-2xl font-semibold text-gray-500 mb-4">{label}</p>
        <p className="text-5xl font-bold leading-tight tracking-tight">
          {question}
        </p>
      </div>

      {/* Transcript box */}
      <div className="w-full min-h-[140px] bg-gray-50 border-2 border-gray-200 rounded-2xl p-8 flex items-center justify-center text-center">
        {currentAnswer ? (
          <p className="text-3xl font-medium text-black leading-snug">
            {currentAnswer}
          </p>
        ) : (
          <p className="text-2xl text-gray-400 italic">
            {t.transcriptPlaceholder}
          </p>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-center gap-4 w-full">
        <ActionButton
          label={t.repeat}
          color="bg-blue-600 hover:bg-blue-700"
          active={flash.repeat}
          onClick={onRepeat}
        />
        <ActionButton
          label={t.backspace}
          color="bg-orange-500 hover:bg-orange-600"
          active={flash.backspace}
          onClick={onBackspace}
        />
        <ActionButton
          label={t.clear}
          color="bg-red-600 hover:bg-red-700"
          active={flash.clear}
          onClick={onClear}
        />
        {qIndex > 0 && (
          <ActionButton
            label={t.prevQn}
            color="bg-purple-600 hover:bg-purple-700"
            active={flash.prev}
            onClick={onPrev}
          />
        )}
        <ActionButton
          label={t.nextQn}
          color="bg-green-600 hover:bg-green-700"
          active={flash.next}
          onClick={onNext}
        />
      </div>
    </div>
  );
}

function ActionButton({
  label,
  color,
  active,
  onClick,
}: {
  label: string;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-6 py-6 ${color} text-white text-2xl font-bold rounded-xl transition-all hover:scale-105 active:scale-95 shadow-md ${
        active ? "ring-4 ring-yellow-400 scale-110" : ""
      }`}
    >
      {label}
    </button>
  );
}

function SubmitModal({
  t,
  flash,
  onConfirm,
  onCancel,
}: {
  t: Translation;
  flash: Record<string, boolean>;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-3xl p-10 max-w-xl w-full text-center shadow-2xl">
        <div className="w-20 h-20 rounded-full bg-yellow-100 flex items-center justify-center mx-auto mb-6">
          <Volume2 className="w-10 h-10 text-yellow-600" />
        </div>
        <h2 className="text-4xl font-bold mb-3">{t.submitTitle}</h2>
        <p className="text-3xl font-semibold text-gray-700 mb-10">
          {t.submitQuestion}
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={onConfirm}
            className={`px-8 py-6 bg-green-600 hover:bg-green-700 text-white text-2xl font-bold rounded-xl transition-all hover:scale-105 active:scale-95 ${
              flash.yes ? "ring-4 ring-yellow-400 scale-110" : ""
            }`}
          >
            {t.yesSubmit}
          </button>
          <button
            onClick={onCancel}
            className={`px-8 py-6 bg-red-600 hover:bg-red-700 text-white text-2xl font-bold rounded-xl transition-all hover:scale-105 active:scale-95 ${
              flash.no ? "ring-4 ring-yellow-400 scale-110" : ""
            }`}
          >
            {t.noStay}
          </button>
        </div>
      </div>
    </div>
  );
}

function DoneScreen({
  t,
  answers,
  onStartAgain,
}: {
  t: Translation;
  answers: string[];
  onStartAgain: () => void;
}) {
  return (
    <div className="w-full max-w-3xl flex flex-col items-center gap-8 text-center">
      <div className="w-24 h-24 rounded-full bg-green-100 flex items-center justify-center">
        <CheckCircle2 className="w-14 h-14 text-green-600" />
      </div>
      <h1 className="text-5xl font-bold">{t.submittedTitle}</h1>
      <p className="text-2xl text-gray-600 font-medium">{t.submittedSubtitle}</p>

      <div className="w-full text-left bg-gray-50 border-2 border-gray-200 rounded-2xl p-8 flex flex-col gap-6">
        {answers.map((ans, i) => (
          <div key={i} className="border-b border-gray-200 last:border-0 pb-6 last:pb-0">
            <p className="text-xl font-bold text-gray-500 mb-2">
              {t.qLabel(i + 1)}
            </p>
            <p className="text-lg text-gray-600 mb-3">{t.questions[i]}</p>
            <p className="text-2xl font-semibold text-black">
              {ans.trim() ? ans : t.noAnswer}
            </p>
          </div>
        ))}
      </div>

      <button
        onClick={onStartAgain}
        className="px-12 py-6 bg-black text-white text-2xl font-bold rounded-2xl hover:bg-gray-800 transition-all hover:scale-105 active:scale-95 shadow-lg"
      >
        {t.startAgain}
      </button>
    </div>
  );
}
