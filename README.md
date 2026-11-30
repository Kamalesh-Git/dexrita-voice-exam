# Dexrita: Voice-First Exams for Inclusive Education

Dexrita is a voice-first exam platform designed to replace human scribes for students with physical and visual disabilities. It allows students to dictate answers and navigate the entire exam interface purely by voice, ensuring total independence and exam integrity.

## 🌐 Live Demo

**[Click here to try the live app](https://inclusive-voice-exam-upf2.bolt.host)**

## 🎥 Demo Video

**[Watch the 2-minute demo on YouTube](https://www.youtube.com/watch?v=FulhR5Kf6kk)*

## ✨ Key Features

* **Multilingual Support:** Full UI and Speech-to-Text support for English, Hindi, and Tamil.
* **Verbatim Transcription:** Zero-generative AI. The app types exactly what the student says, preventing cheating.
* **Full Voice Navigation:** Control the exam without a mouse/keyboard using commands: *"Next question"*, *"Previous question"*, *"Repeat"*, *"Clear"*, and *"Backspace"*.
* **Smart Command Stripping:** Navigation commands are intercepted and executed without being typed into the answer box.
* **Accessibility-First UI:** High-contrast black-and-white theme with massive, bold typography for low-vision users.

## 🛠️ Tech Stack

* **Frontend:** React, Vite, Tailwind CSS (TypeScript)
* **Voice Engine:** Native Web Speech API (Browser-based STT and TTS) - *Zero API keys, zero cost.*
* **Infrastructure:** Dockerized for seamless deployment.

## 🚀 How to Run

The app is fully Dockerized. To run it locally, simply use:

```bash
docker compose up
```
