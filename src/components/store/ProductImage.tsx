import { useState } from "react";

export function ProductImage({
  src,
  alt,
  fallbackTitle,
  className = "",
  width,
  height,
  loading = "lazy",
}: {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#1B3B2B]/[0.04] p-6 text-center text-[#1B3B2B] ${className}`}
      >
        <img src="/lacre/symbol.svg" alt="" width={36} height={36} className="mb-3 opacity-80" />
        <p className="text-sm font-bold leading-snug">{fallbackTitle}</p>
        <p className="mt-1 text-xs text-[#1B3B2B]/60">Imagem do produto em preparação</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
