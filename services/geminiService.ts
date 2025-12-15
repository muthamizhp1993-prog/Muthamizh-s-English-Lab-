import { GoogleGenAI, Type, Schema, Modality } from "@google/genai";
import { ContentType, GeneratedContent, FileData, GrammarAnalysis } from "../types";

// Simple UUID generator
const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// Retry helper for API calls
const retry = async <T>(fn: () => Promise<T>, retries = 2, delay = 1000): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    if (retries > 0 && (error.message?.includes('500') || error.message?.includes('xhr') || error.message?.includes('fetch') || error.message?.includes('Network'))) {
      await new Promise(resolve => setTimeout(resolve, delay));
      return retry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

// Define the response schemas
const flashcardSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "A short, catchy title for this study set" },
    type: { type: Type.STRING, enum: [ContentType.FLASHCARD] },
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING, description: "The term, concept, or question on the front of the card" },
          back: { type: Type.STRING, description: "The definition, answer, or explanation on the back" },
          category: { type: Type.STRING, description: "Optional category tag" }
        },
        required: ["front", "back"],
        propertyOrdering: ["front", "back", "category"]
      }
    }
  },
  required: ["title", "type", "flashcards"],
  propertyOrdering: ["title", "type", "flashcards"]
};

const quizSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "A short, catchy title for this quiz" },
    type: { type: Type.STRING, enum: [ContentType.QUIZ] },
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING, description: "The question text" },
          options: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "Array of 4 possible answers"
          },
          correctOptionIndex: { type: Type.INTEGER, description: "Zero-based index of the correct answer" },
          explanation: { type: Type.STRING, description: "Explanation of why the answer is correct" }
        },
        required: ["question", "options", "correctOptionIndex", "explanation"],
        propertyOrdering: ["question", "options", "correctOptionIndex", "explanation"]
      }
    }
  },
  required: ["title", "type", "quiz"],
  propertyOrdering: ["title", "type", "quiz"]
};

const grammarAnalysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    transcribedText: { type: Type.STRING, description: "The exact text recognized from the image or input." },
    correctedText: { type: Type.STRING, description: "The fully corrected version of the text." },
    score: { type: Type.INTEGER, description: "A score from 0 to 100 based on grammar, spelling, and punctuation accuracy." },
    feedback: { type: Type.STRING, description: "General feedback on the writing quality." },
    errors: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          original: { type: Type.STRING, description: "The incorrect snippet." },
          correction: { type: Type.STRING, description: "The corrected version." },
          explanation: { type: Type.STRING, description: "Why it is incorrect." },
          type: { type: Type.STRING, enum: ["Grammar", "Spelling", "Punctuation", "Vocabulary"] }
        },
        required: ["original", "correction", "explanation", "type"]
      }
    }
  },
  required: ["transcribedText", "correctedText", "score", "feedback", "errors"]
};

// --- Audio Utils ---

// Helper to decode base64 string
function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Global context for audio playback to reuse resources
let audioContext: AudioContext | null = null;

export const playGeneratedAudio = async (base64Audio: string) => {
  if (!base64Audio) return;

  try {
    if (!audioContext) {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    
    // Ensure context is running (needed for some browsers if created before user gesture)
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    const audioBytes = decodeBase64(base64Audio);
    
    // Decode the PCM data. 
    // Note: Gemini returns raw PCM at 24kHz mono (usually). 
    // We need to manually convert PCM to AudioBuffer because decodeAudioData expects file headers (mp3/wav)
    // BUT the new TTS model output might be PCM or encoded. 
    // The documentation examples use a manual PCM decoder for 'audio/pcm'.
    
    // Let's try to assume it's raw PCM 16-bit 24kHz as per docs for Live/TTS preview.
    const pcmData = new Int16Array(audioBytes.buffer);
    const float32Data = new Float32Array(pcmData.length);
    for (let i = 0; i < pcmData.length; i++) {
        float32Data[i] = pcmData[i] / 32768.0;
    }

    const buffer = audioContext.createBuffer(1, float32Data.length, 24000);
    buffer.copyToChannel(float32Data, 0);

    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    source.start(0);

    return source; // Return source in case we want to stop it later
  } catch (e) {
    console.error("Audio playback error:", e);
    throw new Error("Failed to play audio.");
  }
};

export const generateSpeech = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  const ai = new GoogleGenAI({ apiKey });

  // Map 'Aarav' (our custom Indian voice ID) to a valid Gemini voice or handle logic
  const mappedVoice = voiceName === 'Aarav' ? 'Puck' : voiceName;

  return retry(async () => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: { parts: [{ text }] },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: mappedVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) throw new Error("No audio data returned");
      
      return base64Audio;
    } catch (error) {
      console.error("TTS Error:", error);
      throw error;
    }
  });
};

export const generateSpelling = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
   // Format text to encourage spelling: "C... A... T..."
   const spacedText = text.split('').join('. ');
   return generateSpeech(spacedText, voiceName);
};

export const evaluatePronunciation = async (targetText: string, audioBase64: string): Promise<any> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key missing");
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `Evaluate the pronunciation of the following text based on the provided audio.
  Target Text: "${targetText}"
  
  Provide a JSON response with:
  1. score: 0-100 (integer)
  2. feedback: specific advice on what was mispronounced or done well (string)
  3. recognizedText: what words you actually heard (string)
  `;

  return retry(async () => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash", // Using Flash for multimodal evaluation
        contents: {
          parts: [
            { text: prompt },
            { inlineData: { mimeType: "audio/wav", data: audioBase64 } } // Assuming WAV/WebM from MediaRecorder, Gemini handles mostly standard audio
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              feedback: { type: Type.STRING },
              recognizedText: { type: Type.STRING }
            },
            required: ["score", "feedback", "recognizedText"],
            propertyOrdering: ["score", "feedback", "recognizedText"]
          }
        }
      });

      if (response.text) {
        return JSON.parse(response.text);
      }
      throw new Error("No evaluation returned");
    } catch (e) {
      console.error("Evaluation Error", e);
      throw e;
    }
  });
};

// --- Content Generation ---

export const generateStudyContent = async (
  prompt: string,
  targetType: ContentType,
  fileData?: FileData
): Promise<GeneratedContent> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing in environment variables");
  }

  const ai = new GoogleGenAI({ apiKey });

  // Strengthened System Instruction for 100% Coverage
  const systemInstruction = `You are a dedicated conversion engine for study materials.
  Your HIGHEST PRIORITY is COMPLETE COVERAGE of the user input.
  
  CRITICAL RULES:
  1. If the input is a list of items (questions, vocabulary, sentences, facts), you MUST generate a separate Flashcard or Quiz Question for EACH AND EVERY item in that list.
     - Input has 20 questions? Output MUST have 20 quiz items.
     - Input has 50 terms? Output MUST have 50 flashcards.
  2. DO NOT summarize, compress, or group multiple items into one.
  3. DO NOT stop early or arbitrarily limit the output count.
  4. DO NOT omit any item.
  5. If the input is unstructured text, extract EVERY distinct key concept or fact as a separate item.
  
  Maintain high quality and accuracy, but never at the expense of leaving out items from a provided list.`;

  const typeDescription = targetType === ContentType.FLASHCARD 
    ? 'comprehensive set of flashcards covering EVERY SINGLE term and concept provided' 
    : 'comprehensive multiple-choice quiz covering EVERY SINGLE question or concept provided';

  const userPrompt = `Generate a ${typeDescription} based on the following context.
  
  Context/Instructions: ${prompt}
  
  STRICT REMINDER: Parse the input and identify every distinct question or term. Generate a corresponding output for every single one. Do not omit any.
  `;

  const parts: any[] = [{ text: userPrompt }];

  if (fileData) {
    parts.push({
      inlineData: {
        mimeType: fileData.mimeType,
        data: fileData.base64
      }
    });
  }

  return retry(async () => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: targetType === ContentType.FLASHCARD ? flashcardSchema : quizSchema,
        }
      });

      const text = response.text;
      if (!text) throw new Error("No response from AI");

      const content = JSON.parse(text);
      
      // Inject ID
      return {
        ...content,
        id: generateId()
      } as GeneratedContent;

    } catch (error) {
      console.error("Gemini API Error:", error);
      throw error;
    }
  });
};

export const analyzeGrammar = async (fileData?: FileData, prompt?: string): Promise<GrammarAnalysis> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `You are an expert English teacher correcting a student's test paper or homework. 
  1. Accurately TRANSCRRIBE the text from the image (Handwriting Recognition) or input.
  2. CORRECT all grammatical, spelling, punctuation, and vocabulary errors.
  3. Provide a list of specific errors with explanations.
  4. Grade the work on a scale of 0-100.
  5. Provide helpful, encouraging feedback.`;

  const parts: any[] = [];
  
  if (prompt) parts.push({ text: `Student Input/Context: ${prompt}` });
  else parts.push({ text: "Please correct this test paper." });

  if (fileData) {
    parts.push({
      inlineData: {
        mimeType: fileData.mimeType,
        data: fileData.base64
      }
    });
  }

  return retry(async () => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: grammarAnalysisSchema,
        }
      });

      if (response.text) {
        return JSON.parse(response.text);
      }
      throw new Error("No analysis returned");
    } catch (e) {
      console.error("Grammar Analysis Error", e);
      throw e;
    }
  });
};