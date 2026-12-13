"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ImagePlus, Waves } from "lucide-react";

export function ImageUploadField({ name = "image", existingImage, required = false, entityLabel = "hero" }: { name?: string; existingImage?: string | null; required?: boolean; entityLabel?: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return <div className="grid gap-3 sm:grid-cols-[112px_1fr] sm:items-center">
    <div className="relative aspect-square w-28 overflow-hidden rounded-xl border bg-sky-50">
      {preview ? <Image src={preview} alt={`Preview gambar ${entityLabel}`} fill unoptimized className="object-cover"/> : existingImage ? <Image src={existingImage} alt={`Gambar ${entityLabel} saat ini`} fill sizes="112px" className="object-cover"/> : <Waves className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sky-800/40"/>}
      {preview && <span className="absolute bottom-1 left-1 rounded bg-slate-950/75 px-2 py-1 text-[10px] font-bold text-white">PREVIEW</span>}
    </div>
    <div className="min-w-0">
      <p className="text-xs text-slate-500">{fileName || (existingImage ? "Gambar saat ini" : "Belum ada gambar")}</p>
      <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-sky-200 bg-white px-4 text-sm font-semibold text-sky-900 shadow-sm hover:bg-sky-50">
        <ImagePlus size={17}/>{preview || existingImage ? "Pilih gambar" : `Pilih gambar ${entityLabel}`}
        <input type="file" name={name} accept="image/jpeg,image/png,image/webp,image/avif" required={required} className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (!file) return; setFileName(file.name); setPreview(URL.createObjectURL(file)); }}/>
      </label>
      <p className="mt-2 text-[11px] leading-5 text-slate-500">JPEG, PNG, WebP, AVIF · maksimal 5 MB</p>
    </div>
  </div>;
}
