/**
 * Shrinking a Gallery photo in the browser before upload (owner 2027-01-02: camera photos of 10–15 MB were refused):
 * the longest side at most GALLERY_MAX_SIDE, a JPEG at quality 0.85 — sharp on large screens, quick on phones. The
 * browser applies the photo's orientation when it decodes it, so the drawn photo is the right way up. A photo already
 * small enough is sent as it is.
 */
import { GALLERY_MAX_SIDE, needsShrink, shrinkSize } from "./rules";

export async function shrinkPhoto(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!needsShrink(file.size, img.naturalWidth, img.naturalHeight)) return file;
    const { width, height } = shrinkSize(img.naturalWidth, img.naturalHeight, GALLERY_MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;   // not decodable here: the size and type checks then say what is wrong
  } finally {
    URL.revokeObjectURL(url);
  }
}
