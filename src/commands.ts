export type CommandKey =
  | "next"
  | "prev"
  | "repeat"
  | "clear"
  | "backspace"
  | "yes"
  | "no";

// Maps each command to the keywords (lowercased) that should trigger it.
// Includes English, Hindi and Tamil spellings/common mishearings.
export const commandKeywords: Record<CommandKey, string[]> = {
  next: ["next", "nekst", "nav", "next question", "agla", "अगला", "அடுத்த"],
  prev: ["prev", "back", "previous", "pichla", "पिछला", "முந்தைய"],
  repeat: ["repeat", "dobara", "दोहराओ", "மீண்டும்"],
  clear: ["clear", "saaf", "saaf karo", "साफ", "அழி"],
  backspace: ["backspace", "delete last", "hatao", "हटाओ", "நீக்கு"],
  yes: ["yes", "haan", "हाँ", "हा", "ஆம்", "ஆமா"],
  no: ["no", "nahi", "nahin", "नहीं", "नही", "இல்லை"],
};

export interface DetectedCommand {
  key: CommandKey;
  matchedWord: string;
}

/**
 * Scans a transcript for any command keyword. Longer, more specific keywords
 * are checked FIRST so that "backspace" beats "back", and "next question"
 * beats "next". Returns the best (longest) match found.
 */
export function detectCommand(transcript: string): DetectedCommand | null {
  const lower = transcript.toLowerCase().trim();
  if (!lower) return null;

  // Build a flat list of (key, keyword) pairs and sort by keyword length
  // descending so the most specific command is matched first.
  const candidates: { key: CommandKey; kw: string }[] = [];
  for (const key of Object.keys(commandKeywords) as CommandKey[]) {
    for (const kw of commandKeywords[key]) {
      candidates.push({ key, kw });
    }
  }
  candidates.sort((a, b) => b.kw.length - a.kw.length);

  let best: DetectedCommand | null = null;
  for (const { key, kw } of candidates) {
    if (lower.includes(kw)) {
      // First match wins because the list is sorted longest-first, which is
      // also the most specific command. This guarantees "backspace" is
      // detected before "back".
      best = { key, matchedWord: kw };
      break;
    }
  }
  return best;
}

/**
 * Removes the matched command word from a transcript, returning only the
 * real answer text. Strips extra whitespace.
 */
export function stripCommand(transcript: string, word: string): string {
  const lower = transcript.toLowerCase();
  const idx = lower.indexOf(word);
  if (idx === -1) return transcript.trim();
  const before = transcript.slice(0, idx);
  const after = transcript.slice(idx + word.length);
  return (before + after).replace(/\s+/g, " ").trim();
}
