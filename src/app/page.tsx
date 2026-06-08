"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  CircleDot,
  FlaskConical,
  Gauge,
  ImageIcon,
  ListChecks,
  Microscope,
  Ruler,
  Upload,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnalysisPanel } from "@/components/AnalysisPanel";
import { GranulometryChart } from "@/components/GranulometryChart";
import { ImagePreview } from "@/components/ImagePreview";
import { ImageUploader } from "@/components/ImageUploader";
import { ResultsTable } from "@/components/ResultsTable";
import { analyzeImage } from "@/lib/imageAnalysis";
import type { AnalysisResult, Point2D } from "@/lib/types";

type Step = {
  label: string;
  icon: LucideIcon;
};

const steps: Step[] = [
  { label: "Preparação da amostra", icon: FlaskConical },
  { label: "Captura da imagem", icon: Camera },
  { label: "Upload", icon: Upload },
  { label: "Análise", icon: Microscope },
  { label: "Resultado", icon: BarChart3 },
];

const preparationItems = [
  {
    title: "Massa da amostra",
    detail: "Use exatamente 10 g de areia.",
    icon: Gauge,
  },
  {
    title: "Área útil",
    detail: "Espalhe a areia dentro de um círculo de 20 cm de diâmetro.",
    icon: CircleDot,
  },
  {
    title: "Distribuição dos grãos",
    detail: "Evite sobreposição e mantenha os grãos visíveis individualmente.",
    icon: ListChecks,
  },
  {
    title: "Fundo e iluminação",
    detail: "Use fundo branco ou fosco, sem sombras, reflexos ou inclinação.",
    icon: ImageIcon,
  },
  {
    title: "Posição da câmera",
    detail: "Fotografe de cima, com o celular paralelo à amostra.",
    icon: Camera,
  },
  {
    title: "Altura recomendada",
    detail: "Mínima 35 cm, máxima 50 cm, ideal 40 cm.",
    icon: Ruler,
  },
];

function formatMetric(value: number, fractionDigits = 2): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value);
}

function getProgressIndex(
  imageUrl: string | null,
  isAnalyzing: boolean,
  result: AnalysisResult | null,
) {
  if (result) {
    return 4;
  }

  if (isAnalyzing) {
    return 3;
  }

  if (imageUrl) {
    return 2;
  }

  return 0;
}

function MetricCard({
  label,
  value,
  helper,
  icon: Icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-lg border border-slate-700 bg-graphite-850 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
            {label}
          </p>
          <p className="mt-3 text-2xl font-bold text-white">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-md border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-4 text-sm text-slate-400">{helper}</p>
    </div>
  );
}

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [manualDiameterPx, setManualDiameterPx] = useState("");
  const [selectedPoints, setSelectedPoints] = useState<Point2D[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  const progressIndex = getProgressIndex(imageUrl, isAnalyzing, result);
  const progressPercent = useMemo(
    () => (progressIndex / (steps.length - 1)) * 100,
    [progressIndex],
  );

  function handleImageSelected(file: File) {
    const nextUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setImageUrl(nextUrl);
    setSelectedPoints([]);
    setManualDiameterPx("");
    setResult(null);
    setAnalysisStatus("");
    setError(null);
  }

  function handlePointSelect(point: Point2D) {
    setSelectedPoints((currentPoints) =>
      currentPoints.length >= 2 ? [point] : [...currentPoints, point],
    );
    setResult(null);
    setAnalysisStatus("");
    setError(null);
  }

  async function handleAnalyze() {
    if (!imageUrl) {
      return;
    }

    setIsAnalyzing(true);
    setAnalysisStatus("Preparando imagem e calibracao...");
    setError(null);

    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });

      setAnalysisStatus("Segmentando graos dentro do circulo...");
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });

      const parsedDiameter = Number(manualDiameterPx.replace(",", "."));
      const analysis = await analyzeImage(imageUrl, {
        manualCirclePoints: selectedPoints.length === 2 ? selectedPoints : undefined,
        manualDiameterPx:
          Number.isFinite(parsedDiameter) && parsedDiameter > 0 ? parsedDiameter : null,
      });

      setAnalysisStatus("Finalizando resultados...");
      setResult(analysis);
    } catch (analysisError) {
      setResult(null);
      setError(
        analysisError instanceof Error
          ? analysisError.message
          : "Falha inesperada ao processar a imagem.",
      );
    } finally {
      setIsAnalyzing(false);
      setAnalysisStatus("");
    }
  }

  const metricCards = result
    ? [
        {
          label: "Partículas",
          value: String(result.totalParticles),
          helper: "Contornos válidos dentro do círculo útil.",
          icon: Activity,
        },
        {
          label: "Diâmetro médio",
          value: `${formatMetric(result.averageDiameterMm, 3)} mm`,
          helper: `${formatMetric(result.averageDiameterPx, 1)} px de diâmetro equivalente.`,
          icon: Microscope,
        },
        {
          label: "Área média",
          value: `${formatMetric(result.averageAreaMm2, 3)} mm²`,
          helper: `${formatMetric(result.averageAreaPx, 1)} px² por partícula.`,
          icon: Gauge,
        },
        {
          label: "Maior partícula",
          value: `${formatMetric(result.maxDiameterMm, 3)} mm`,
          helper: result.largestParticle
            ? `Partícula #${result.largestParticle.id}`
            : "Sem partícula válida.",
          icon: Ruler,
        },
        {
          label: "Menor partícula",
          value: `${formatMetric(result.minDiameterMm, 3)} mm`,
          helper: result.smallestParticle
            ? `Partícula #${result.smallestParticle.id}`
            : "Sem partícula válida.",
          icon: Ruler,
        },
        {
          label: "Escala usada",
          value: `${formatMetric(result.scaleMmPerPixel, 4)} mm/px`,
          helper: "Baseada no círculo de 200 mm.",
          icon: CircleDot,
        },
      ]
    : [];

  return (
    <div className="min-h-screen bg-graphite-950 text-slate-100 technical-grid">
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-72 border-r border-slate-800 bg-graphite-900/95 px-5 py-6 backdrop-blur lg:block">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-cyan-300 text-slate-950">
            <Microscope className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-lg font-bold text-white">GranuloVision</p>
            <p className="text-xs text-slate-400">Laboratório por imagem</p>
          </div>
        </div>

        <div className="mt-8">
          <div className="h-1.5 rounded-full bg-slate-800">
            <div
              className="h-1.5 rounded-full bg-cyan-300 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-3 text-xs font-medium text-slate-400">
            Progresso: {formatMetric(progressPercent, 0)}%
          </p>
        </div>

        <nav className="mt-8 space-y-2">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isComplete = index < progressIndex || result !== null;
            const isActive = index === progressIndex && !result;

            return (
              <div
                key={step.label}
                className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-sm transition ${
                  isActive
                    ? "border-cyan-300/40 bg-cyan-300/10 text-cyan-100"
                    : isComplete
                      ? "border-slate-700 bg-graphite-850 text-slate-200"
                      : "border-transparent text-slate-500"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="font-medium">{step.label}</span>
                {isComplete ? (
                  <CheckCircle2 className="ml-auto h-4 w-4 text-cyan-300" />
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="mt-8 rounded-lg border border-yellow-300/30 bg-yellow-300/10 p-4 text-xs leading-relaxed text-yellow-100">
          Medidas em milímetros são estimadas pelo círculo de 20 cm. A calibração
          metrológica ainda depende de validação convencional.
        </div>
      </aside>

      <main className="px-4 pb-28 pt-4 sm:px-6 lg:ml-72 lg:px-8 lg:pb-10">
        <header className="rounded-lg border border-slate-800 bg-graphite-900/90 px-5 py-6 shadow-glow backdrop-blur sm:px-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-cyan-300 text-slate-950 lg:hidden">
                  <Microscope className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
                    Protótipo técnico
                  </p>
                  <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
                    GranuloVision
                  </h1>
                </div>
              </div>
              <p className="mt-4 max-w-3xl text-base text-slate-300">
                Análise granulométrica experimental por imagem, executada no navegador
                com OpenCV.js e escala estimada pelo círculo de referência de 20 cm.
              </p>
            </div>

            <div className="grid gap-2 text-sm text-slate-300 sm:grid-cols-3 xl:min-w-[520px]">
              <div className="rounded-md border border-slate-700 bg-graphite-850 px-3 py-3">
                <span className="block text-xs uppercase tracking-[0.12em] text-slate-500">
                  Amostra
                </span>
                <strong className="mt-1 block text-white">10 g</strong>
              </div>
              <div className="rounded-md border border-slate-700 bg-graphite-850 px-3 py-3">
                <span className="block text-xs uppercase tracking-[0.12em] text-slate-500">
                  Círculo
                </span>
                <strong className="mt-1 block text-white">20 cm</strong>
              </div>
              <div className="rounded-md border border-slate-700 bg-graphite-850 px-3 py-3">
                <span className="block text-xs uppercase tracking-[0.12em] text-slate-500">
                  Execução
                </span>
                <strong className="mt-1 block text-white">100% local</strong>
              </div>
            </div>
          </div>
        </header>

        <section className="mt-6 rounded-lg border border-slate-700 bg-graphite-850 p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
                Preparação da amostra
              </p>
              <h2 className="mt-2 text-xl font-semibold text-white">
                Protocolo de captura
              </h2>
            </div>
            <div className="rounded-md border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm font-semibold text-cyan-100">
              A imagem deve conter todo o círculo de 20 cm visível.
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {preparationItems.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-md border border-slate-700 bg-graphite-900 p-4"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-5 w-5 text-cyan-300" aria-hidden="true" />
                    <h3 className="font-semibold text-white">{item.title}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-400">{item.detail}</p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <ImageUploader
              selectedFileName={selectedFile?.name}
              onImageSelected={handleImageSelected}
            />

            <ImagePreview
              imageUrl={imageUrl}
              annotatedImageUrl={result?.annotatedImageUrl}
              selectedPoints={selectedPoints}
              circle={result?.circle}
              onPointSelect={handlePointSelect}
              onClearPoints={() => {
                setSelectedPoints([]);
                setResult(null);
              }}
            />
          </div>

          <AnalysisPanel
            imageLoaded={Boolean(imageUrl)}
            isAnalyzing={isAnalyzing}
            analysisStatus={analysisStatus}
            manualDiameterPx={manualDiameterPx}
            selectedPoints={selectedPoints}
            result={result}
            onManualDiameterChange={(value) => {
              setManualDiameterPx(value);
              setResult(null);
            }}
            onAnalyze={handleAnalyze}
          />
        </div>

        {error ? (
          <div className="mt-6 rounded-lg border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-100">
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-red-300" />
              <p>{error}</p>
            </div>
          </div>
        ) : null}

        {result ? (
          <section className="mt-6 space-y-6">
            {result.processingNotes.length > 0 ? (
              <div className="rounded-lg border border-yellow-300/30 bg-yellow-300/10 p-4 text-sm text-yellow-100">
                <div className="flex gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-yellow-300" />
                  <div className="space-y-2">
                    {result.processingNotes.map((note) => (
                      <p key={note}>{note}</p>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {metricCards.map((card) => (
                <MetricCard key={card.label} {...card} />
              ))}
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_520px]">
              <GranulometryChart ranges={result.ranges} />
              <ResultsTable result={result} />
            </div>
          </section>
        ) : (
          <section className="mt-6 rounded-lg border border-slate-800 bg-graphite-900/80 p-6 text-sm text-slate-400">
            <div className="flex items-start gap-3">
              <Activity className="mt-0.5 h-5 w-5 flex-none text-cyan-300" />
              <p>
                Após carregar a foto, use a detecção automática do círculo ou marque dois
                pontos opostos na imagem. A análise considera somente grãos visíveis
                dentro da área circular.
              </p>
            </div>
          </section>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800 bg-graphite-900/95 px-3 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isComplete = index < progressIndex || result !== null;
            const isActive = index === progressIndex && !result;

            return (
              <div
                key={step.label}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-1 py-1 text-[10px] font-medium ${
                  isActive
                    ? "text-cyan-200"
                    : isComplete
                      ? "text-white"
                      : "text-slate-500"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="max-w-full truncate">{step.label.split(" ")[0]}</span>
              </div>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
