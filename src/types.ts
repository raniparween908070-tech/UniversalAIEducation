export interface SiteSettings {
  siteName: string;
  tagline: string;
  heroHeading: string;
  heroDescription: string;
  logoText: string;
  footerText: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  socialLinks: {
    facebook: string;
    twitter: string;
    youtube: string;
    telegram: string;
  };
}

export interface PageContent {
  title: string;
  metaDescription: string;
  content: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export interface QuestionItem {
  id: number;
  category: string;
  question: string;
  answer: string;
}

export interface QuizItem {
  id: number;
  category: string;
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  date: string;
  status: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  subject?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export type AppLanguage = 'hi' | 'en';

export const APP_LANGUAGE_STORAGE_KEY = 'ual_lang_v1';

export const UI_TEXT = {
  hi: {
    siteName: 'यूनिवर्सल एआई लर्निंग',
    home: 'होम',
    about: 'हमारे बारे में',
    stories: 'कहानियां',
    assessment: 'एआई टेस्ट',
    sciencePart3: 'विज्ञान भाग 3',
    heroTitle: 'मुफ्त स्टडी नोट्स और सवाल-जवाब',
    heroSubtitle:
      'बिना किसी झंझट के वर्ल्ड जीके, साइंस, हिंदी, मैथ और इंग्लिश के आसान नोट्स और जवाब पढ़ें।',
    tryAssessment: 'एआई टेस्ट आज़माएं',
    searchPlaceholder: 'टॉपिक खोजें... (जैसे World GK, Science)',
    hindiLabel: 'हिन्दी',
    englishLabel: 'English',
  },
  en: {
    siteName: 'Universal AI Learning',
    home: 'Home',
    about: 'About Us',
    stories: 'Stories',
    assessment: 'AI Assessment',
    sciencePart3: 'Science Part 3',
    heroTitle: 'Free Study Notes & Q&A',
    heroSubtitle:
      'Read simple notes and answers for World GK, Science, Hindi, Math, and English.',
    tryAssessment: 'Try AI Assessment',
    searchPlaceholder: 'Search topic... (e.g., World GK, Science)',
    hindiLabel: 'हिन्दी',
    englishLabel: 'English',
  },
} as const;

export type UiTextKey = keyof typeof UI_TEXT.en;

export function getSavedLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'hi';
  try {
    const saved = window.localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
    if (saved === 'hi' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'hi';
}

export function saveLanguage(lang: AppLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  } catch {
    // ignore storage errors
  }
}
