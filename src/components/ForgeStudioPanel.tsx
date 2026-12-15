import { useState } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import forgeEstudioPromoImg from '../assets/images/forgestudio_x_promo_1797368870698.jpg';

export const FORGE_ESTUDIO_X_URL = 'https://x.com/forgestudioAI1';

interface ForgeStudioPanelProps {
  onOpenExternalUrl: (url: string) => void;
}

function XBrandIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function ForgeStudioPanel({ onOpenExternalUrl }: ForgeStudioPanelProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div data-testid="forge-estudio-page" className="space-y-6">
      {/* Forge Estudio Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-400/45 bg-gradient-to-br from-[#070614]/92 via-[#0A0820]/88 to-[#120A2A]/92 p-6 sm:p-8 backdrop-blur-xl shadow-[0_0_44px_-14px_rgba(168,85,247,0.55),0_14px_36px_-18px_rgba(139,92,246,0.45)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-400 to-fuchsia-400/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-wrap items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-violet-400/50 bg-violet-500/15 text-slate-100 shadow-[0_0_24px_-4px_rgba(167,139,250,0.75)]">
            <Sparkles className="h-7 w-7 text-violet-300" />
          </div>
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-100 to-violet-200 bg-clip-text text-transparent">
              FORGE ESTUDIO
            </h2>
            <p className="mt-1 text-sm sm:text-base font-medium text-slate-300">
              El futuro de la tecnología se construye creando.
            </p>
          </div>
        </div>
      </section>

      {/* Main Promotional Showcase (No X timeline/posts/screenshots) */}
      <section className="relative overflow-hidden rounded-2xl border border-violet-400/40 bg-[#070614]/88 p-6 sm:p-8 backdrop-blur-xl shadow-[0_0_36px_-14px_rgba(139,92,246,0.5)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/75 to-transparent"
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
          {/* Custom Forge Estudio Promotional Graphic */}
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-violet-400/35 bg-[#05030E] shadow-[0_0_38px_-12px_rgba(168,85,247,0.6)]">
              {!imgFailed ? (
                <img
                  src={forgeEstudioPromoImg}
                  alt="Forge Estudio en X @forgestudioAI1"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center bg-gradient-to-br from-[#070515] via-[#130A2B] to-[#080614] p-6 text-center">
                  <p className="text-lg font-bold tracking-wide text-slate-100">
                    FORGE ESTUDIO
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    El futuro de la tecnología se construye creando.
                  </p>
                  <p className="mt-3 font-mono text-sm font-semibold text-violet-300">
                    @forgestudioAI1
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* X Follow Callout */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-5">
            <div className="inline-flex w-fit items-center gap-2.5 rounded-xl border border-violet-400/35 bg-violet-500/12 px-3.5 py-2">
              <XBrandIcon className="h-4 w-4 text-slate-100" />
              <span className="text-xs font-bold tracking-wider text-violet-200 uppercase">
                SÍGUENOS EN X
              </span>
            </div>

            <div>
              <p className="font-mono text-xl sm:text-2xl font-bold text-white">
                @forgestudioAI1
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                Descubre nuestros proyectos, novedades y próximos lanzamientos.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenExternalUrl(FORGE_ESTUDIO_X_URL)}
              className="inline-flex w-full sm:w-fit items-center justify-center gap-2.5 rounded-xl border border-violet-400/55 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-6 py-3 text-sm font-bold tracking-wide text-white shadow-[0_0_26px_-4px_rgba(168,85,247,0.8)] transition-all hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 whitespace-nowrap"
            >
              <XBrandIcon className="h-4 w-4 shrink-0" />
              <span>SEGUIR EN X</span>
              <ExternalLink className="h-4 w-4 shrink-0 opacity-85" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
