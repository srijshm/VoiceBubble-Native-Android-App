import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import {
  ALL_ANDROID_FILES,
  AndroidProjectFile,
  PROJECT_CATEGORIES,
} from '../data/androidProject';
import { triggerZipDownload } from '../utils/zipBuilder';

export const ProjectExplorer: React.FC = () => {
  const [selectedPath, setSelectedPath] = useState<string>(ALL_ANDROID_FILES[6].path); // AndroidManifest.xml default or first Kotlin
  const [query, setQuery] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_ANDROID_FILES;
    return ALL_ANDROID_FILES.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [query]);

  const activeFile: AndroidProjectFile =
    ALL_ANDROID_FILES.find((f) => f.path === selectedPath) ?? ALL_ANDROID_FILES[0];

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  const handleCopyFile = async (file: AndroidProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      setTimeout(() => setCopiedPath((prev) => (prev === file.path ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyAll = async () => {
    const bundle = ALL_ANDROID_FILES.map(
      (f) => `=== ${f.path} ===\n\n${f.content.trimEnd()}\n`
    ).join('\n');
    try {
      await navigator.clipboard.writeText(bundle);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleDownloadZip = () => {
    triggerZipDownload(
      ALL_ANDROID_FILES.map((f) => ({ path: f.path, content: f.content })),
      'VoiceBubble-AndroidStudio.zip'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Complete Android Studio Project</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {ALL_ANDROID_FILES.length} files · Kotlin 2.0 · Jetpack Compose · minSdk 26 · targetSdk 34 · Zero external images
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedAll ? 'Copied all files' : 'Copy all files'}
          </button>
          <button
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4F5BE8] hover:bg-[#434ED8] text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download ZIP
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left file tree */}
        <aside className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
          <div className="p-3 border-b border-slate-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#4F5BE8]"
              />
            </div>
          </div>

          <div className="max-h-[640px] overflow-y-auto p-2 space-y-4">
            {PROJECT_CATEGORIES.map((category) => {
              const items = filteredFiles.filter((f) => f.category === category);
              if (items.length === 0) return null;
              return (
                <div key={category} className="space-y-1">
                  <p className="px-2.5 text-[11px] font-semibold text-slate-500">{category}</p>
                  {items.map((file) => {
                    const isSelected = file.path === activeFile.path;
                    const shortName = file.path.split('/').pop() ?? file.path;
                    return (
                      <button
                        key={file.path}
                        onClick={() => setSelectedPath(file.path)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl flex items-start gap-2 transition-colors ${
                          isSelected
                            ? 'bg-[#EEF0FF] text-[#333CB5]'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <FileCode2
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            isSelected ? 'text-[#4F5BE8]' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">{shortName}</p>
                          <p className="text-[10px] text-slate-400 truncate font-mono">
                            {file.path}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}

            {filteredFiles.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-8">
                No files match &ldquo;{query}&rdquo;.
              </p>
            )}
          </div>
        </aside>

        {/* Right full code viewer */}
        <section className="lg:col-span-8 rounded-2xl bg-white border border-slate-200/80 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-mono font-medium text-slate-900 truncate">
                {activeFile.path}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeFile.summary} ·{' '}
                <span className="tabular-nums">{lines.length} lines</span>
              </p>
            </div>
            <button
              onClick={() => handleCopyFile(activeFile)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-[#EEF0FF] border border-slate-200/90 text-xs font-medium text-slate-800 hover:text-[#333CB5] transition-colors whitespace-nowrap"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy file
                </>
              )}
            </button>
          </div>

          <div className="max-h-[640px] overflow-auto bg-[#FAFBFE]">
            <pre className="p-4 text-[12px] leading-[1.6] font-mono text-slate-800">
              <code>
                {lines.map((line, i) => (
                  <div key={i} className="flex">
                    <span className="w-10 shrink-0 pr-4 text-right select-none text-slate-400 tabular-nums">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre">{line}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
};
