export type CircleSource =
  | "automatic"
  | "manual-points"
  | "manual-diameter"
  | "estimated-fallback";

export type Point2D = {
  x: number;
  y: number;
};

export type CircleReference = {
  centerX: number;
  centerY: number;
  radiusPx: number;
  diameterPx: number;
  source: CircleSource;
  confidence: number;
};

export type Particle = {
  id: number;
  areaPx: number;
  areaMm2: number;
  perimeterPx: number;
  equivalentDiameterPx: number;
  equivalentDiameterMm: number;
  centroidX: number;
  centroidY: number;
  rangeId: string;
  rangeName: string;
  rangeLabel: string;
};

export type GranulometryRange = {
  id: string;
  name: string;
  label: string;
  minDiameterMm: number | null;
  maxDiameterMm: number | null;
  count: number;
  percentage: number;
  color: string;
};

export type AnalysisOptions = {
  manualDiameterPx?: number | null;
  manualCirclePoints?: Point2D[];
  minAreaPx?: number;
};

export type AnalysisResult = {
  particles: Particle[];
  ranges: GranulometryRange[];
  totalParticles: number;
  averageAreaPx: number;
  averageAreaMm2: number;
  averageDiameterPx: number;
  averageDiameterMm: number;
  minDiameterMm: number;
  maxDiameterMm: number;
  smallestParticle: Particle | null;
  largestParticle: Particle | null;
  circle: CircleReference;
  scaleMmPerPixel: number;
  imageWidth: number;
  imageHeight: number;
  annotatedImageUrl: string;
  processingNotes: string[];
};
