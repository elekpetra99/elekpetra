// Photo intake for the admin upload — the same shape the site already serves:
// one original JPEG (max 1600px long edge) plus 480/900/1350 AVIF + WebP
// variants under /public/opt, matching build-time output sizes.
//
// EXIF orientation is applied and all metadata stripped (.rotate() + sharp
// defaults), so phone photos come out upright and without GPS data.

import sharp from "sharp";
import type { FileToCommit } from "@/lib/github";

export const IMAGE_WIDTHS = [480, 900, 1350] as const;
const MAX_EDGE = 1600;

export type ImageSet = {
  files: FileToCommit[];
  /** Dimensions of the resized original — drives the <img width/height> for CLS. */
  width: number;
  height: number;
};

export async function buildImageSet(input: Buffer, id: string): Promise<ImageSet> {
  const original = await sharp(input)
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();

  const files: FileToCommit[] = [{ path: `public/${id}.jpg`, content: original }];

  // The six variants are independent sharp jobs — build them in parallel, or a
  // phone photo takes ten seconds to upload.
  const variantJobs = IMAGE_WIDTHS.flatMap((width) => {
    const resized = () => sharp(original).resize({ width, withoutEnlargement: true });
    return [
      resized()
        .avif({ quality: 50 })
        .toBuffer()
        .then((buffer) => ({ path: `public/opt/${id}-${width}.avif`, content: buffer })),
      resized()
        .webp({ quality: 78 })
        .toBuffer()
        .then((buffer) => ({ path: `public/opt/${id}-${width}.webp`, content: buffer })),
    ];
  });

  return {
    files: [...files, ...(await Promise.all(variantJobs))],
    width: (await sharp(original).metadata()).width ?? 0,
    height: (await sharp(original).metadata()).height ?? 0,
  };
}
