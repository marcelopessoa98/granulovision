"use client";

import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import type { GranulometryRange } from "@/lib/types";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

type GranulometryChartProps = {
  ranges: GranulometryRange[];
};

export function GranulometryChart({ ranges }: GranulometryChartProps) {
  const data = {
    labels: ranges.map((range) => range.label),
    datasets: [
      {
        label: "Percentual",
        data: ranges.map((range) => range.percentage),
        backgroundColor: ranges.map((range) => range.color),
        borderRadius: 5,
        borderSkipped: false,
      },
    ],
  };

  return (
    <section className="rounded-lg border border-slate-700 bg-graphite-850 p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
          Distribuição
        </p>
        <h2 className="mt-2 text-lg font-semibold text-white">
          Curva granulométrica experimental
        </h2>
      </div>

      <div className="mt-5 h-80">
        <Bar
          data={data}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                labels: {
                  color: "#cbd5e1",
                  boxWidth: 12,
                },
              },
              tooltip: {
                callbacks: {
                  label: (context) => {
                    const value =
                      typeof context.parsed.y === "number" ? context.parsed.y : 0;

                    return `${value.toFixed(2)}%`;
                  },
                },
              },
            },
            scales: {
              x: {
                grid: {
                  color: "rgba(148, 163, 184, 0.12)",
                },
                ticks: {
                  color: "#cbd5e1",
                  maxRotation: 0,
                  minRotation: 0,
                },
              },
              y: {
                beginAtZero: true,
                suggestedMax: 100,
                grid: {
                  color: "rgba(148, 163, 184, 0.12)",
                },
                ticks: {
                  color: "#cbd5e1",
                  callback: (value) => `${value}%`,
                },
              },
            },
          }}
        />
      </div>
    </section>
  );
}
