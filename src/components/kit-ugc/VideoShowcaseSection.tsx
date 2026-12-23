import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play, Volume2, X } from "lucide-react";
import {
  KIT_CONFIG,
  type ShowcaseCategory,
  type ShowcaseVideo,
} from "@/lib/kit-ugc-config";

type ShowcaseFilter = "Destaques (5)" | "Todos (12)" | ShowcaseCategory;

const FILTER_OPTIONS: ShowcaseFilter[] = [
  "Destaques (5)",
  "Todos (12)",
  "Alimentos & Degustação",
  "Beleza & Textura",
  "Ganchos & Conversa",
];

function VideoPreviewCard({
  video,
  index,
  onSelect,
}: {
  video: ShowcaseVideo;
  index: number;
  onSelect: (video: ShowcaseVideo) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isHovering, setIsHovering] = useState(false);

  const handleMouseEnter = () => {
    setIsHovering(true);
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    try {
      el.currentTime = 0.25;
    } catch {
      /* ignore seek before metadata */
    }
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(video)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-label={`Assistir demonstração ${video.title} (${video.duration})`}
      className="group relative flex aspect-[9/16] w-full flex-col overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#1B3B2B] text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A86A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F5]"
    >
      <video
        ref={videoRef}
        src={`${video.videoUrl}#t=0.25`}
        muted
        loop
        playsInline
        preload="metadata"
        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />

      {/* Contrast scrim for crisp readability over any video luminance */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1B3B2B]/90 via-[#1B3B2B]/25 to-[#1B3B2B]/35"
      />

      {/* Top row: editorial index + duration */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#FBF9F5]/95 tabular-nums">
        <span className="tracking-wide text-[#FBF9F5]/80">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="rounded-md bg-[#1B3B2B]/55 px-2 py-0.5 backdrop-blur-xs">
          {video.duration}
        </span>
      </div>

      {/* Center play affordance */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span
          className={`flex size-12 items-center justify-center rounded-full border border-[#FBF9F5]/35 bg-[#1B3B2B]/70 text-[#1B3B2B] backdrop-blur-sm transition-transform duration-200 ${
            isHovering ? "scale-110 bg-[#C9A86A]" : "scale-100"
          }`}
        >
          <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
        </span>
      </div>

      {/* Bottom caption */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5">
        <p className="text-[11px] font-medium text-[#FBF9F5]/85">{video.category}</p>
        <h3 className="mt-0.5 text-sm font-bold leading-snug text-[#FBF9F5]">
          {video.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#FBF9F5]/75">
          {video.subtitle}
        </p>
      </div>
    </button>
  );
}

export function VideoShowcaseSection({
  onJumpToUnlock,
}: {
  onJumpToUnlock: () => void;
}) {
  const [activeFilter, setActiveFilter] = useState<ShowcaseFilter>("Destaques (5)");
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);

  const visibleVideos = useMemo(() => {
    if (activeFilter === "Destaques (5)") {
      return KIT_CONFIG.showcaseVideos.filter((v) => v.featured);
    }
    if (activeFilter === "Todos (12)") {
      return KIT_CONFIG.showcaseVideos;
    }
    return KIT_CONFIG.showcaseVideos.filter((v) => v.category === activeFilter);
  }, [activeFilter]);

  const activeModalIndex = useMemo(() => {
    if (!selectedVideoId) return -1;
    return KIT_CONFIG.showcaseVideos.findIndex((v) => v.id === selectedVideoId);
  }, [selectedVideoId]);

  const activeModalVideo =
    activeModalIndex >= 0 ? KIT_CONFIG.showcaseVideos[activeModalIndex] : null;

  useEffect(() => {
    if (!activeModalVideo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedVideoId(null);
      } else if (e.key === "ArrowRight") {
        const nextIdx = (activeModalIndex + 1) % KIT_CONFIG.showcaseVideos.length;
        const next = KIT_CONFIG.showcaseVideos[nextIdx];
        if (next) setSelectedVideoId(next.id);
      } else if (e.key === "ArrowLeft") {
        const prevIdx =
          (activeModalIndex - 1 + KIT_CONFIG.showcaseVideos.length) %
          KIT_CONFIG.showcaseVideos.length;
        const prev = KIT_CONFIG.showcaseVideos[prevIdx];
        if (prev) setSelectedVideoId(prev.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeModalVideo, activeModalIndex]);

  const handleStepVideo = (direction: -1 | 1) => {
    if (activeModalIndex < 0) return;
    const total = KIT_CONFIG.showcaseVideos.length;
    const nextIdx = (activeModalIndex + direction + total) % total;
    const target = KIT_CONFIG.showcaseVideos[nextIdx];
    if (target) setSelectedVideoId(target.id);
  };

  return (
    <section
      id="showcase"
      aria-labelledby="showcase-heading"
      className="scroll-mt-20 border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-16 md:py-20"
    >
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">
              Prova social real · Vídeos gerados com IA
            </p>
            <h2
              id="showcase-heading"
              className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-3xl md:text-[2.15rem]"
              style={{ textWrap: "balance" }}
            >
              Assista ao nível de realismo que você cria{" "}
              <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">
                sem câmera cara e sem aparecer
              </em>
              .
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#1B3B2B]/70">
              Todos os 12 vídeos verticais abaixo foram produzidos com o mesmo fluxo de IA do
              Playbook — luz natural, voz brasileira, expressão humana e prova de produto que para o
              feed. Clique em qualquer vídeo para assistir com áudio e ver a estrutura aplicada.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar vídeos de demonstração"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-[#1B3B2B]/[0.04] p-1"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = activeFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(option)}
                  className={`h-9 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#FBF9F5] text-[#1B3B2B] shadow-xs"
                      : "text-[#1B3B2B]/70 hover:text-[#1B3B2B]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grade horizontal 9:16 — 5 colunas no desktop para os 5 destaques */}
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {visibleVideos.map((video, idx) => (
            <VideoPreviewCard
              key={video.id}
              video={video}
              index={idx}
              onSelect={(v) => setSelectedVideoId(v.id)}
            />
          ))}
        </div>

        {/* Rodapé de expansão para ver todos os 12 vídeos */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[#1B3B2B]/12 pt-6 sm:flex-row sm:items-center">
          <div className="text-sm text-[#1B3B2B]/70 tabular-nums">
            <span className="font-semibold text-[#1B3B2B]">
              Exibindo {visibleVideos.length} de {KIT_CONFIG.showcaseVideos.length} vídeos reais
            </span>
            <span aria-hidden="true"> · </span>
            <span>Formato vertical 9:16 pronto para TikTok, Reels e Shorts</span>
          </div>

          {activeFilter !== "Todos (12)" ? (
            <button
              type="button"
              onClick={() => setActiveFilter("Todos (12)")}
              className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[#1B3B2B]/20 bg-[#FBF9F5] px-5 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
            >
              Ver todos os 12 vídeos de prova social
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveFilter("Destaques (5)")}
              className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[#1B3B2B]/20 bg-[#FBF9F5] px-5 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
            >
              Voltar aos 5 destaques
            </button>
          )}
        </div>
      </div>

      {/* Modal Player 9:16 com áudio + anatomia do vídeo */}
      {activeModalVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-video-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B2B]/80 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setSelectedVideoId(null)}
        >
          <div
            className="relative grid max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-[#FBF9F5]/25 bg-[#FBF9F5] shadow-2xl md:grid-cols-[minmax(0,360px)_1fr]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Coluna do player vertical 9:16 */}
            <div className="relative flex items-center justify-center bg-[#1B3B2B]">
              <video
                key={activeModalVideo.videoUrl}
                src={activeModalVideo.videoUrl}
                controls
                autoPlay
                playsInline
                className="aspect-[9/16] max-h-[60vh] w-full object-contain md:max-h-[85vh]"
              />

              <button
                type="button"
                onClick={() => handleStepVideo(-1)}
                aria-label="Vídeo anterior"
                className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#1B3B2B]/55 text-[#FBF9F5] backdrop-blur-xs transition-colors hover:bg-[#C9A86A]"
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleStepVideo(1)}
                aria-label="Próximo vídeo"
                className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#1B3B2B]/55 text-[#FBF9F5] backdrop-blur-xs transition-colors hover:bg-[#C9A86A]"
              >
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </div>

            {/* Coluna de anatomia CRO do vídeo */}
            <div className="flex flex-col overflow-y-auto p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#C9A86A] tabular-nums">
                    Demonstração {activeModalIndex + 1} de {KIT_CONFIG.showcaseVideos.length} ·{" "}
                    {activeModalVideo.duration} · {activeModalVideo.category}
                  </p>
                  <h3
                    id="modal-video-title"
                    className="mt-1.5 text-xl font-extrabold leading-snug text-[#1B3B2B] sm:text-2xl"
                  >
                    {activeModalVideo.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#1B3B2B]/70">{activeModalVideo.subtitle}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedVideoId(null)}
                  aria-label="Fechar player"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/5"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 flex items-center gap-2 text-xs font-medium text-[#1B3B2B]/60">
                <Volume2 className="size-4 text-[#C9A86A]" aria-hidden="true" />
                <span>Desejo ativado: {activeModalVideo.desireUsed}</span>
              </div>

              <div className="mt-6 space-y-4 border-t border-[#1B3B2B]/12 pt-5 text-sm">
                <div>
                  <p className="text-xs font-bold text-[#1B3B2B]">0–4s · Pergunta e gancho</p>
                  <p className="mt-1 leading-relaxed text-[#1B3B2B]/70">
                    {activeModalVideo.hookNote}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1B3B2B]">4–7s · Mostra e prova visual</p>
                  <p className="mt-1 leading-relaxed text-[#1B3B2B]/70">
                    {activeModalVideo.proofNote}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1B3B2B]">7–10s · Volta e chamada</p>
                  <p className="mt-1 leading-relaxed text-[#1B3B2B]/70">{activeModalVideo.ctaNote}</p>
                </div>
              </div>

              <div className="mt-auto flex flex-col gap-3 pt-6 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVideoId(null);
                    onJumpToUnlock();
                  }}
                  className="inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-5 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                >
                  Replicar este estilo com o Kit grátis
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
