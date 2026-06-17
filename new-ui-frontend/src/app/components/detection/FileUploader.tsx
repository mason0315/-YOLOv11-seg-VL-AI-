import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Image as ImageIcon, Copy, Video, X } from "lucide-react";
import type { DetectMode } from "../../context/AppContext";

export function FileUploader({
  mode,
  files,
  onFile,
  onClear,
}: {
  mode: DetectMode;
  files: File[];
  previews: string[];
  onFile: (files: File[]) => void;
  onClear: () => void;
}) {
  const onDrop = useCallback(
    (accepted: File[]) => {
      if (accepted.length > 0) onFile(accepted);
    },
    [onFile],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept:
      mode === "video"
        ? { "video/*": [".mp4", ".avi", ".mov", ".mkv"] }
        : { "image/*": [".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".webp"] },
    maxFiles: mode === "batch" ? 50 : 1,
    multiple: mode === "batch",
  });

  const modeIcon =
    mode === "image" ? <ImageIcon /> : mode === "batch" ? <Copy /> : <Video />;
  const modeText =
    mode === "image"
      ? "上传图片"
      : mode === "batch"
        ? "上传多张图片"
        : "上传视频";

  if (files.length > 0) {
    return (
      <div className="flex items-center gap-3 px-4 py-2 panel rounded-lg">
        <div className="p-1.5 bg-accent/10 rounded-lg text-accent">
          {modeIcon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm text-ink truncate">{files[0].name}</div>
          <div className="text-xs text-neutral-400">
            {files.length > 1
              ? `${files.length} 个文件`
              : `${(files[0].size / 1024 / 1024).toFixed(1)} MB`}
          </div>
        </div>
        <button
          onClick={onClear}
          className="p-1 text-neutral-400 hover:text-ink transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={`flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed transition-all duration-500 cursor-pointer panel ${
        isDragActive
          ? "border-accent bg-accent/10"
          : "border-ink hover:border-ink"
      }`}
    >
      <input {...getInputProps()} />
      <div className="w-14 h-14 rounded-lg bg-accent/10 flex items-center justify-center mb-4 text-accent">
        {isDragActive ? (
          <Upload className="w-6 h-6" />
        ) : (
          <div className="w-6 h-6">{modeIcon}</div>
        )}
      </div>
      <p className="text-ink font-medium mb-1">
        {isDragActive ? "释放文件以上传" : modeText}
      </p>
      <p className="text-xs text-neutral-400">
        {mode === "batch"
          ? "支持 JPG/PNG，最多 50 张"
          : mode === "video"
            ? "支持 MP4/AVI/MOV，≤500MB"
            : "支持 JPG/PNG/BMP/TIFF"}
      </p>
    </div>
  );
}
