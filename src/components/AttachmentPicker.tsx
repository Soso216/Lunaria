import React, { useRef, useState } from 'react';
import {
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react';
import { AttachmentItem } from '../types/lunaria';

interface AttachmentPickerProps {
  token: string;
  attachments: AttachmentItem[];
  onChange: (next: AttachmentItem[]) => void;
  compact?: boolean;
  onError?: (msg: string) => void;
}

export function AttachmentPicker({
  token,
  attachments,
  onChange,
  compact = false,
  onError,
}: AttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [showUrlBox, setShowUrlBox] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const remaining = 4 - attachments.length;
    if (remaining <= 0) {
      onError?.('Máximo 4 archivos adjuntos por publicación.');
      return;
    }

    const formData = new FormData();
    Array.from(fileList)
      .slice(0, remaining)
      .forEach((file) => formData.append('files', file));

    setUploading(true);
    try {
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        onError?.(data.error || 'Error al subir archivo.');
        return;
      }
      onChange([...attachments, ...(data.attachments || [])]);
    } catch {
      onError?.('No se pudo conectar con el servidor de archivos.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function handleAddLink() {
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      onError?.('Ingresa una URL válida que empiece con https://');
      return;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      onError?.('Solo se permiten enlaces http o https.');
      return;
    }
    const lower = trimmed.toLowerCase();
    let kind: AttachmentItem['kind'] = 'link';
    if (/\.(gif)(\?|$)/i.test(lower)) kind = 'gif';
    else if (/\.(mp4|webm|mov)(\?|$)/i.test(lower)) kind = 'video';
    else if (/\.(jpg|jpeg|png|webp|avif)(\?|$)/i.test(lower)) kind = 'image';

    onChange([
      ...attachments,
      {
        id: `lnk-${Date.now()}`,
        kind,
        name: parsed.hostname,
        mimeType: 'text/url',
        size: 0,
        url: parsed.toString(),
      },
    ]);
    setLinkUrl('');
    setShowUrlBox(false);
  }

  function removeAttachment(id: string) {
    onChange(attachments.filter((a) => a.id !== id));
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,.gif,video/*,.pdf,.doc,.docx,.txt"
        onChange={handleFilesSelected}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--lunaria-border)] bg-[var(--lunaria-blush)] hover:brightness-95 text-[var(--lunaria-ink)] font-medium transition-all whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--lunaria-accent)]" />
          ) : (
            <Paperclip className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
          )}
          <span>{uploading ? 'Subiendo...' : 'Adjuntar archivo'}</span>
        </button>

        <span className="text-[10px] text-[var(--lunaria-ink-muted)] hidden sm:inline">
          Img • GIF • Video • PDF/DOC • TXT
        </span>

        <button
          type="button"
          onClick={() => setShowUrlBox((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-ink)] whitespace-nowrap shrink-0"
        >
          <Link2 className="w-3 h-3 text-[var(--lunaria-accent)]" />
          <span>URL</span>
        </button>
      </div>

      {showUrlBox && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[var(--lunaria-blush)] p-2 rounded-xl border border-[var(--lunaria-border)]">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://... (imagen, GIF, video, YouTube o Spotify)"
            className="flex-1 min-w-0 bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
          />
          <button
            type="button"
            onClick={handleAddLink}
            className="px-3 py-1.5 rounded-lg bg-[var(--lunaria-accent)] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Agregar
          </button>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] max-w-full"
            >
              {att.kind === 'image' || att.kind === 'gif' ? (
                <ImageIcon className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
              ) : att.kind === 'video' ? (
                <Film className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
              )}
              <span className="truncate max-w-[160px] font-medium">{att.name}</span>
              <span className="text-[10px] uppercase text-[var(--lunaria-ink-muted)] shrink-0">
                {att.kind}
              </span>
              <button
                type="button"
                onClick={() => removeAttachment(att.id)}
                className="p-0.5 rounded-full hover:bg-black/10 text-[var(--lunaria-ink-muted)]"
                aria-label={`Quitar ${att.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
