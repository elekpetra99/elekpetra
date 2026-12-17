"use client";

/**
 * Downscale in the browser before upload: keeps the request far under the
 * serverless 4.5 MB body limit while staying ≥1600px for the largest variant.
 */
export async function downscaleForUpload(file: File, maxEdge = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
      "image/jpeg",
      0.9
    );
  });
}

export type UploadResponse = {
  ok: true;
  slot: "gallery" | "portrait";
  id: string;
  src: string;
  base: string;
  width: number;
  height: number;
  commit: string;
  url: string;
  files: string[];
};

/** POST a downscaled image to /api/admin/upload; throws with the server message on failure. */
export async function uploadImage(file: Blob, slot: "gallery" | "portrait"): Promise<UploadResponse> {
  const body = new FormData();
  body.append("file", file, slot === "portrait" ? "portret.jpg" : "foto.jpg");
  body.append("slot", slot);
  const response = await fetch("/api/admin/upload", { method: "POST", body });
  const payload = (await response.json().catch(() => null)) as
    | (UploadResponse & { message?: string })
    | { ok: false; message?: string }
    | null;
  if (!response.ok || !payload || payload.ok !== true) {
    throw new Error(
      payload && "message" in payload && payload.message
        ? payload.message
        : "A feltöltés nem sikerült."
    );
  }
  return payload;
}
