import * as pdfjsLib from "pdfjs-dist";

// PDF.js worker served from CDN — avoids worker-bundling complexity under Next.js 16 Turbopack.
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@6.5.438/build/pdf.worker.min.mjs";

const PDF_TARGET_WIDTH = 600;
const PDF_MAX_CANVAS_DIM = 1200;

const NON_WHITE_RATIO_THRESHOLD = 0.005; // accept page when > 0.5% of sampled pixels are non-white
const MAX_PAGES_TO_SAMPLE = 5;

function canvasHasContent(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const pixelCount = data.length / 4;
  const thresholdCount = Math.ceil(pixelCount * NON_WHITE_RATIO_THRESHOLD);
  let nonWhite = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 240 || data[i + 1] < 240 || data[i + 2] < 240) {
      nonWhite += 1;
      if (nonWhite > thresholdCount) return true;
    }
  }
  return false;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas toBlob returned null"))),
      "image/png",
    );
  });
}

export async function renderPdfFirstPageToPng(file: File): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    wasmUrl: "https://unpkg.com/pdfjs-dist@6.5.438/wasm/",
    cMapUrl: "https://unpkg.com/pdfjs-dist@6.5.438/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "https://unpkg.com/pdfjs-dist@6.5.438/standard_fonts/",
  });
  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;
  const lastPage = Math.min(MAX_PAGES_TO_SAMPLE, numPages);

  const canvas = document.createElement("canvas");

  let firstPageBlob: Blob | null = null;

  for (let pageNumber = 1; pageNumber <= lastPage; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = PDF_TARGET_WIDTH / baseViewport.width;
    const viewport = page.getViewport({ scale });

    let canvasWidth = viewport.width;
    let canvasHeight = viewport.height;
    if (canvasWidth > PDF_MAX_CANVAS_DIM || canvasHeight > PDF_MAX_CANVAS_DIM) {
      const fit = Math.min(PDF_MAX_CANVAS_DIM / canvasWidth, PDF_MAX_CANVAS_DIM / canvasHeight);
      canvasWidth *= fit;
      canvasHeight *= fit;
    }

    canvas.width = Math.floor(canvasWidth);
    canvas.height = Math.floor(canvasHeight);

    await page.render({
      canvas,
      canvasContext: canvas.getContext("2d")!,
      viewport,
    }).promise;

    const blob = await canvasToBlob(canvas);
    if (pageNumber === 1) firstPageBlob = blob;
    if (canvasHasContent(canvas)) {
      return blob;
    }
  }

  return firstPageBlob ?? (await canvasToBlob(canvas));
}
