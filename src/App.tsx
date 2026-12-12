import { useState } from 'react';
import { Download } from 'lucide-react';
import { PhoneSimulator } from './components/PhoneSimulator';
import { ProjectExplorer } from './components/ProjectExplorer';
import { GuideSection } from './components/GuideSection';
import { ALL_ANDROID_FILES } from './data/androidProject';
import { triggerZipDownload } from './utils/zipBuilder';

type ActiveView = 'preview' | 'files' | 'build' | 'troubleshooting';

const NAV_ITEMS: { id: ActiveView; label: string }[] = [
  { id: 'preview', label: 'Preview' },
  { id: 'files', label: 'Project Files' },
  { id: 'build', label: 'Build Guide' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
];

export default function App() {
  const [view, setView] = useState<ActiveView>('preview');

  const handleDownloadZip = () => {
    triggerZipDownload(
      ALL_ANDROID_FILES.map((f) => ({ path: f.path, content: f.content })),
      'VoiceBubble-AndroidStudio.zip'
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FC] text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setView('preview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            VoiceBubble
          </button>

          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#4F5BE8] border-[#4F5BE8]'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4F5BE8] hover:bg-[#434ED8] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download ZIP
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {view === 'preview' && <PhoneSimulator />}
        {view === 'files' && <ProjectExplorer />}
        {view === 'build' && <GuideSection mode="build" />}
        {view === 'troubleshooting' && <GuideSection mode="troubleshooting" />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/70 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>VoiceBubble · Native Android (Kotlin + Jetpack Compose)</span>
          <span>100% free · On-device storage only · No sign-in or tracking</span>
        </div>
      </footer>
    </div>
  );
}
