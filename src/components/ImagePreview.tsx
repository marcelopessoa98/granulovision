"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Circle, Eraser, ImageIcon, ScanSearch } from "lucide-react";
import type { CircleReference, Point2D } from "@/lib/types";

type ImagePreviewProps = {
  imageUrl: string | null;
  annotatedImageUrl?: string;
  selectedPoints: Point2D[];
  circle?: CircleReference;
  onPointSelect: (point: Point2D) => void;
  onClearPoints: () => void;
};

export function ImagePreview({
  imageUrl,
  annotatedImageUrl,
  selectedPoints,
  circle,
  onPointSelect,
  onClearPoints,
}: ImagePreviewProps) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [showAnnotated, setShowAnnotated] = useState(false);
  const displaySrc = showAnnotated && annotatedImageUrl ? annotatedImageUrl : imageUrl;
  const isShowingAnnotated = Boolean(showAnnotated && annotatedImageUrl);
  const manualCircle = useMemo(() => {
    if (selectedPoints.length !== 2) {
      return null;
    }

    const [pointA, pointB] = selectedPoints;
    const radius = Math.hypot(pointA.x - pointB.x, pointA.y - pointB.y) / 2;

    return {
      centerX: (pointA.x + pointB.x) / 2,
      centerY: (pointA.y + pointB.y) / 2,
      radius,
    };
  }, [selectedPoints]);

  useEffect(() => {
    if (annotatedImageUrl) {
      setShowAnnotated(true);
    }
  }, [annotatedImageUrl]);

  function handleImageClick(event: React.MouseEvent<HTMLImageElement>) {
    const image = imageRef.current;

    if (!image || !naturalSize.width || !naturalSize.height || isShowingAnnotated) {
      return;
    }

    const rect = image.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * naturalSize.width;
    const y = ((event.clientY - rect.top) / rect.height) * naturalSize.height;
    onPointSelect({ x, y });
  }

  return (
    <section className="rounded-lg border border-slate-700 bg-graphite-850 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
            Preview
          </p>
          <h2 className="mt-2 text-lg font-semibold text-white">Imagem e referência</h2>
        </div>

        <div className="flex items-center gap-2">
          {annotatedImageUrl ? (
            <div className="grid grid-cols-2 rounded-md border border-slate-700 bg-graphite-900 p-1">
              <button
                type="button"
                onClick={() => setShowAnnotated(false)}
                className={`flex h-9 items-center justify-center rounded px-3 text-xs font-semibold transition ${
                  !showAnnotated ? "bg-cyan-300 text-slate-950" : "text-slate-300"
                }`}
                title="Imagem original"
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setShowAnnotated(true)}
                className={`flex h-9 items-center justify-center rounded px-3 text-xs font-semibold transition ${
                  showAnnotated ? "bg-cyan-300 text-slate-950" : "text-slate-300"
                }`}
                title="Contornos detectados"
              >
                <ScanSearch className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onClearPoints}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-graphite-900 text-slate-300 transition hover:border-cyan-300/70 hover:text-cyan-200"
            title="Limpar marcação manual"
          >
            <Eraser className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-700 bg-graphite-950">
        {displaySrc ? (
          <div className="relative">
            <img
              ref={imageRef}
              src={displaySrc}
              alt="Pré-visualização da amostra"
              className={`h-auto max-h-[62vh] w-full object-contain ${
                isShowingAnnotated ? "cursor-default" : "cursor-crosshair"
              }`}
              onClick={handleImageClick}
              onLoad={(event) => {
                setNaturalSize({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                });
              }}
            />

            {naturalSize.width > 0 && naturalSize.height > 0 ? (
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`}
                preserveAspectRatio="xMidYMid meet"
              >
                {isShowingAnnotated && circle ? (
                  <circle
                    cx={circle.centerX}
                    cy={circle.centerY}
                    r={circle.radiusPx}
                    fill="none"
                    stroke="#22d3ee"
                    strokeDasharray="14 10"
                    strokeWidth={Math.max(3, naturalSize.width / 360)}
                  />
                ) : null}
                {!isShowingAnnotated && manualCircle ? (
                  <circle
                    cx={manualCircle.centerX}
                    cy={manualCircle.centerY}
                    r={manualCircle.radius}
                    fill="rgba(250, 204, 21, 0.08)"
                    stroke="#facc15"
                    strokeWidth={Math.max(3, naturalSize.width / 420)}
                  />
                ) : null}
                {!isShowingAnnotated && selectedPoints.map((point, index) => (
                  <g key={`${point.x}-${point.y}-${index}`}>
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={Math.max(7, naturalSize.width / 160)}
                      fill="#facc15"
                      stroke="#111827"
                      strokeWidth={Math.max(2, naturalSize.width / 700)}
                    />
                    <text
                      x={point.x}
                      y={point.y - Math.max(13, naturalSize.width / 100)}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize={Math.max(18, naturalSize.width / 42)}
                      fontWeight="700"
                    >
                      {index + 1}
                    </text>
                  </g>
                ))}
              </svg>
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-80 flex-col items-center justify-center px-6 text-center text-slate-500">
            <Circle className="h-12 w-12 text-slate-600" aria-hidden="true" />
            <p className="mt-4 text-sm">A imagem carregada aparecerá aqui.</p>
          </div>
        )}
      </div>

      {imageUrl ? (
        <div className="mt-4 grid gap-3 text-sm text-slate-300 sm:grid-cols-2">
          <div className="rounded-md border border-slate-700 bg-graphite-900 px-3 py-2">
            Pontos do círculo:{" "}
            <span className="font-semibold text-white">{selectedPoints.length}/2</span>
          </div>
          <div className="rounded-md border border-slate-700 bg-graphite-900 px-3 py-2">
            Modo atual:{" "}
            <span className="font-semibold text-cyan-200">
              {selectedPoints.length === 2 ? "marcação manual" : "detecção automática"}
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
