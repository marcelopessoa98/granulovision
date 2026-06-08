import type { AnalysisResult } from "@/lib/types";

type ResultsTableProps = {
  result: AnalysisResult;
};

function formatMetric(value: number, fractionDigits = 2): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value);
}

export function ResultsTable({ result }: ResultsTableProps) {
  return (
    <section className="rounded-lg border border-slate-700 bg-graphite-850 p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
          Tabela técnica
        </p>
        <h2 className="mt-2 text-lg font-semibold text-white">
          Percentual por faixa aproximada
        </h2>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-xs uppercase tracking-[0.14em] text-slate-400">
              <th className="py-3 pr-4 font-semibold">Classe</th>
              <th className="py-3 pr-4 font-semibold">Faixa</th>
              <th className="py-3 pr-4 font-semibold">Partículas</th>
              <th className="py-3 pr-4 font-semibold">Percentual</th>
            </tr>
          </thead>
          <tbody>
            {result.ranges.map((range) => (
              <tr key={range.id} className="border-b border-slate-800 text-slate-200">
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: range.color }}
                    />
                    <span className="font-medium text-white">{range.name}</span>
                  </div>
                </td>
                <td className="py-3 pr-4 text-slate-300">{range.label}</td>
                <td className="py-3 pr-4 text-slate-300">{range.count}</td>
                <td className="py-3 pr-4 font-semibold text-cyan-200">
                  {formatMetric(range.percentage)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
