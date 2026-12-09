import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Film,
  Sparkles,
  X,
} from 'lucide-react';
import { AttachmentItem } from '../types/lunaria';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getYoutubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/,
  );
  return m ? m[1] : null;
}

export function AttachmentGallery({
  attachments,
  galleryBadge,
}: {
  attachments: AttachmentItem[];
  galleryBadge?: string;
}) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [expandedTxtIds, setExpandedTxtIds] = useState<Record<string, boolean>>({});

  if (!attachments || attachments.length === 0) return null;

  const toggleTxt = (id: string) =>
    setExpandedTxtIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <>
      <div className="space-y-2.5">
        {attachments.map((att, idx) => {
          if (att.kind === 'image' || att.kind === 'gif') {
            return (
              <div
                key={att.id}
                className="relative rounded-2xl overflow-hidden border border-[var(--lunaria-border)] bg-[var(--lunaria-blush)]"
              >
                <button
                  type="button"
                  onClick={() => setLightboxUrl(att.url)}
                  className="block w-full text-left cursor-zoom-in"
                >
                  <img
                    src={att.url}
                    alt={att.name}
                    className="w-full max-h-[380px] object-cover"
                    loading="lazy"
                  />
                </button>
                {att.kind === 'gif' && (
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold tracking-wider">
                    GIF
                  </span>
                )}
                {idx === 0 && galleryBadge && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#241320]/80 text-[#F4D8E1] text-[11px] font-medium border border-white/15">
                    {galleryBadge}
                  </span>
                )}
              </div>
            );
          }

          if (att.kind === 'video') {
            return (
              <div
                key={att.id}
                className="rounded-2xl overflow-hidden border border-[var(--lunaria-border)] bg-black/90"
              >
                <video
                  src={att.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[380px]"
                />
                <div className="px-3 py-1.5 bg-[var(--lunaria-blush)] flex items-center justify-between text-[11px] text-[var(--lunaria-ink-muted)]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Film className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
                    <span className="truncate">{att.name}</span>
                  </span>
                  {att.size > 0 && <span>{formatBytes(att.size)}</span>}
                </div>
              </div>
            );
          }

          if (att.kind === 'txt') {
            const isOpen = expandedTxtIds[att.id] ?? true;
            return (
              <div
                key={att.id}
                className="rounded-2xl border border-[var(--lunaria-border)] bg-[var(--lunaria-blush)]/70 overflow-hidden"
              >
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[var(--lunaria-border)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--lunaria-accent)] shrink-0" />
                    <span className="text-xs font-semibold text-[var(--lunaria-ink)] truncate">
                      {att.name}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--lunaria-surface)] text-[var(--lunaria-ink-muted)]">
                      TXT {formatBytes(att.size)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleTxt(att.id)}
                      className="px-2 py-1 rounded-lg bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-medium text-[var(--lunaria-ink)] inline-flex items-center gap-1"
                    >
                      {isOpen ? (
                        <>
                          <span>Ocultar</span>
                          <ChevronUp className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          <span>Leer</span>
                          <ChevronDown className="w-3 h-3" />
                        </>
                      )}
                    </button>
                    <a
                      href={att.url}
                      download={att.name}
                      className="p-1.5 rounded-lg bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-accent)] hover:brightness-95"
                      title="Descargar archivo .txt"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                {isOpen && (
                  <pre className="p-3.5 text-xs font-mono text-[var(--lunaria-ink)] whitespace-pre-wrap break-words max-h-60 overflow-y-auto bg-[var(--lunaria-surface)]/80 leading-relaxed">
                    {att.textPreview || 'Archivo de texto adjunto. Haz clic en descargar para abrir completo.'}
                  </pre>
                )}
              </div>
            );
          }

          if (att.kind === 'link') {
            const ytId = getYoutubeId(att.url);
            if (ytId) {
              return (
                <div
                  key={att.id}
                  className="rounded-2xl overflow-hidden border border-[var(--lunaria-border)] aspect-video bg-black"
                >
                  <iframe
                    src={`https://www.youtube.com/embed/${ytId}`}
                    title={att.name}
                    className="w-full h-full"
                    allowFullScreen
                  />
                </div>
              );
            }
            if (att.url.includes('open.spotify.com/')) {
              const embedUrl = att.url.replace('open.spotify.com/', 'open.spotify.com/embed/');
              return (
                <iframe
                  key={att.id}
                  src={embedUrl}
                  title="Spotify"
                  className="w-full h-20 rounded-2xl border border-[var(--lunaria-border)]"
                  allow="encrypted-media"
                />
              );
            }
            return (
              <a
                key={att.id}
                href={att.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] hover:brightness-95 min-w-0 overflow-hidden"
              >
                <span className="inline-flex items-center gap-2 min-w-0 flex-1">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
                  <span className="truncate font-medium">{att.url}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
              </a>
            );
          }

          // Document card (.pdf, .doc, .docx)
          return (
            <a
              key={att.id}
              href={att.url}
              target="_blank"
              rel="noopener noreferrer"
              download={att.name}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] hover:brightness-95 transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] flex items-center justify-center text-[var(--lunaria-accent)] shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--lunaria-ink)] truncate">
                    {att.name}
                  </div>
                  <div className="text-[10px] text-[var(--lunaria-ink-muted)]">
                    Documento • {formatBytes(att.size) || 'Archivo adjunto'}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-[var(--lunaria-accent)] shrink-0">
                <Download className="w-3 h-3" />
                <span>Abrir</span>
              </span>
            </a>
          );
        })}
      </div>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
            aria-label="Cerrar imagen"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Vista ampliada"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
