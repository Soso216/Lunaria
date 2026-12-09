import React, { useState } from 'react';
import { Code2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { SnippetItem } from '../types/lunaria';
import { estimateStorageSavings } from '../utils/markupParser';

interface SnippetBarProps {
  snippets: SnippetItem[];
  currentText: string;
  onInsert: (chunk: string) => void;
  onCreateSnippet: (payload: {
    trigger: string;
    label: string;
    template: string;
    description: string;
  }) => Promise<void>;
  onDeleteSnippet: (id: string) => Promise<void>;
  compact?: boolean;
}

const QUICK_TAGS = [
  { label: 'Acción', insert: '*texto de acción*' },
  { label: 'Énfasis', insert: '**texto destacado**' },
  { label: '<titulo>', insert: '<titulo>Título</titulo>' },
  { label: '<cita>', insert: '<cita>Frase literaria</cita>' },
  { label: '<caja>', insert: '<caja color="#B86B84">Contenido</caja>' },
  { label: '<spoiler>', insert: '<spoiler titulo="Secreto">Oculto</spoiler>' },
  { label: '<color>', insert: '<color=#B86B84>Texto</color>' },
  { label: '<sep/>', insert: '\n<sep/>\n' },
];

export function SnippetBar({
  snippets,
  currentText,
  onInsert,
  onCreateSnippet,
  onDeleteSnippet,
  compact = false,
}: SnippetBarProps) {
  const [openManager, setOpenManager] = useState(false);
  const [trigger, setTrigger] = useState('</escena>');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('');
  const [saving, setSaving] = useState(false);

  const stats = estimateStorageSavings(currentText);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!trigger.trim() || !label.trim() || !template.trim()) return;
    setSaving(true);
    try {
      await onCreateSnippet({
        trigger: trigger.trim(),
        label: label.trim(),
        description: description.trim(),
        template: template.trim(),
      });
      setLabel('');
      setDescription('');
      setTemplate('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setOpenManager(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--lunaria-dark)] text-[#F4D8E1] text-[11px] font-mono font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
          title="Abrir editor de plantillas </> para agilizar tiempos y ahorrar almacenamiento"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>&lt;/&gt; Plantillas</span>
        </button>

        {QUICK_TAGS.slice(0, compact ? 4 : 8).map((tag) => (
          <button
            key={tag.label}
            type="button"
            onClick={() => onInsert(tag.insert)}
            className="px-2.5 py-1 rounded-lg bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[10px] font-mono text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)] transition-colors whitespace-nowrap shrink-0"
          >
            {tag.label}
          </button>
        ))}

        {snippets.slice(0, compact ? 2 : 4).map((snip) => (
          <button
            key={snip.id}
            type="button"
            onClick={() => onInsert(snip.template)}
            title={`${snip.label} (${snip.trigger})`}
            className="px-2.5 py-1 rounded-lg bg-[var(--lunaria-surface)] border border-[var(--lunaria-accent-2)]/60 text-[10px] font-mono font-semibold text-[var(--lunaria-accent)] hover:bg-[var(--lunaria-blush)] transition-colors whitespace-nowrap shrink-0"
          >
            {snip.trigger}
          </button>
        ))}

        {stats.savedPercent > 0 && (
          <span className="ml-auto text-[10px] font-mono text-[var(--lunaria-accent)] whitespace-nowrap shrink-0 pl-1">
            ✦ -{stats.savedPercent}% ({stats.compactBytes}B)
          </span>
        )}
      </div>

      {openManager && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-2xl p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-safe">
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
              <div>
                <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)] flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-[var(--lunaria-accent)]" />
                  <span>Estudio &lt;/&gt; Rápido &amp; Compacto</span>
                </h3>
                <p className="text-xs text-[var(--lunaria-ink-muted)] mt-0.5">
                  Usa etiquetas breves y crea tus propios atajos &lt;/nombre&gt; para redactar en segundos ocupando mínimo espacio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenManager(false)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--lunaria-ink)]">
                Tus plantillas disponibles (clic para insertar):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {snippets.map((snip) => (
                  <div
                    key={snip.id}
                    className="p-3 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block font-mono text-[11px] font-bold text-[var(--lunaria-accent)] bg-[var(--lunaria-surface)] px-2 py-0.5 rounded-md border border-[var(--lunaria-border)]">
                          {snip.trigger}
                        </span>
                        <div className="font-semibold text-xs text-[var(--lunaria-ink)] mt-1">
                          {snip.label}
                        </div>
                        <div className="text-[11px] text-[var(--lunaria-ink-muted)]">
                          {snip.description}
                        </div>
                      </div>
                      {!snip.isDefault && (
                        <button
                          type="button"
                          onClick={() => onDeleteSnippet(snip.id)}
                          className="p-1 rounded-lg text-[var(--lunaria-ink-muted)] hover:text-rose-600"
                          title="Eliminar plantilla"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onInsert(snip.template);
                        setOpenManager(false);
                      }}
                      className="w-full py-1.5 rounded-xl bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
                    >
                      Insertar plantilla ✦
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleSave}
              className="p-4 rounded-2xl bg-[var(--lunaria-blush)]/70 border border-[var(--lunaria-border)] space-y-3"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--lunaria-ink)]">
                <Plus className="w-4 h-4 text-[var(--lunaria-accent)]" />
                <span>Guardar nuevo atajo &lt;/&gt;</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  placeholder="Atajo ej: </mi-turno>"
                  className="bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                />
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Nombre ej: Turno Elegante"
                  className="bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                />
              </div>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descripción breve (opcional)"
                className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
              />
              <textarea
                rows={3}
                required
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                placeholder="<caja color=&quot;#B86B84&quot;><titulo>Capítulo I</titulo>&#10;*Escribe aquí tu plantilla reutilizable...*</caja>"
                className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--lunaria-ink-muted)] inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                  Escribe tu atajo en cualquier post o chat y se expandirá automáticamente.
                </span>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95 whitespace-nowrap shrink-0"
                >
                  {saving ? 'Guardando...' : 'Guardar atajo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
