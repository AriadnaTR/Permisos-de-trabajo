import React, { useRef, useState } from 'react';
import { Eye, FileText, Image as ImageIcon, Paperclip, Trash2, Upload, X } from 'lucide-react';
import { AttachmentFile } from '../types';
import { formatBytes, formatDateTimeEs, readFileAsAttachment } from '../utils/fileUtils';

interface FileUploaderProps {
  files: AttachmentFile[];
  onChange: (nextFiles: AttachmentFile[]) => void;
  uploadedBy: string;
  multiple?: boolean;
  accept?: string;
  label?: string;
  compact?: boolean;
  readOnly?: boolean;
}

export function FileUploader({
  files,
  onChange,
  uploadedBy,
  multiple = true,
  accept = 'image/*,.pdf,.doc,.docx,.svg',
  label = 'Adjuntar documento o imagen',
  compact = false,
  readOnly = false,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<AttachmentFile | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    try {
      const processed: AttachmentFile[] = [];
      for (const file of selected) {
        const att = await readFileAsAttachment(file, uploadedBy);
        processed.push(att);
      }
      if (multiple) {
        onChange([...files, ...processed]);
      } else {
        onChange(processed.slice(0, 1));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al procesar archivo.');
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = (id: string) => {
    onChange(files.filter((f) => f.id !== id));
  };

  const isImageMime = (mime: string) => mime.startsWith('image/');

  return (
    <div className="space-y-2.5">
      {!readOnly && (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            multiple={multiple}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 min-h-[44px] ${
              compact ? 'px-3 py-2 text-xs font-medium' : 'w-full px-4 py-3 text-sm font-medium'
            }`}
          >
            <Upload className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {errorMsg}
        </p>
      )}

      {files.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isImageMime(file.tipoMime) ? (
                  <ImageIcon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 truncate">{file.nombre}</p>
                  <p className="text-xs text-slate-500 truncate tabular-nums">
                    {formatBytes(file.tamanoBytes)} · {formatDateTimeEs(file.fechaSubida)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewFile(file)}
                  title="Ver archivo"
                  className="inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 min-h-[36px] transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ver</span>
                </button>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => handleRemove(file.id)}
                    title="Eliminar adjunto"
                    className="inline-flex items-center justify-center rounded-md p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 min-h-[36px] min-w-[36px] transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {readOnly && files.length === 0 && (
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sin archivos adjuntos</span>
        </p>
      )}

      {previewFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 truncate">
                  {previewFile.nombre}
                </h4>
                <p className="text-xs text-slate-500 tabular-nums">
                  Subido por {previewFile.subidoPor} · {formatBytes(previewFile.tamanoBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="inline-flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 bg-slate-50 max-h-[75vh] overflow-auto flex flex-col items-center justify-center">
              {previewFile.tipoMime.startsWith('image/') ? (
                <img
                  src={previewFile.dataUrl}
                  alt={previewFile.nombre}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[60vh] rounded-lg border border-slate-200 bg-white object-contain"
                />
              ) : previewFile.tipoMime === 'application/pdf' ? (
                <iframe
                  src={previewFile.dataUrl}
                  title={previewFile.nombre}
                  className="w-full h-[60vh] rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <div className="text-center py-8 space-y-3">
                  <FileText className="h-12 w-12 text-slate-400 mx-auto" />
                  <p className="text-sm text-slate-700 font-medium">{previewFile.nombre}</p>
                  <a
                    href={previewFile.dataUrl}
                    download={previewFile.nombre}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Descargar documento
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
