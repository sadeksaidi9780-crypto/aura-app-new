export interface ImageEditParams {
  brightness: number; // 0.3 .. 2.0 (1 = neutral)
  contrast: number; // 0.3 .. 2.2 (1 = neutral)
  saturate: number; // 0 .. 2.5 (1 = neutral)
  sharpness: number; // 0 .. 1.0 (0 = none, real convolution unsharp mask)
  denoise: number; // 0 .. 1.0 (0 = none, gentle edge-preserving smoothing)
  shadows: number; // -1 .. 1.0 (lift dark areas smoothly)
  highlights: number; // -1 .. 1.0 (recover or boost bright areas)
  grayscale: number; // 0 .. 1
  sepia: number; // 0 .. 1
  invert: number; // 0 .. 1
  hueRotate: number; // -180 .. 180 deg
  blur: number; // 0 .. 12 px
  warmth: number; // -1 .. 1 (cool blue .. warm golden)
  vignette: number; // 0 .. 1
  rotateDeg: number; // 0 | 90 | 180 | 270
  flipH: boolean;
  flipV: boolean;
  cropZoom: number; // 1.0 .. 2.0
}

export const DEFAULT_IMAGE_EDIT_PARAMS: ImageEditParams = {
  brightness: 1,
  contrast: 1,
  saturate: 1,
  sharpness: 0,
  denoise: 0,
  shadows: 0,
  highlights: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  hueRotate: 0,
  blur: 0,
  warmth: 0,
  vignette: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  cropZoom: 1,
};

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const num = typeof n === "number" && Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeEditParams(raw?: Partial<ImageEditParams> | null): ImageEditParams {
  const r = raw || {};
  const rawRot = typeof r.rotateDeg === "number" ? Math.round(r.rotateDeg / 90) * 90 : 0;
  const normalizedRot = ((rawRot % 360) + 360) % 360;
  return {
    brightness: clamp(r.brightness, 0.35, 2.0, 1),
    contrast: clamp(r.contrast, 0.35, 2.2, 1),
    saturate: clamp(r.saturate, 0, 2.5, 1),
    sharpness: clamp(r.sharpness, 0, 1.0, 0),
    denoise: clamp(r.denoise, 0, 1.0, 0),
    shadows: clamp(r.shadows, -1, 1, 0),
    highlights: clamp(r.highlights, -1, 1, 0),
    grayscale: clamp(r.grayscale, 0, 1, 0),
    sepia: clamp(r.sepia, 0, 1, 0),
    invert: clamp(r.invert, 0, 1, 0),
    hueRotate: clamp(r.hueRotate, -180, 180, 0),
    blur: clamp(r.blur, 0, 12, 0),
    warmth: clamp(r.warmth, -1, 1, 0),
    vignette: clamp(r.vignette, 0, 1, 0),
    rotateDeg: [0, 90, 180, 270].includes(normalizedRot) ? normalizedRot : 0,
    flipH: Boolean(r.flipH),
    flipV: Boolean(r.flipV),
    cropZoom: clamp(r.cropZoom, 1, 2.0, 1),
  };
}

/**
 * Applies a fast 3x3 unsharp-mask convolution kernel to sharpen/clarify blurry photos.
 */
function applySharpen(ctx: CanvasRenderingContext2D, width: number, height: number, strength: number) {
  const amount = clamp(strength, 0, 1, 0);
  if (amount <= 0.01) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const src = imgData.data;
  const out = new Uint8ClampedArray(src.length);
  const k = amount * 0.9; // balanced sharpening strength without harsh artifacts
  const center = 1 + 4 * k;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
        out[idx] = src[idx];
        out[idx + 1] = src[idx + 1];
        out[idx + 2] = src[idx + 2];
        out[idx + 3] = src[idx + 3];
        continue;
      }
      const up = idx - width * 4;
      const down = idx + width * 4;
      const left = idx - 4;
      const right = idx + 4;

      for (let c = 0; c < 3; c++) {
        const val =
          src[idx + c] * center -
          (src[up + c] + src[down + c] + src[left + c] + src[right + c]) * k;
        out[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
      out[idx + 3] = src[idx + 3];
    }
  }

  imgData.data.set(out);
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Applies smooth shadows/highlights recovery and optional edge-preserving noise reduction.
 */
function applyToneAndDenoise(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  shadows: number,
  highlights: number,
  denoise: number
) {
  const hasTone = Math.abs(shadows) > 0.02 || Math.abs(highlights) > 0.02;
  const hasDenoise = denoise > 0.02;
  if (!hasTone && !hasDenoise) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const src = imgData.data;

  // 1. Edge-preserving light denoise (cleans grain while keeping edges intact)
  if (hasDenoise) {
    const out = new Uint8ClampedArray(src.length);
    const threshold = 18 + denoise * 34;
    const blend = Math.min(0.65, denoise * 0.65);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
          out[idx] = src[idx];
          out[idx + 1] = src[idx + 1];
          out[idx + 2] = src[idx + 2];
          out[idx + 3] = src[idx + 3];
          continue;
        }
        const neighbors = [idx - width * 4, idx + width * 4, idx - 4, idx + 4];
        let sumR = src[idx];
        let sumG = src[idx + 1];
        let sumB = src[idx + 2];
        let count = 1;

        for (let i = 0; i < 4; i++) {
          const n = neighbors[i];
          const diff =
            Math.abs(src[n] - src[idx]) +
            Math.abs(src[n + 1] - src[idx + 1]) +
            Math.abs(src[n + 2] - src[idx + 2]);
          if (diff < threshold * 3) {
            sumR += src[n];
            sumG += src[n + 1];
            sumB += src[n + 2];
            count += 1;
          }
        }

        out[idx] = src[idx] * (1 - blend) + (sumR / count) * blend;
        out[idx + 1] = src[idx + 1] * (1 - blend) + (sumG / count) * blend;
        out[idx + 2] = src[idx + 2] * (1 - blend) + (sumB / count) * blend;
        out[idx + 3] = src[idx + 3];
      }
    }
    src.set(out);
  }

  // 2. Shadows lift & highlights recovery curve
  if (hasTone) {
    for (let i = 0; i < src.length; i += 4) {
      const r = src[i];
      const g = src[i + 1];
      const b = src[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const shadowMask = Math.pow(1 - lum, 2);
      const highlightMask = Math.pow(lum, 2);
      const delta = (shadows * shadowMask * 52) + (highlights * highlightMask * 44);

      const nr = r + delta;
      const ng = g + delta;
      const nb = b + delta;
      src[i] = nr < 0 ? 0 : nr > 255 ? 255 : nr;
      src[i + 1] = ng < 0 ? 0 : ng > 255 ? 255 : ng;
      src[i + 2] = nb < 0 ? 0 : nb > 255 ? 255 : nb;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Renders the source image with pixel-accurate edits into a clean PNG/JPEG dataUrl + base64.
 */
export function applyCanvasImageEdits(
  sourceDataUrl: string,
  rawParams: Partial<ImageEditParams>
): Promise<{ dataUrl: string; base64Data: string; mimeType: string; size: number }> {
  const params = normalizeEditParams(rawParams);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const baseW = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const baseH = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

        const swap = params.rotateDeg === 90 || params.rotateDeg === 270;
        const outW = swap ? baseH : baseW;
        const outH = swap ? baseW : baseH;

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable."));
          return;
        }

        const filterParts = [
          `brightness(${params.brightness.toFixed(2)})`,
          `contrast(${params.contrast.toFixed(2)})`,
          `saturate(${params.saturate.toFixed(2)})`,
        ];
        if (params.grayscale > 0) filterParts.push(`grayscale(${params.grayscale.toFixed(2)})`);
        if (params.sepia > 0) filterParts.push(`sepia(${params.sepia.toFixed(2)})`);
        if (params.invert > 0) filterParts.push(`invert(${params.invert.toFixed(2)})`);
        if (params.hueRotate !== 0) filterParts.push(`hue-rotate(${params.hueRotate}deg)`);
        if (params.blur > 0) filterParts.push(`blur(${params.blur.toFixed(1)}px)`);

        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate((params.rotateDeg * Math.PI) / 180);
        ctx.scale(params.flipH ? -1 : 1, params.flipV ? -1 : 1);
        ctx.filter = filterParts.join(" ");

        const zoom = params.cropZoom;
        const srcW = (img.naturalWidth || img.width) / zoom;
        const srcH = (img.naturalHeight || img.height) / zoom;
        const sx = ((img.naturalWidth || img.width) - srcW) / 2;
        const sy = ((img.naturalHeight || img.height) - srcH) / 2;

        ctx.drawImage(img, sx, sy, srcW, srcH, -baseW / 2, -baseH / 2, baseW, baseH);
        ctx.restore();

        // Warmth / Cool color tint overlay
        if (Math.abs(params.warmth) > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = "soft-light";
          ctx.fillStyle =
            params.warmth > 0
              ? `rgba(255, 168, 76, ${Math.min(0.45, params.warmth * 0.45).toFixed(3)})`
              : `rgba(80, 155, 255, ${Math.min(0.45, Math.abs(params.warmth) * 0.45).toFixed(3)})`;
          ctx.fillRect(0, 0, outW, outH);
          ctx.restore();
        }

        // Shadows/highlights balancing and optional gentle noise reduction
        if (
          Math.abs(params.shadows) > 0.02 ||
          Math.abs(params.highlights) > 0.02 ||
          params.denoise > 0.02
        ) {
          applyToneAndDenoise(ctx, outW, outH, params.shadows, params.highlights, params.denoise);
        }

        // Real unsharp mask sharpening for clarity/unblur requests
        if (params.sharpness > 0.02) {
          applySharpen(ctx, outW, outH, params.sharpness);
        }

        // Subtle cinematic vignette
        if (params.vignette > 0.02) {
          ctx.save();
          const outerR = Math.hypot(outW, outH) / 2;
          const grad = ctx.createRadialGradient(
            outW / 2,
            outH / 2,
            outerR * 0.42,
            outW / 2,
            outH / 2,
            outerR
          );
          grad.addColorStop(0, "rgba(0,0,0,0)");
          grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.75, params.vignette * 0.72).toFixed(3)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, outW, outH);
          ctx.restore();
        }

        const mimeType = "image/jpeg";
        const dataUrl = canvas.toDataURL(mimeType, 0.92);
        const base64Data = dataUrl.split(",")[1] || "";
        resolve({
          dataUrl,
          base64Data,
          mimeType,
          size: Math.round(base64Data.length * 0.75),
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("Could not load image for editing."));
    img.src = sourceDataUrl;
  });
}
