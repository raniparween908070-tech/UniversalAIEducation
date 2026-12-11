import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { UniversalChat } from './pages/UniversalChat';
import { Categories } from './pages/Categories';
import { TranslationTool } from './pages/TranslationTool';
import { QuizPage } from './pages/QuizPage';
import { GKSection } from './pages/GKSection';
import { ContactPage } from './pages/ContactPage';
import { StaticPage } from './pages/StaticPage';
import { AdminDashboard } from './pages/AdminDashboard';
import {
  SiteSettings,
  AppLanguage,
  UI_TEXT,
  getSavedLanguage,
  saveLanguage,
} from './types';

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [lang, setLang] = useState<AppLanguage>(() => getSavedLanguage());
  const [settings, setSettings] = useState<SiteSettings>(() => {
    const initialLang = getSavedLanguage();
    return {
      siteName: 'Gyan AI - Universal AI Education & Knowledge Portal',
      tagline:
        'Ask any question on any subject, language, or topic. Powered by Cloudflare AI & Advanced Knowledge Systems.',
      heroHeading: UI_TEXT[initialLang].heroTitle,
      heroDescription: UI_TEXT[initialLang].heroSubtitle,
      logoText: 'Gyan AI 🧠',
      footerText:
        '© 2026 Gyan AI Portal. All rights reserved. Built for Universal Education & Knowledge Sharing.',
      contactEmail: 'support@gyanai.edu',
      contactPhone: '+91 98765 43210',
      contactAddress: 'Knowledge Tower, Cyber City, New Delhi, India',
      socialLinks: {
        facebook: 'https://facebook.com',
        twitter: 'https://twitter.com',
        youtube: 'https://youtube.com',
        telegram: 'https://telegram.org',
      },
    };
  });

  const handleSelectLanguage = (nextLang: AppLanguage) => {
    setLang(nextLang);
    saveLanguage(nextLang);
    setSettings((prev) => ({
      ...prev,
      heroHeading: UI_TEXT[nextLang].heroTitle,
      heroDescription: UI_TEXT[nextLang].heroSubtitle,
    }));
  };

  useEffect(() => {
    saveLanguage(lang);
    fetch('/api/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.siteName) {
          setSettings((prev) => ({
            ...prev,
            ...data,
            heroHeading: UI_TEXT[lang].heroTitle,
            heroDescription: UI_TEXT[lang].heroSubtitle,
          }));
        }
      })
      .catch((err) => console.error('Failed to load settings:', err));
  }, [lang]);

  return (
    <BrowserRouter>
      <div
        className={`min-h-screen flex flex-col font-sans ${
          darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <div className="fixed top-3 right-3 z-50 inline-flex items-center gap-1 rounded-full border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-1 shadow-md backdrop-blur">
          <button
            type="button"
            onClick={() => handleSelectLanguage('hi')}
            aria-pressed={lang === 'hi'}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              lang === 'hi'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            {UI_TEXT[lang].hindiLabel}
          </button>

          <button
            type="button"
            onClick={() => handleSelectLanguage('en')}
            aria-pressed={lang === 'en'}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              lang === 'en'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            {UI_TEXT[lang].englishLabel}
          </button>
        </div>

        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home settings={settings} darkMode={darkMode} />} />
            <Route path="/chat" element={<UniversalChat darkMode={darkMode} />} />
            <Route path="/categories" element={<Categories darkMode={darkMode} />} />
            <Route path="/translate" element={<TranslationTool darkMode={darkMode} />} />
            <Route path="/quiz" element={<QuizPage darkMode={darkMode} />} />
            <Route path="/gk" element={<GKSection darkMode={darkMode} />} />
            <Route path="/contact" element={<ContactPage settings={settings} darkMode={darkMode} />} />
            <Route path="/page/:slug" element={<StaticPage darkMode={darkMode} />} />
            <Route
              path="/admin"
              element={<AdminDashboard darkMode={darkMode} onSettingsUpdate={setSettings} />}
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
