import { useEffect, useState } from 'react';
import { X, Download, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatTimestamp, type LearningMaterial } from '../types';

interface DocumentViewerModalProps {
  material: LearningMaterial | null;
  onClose: () => void;
}

export function DocumentViewerModal({ material, onClose }: DocumentViewerModalProps) {
  const { getIdToken } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const [loadingToken, setLoadingToken] = useState(false);

  useEffect(() => {
    let active = true;
    if (!material) {
      setToken(null);
      return;
    }
    setLoadingToken(true);
    getIdToken()
      .then((t) => {
        if (active) setToken(t);
      })
      .finally(() => {
        if (active) setLoadingToken(false);
      });
    return () => {
      active = false;
    };
  }, [material, getIdToken]);

  if (!material) return null;

  const isInlinePreviewable = ['pdf', 'txt', 'csv'].includes(
    material.fileExtension.toLowerCase()
  );

  const previewUrl = token
    ? `/api/files/${encodeURIComponent(material.fileId)}?token=${encodeURIComponent(
        token
      )}&name=${encodeURIComponent(material.fileName)}`
    : null;

  const downloadUrl = token
    ? `/api/files/${encodeURIComponent(
        material.fileId
      )}?download=1&token=${encodeURIComponent(token)}&name=${encodeURIComponent(
        material.fileName
      )}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 lg:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-modal-title"
    >
      <div className="bg-surface border border-line rounded-xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4 bg-surface">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-ink-muted mb-1">
              <span className="font-mono font-medium text-brand-ink">
                {material.courseCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{material.category}</span>
              <span aria-hidden="true">·</span>
              <span>{material.level}</span>
              {material.examYear && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Session {material.examYear}</span>
                </>
              )}
            </div>
            <h3
              id="viewer-modal-title"
              className="font-display text-lg font-semibold text-ink truncate"
            >
              {material.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {downloadUrl && (
              <a
                href={downloadUrl}
                download={material.fileName}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Download ({material.fileExtension.toUpperCase()})
              </a>
            )}
            {previewUrl && isInlinePreviewable && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Tab
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document viewer"
              className="p-2 text-ink-muted hover:text-ink rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Metadata Bar */}
        <div className="px-6 py-2.5 bg-surface-alt border-b border-line flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <span className="truncate max-w-2xl">{material.description}</span>
          <span className="font-mono tabular-nums text-ink-muted shrink-0">
            {material.fileName} · {formatBytes(material.fileSizeBytes)} · Updated{' '}
            {formatTimestamp(material.updatedAt)}
          </span>
        </div>

        {/* Document Preview Area */}
        <div className="flex-1 bg-canvas overflow-hidden flex items-center justify-center">
          {loadingToken || !previewUrl ? (
            <div className="flex items-center gap-2 text-sm text-ink-muted">
              <Loader2 className="w-4 h-4 animate-spin text-brand-ink" />
              <span>Preparing secure document stream...</span>
            </div>
          ) : isInlinePreviewable ? (
            <iframe
              title={material.title}
              src={previewUrl}
              className="w-full h-full border-0 bg-white"
            />
          ) : (
            <div className="max-w-md w-full bg-surface border border-line rounded-xl p-8 text-center m-6">
              <FileText className="w-12 h-12 text-brand-ink mx-auto mb-4" />
              <h4 className="font-display text-lg font-semibold text-ink mb-2">
                {material.fileExtension.toUpperCase()} Document Ready
              </h4>
              <p className="text-sm text-ink-secondary mb-6 leading-relaxed">
                {material.fileName} ({formatBytes(material.fileSizeBytes)}) is formatted as a{' '}
                {material.fileExtension.toUpperCase()} document. Download the file to open
                it in Microsoft Word or your preferred office suite.
              </p>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  download={material.fileName}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Download Document
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
