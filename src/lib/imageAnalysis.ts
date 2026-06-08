import { average, buildGranulometryDistribution, classifyDiameter } from "./granulometry";
import type {
  AnalysisOptions,
  AnalysisResult,
  CircleReference,
  Particle,
  Point2D,
} from "./types";

type OpenCv = Record<string, any>;

let openCvPromise: Promise<OpenCv> | null = null;
const MAX_ANALYSIS_DIMENSION = 1100;
const OPENCV_READY_TIMEOUT_MS = 15000;

type CanvasSource = {
  canvas: HTMLCanvasElement;
  scale: number;
};

function isOpenCvReady(cv: OpenCv): boolean {
  if (!cv?.Mat || !cv.imread || !cv.Mat?.zeros) {
    return false;
  }

  try {
    const probe = new cv.Mat(1, 1, cv.CV_8UC1);
    probe.delete();
    return true;
  } catch {
    return false;
  }
}

function waitForOpenCvRuntime(cv: OpenCv): Promise<OpenCv> {
  if (isOpenCvReady(cv)) {
    return Promise.resolve(cv);
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let intervalId: number | undefined;
    const startedAt = Date.now();
    const previousInitializer = cv.onRuntimeInitialized;

    const finish = () => {
      if (settled) {
        return;
      }

      if (isOpenCvReady(cv)) {
        settled = true;
        if (intervalId !== undefined) {
          window.clearInterval(intervalId);
        }
        resolve(cv);
      }
    };

    intervalId = window.setInterval(() => {
      if (Date.now() - startedAt > OPENCV_READY_TIMEOUT_MS) {
        settled = true;
        window.clearInterval(intervalId);
        reject(
          new Error(
            "OpenCV.js demorou para inicializar. Recarregue a página e tente uma imagem menor.",
          ),
        );
        return;
      }

      finish();
    }, 100);

    cv.onRuntimeInitialized = () => {
      if (typeof previousInitializer === "function") {
        previousInitializer();
      }
      finish();
    };
  });
}

async function loadOpenCv(): Promise<OpenCv> {
  if (typeof window === "undefined") {
    throw new Error("OpenCV.js deve ser carregado apenas no navegador.");
  }

  if (!openCvPromise) {
    openCvPromise = import("@techstark/opencv-js")
      .then(async (module) => {
        const candidate = (module as { default?: unknown }).default ?? module;
        const cv = candidate as OpenCv;

        return waitForOpenCvRuntime(cv);
      })
      .catch((error) => {
        openCvPromise = null;
        throw error;
      });
  }

  return openCvPromise;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não foi possível carregar a imagem."));
    image.src = src;
  });
}

function drawImageToCanvas(image: HTMLImageElement): CanvasSource {
  const largestDimension = Math.max(image.naturalWidth, image.naturalHeight);
  const scale =
    largestDimension > MAX_ANALYSIS_DIMENSION
      ? MAX_ANALYSIS_DIMENSION / largestDimension
      : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D não está disponível neste navegador.");
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, scale };
}

function scaleOptionsToCanvas(
  options: AnalysisOptions,
  scale: number,
): AnalysisOptions {
  return {
    ...options,
    manualDiameterPx: options.manualDiameterPx
      ? options.manualDiameterPx * scale
      : options.manualDiameterPx,
    manualCirclePoints: options.manualCirclePoints?.map((point) => ({
      x: point.x * scale,
      y: point.y * scale,
    })),
  };
}

function distanceBetween(pointA: Point2D, pointB: Point2D): number {
  return Math.hypot(pointA.x - pointB.x, pointA.y - pointB.y);
}

function resolveManualCircle(
  imageWidth: number,
  imageHeight: number,
  options: AnalysisOptions,
): CircleReference | null {
  const points = options.manualCirclePoints?.slice(0, 2) ?? [];

  if (points.length === 2) {
    const diameterPx = distanceBetween(points[0], points[1]);

    if (diameterPx > 2) {
      return {
        centerX: (points[0].x + points[1].x) / 2,
        centerY: (points[0].y + points[1].y) / 2,
        radiusPx: diameterPx / 2,
        diameterPx,
        source: "manual-points",
        confidence: 1,
      };
    }
  }

  if (options.manualDiameterPx && options.manualDiameterPx > 2) {
    return {
      centerX: imageWidth / 2,
      centerY: imageHeight / 2,
      radiusPx: options.manualDiameterPx / 2,
      diameterPx: options.manualDiameterPx,
      source: "manual-diameter",
      confidence: 0.7,
    };
  }

  return null;
}

function detectReferenceCircle(
  cv: OpenCv,
  gray: any,
  imageWidth: number,
  imageHeight: number,
): CircleReference | null {
  const minDimension = Math.min(imageWidth, imageHeight);
  const circles = new cv.Mat();
  const houghBlur = new cv.Mat();

  try {
    cv.GaussianBlur(gray, houghBlur, new cv.Size(9, 9), 2, 2, cv.BORDER_DEFAULT);
    cv.HoughCircles(
      houghBlur,
      circles,
      cv.HOUGH_GRADIENT,
      1.2,
      Math.round(minDimension / 2),
      120,
      28,
      Math.round(minDimension * 0.25),
      Math.round(minDimension * 0.55),
    );

    if (circles.cols <= 0 || !circles.data32F?.length) {
      return null;
    }

    let bestCircle: CircleReference | null = null;

    for (let index = 0; index < circles.cols; index += 1) {
      const offset = index * 3;
      const centerX = circles.data32F[offset];
      const centerY = circles.data32F[offset + 1];
      const radiusPx = circles.data32F[offset + 2];

      if (!Number.isFinite(radiusPx) || radiusPx <= 0) {
        continue;
      }

      const circle: CircleReference = {
        centerX,
        centerY,
        radiusPx,
        diameterPx: radiusPx * 2,
        source: "automatic",
        confidence: 0.86,
      };

      if (!bestCircle || circle.radiusPx > bestCircle.radiusPx) {
        bestCircle = circle;
      }
    }

    return bestCircle;
  } catch {
    return null;
  } finally {
    houghBlur.delete();
    circles.delete();
  }
}

function buildFallbackCircle(imageWidth: number, imageHeight: number): CircleReference {
  const diameterPx = Math.min(imageWidth, imageHeight) * 0.9;

  return {
    centerX: imageWidth / 2,
    centerY: imageHeight / 2,
    radiusPx: diameterPx / 2,
    diameterPx,
    source: "estimated-fallback",
    confidence: 0.35,
  };
}

function getBrightness(data: Uint8ClampedArray, pixelOffset: number): number {
  return (
    data[pixelOffset] * 0.299 +
    data[pixelOffset + 1] * 0.587 +
    data[pixelOffset + 2] * 0.114
  );
}

function detectReferenceCircleFromCanvas(
  imageData: ImageData,
  imageWidth: number,
  imageHeight: number,
): CircleReference | null {
  const { data } = imageData;
  const totalPixels = imageWidth * imageHeight;
  const darkMask = new Uint8Array(totalPixels);
  const minDimension = Math.min(imageWidth, imageHeight);
  const minimumCircleWidth = minDimension * 0.46;
  const queue = new Int32Array(totalPixels);

  for (let pixelIndex = 0; pixelIndex < totalPixels; pixelIndex += 1) {
    const offset = pixelIndex * 4;
    const brightness = getBrightness(data, offset);

    if (brightness < 82) {
      darkMask[pixelIndex] = 1;
    }
  }

  let bestCircle:
    | (CircleReference & { componentArea: number; boxWidth: number; boxHeight: number })
    | null = null;

  for (let pixelIndex = 0; pixelIndex < totalPixels; pixelIndex += 1) {
    if (!darkMask[pixelIndex]) {
      continue;
    }

    let head = 0;
    let tail = 0;
    let area = 0;
    let minX = imageWidth;
    let minY = imageHeight;
    let maxX = 0;
    let maxY = 0;

    darkMask[pixelIndex] = 0;
    queue[tail] = pixelIndex;
    tail += 1;

    while (head < tail) {
      const current = queue[head];
      head += 1;
      area += 1;

      const x = current % imageWidth;
      const y = Math.floor(current / imageWidth);

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const left = current - 1;
      const right = current + 1;
      const up = current - imageWidth;
      const down = current + imageWidth;

      if (x > 0 && darkMask[left]) {
        darkMask[left] = 0;
        queue[tail] = left;
        tail += 1;
      }
      if (x < imageWidth - 1 && darkMask[right]) {
        darkMask[right] = 0;
        queue[tail] = right;
        tail += 1;
      }
      if (y > 0 && darkMask[up]) {
        darkMask[up] = 0;
        queue[tail] = up;
        tail += 1;
      }
      if (y < imageHeight - 1 && darkMask[down]) {
        darkMask[down] = 0;
        queue[tail] = down;
        tail += 1;
      }
    }

    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    const ratio = boxWidth / Math.max(1, boxHeight);
    const isLargeCircleCandidate =
      boxWidth >= minimumCircleWidth &&
      boxHeight >= minimumCircleWidth * 0.72 &&
      ratio >= 0.72 &&
      ratio <= 1.38;

    if (!isLargeCircleCandidate) {
      continue;
    }

    const diameterPx = (boxWidth + boxHeight) / 2;
    const candidate = {
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      radiusPx: diameterPx / 2,
      diameterPx,
      source: "automatic" as const,
      confidence: 0.78,
      componentArea: area,
      boxWidth,
      boxHeight,
    };

    if (
      !bestCircle ||
      candidate.diameterPx > bestCircle.diameterPx ||
      candidate.componentArea > bestCircle.componentArea
    ) {
      bestCircle = candidate;
    }
  }

  if (!bestCircle) {
    return null;
  }

  const { componentArea: _componentArea, boxWidth: _boxWidth, boxHeight: _boxHeight, ...circle } =
    bestCircle;

  return circle;
}

function estimatePaperBrightness(
  imageData: ImageData,
  circle: CircleReference,
): number {
  const { data, width, height } = imageData;
  const histogram = new Uint32Array(256);
  const innerRadius = circle.radiusPx * 0.86;
  const innerRadiusSquared = innerRadius * innerRadius;
  const minX = Math.max(0, Math.floor(circle.centerX - innerRadius));
  const maxX = Math.min(width - 1, Math.ceil(circle.centerX + innerRadius));
  const minY = Math.max(0, Math.floor(circle.centerY - innerRadius));
  const maxY = Math.min(height - 1, Math.ceil(circle.centerY + innerRadius));
  let samples = 0;

  for (let y = minY; y <= maxY; y += 2) {
    const dy = y - circle.centerY;

    for (let x = minX; x <= maxX; x += 2) {
      const dx = x - circle.centerX;

      if (dx * dx + dy * dy > innerRadiusSquared) {
        continue;
      }

      const pixelIndex = y * width + x;
      const brightness = Math.round(getBrightness(data, pixelIndex * 4));

      histogram[brightness] += 1;
      samples += 1;
    }
  }

  if (samples === 0) {
    return 220;
  }

  const target = samples * 0.78;
  let accumulated = 0;

  for (let brightness = 0; brightness < histogram.length; brightness += 1) {
    accumulated += histogram[brightness];

    if (accumulated >= target) {
      return brightness;
    }
  }

  return 220;
}

function buildParticleMask(
  imageData: ImageData,
  circle: CircleReference,
): Uint8Array {
  const { data, width, height } = imageData;
  const totalPixels = width * height;
  const mask = new Uint8Array(totalPixels);
  const paperBrightness = estimatePaperBrightness(imageData, circle);
  const brightnessLimit = Math.max(130, Math.min(222, paperBrightness - 18));
  const innerRadius = Math.max(1, circle.radiusPx - Math.max(6, circle.radiusPx * 0.025));
  const innerRadiusSquared = innerRadius * innerRadius;
  const minX = Math.max(0, Math.floor(circle.centerX - innerRadius));
  const maxX = Math.min(width - 1, Math.ceil(circle.centerX + innerRadius));
  const minY = Math.max(0, Math.floor(circle.centerY - innerRadius));
  const maxY = Math.min(height - 1, Math.ceil(circle.centerY + innerRadius));

  for (let y = minY; y <= maxY; y += 1) {
    const dy = y - circle.centerY;

    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - circle.centerX;

      if (dx * dx + dy * dy > innerRadiusSquared) {
        continue;
      }

      const pixelIndex = y * width + x;
      const offset = pixelIndex * 4;
      const red = data[offset];
      const green = data[offset + 1];
      const blue = data[offset + 2];
      const brightness = red * 0.299 + green * 0.587 + blue * 0.114;
      const maxChannel = Math.max(red, green, blue);
      const minChannel = Math.min(red, green, blue);
      const chroma = maxChannel - minChannel;
      const warmSand = red > blue + 8 && green > blue + 2 && red > 80;
      const darkerThanPaper = brightness < brightnessLimit;
      const coloredGrain = chroma > 15 && brightness < paperBrightness + 3 && warmSand;
      const darkGrain = brightness < 145 && chroma > 8;

      if (darkerThanPaper || coloredGrain || darkGrain) {
        mask[pixelIndex] = 1;
      }
    }
  }

  return mask;
}

function extractParticlesFromMask(
  mask: Uint8Array,
  imageWidth: number,
  imageHeight: number,
  circle: CircleReference,
  scaleMmPerPixel: number,
  minimumAreaPx: number,
): Particle[] {
  const totalPixels = imageWidth * imageHeight;
  const queue = new Int32Array(totalPixels);
  const particles: Particle[] = [];

  for (let pixelIndex = 0; pixelIndex < totalPixels; pixelIndex += 1) {
    if (!mask[pixelIndex]) {
      continue;
    }

    let head = 0;
    let tail = 0;
    let areaPx = 0;
    let perimeterPx = 0;
    let sumX = 0;
    let sumY = 0;

    mask[pixelIndex] = 0;
    queue[tail] = pixelIndex;
    tail += 1;

    while (head < tail) {
      const current = queue[head];
      head += 1;
      areaPx += 1;

      const x = current % imageWidth;
      const y = Math.floor(current / imageWidth);

      sumX += x;
      sumY += y;

      const neighbors = [
        x > 0 ? current - 1 : -1,
        x < imageWidth - 1 ? current + 1 : -1,
        y > 0 ? current - imageWidth : -1,
        y < imageHeight - 1 ? current + imageWidth : -1,
      ];

      for (const neighbor of neighbors) {
        if (neighbor < 0) {
          perimeterPx += 1;
          continue;
        }

        if (mask[neighbor]) {
          mask[neighbor] = 0;
          queue[tail] = neighbor;
          tail += 1;
        } else {
          perimeterPx += 1;
        }
      }
    }

    if (areaPx < minimumAreaPx) {
      continue;
    }

    const centroidX = sumX / areaPx;
    const centroidY = sumY / areaPx;

    if (!isInsideCircle({ x: centroidX, y: centroidY }, circle)) {
      continue;
    }

    const equivalentDiameterPx = Math.sqrt((4 * areaPx) / Math.PI);
    const equivalentDiameterMm = equivalentDiameterPx * scaleMmPerPixel;
    const areaMm2 = areaPx * scaleMmPerPixel * scaleMmPerPixel;
    const range = classifyDiameter(equivalentDiameterMm);

    particles.push({
      id: particles.length + 1,
      areaPx,
      areaMm2,
      perimeterPx,
      equivalentDiameterPx,
      equivalentDiameterMm,
      centroidX,
      centroidY,
      rangeId: range.id,
      rangeName: range.name,
      rangeLabel: range.label,
    });
  }

  return particles;
}

function createCanvasAnnotatedImage(
  sourceCanvas: HTMLCanvasElement,
  circle: CircleReference,
  particles: Particle[],
): string {
  const canvas = document.createElement("canvas");
  canvas.width = sourceCanvas.width;
  canvas.height = sourceCanvas.height;

  const context = canvas.getContext("2d");

  if (!context) {
    return sourceCanvas.toDataURL("image/png");
  }

  context.drawImage(sourceCanvas, 0, 0);
  context.lineWidth = Math.max(3, canvas.width / 260);
  context.strokeStyle = "#22d3ee";
  context.setLineDash([14, 10]);
  context.beginPath();
  context.arc(circle.centerX, circle.centerY, circle.radiusPx, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = "rgba(250, 204, 21, 0.58)";
  context.strokeStyle = "rgba(15, 23, 42, 0.72)";
  context.lineWidth = 1;

  for (const particle of particles) {
    const radius = Math.max(1.5, Math.min(8, particle.equivalentDiameterPx / 2));
    context.beginPath();
    context.arc(particle.centroidX, particle.centroidY, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  }

  return canvas.toDataURL("image/png");
}

async function analyzeImageWithCanvas(
  imageSrc: string,
  options: AnalysisOptions = {},
): Promise<AnalysisResult> {
  const image = await loadImage(imageSrc);
  const { canvas: sourceCanvas, scale: canvasScale } = drawImageToCanvas(image);
  const canvasOptions = scaleOptionsToCanvas(options, canvasScale);
  const context = sourceCanvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D nao esta disponivel neste navegador.");
  }

  const notes: string[] = [
    "Analise executada no modo seguro em Canvas para evitar travamento do OpenCV.js no navegador.",
  ];

  if (canvasScale < 1) {
    notes.push(
      `A imagem foi reduzida para ${sourceCanvas.width} x ${sourceCanvas.height} px durante o processamento para manter a resposta do navegador.`,
    );
  }

  const imageData = context.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const manualCircle = resolveManualCircle(sourceCanvas.width, sourceCanvas.height, canvasOptions);
  const detectedCircle =
    manualCircle ?? detectReferenceCircleFromCanvas(imageData, sourceCanvas.width, sourceCanvas.height);
  const circle = detectedCircle ?? buildFallbackCircle(sourceCanvas.width, sourceCanvas.height);

  if (circle.source === "estimated-fallback") {
    notes.push(
      "A deteccao automatica do circulo nao foi conclusiva; marque dois pontos opostos do circulo para melhorar a escala.",
    );
  }

  if (circle.source === "manual-diameter") {
    notes.push(
      "Como apenas o diametro foi informado, o circulo foi considerado centralizado na imagem.",
    );
  }

  const scaleMmPerPixel = 200 / circle.diameterPx;
  const minimumAreaPx =
    canvasOptions.minAreaPx ?? Math.max(3, Math.round(circle.diameterPx / 240));
  const particleMask = buildParticleMask(imageData, circle);
  const particles = extractParticlesFromMask(
    particleMask,
    sourceCanvas.width,
    sourceCanvas.height,
    circle,
    scaleMmPerPixel,
    minimumAreaPx,
  );
  const diametersPx = particles.map((particle) => particle.equivalentDiameterPx);
  const diametersMm = particles.map((particle) => particle.equivalentDiameterMm);
  const areasPx = particles.map((particle) => particle.areaPx);
  const areasMm2 = particles.map((particle) => particle.areaMm2);
  const sortedByDiameter = [...particles].sort(
    (a, b) => a.equivalentDiameterMm - b.equivalentDiameterMm,
  );

  if (particles.length === 0) {
    notes.push(
      "Nenhuma particula passou pelos filtros minimos. Tente marcar manualmente o circulo e usar uma imagem com mais contraste.",
    );
  }

  return {
    particles,
    ranges: buildGranulometryDistribution(particles),
    totalParticles: particles.length,
    averageAreaPx: average(areasPx),
    averageAreaMm2: average(areasMm2),
    averageDiameterPx: average(diametersPx),
    averageDiameterMm: average(diametersMm),
    minDiameterMm: sortedByDiameter[0]?.equivalentDiameterMm ?? 0,
    maxDiameterMm: sortedByDiameter[sortedByDiameter.length - 1]?.equivalentDiameterMm ?? 0,
    smallestParticle: sortedByDiameter[0] ?? null,
    largestParticle: sortedByDiameter[sortedByDiameter.length - 1] ?? null,
    circle,
    scaleMmPerPixel,
    imageWidth: sourceCanvas.width,
    imageHeight: sourceCanvas.height,
    annotatedImageUrl: createCanvasAnnotatedImage(sourceCanvas, circle, particles),
    processingNotes: notes,
  };
}

function isInsideCircle(point: Point2D, circle: CircleReference): boolean {
  return distanceBetween(point, { x: circle.centerX, y: circle.centerY }) <= circle.radiusPx;
}

function createAnnotatedImage(cv: OpenCv, annotated: any): string {
  const canvas = document.createElement("canvas");
  cv.imshow(canvas, annotated);
  return canvas.toDataURL("image/png");
}

export async function analyzeImage(
  imageSrc: string,
  options: AnalysisOptions = {},
): Promise<AnalysisResult> {
  return analyzeImageWithCanvas(imageSrc, options);

  const cv = await loadOpenCv();
  const image = await loadImage(imageSrc);
  const { canvas: sourceCanvas, scale: canvasScale } = drawImageToCanvas(image);
  const canvasOptions = scaleOptionsToCanvas(options, canvasScale);
  const notes: string[] = [];

  if (canvasScale < 1) {
    notes.push(
      `A imagem foi reduzida para ${sourceCanvas.width} x ${sourceCanvas.height} px durante o processamento para evitar travamentos no navegador.`,
    );
  }

  const src = cv.imread(sourceCanvas);
  const gray = new cv.Mat();
  const blurred = new cv.Mat();
  const binary = new cv.Mat();
  const circleMask = cv.Mat.zeros(src.rows, src.cols, cv.CV_8UC1);
  const masked = new cv.Mat();
  const cleaned = new cv.Mat();
  const hierarchy = new cv.Mat();
  const contours = new cv.MatVector();
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  const annotated = src.clone();

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);

    const manualCircle = resolveManualCircle(src.cols, src.rows, canvasOptions);
    const detectedCircle = manualCircle ?? detectReferenceCircle(cv, gray, src.cols, src.rows);
    const circle = detectedCircle ?? buildFallbackCircle(src.cols, src.rows);

    if (circle.source === "estimated-fallback") {
      notes.push(
        "A detecção automática do círculo não foi conclusiva; foi usada uma estimativa central. Para maior precisão, marque dois pontos opostos ou informe o diâmetro em pixels.",
      );
    }

    if (circle.source === "manual-diameter") {
      notes.push(
        "Como apenas o diâmetro foi informado, o círculo foi considerado centralizado na imagem.",
      );
    }

    const scaleMmPerPixel = 200 / circle.diameterPx;
    const minimumAreaPx =
      canvasOptions.minAreaPx ?? Math.max(8, Math.round(circle.diameterPx / 140));

    // Segmentação inicial para areia escura sobre fundo claro/fosco.
    cv.threshold(blurred, binary, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);

    cv.circle(
      circleMask,
      new cv.Point(Math.round(circle.centerX), Math.round(circle.centerY)),
      Math.round(circle.radiusPx),
      new cv.Scalar(255, 255, 255, 255),
      -1,
    );
    cv.bitwise_and(binary, circleMask, masked);

    cv.morphologyEx(masked, cleaned, cv.MORPH_OPEN, kernel);
    cv.morphologyEx(cleaned, cleaned, cv.MORPH_CLOSE, kernel);
    cv.findContours(cleaned, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    cv.circle(
      annotated,
      new cv.Point(Math.round(circle.centerX), Math.round(circle.centerY)),
      Math.round(circle.radiusPx),
      new cv.Scalar(34, 211, 238, 255),
      4,
    );

    const particles: Particle[] = [];

    for (let index = 0; index < contours.size(); index += 1) {
      const contour = contours.get(index);

      try {
        const areaPx = cv.contourArea(contour);

        if (areaPx < minimumAreaPx) {
          continue;
        }

        const moments = cv.moments(contour);

        if (!moments.m00) {
          continue;
        }

        const centroid = {
          x: moments.m10 / moments.m00,
          y: moments.m01 / moments.m00,
        };

        if (!isInsideCircle(centroid, circle)) {
          continue;
        }

        const perimeterPx = cv.arcLength(contour, true);
        const equivalentDiameterPx = Math.sqrt((4 * areaPx) / Math.PI);
        const equivalentDiameterMm = equivalentDiameterPx * scaleMmPerPixel;
        const areaMm2 = areaPx * scaleMmPerPixel * scaleMmPerPixel;
        const range = classifyDiameter(equivalentDiameterMm);

        particles.push({
          id: particles.length + 1,
          areaPx,
          areaMm2,
          perimeterPx,
          equivalentDiameterPx,
          equivalentDiameterMm,
          centroidX: centroid.x,
          centroidY: centroid.y,
          rangeId: range.id,
          rangeName: range.name,
          rangeLabel: range.label,
        });

        cv.drawContours(
          annotated,
          contours,
          index,
          new cv.Scalar(250, 204, 21, 255),
          2,
        );
        cv.circle(
          annotated,
          new cv.Point(Math.round(centroid.x), Math.round(centroid.y)),
          2,
          new cv.Scalar(56, 189, 248, 255),
          -1,
        );
      } finally {
        contour.delete();
      }
    }

    const diametersPx = particles.map((particle) => particle.equivalentDiameterPx);
    const diametersMm = particles.map((particle) => particle.equivalentDiameterMm);
    const areasPx = particles.map((particle) => particle.areaPx);
    const areasMm2 = particles.map((particle) => particle.areaMm2);
    const sortedByDiameter = [...particles].sort(
      (a, b) => a.equivalentDiameterMm - b.equivalentDiameterMm,
    );

    if (particles.length === 0) {
      notes.push(
        "Nenhuma partícula passou pelos filtros mínimos. Revise iluminação, contraste, sobreposição dos grãos e referência circular.",
      );
    }

    return {
      particles,
      ranges: buildGranulometryDistribution(particles),
      totalParticles: particles.length,
      averageAreaPx: average(areasPx),
      averageAreaMm2: average(areasMm2),
      averageDiameterPx: average(diametersPx),
      averageDiameterMm: average(diametersMm),
      minDiameterMm: sortedByDiameter[0]?.equivalentDiameterMm ?? 0,
      maxDiameterMm: sortedByDiameter[sortedByDiameter.length - 1]?.equivalentDiameterMm ?? 0,
      smallestParticle: sortedByDiameter[0] ?? null,
      largestParticle: sortedByDiameter[sortedByDiameter.length - 1] ?? null,
      circle,
      scaleMmPerPixel,
      imageWidth: src.cols,
      imageHeight: src.rows,
      annotatedImageUrl: createAnnotatedImage(cv, annotated),
      processingNotes: notes,
    };
  } finally {
    src.delete();
    gray.delete();
    blurred.delete();
    binary.delete();
    circleMask.delete();
    masked.delete();
    cleaned.delete();
    hierarchy.delete();
    contours.delete();
    kernel.delete();
    annotated.delete();
  }
}
