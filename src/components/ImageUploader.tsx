"use client";

import React, { useState, useRef } from "react";
import { UploadCloud, X, Loader2, Image as ImageIcon } from "lucide-react";

interface ImageUploaderProps {
  onUploadComplete: (url: string) => void;
  label?: string;
  initialImage?: string;
}

export default function ImageUploader({
  onUploadComplete,
  label = "Upload Photo",
  initialImage,
}: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(initialImage || null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (8MB)
    if (file.size > 8 * 1024 * 1024) {
      setError("File size exceeds 8MB");
      return;
    }

    try {
      setUploading(true);
      setError(null);

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }

      setPreview(data.url);
      onUploadComplete(data.url);
    } catch (err: any) {
      setError(err.message || "Failed to upload image. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => {
    setPreview(null);
    onUploadComplete("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-slate-600">{label}</span>

      {preview ? (
        <div className="relative w-full h-44 rounded-2xl overflow-hidden border border-slate-200 bg-white group">
          <img src={preview} alt="Uploaded preview" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={removeImage}
            className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/90 hover:bg-rose-50 text-slate-700 hover:text-rose-700 transition-colors"
            title="Remove photo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="w-full h-36 border-2 border-dashed border-slate-200 hover:border-teal-300/80 bg-white/60 hover:bg-white rounded-2xl flex flex-col items-center justify-center p-4 cursor-pointer transition-all group"
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2 text-teal-600">
              <Loader2 className="w-7 h-7 animate-spin" />
              <span className="text-xs font-medium">Uploading & optimizing photo...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-slate-500 group-hover:text-slate-600">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-teal-600 group-hover:scale-110 transition-transform">
                <UploadCloud className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-700">
                Click or drag & drop photo here
              </p>
              <p className="text-[11px] text-slate-500">
                JPEG, PNG, WebP up to 8MB
              </p>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      )}

      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}
