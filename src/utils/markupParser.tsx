import React, { useState } from 'react';
import { SnippetItem } from '../types/lunaria';

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(val: string | undefined, fallback: string): string {
  if (!val) return fallback;
  return SAFE_HEX_RE.test(val.trim()) ? val.trim() : fallback;
}

export function expandSnippetTriggers(rawText: string, snippets: SnippetItem[]): string {
  let result = rawText;
  for (const snip of snippets) {
    if (snip.trigger && result.includes(snip.trigger)) {
      result = result.split(snip.trigger).join(snip.template);
    }
  }
  return result;
}

export function estimateStorageSavings(text: string): {
  compactBytes: number;
  equivalentHtmlBytes: number;
  savedPercent: number;
} {
  const compactBytes = new TextEncoder().encode(text).length;
  if (compactBytes === 0) {
    return { compactBytes: 0, equivalentHtmlBytes: 0, savedPercent: 0 };
  }
  // Estimate overhead replaced by compact </> tokens vs inline styled HTML markup
  const tagMatches = text.match(/<\/?[a-z]+(?:=#[0-9a-fA-F]{6}|[^>]*)?>/gi) || [];
  const equivalentHtmlBytes = compactBytes + tagMatches.length * 145;
  const savedPercent =
    equivalentHtmlBytes > compactBytes
      ? Math.round(((equivalentHtmlBytes - compactBytes) / equivalentHtmlBytes) * 100)
      : 0;
  return { compactBytes, equivalentHtmlBytes, savedPercent };
}

function SpoilerBlock({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="my-1.5 rounded-xl border border-[var(--lunaria-border)] bg-[var(--lunaria-blush)]/75 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-1.5 text-left text-xs font-semibold text-[var(--lunaria-accent)] flex items-center justify-between hover:bg-black/5 transition-colors"
      >
        <span>✦ {title || 'Ver contenido oculto'}</span>
        <span className="text-[11px]">{open ? 'Ocultar ▲' : 'Desplegar ▼'}</span>
      </button>
      {open && (
        <div className="px-3 py-2 border-t border-[var(--lunaria-border)] text-xs leading-relaxed">
          {children}
        </div>
      )}
    </div>
  );
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, *italic*, or <color=#hex>...</color>
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|<color=(#[0-9a-fA-F]{6})>([\s\S]*?)<\/color>)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let count = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    count += 1;
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${count}`} className="font-bold text-[var(--lunaria-ink)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em
          key={`${keyPrefix}-i-${count}`}
          className="italic text-[var(--lunaria-ink-muted)]"
        >
          {token.slice(1, -1)}
        </em>,
      );
    } else if (match[2]) {
      const color = safeHex(match[2], 'var(--lunaria-accent)');
      nodes.push(
        <span key={`${keyPrefix}-c-${count}`} style={{ color }} className="font-medium">
          {match[3]}
        </span>,
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function RoleplayRichText({
  text,
  snippets = [],
}: {
  text: string;
  snippets?: SnippetItem[];
}) {
  if (!text) return null;
  const expanded = expandSnippetTriggers(text, snippets);

  if (expanded.trim().startsWith('//')) {
    return (
      <span className="font-mono text-xs text-[var(--lunaria-ink-muted)] whitespace-pre-wrap break-words">
        {expanded}
      </span>
    );
  }

  // Block-level safe parser for <titulo>, <cita>, <caja>, <spoiler>, <sep/>
  const blockRegex =
    /(<titulo>([\s\S]*?)<\/titulo>|<cita>([\s\S]*?)<\/cita>|<caja(?:\s+color="(#[0-9a-fA-F]{6})")?>([\s\S]*?)<\/caja>|<spoiler(?:\s+titulo="([^"]*)")?>([\s\S]*?)<\/spoiler>|<sep\s*\/?>)/gi;

  const elements: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = blockRegex.exec(expanded)) !== null) {
    if (match.index > lastIdx) {
      const plainChunk = expanded.slice(lastIdx, match.index);
      if (plainChunk) {
        keyCounter += 1;
        elements.push(
          <span key={`txt-${keyCounter}`} className="whitespace-pre-wrap break-words">
            {renderInlineMarkdown(plainChunk, `inl-${keyCounter}`)}
          </span>,
        );
      }
    }

    keyCounter += 1;
    const full = match[0];

    if (/^<titulo>/i.test(full)) {
      elements.push(
        <div
          key={`tit-${keyCounter}`}
          className="font-serif font-bold text-base text-[var(--lunaria-ink)] tracking-wide my-1"
        >
          ✦ {renderInlineMarkdown(match[2] || '', `tit-i-${keyCounter}`)}
        </div>,
      );
    } else if (/^<cita>/i.test(full)) {
      elements.push(
        <blockquote
          key={`cit-${keyCounter}`}
          className="my-1.5 pl-3 border-l-2 border-[var(--lunaria-accent)] font-serif italic text-[var(--lunaria-ink-muted)] bg-[var(--lunaria-blush)]/60 py-1.5 pr-3 rounded-r-xl whitespace-pre-wrap"
        >
          {renderInlineMarkdown(match[3] || '', `cit-i-${keyCounter}`)}
        </blockquote>,
      );
    } else if (/^<caja/i.test(full)) {
      const borderColor = safeHex(match[4], 'var(--lunaria-accent)');
      elements.push(
        <div
          key={`box-${keyCounter}`}
          style={{ borderColor }}
          className="my-1.5 p-3 rounded-xl border bg-[var(--lunaria-blush)]/65 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words"
        >
          {renderInlineMarkdown(match[5] || '', `box-i-${keyCounter}`)}
        </div>,
      );
    } else if (/^<spoiler/i.test(full)) {
      elements.push(
        <SpoilerBlock key={`sp-${keyCounter}`} title={match[6] || 'Ver nota oculta'}>
          <div className="whitespace-pre-wrap break-words">
            {renderInlineMarkdown(match[7] || '', `sp-i-${keyCounter}`)}
          </div>
        </SpoilerBlock>,
      );
    } else if (/^<sep/i.test(full)) {
      elements.push(
        <div key={`sep-${keyCounter}`} className="moon-divider py-1.5">
          ☾ ✦ ☽
        </div>,
      );
    }

    lastIdx = blockRegex.lastIndex;
  }

  if (lastIdx < expanded.length) {
    const tail = expanded.slice(lastIdx);
    keyCounter += 1;
    elements.push(
      <span key={`tail-${keyCounter}`} className="whitespace-pre-wrap break-words">
        {renderInlineMarkdown(tail, `tail-i-${keyCounter}`)}
      </span>,
    );
  }

  return <div className="space-y-1">{elements}</div>;
}
