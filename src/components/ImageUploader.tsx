"use client";

import { useRef, useState } from "react";
import { FileImage, UploadCloud } from "lucide-react";

type ImageUploaderProps = {
  selectedFileName?: string;
  onImageSelected: (file: File) => void;
};

export function ImageUploader({
  selectedFileName,
  onImageSelected,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleFile(file?: File) {
    if (!file || !file.type.startsWith("image/")) {
      return;
    }

    onImageSelected(file);
  }

  return (
    <section className="rounded-lg border border-cyan-400/20 bg-graphite-850 p-5 shadow-glow">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
            Upload
          </p>
          <h2 className="mt-2 text-lg font-semibold text-white">Imagem da amostra</h2>
        </div>
        <FileImage className="h-6 w-6 text-cyan-300" aria-hidden="true" />
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleFile(event.dataTransfer.files.item(0) ?? undefined);
        }}
        className={`mt-5 flex min-h-44 w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center transition ${
          isDragging
            ? "border-cyan-300 bg-cyan-300/10"
            : "border-slate-500/50 bg-graphite-900 hover:border-cyan-300/70 hover:bg-cyan-300/5"
        }`}
      >
        <UploadCloud className="h-10 w-10 text-cyan-300" aria-hidden="true" />
        <span className="mt-4 text-sm font-semibold text-white">
          Selecione ou arraste a foto
        </span>
        <span className="mt-2 max-w-sm text-sm text-slate-400">
          Use uma imagem nítida com todo o círculo de 20 cm visível.
        </span>
        {selectedFileName ? (
          <span className="mt-4 max-w-full truncate rounded border border-slate-600 bg-slate-900/80 px-3 py-1 text-xs text-slate-300">
            {selectedFileName}
          </span>
        ) : null}
      </button>

      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="image/*"
        onChange={(event) => handleFile(event.target.files?.item(0) ?? undefined)}
      />
    </section>
  );
}
