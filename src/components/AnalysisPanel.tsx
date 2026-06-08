"use client";

import {
  AlertTriangle,
  Loader2,
  MousePointer2,
  Play,
  Ruler,
  Target,
} from "lucide-react";
import type { AnalysisResult, Point2D } from "@/lib/types";

type AnalysisPanelProps = {
  imageLoaded: boolean;
  isAnalyzing: boolean;
  analysisStatus: string;
  manualDiameterPx: string;
  selectedPoints: Point2D[];
  result: AnalysisResult | null;
  onManualDiameterChange: (value: string) => void;
  onAnalyze: () => void;
};

function formatMetric(value: number, fractionDigits = 2): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value);
}

export function AnalysisPanel({
  imageLoaded,
  isAnalyzing,
  analysisStatus,
  manualDiameterPx,
  selectedPoints,
  result,
  onManualDiameterChange,
  onAnalyze,
}: AnalysisPanelProps) {
  const hasManualPoints = selectedPoints.length === 2;
  const hasManualDiameter = Number(manualDiameterPx.replace(",", ".")) > 0;
  const canAnalyze = imageLoaded && !isAnalyzing;

  return (
    <section className="rounded-lg border border-slate-700 bg-graphite-850 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
            Calibração
          </p>
          <h2 className="mt-2 text-lg font-semibold text-white">
            Círculo padrão de 20 cm
          </h2>
        </div>
        <Target className="h-6 w-6 text-cyan-300" aria-hidden="true" />
      </div>

      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-200">
            <Ruler className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            Diâmetro manual em pixels
          </span>
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={manualDiameterPx}
            onChange={(event) => onManualDiameterChange(event.target.value)}
            placeholder="Ex.: 1240"
            className="h-11 w-full rounded-md border border-slate-700 bg-graphite-950 px-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20"
          />
        </label>

        <div className="rounded-md border border-slate-700 bg-graphite-900 p-3">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <MousePointer2 className="h-4 w-4 text-yellow-300" aria-hidden="true" />
            Marcação por dois pontos opostos
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
            <span className="rounded border border-slate-700 px-2 py-2">
              Ponto 1:{" "}
              <strong className="font-semibold text-slate-100">
                {selectedPoints[0]
                  ? `${Math.round(selectedPoints[0].x)}, ${Math.round(selectedPoints[0].y)}`
                  : "pendente"}
              </strong>
            </span>
            <span className="rounded border border-slate-700 px-2 py-2">
              Ponto 2:{" "}
              <strong className="font-semibold text-slate-100">
                {selectedPoints[1]
                  ? `${Math.round(selectedPoints[1].x)}, ${Math.round(selectedPoints[1].y)}`
                  : "pendente"}
              </strong>
            </span>
          </div>
        </div>

        <div className="rounded-md border border-yellow-300/30 bg-yellow-300/10 p-3 text-sm text-yellow-100">
          <div className="flex gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-yellow-300" />
            <p>
              Este protótipo realiza uma análise experimental por imagem. Os resultados
              devem ser comparados com ensaio granulométrico convencional para validação.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!canAnalyze}
          onClick={onAnalyze}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-cyan-300 px-4 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          {isAnalyzing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          {isAnalyzing ? "Processando..." : "Analisar imagem"}
        </button>

        {isAnalyzing ? (
          <div className="rounded-md border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
            {analysisStatus || "Preparando analise local..."}
          </div>
        ) : null}
      </div>

      {result ? (
        <dl className="mt-5 grid gap-3 text-sm">
          <div className="flex items-center justify-between rounded-md border border-slate-700 bg-graphite-900 px-3 py-2">
            <dt className="text-slate-400">Escala</dt>
            <dd className="font-semibold text-white">
              {formatMetric(result.scaleMmPerPixel, 4)} mm/px
            </dd>
          </div>
          <div className="flex items-center justify-between rounded-md border border-slate-700 bg-graphite-900 px-3 py-2">
            <dt className="text-slate-400">Referência</dt>
            <dd className="font-semibold text-cyan-200">
              {result.circle.source === "automatic"
                ? "automática"
                : result.circle.source === "manual-points"
                  ? "dois pontos"
                  : result.circle.source === "manual-diameter"
                    ? "diâmetro manual"
                    : "estimada"}
            </dd>
          </div>
          <div className="flex items-center justify-between rounded-md border border-slate-700 bg-graphite-900 px-3 py-2">
            <dt className="text-slate-400">Diâmetro do círculo</dt>
            <dd className="font-semibold text-white">
              {formatMetric(result.circle.diameterPx, 0)} px
            </dd>
          </div>
        </dl>
      ) : null}

      {(hasManualPoints || hasManualDiameter) && !result ? (
        <p className="mt-4 text-xs text-slate-500">
          A marcação por dois pontos tem prioridade sobre o diâmetro digitado.
        </p>
      ) : null}
    </section>
  );
}
