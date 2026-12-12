import React from 'react';
import { Download } from 'lucide-react';
import {
  ANDROID_TROUBLESHOOTING,
  BUILD_APK_STEPS,
  OPTIONAL_ENGINES,
} from '../data/guides';
import { ALL_ANDROID_FILES } from '../data/androidProject';
import { triggerZipDownload } from '../utils/zipBuilder';

interface GuideSectionProps {
  mode: 'build' | 'troubleshooting';
}

export const GuideSection: React.FC<GuideSectionProps> = ({ mode }) => {
  const handleDownload = () => {
    triggerZipDownload(
      ALL_ANDROID_FILES.map((f) => ({ path: f.path, content: f.content })),
      'VoiceBubble-AndroidStudio.zip'
    );
  };

  if (mode === 'build') {
    return (
      <div className="max-w-4xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold text-slate-900">
              Plain-English Guide: Build Your APK & Install
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              No coding experience needed. Follow these four steps on any Windows PC or Mac to turn VoiceBubble into an installable Android app.
            </p>
          </div>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4F5BE8] hover:bg-[#434ED8] text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Android Studio ZIP
          </button>
        </div>

        <div className="space-y-4">
          {BUILD_APK_STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-3"
            >
              <div className="flex items-baseline gap-3">
                <span className="text-sm font-mono font-semibold text-[#4F5BE8] tabular-nums">
                  {step.number}.
                </span>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{step.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{step.summary}</p>
                </div>
              </div>
              <ol className="space-y-2 pl-7 list-decimal text-sm text-slate-700 leading-relaxed">
                {step.details.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Speech Engine Options (100% Free Default + Optional Upgrades)
          </h2>
          <p className="text-sm text-slate-600">
            VoiceBubble works completely out of the box with zero API keys, zero sign-in, and zero cost. If you ever want an alternative engine later, both options below are clearly optional.
          </p>

          <div className="rounded-2xl bg-white border border-slate-200/80 divide-y divide-slate-100">
            {OPTIONAL_ENGINES.map((engine) => (
              <div key={engine.name} className="p-5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{engine.name}</h3>
                  <span className="text-xs text-slate-500">{engine.cost}</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{engine.description}</p>
                <ul className="space-y-1.5 pl-5 list-disc text-xs text-slate-600 leading-relaxed pt-1">
                  {engine.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-slate-900">
          Things Android May Block — And Exact Fixes
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Modern Android phones include strict battery and security protections for floating overlays and Accessibility apps. Here is how to solve each one in under a minute.
        </p>
      </div>

      <div className="space-y-4">
        {ANDROID_TROUBLESHOOTING.map((item, idx) => (
          <div
            key={item.title}
            className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-6 space-y-3"
          >
            <div className="flex items-baseline gap-3">
              <span className="text-sm font-mono font-semibold text-[#4F5BE8] tabular-nums">
                0{idx + 1}.
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{item.symptom}</p>
              </div>
            </div>
            <ol className="space-y-2 pl-7 list-decimal text-sm text-slate-700 leading-relaxed">
              {item.fix.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
};
