export type Lang = "en" | "hi" | "ta";

export interface Translation {
  appName: string;
  tagline: string;
  startExam: string;
  questionLabel: (n: number, total: number) => string;
  questions: [string, string, string];
  answersHeading: string;
  transcriptPlaceholder: string;
  repeat: string;
  backspace: string;
  clear: string;
  prevQn: string;
  nextQn: string;
  yes: string;
  no: string;
  listening: string;
  notListening: string;
  micPermission: string;
  submitTitle: string;
  submitQuestion: string;
  yesSubmit: string;
  noStay: string;
  submittedTitle: string;
  submittedSubtitle: string;
  startAgain: string;
  qLabel: (n: number) => string;
  noAnswer: string;
  voiceUnsupported: string;
}

export const translations: Record<Lang, Translation> = {
  en: {
    appName: "Dexrita",
    tagline: "Voice-First Exams for Inclusive Education",
    startExam: "Start Exam",
    questionLabel: (n, total) => `Question ${n} of ${total}`,
    questions: [
      "What force pulls objects towards the Earth?",
      "Who formulated the three laws of motion?",
      "Which planet is the hottest in our solar system?",
    ],
    answersHeading: "Your Answers",
    transcriptPlaceholder: "Your spoken answer will appear here...",
    repeat: "Repeat",
    backspace: "Backspace",
    clear: "Clear",
    prevQn: "Prev Qn",
    nextQn: "Next Qn",
    yes: "Yes",
    no: "No",
    listening: "Listening...",
    notListening: "Tap mic to speak",
    micPermission: "Please allow microphone access to use voice features.",
    submitTitle: "Submit Exam",
    submitQuestion: "Do you want to submit the exam?",
    yesSubmit: "Yes, Submit",
    noStay: "No, Stay",
    submittedTitle: "Exam Submitted Successfully",
    submittedSubtitle: "Here is a summary of your answers.",
    startAgain: "Start Again",
    qLabel: (n) => `Question ${n}`,
    noAnswer: "(No answer given)",
    voiceUnsupported:
      "Your browser does not support voice recognition. Please use Chrome or Edge.",
  },
  hi: {
    appName: "डेक्सरिटा",
    tagline: "समावेशी शिक्षा के लिए वॉइस-फर्स्ट परीक्षा",
    startExam: "परीक्षा शुरू करें",
    questionLabel: (n, total) => `प्रश्न ${n} / ${total}`,
    questions: [
      "पृथ्वी की ओर वस्तुओं को खींचने वाला बल कौन सा है?",
      "तीन गति के नियम किसने बनाए?",
      "हमारे सौर मंडल में सबसे गर्म ग्रह कौन सा है?",
    ],
    answersHeading: "आपके उत्तर",
    transcriptPlaceholder: "आपका बोला गया उत्तर यहाँ दिखेगा...",
    repeat: "दोहराएँ",
    backspace: "बैकस्पेस",
    clear: "साफ़ करें",
    prevQn: "पिछला प्रश्न",
    nextQn: "अगला प्रश्न",
    yes: "हाँ",
    no: "नहीं",
    listening: "सुन रहा है...",
    notListening: "बोलने के लिए माइक दबाएँ",
    micPermission: "वॉइस सुविधाओं का उपयोग करने के लिए माइक एक्सेस दें।",
    submitTitle: "परीक्षा जमा करें",
    submitQuestion: "क्या आप परीक्षा जमा करना चाहते हैं?",
    yesSubmit: "हाँ, जमा करें",
    noStay: "नहीं, रुकें",
    submittedTitle: "परीक्षा सफलतापूर्वक जमा हुई",
    submittedSubtitle: "आपके उत्तरों का सारांश यहाँ है।",
    startAgain: "फिर से शुरू करें",
    qLabel: (n) => `प्रश्न ${n}`,
    noAnswer: "(कोई उत्तर नहीं)",
    voiceUnsupported:
      "आपका ब्राउज़र वॉइस रिकग्निशन सपोर्ट नहीं करता। कृपया Chrome या Edge उपयोग करें।",
  },
  ta: {
    appName: "டெக்ஸ்ரிடா",
    tagline: "அனைவருக்கும் கல்விக்கான குரல் முதல் தேர்வு",
    startExam: "தேர்வைத் தொடங்கு",
    questionLabel: (n, total) => `கேள்வி ${n} / ${total}`,
    questions: [
      "பொருட்களை பூமியை நோக்கி இழுக்கும் விசை எது?",
      "மூன்று இயக்க விதிகளை யார் உருவாக்கினார்?",
      "நம் சூரிய குடும்பத்தில் மிக வெப்பமான கோள் எது?",
    ],
    answersHeading: "உங்கள் பதில்கள்",
    transcriptPlaceholder: "உங்கள் பேச்பு பதில் இங்கே தோன்றும்...",
    repeat: "மீண்டும்",
    backspace: "பேக்ஸ்பேஸ்",
    clear: "அழி",
    prevQn: "முந்தைய கேள்வி",
    nextQn: "அடுத்த கேள்வி",
    yes: "ஆம்",
    no: "இல்லை",
    listening: "கேட்கிறது...",
    notListening: "பேச மைக்கை அழுத்தவும்",
    micPermission: "குரல் அம்சங்களைப் பயன்படுத்த மைக் அணுகலை அனுமதிக்கவும்.",
    submitTitle: "தேர்வைச் சமர்ப்பிக்கவும்",
    submitQuestion: "தேர்வைச் சமர்ப்பிக்க விரும்புகிறீர்களா?",
    yesSubmit: "ஆம், சமர்ப்பிக்கவும்",
    noStay: "இல்லை, இருந்திடுங்கள்",
    submittedTitle: "தேர்வு வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது",
    submittedSubtitle: "உங்கள் பதில்களின் சுருக்கம் இதோ.",
    startAgain: "மீண்டும் தொடங்கு",
    qLabel: (n) => `கேள்வி ${n}`,
    noAnswer: "(பதில் இல்லை)",
    voiceUnsupported:
      "உங்கள் உலாவி குரல் அங்கீகாரத்தை ஆதரிக்கவில்லை. Chrome அல்லது Edge பயன்படுத்தவும்.",
  },
};

export const sttLangMap: Record<Lang, string> = {
  en: "en-IN",
  hi: "hi-IN",
  ta: "ta-IN",
};

export const ttsLangMap: Record<Lang, string> = {
  en: "en-IN",
  hi: "hi-IN",
  ta: "ta-IN",
};
