import type { GranulometryRange, Particle } from "./types";

type RangeDefinition = Omit<GranulometryRange, "count" | "percentage">;

export const GRANULOMETRY_RANGES: RangeDefinition[] = [
  {
    id: "lt-015",
    name: "Muito fino",
    label: "< 0,15 mm",
    minDiameterMm: null,
    maxDiameterMm: 0.15,
    color: "#67e8f9",
  },
  {
    id: "015-030",
    name: "Fino",
    label: "0,15 a 0,30 mm",
    minDiameterMm: 0.15,
    maxDiameterMm: 0.3,
    color: "#22d3ee",
  },
  {
    id: "030-060",
    name: "Médio",
    label: "0,30 a 0,60 mm",
    minDiameterMm: 0.3,
    maxDiameterMm: 0.6,
    color: "#38bdf8",
  },
  {
    id: "060-120",
    name: "Grosso",
    label: "0,60 a 1,20 mm",
    minDiameterMm: 0.6,
    maxDiameterMm: 1.2,
    color: "#60a5fa",
  },
  {
    id: "120-240",
    name: "Muito grosso",
    label: "1,20 a 2,40 mm",
    minDiameterMm: 1.2,
    maxDiameterMm: 2.4,
    color: "#818cf8",
  },
  {
    id: "gt-240",
    name: "Acima da faixa",
    label: "> 2,40 mm",
    minDiameterMm: 2.4,
    maxDiameterMm: null,
    color: "#facc15",
  },
];

export function classifyDiameter(diameterMm: number): RangeDefinition {
  return (
    GRANULOMETRY_RANGES.find((range) => {
      const meetsMinimum =
        range.minDiameterMm === null || diameterMm >= range.minDiameterMm;
      const meetsMaximum =
        range.maxDiameterMm === null || diameterMm < range.maxDiameterMm;

      return meetsMinimum && meetsMaximum;
    }) ?? GRANULOMETRY_RANGES[GRANULOMETRY_RANGES.length - 1]
  );
}

export function buildGranulometryDistribution(
  particles: Particle[],
): GranulometryRange[] {
  return GRANULOMETRY_RANGES.map((range) => {
    const count = particles.filter((particle) => particle.rangeId === range.id).length;
    const percentage =
      particles.length === 0 ? 0 : Number(((count / particles.length) * 100).toFixed(2));

    return {
      ...range,
      count,
      percentage,
    };
  });
}

export function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
