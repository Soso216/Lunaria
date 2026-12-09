import React, { useRef, useState } from 'react';
import {
  Copy,
  Edit3,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  Music,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AttachmentItem,
  CharacterRelation,
  CharacterWiki,
  SnippetItem,
  UserProfile,
} from '../types/lunaria';
import { AttachmentPicker } from './AttachmentPicker';
import { AttachmentGallery } from './AttachmentGallery';
import { SnippetBar } from './SnippetBar';
import { RoleplayRichText } from '../utils/markupParser';

const REACTION_CHOICES = ['♡', '✦', '🌙', '🔥'];

export interface CharacterFormPayload {
  name: string;
  quote: string;
  iconicQuote: string;
  race: string;
  age: string;
  origin: string;
  role: string;
  avatar: string;
  bio: string;
  likes: string[];
  linkUrl: string;
  attachments?: AttachmentItem[];
  relations: CharacterRelation[];
}

interface WikisViewProps {
  token: string;
  isCloudMode?: boolean;
  user: UserProfile;
  characters: CharacterWiki[];
  snippets: SnippetItem[];
  selectedWikiId: string;
  onSelectWiki: (id: string) => void;
  onRoleplayWithCharacter: (charId: string) => void;
  onCreateCharacter: (payload: CharacterFormPayload) => Promise<boolean | void>;
  onUpdateCharacter: (id: string, payload: CharacterFormPayload) => Promise<boolean | void>;
  onDeleteCharacter: (id: string) => Promise<void>;
  onReactCharacter: (charId: string, emoji: string) => Promise<void>;
  onCommentCharacter: (charId: string, text: string) => Promise<void>;
  onCreateSnippet: (payload: {
    trigger: string;
    label: string;
    template: string;
    description: string;
  }) => Promise<void>;
  onDeleteSnippet: (id: string) => Promise<void>;
  onGetUploadToken?: () => Promise<string>;
  onError: (msg: string) => void;
  isMobileLayout?: boolean;
}

export function WikisView({
  token,
  isCloudMode = false,
  user,
  characters,
  snippets,
  selectedWikiId,
  onSelectWiki,
  onRoleplayWithCharacter,
  onCreateCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
  onReactCharacter,
  onCommentCharacter,
  onCreateSnippet,
  onDeleteSnippet,
  onGetUploadToken,
  onError,
  isMobileLayout = false,
}: WikisViewProps) {
  const portraitInputRef = useRef<HTMLInputElement>(null);
  const relAvatarInputRef = useRef<HTMLInputElement>(null);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [quote, setQuote] = useState('');
  const [iconicQuote, setIconicQuote] = useState('');
  const [race, setRace] = useState('');
  const [age, setAge] = useState('');
  const [origin, setOrigin] = useState('');
  const [role, setRole] = useState('');
  const [avatar, setAvatar] = useState('/assets/lunaria-portraits/asset_5.jpg');
  const [bio, setBio] = useState('');
  const [likesInput, setLikesInput] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [relations, setRelations] = useState<CharacterRelation[]>([]);
  const [relName, setRelName] = useState('');
  const [relRole, setRelRole] = useState('');
  const [relAvatar, setRelAvatar] = useState('');
  const [uploadingRelAvatar, setUploadingRelAvatar] = useState(false);
  const [uploadingPortrait, setUploadingPortrait] = useState(false);
  const [saving, setSaving] = useState(false);

  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commenting, setCommenting] = useState(false);

  const ch = characters.find((c) => c.id === selectedWikiId) || characters[0];
  const canManage = Boolean(
    ch &&
      ((ch.ownerUid && ch.ownerUid === user.id) ||
        ch.ownerUsername === user.username ||
        (!isCloudMode && ch.ownerUsername === 'system')),
  );
  const canCloneStarter = Boolean(ch && !canManage && ch.ownerUsername === 'system');

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setQuote('');
    setIconicQuote('');
    setRace('');
    setAge('');
    setOrigin('');
    setRole('');
    setAvatar('/assets/lunaria-portraits/asset_5.jpg');
    setBio('');
    setLikesInput('');
    setLinkUrl('');
    setAttachments([]);
    setRelations([]);
    setRelName('');
    setRelRole('');
    setRelAvatar('');
    setModalMode('create');
  }

  function openEditModal(target: CharacterWiki) {
    setEditingId(target.id);
    setName(target.name);
    setQuote(target.quote);
    setIconicQuote(target.iconicQuote || target.quote);
    setRace(target.race);
    setAge(target.age);
    setOrigin(target.origin);
    setRole(target.role);
    setAvatar(target.avatar);
    setBio(target.bio);
    setLikesInput((target.likes || []).join(', '));
    setLinkUrl(target.linkUrl || '');
    setAttachments(target.attachments || []);
    setRelations((target.relations || []).map((r) => ({ ...r })));
    setRelName('');
    setRelRole('');
    setRelAvatar('');
    setModalMode('edit');
  }

  function openCloneModal(target: CharacterWiki) {
    setEditingId(null);
    setName(target.name);
    setQuote(target.quote);
    setIconicQuote(target.iconicQuote || target.quote);
    setRace(target.race);
    setAge(target.age);
    setOrigin(target.origin);
    setRole(target.role);
    setAvatar(target.avatar);
    setBio(target.bio);
    setLikesInput((target.likes || []).join(', '));
    setLinkUrl(target.linkUrl || '');
    setAttachments(target.attachments || []);
    setRelations((target.relations || []).map((r) => ({ ...r })));
    setRelName('');
    setRelRole('');
    setRelAvatar('');
    setModalMode('create');
  }

  function normalizeLinkOrImage(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      return `https://${trimmed}`;
    }
    return trimmed;
  }

  async function handleRelationAvatarSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('files', file);

    setUploadingRelAvatar(true);
    try {
      const authToken = onGetUploadToken ? await onGetUploadToken() : token;
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data.error || 'No se pudo subir la imagen de relación.');
        return;
      }
      const uploaded = (data.attachments || [])[0] as AttachmentItem | undefined;
      if (uploaded?.url) {
        setRelAvatar(uploaded.url);
      }
    } catch {
      onError('No se pudo conectar con el servidor de imágenes.');
    } finally {
      setUploadingRelAvatar(false);
      if (relAvatarInputRef.current) relAvatarInputRef.current.value = '';
    }
  }

  function handleAddRelation() {
    const trimmedName = relName.trim();
    if (!trimmedName) {
      onError('Escribe el nombre del personaje o persona para agregar la relación.');
      return;
    }
    if (relations.length >= 20) {
      onError('Máximo 20 relaciones por ficha.');
      return;
    }
    const cleanAvatar =
      normalizeLinkOrImage(relAvatar) || '/assets/lunaria-portraits/asset_5.jpg';
    setRelations((prev) => [
      ...prev,
      {
        name: trimmedName,
        role: relRole.trim() || 'Vínculo',
        avatar: cleanAvatar,
      },
    ]);
    setRelName('');
    setRelRole('');
    setRelAvatar('');
  }

  async function handlePortraitSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('files', file);

    setUploadingPortrait(true);
    try {
      const authToken = onGetUploadToken ? await onGetUploadToken() : token;
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data.error || 'No se pudo subir la imagen de galería.');
        return;
      }
      const uploaded = (data.attachments || [])[0] as AttachmentItem | undefined;
      if (uploaded?.url) {
        setAvatar(uploaded.url);
      }
    } catch {
      onError('No se pudo conectar con el servidor de imágenes.');
    } finally {
      setUploadingPortrait(false);
      if (portraitInputRef.current) portraitInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const normalizedLink = normalizeLinkOrImage(linkUrl);

      const finalRelations = [...relations];
      if (relName.trim() && finalRelations.length < 20) {
        finalRelations.push({
          name: relName.trim(),
          role: relRole.trim() || 'Vínculo',
          avatar: normalizeLinkOrImage(relAvatar) || '/assets/lunaria-portraits/asset_5.jpg',
        });
      }

      const payload: CharacterFormPayload = {
        name: name.trim(),
        quote: quote.trim(),
        iconicQuote: iconicQuote.trim() || quote.trim(),
        race: race.trim(),
        age: age.trim(),
        origin: origin.trim(),
        role: role.trim(),
        avatar: avatar.trim() || '/assets/lunaria-portraits/asset_5.jpg',
        bio: bio.trim(),
        likes: likesInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        linkUrl: normalizedLink,
        attachments,
        relations: finalRelations
          .map((r) => ({
            name: r.name.trim(),
            role: r.role.trim() || 'Vínculo',
            avatar: normalizeLinkOrImage(r.avatar) || '/assets/lunaria-portraits/asset_5.jpg',
          }))
          .filter((r) => Boolean(r.name)),
      };
      const ok =
        modalMode === 'edit' && editingId
          ? await onUpdateCharacter(editingId, payload)
          : await onCreateCharacter(payload);
      if (ok !== false) {
        setModalMode(null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitComment(e: React.FormEvent, charId: string) {
    e.preventDefault();
    const draft = (commentDrafts[charId] || '').trim();
    if (!draft) return;
    setCommenting(true);
    try {
      await onCommentCharacter(charId, draft);
      setCommentDrafts((prev) => ({ ...prev, [charId]: '' }));
      setOpenComments((prev) => ({ ...prev, [charId]: true }));
    } finally {
      setCommenting(false);
    }
  }

  const charLikes = ch?.likesBy || [];
  const charComments = ch?.comments || [];
  const isCharLiked = Boolean(ch && charLikes.includes(user.username));
  const commentsVisible = Boolean(ch && openComments[ch.id]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="parchment-card rounded-2xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {characters.map((item) => {
            const active = ch?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectWiki(item.id);
                  setConfirmDeleteId(null);
                }}
                className={`px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--lunaria-accent)] text-white shadow-xs'
                    : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] hover:brightness-95'
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 sm:py-1.5 rounded-full bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white font-semibold text-xs shadow-xs shrink-0 inline-flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Crear nueva ficha</span>
        </button>
      </div>

      {!ch ? (
        <div className="parchment-card rounded-2xl p-8 text-center space-y-3">
          <p className="font-serif italic text-base text-[var(--lunaria-ink-muted)]">
            No hay wikis de personajes creadas todavía ☾
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold"
          >
            + Crear primera ficha
          </button>
        </div>
      ) : (
        <div className="parchment-card rounded-2xl p-4 sm:p-7 w-full min-w-0 space-y-6">
          <div
            className={
              isMobileLayout
                ? 'flex flex-col gap-5 w-full'
                : 'flex flex-col gap-5 w-full lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start'
            }
          >
            <div
              className={
                isMobileLayout
                  ? 'space-y-3 w-full flex flex-col items-center'
                  : 'lg:col-span-4 space-y-3 sm:space-y-4 w-full flex flex-col items-center'
              }
            >
              <div className="w-full max-w-[190px] sm:max-w-[260px] lg:max-w-[290px] aspect-square sm:aspect-[3/4] rounded-2xl overflow-hidden border-2 border-[var(--lunaria-border)] shadow-md bg-[var(--lunaria-dark)]">
                <img
                  src={ch.avatar}
                  alt={ch.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="hidden sm:flex w-24 h-24 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] flex-col items-center justify-center text-[var(--lunaria-accent)] shadow-inner">
                <span className="text-2xl leading-none">✥</span>
                <span className="text-[9px] tracking-[0.2em] uppercase mt-1 text-[var(--lunaria-ink-muted)]">
                  Lunaria
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRoleplayWithCharacter(ch.id)}
                className="w-full max-w-[260px] sm:max-w-[290px] py-2.5 rounded-full bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white font-semibold text-xs shadow-sm hover:brightness-95 inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Rolear con {ch.shortName || ch.name}</span>
              </button>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => openEditModal(ch)}
                  className="w-full max-w-[260px] sm:max-w-[290px] py-2 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] font-semibold text-xs hover:border-[var(--lunaria-accent)] inline-flex items-center justify-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                  <span>Editar ficha guardada</span>
                </button>
              ) : canCloneStarter ? (
                <button
                  type="button"
                  onClick={() => openCloneModal(ch)}
                  className="w-full max-w-[260px] sm:max-w-[290px] py-2 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] font-semibold text-xs hover:border-[var(--lunaria-accent)] inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                  <span>Personalizar copia</span>
                </button>
              ) : null}
            </div>

            <div className={isMobileLayout ? 'space-y-4 w-full min-w-0' : 'lg:col-span-5 space-y-4 w-full min-w-0'}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--lunaria-ink-muted)]">
                <span>Wikis &rsaquo; Personajes &rsaquo;</span>
                {canManage ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(ch)}
                      className="px-2.5 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)] inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3 text-[var(--lunaria-accent)]" />
                      <span>Editar</span>
                    </button>

                    {confirmDeleteId === ch.id ? (
                      <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-full px-2 py-0.5">
                        <span className="text-[10px] font-semibold text-rose-700">
                          ¿Eliminar?
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteCharacter(ch.id);
                            setConfirmDeleteId(null);
                          }}
                          className="text-[10px] font-bold text-rose-700 hover:underline px-1"
                        >
                          Sí
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[10px] text-slate-600 px-1"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ch.id)}
                        className="px-2.5 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Eliminar</span>
                      </button>
                    )}
                  </div>
                ) : canCloneStarter ? (
                  <button
                    type="button"
                    onClick={() => openCloneModal(ch)}
                    className="px-2.5 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)] inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3 text-[var(--lunaria-accent)]" />
                    <span>Personalizar copia</span>
                  </button>
                ) : null}
              </div>

              <div>
                <h1 className="font-serif font-bold text-3xl text-[var(--lunaria-ink)] break-words">
                  {ch.name}
                </h1>
                {ch.quote && (
                  <p className="font-serif italic text-sm text-[var(--lunaria-ink-muted)] mt-1 break-words">
                    {ch.quote}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {[ch.race, ch.age, ch.origin, ch.role]
                  .filter((meta) => Boolean(meta && meta.trim()))
                  .map((meta, i) => (
                    <span
                      key={i}
                      className="px-2.5 sm:px-3 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] sm:text-xs font-medium text-[var(--lunaria-ink)] break-words max-w-full"
                    >
                      {meta}
                    </span>
                  ))}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[var(--lunaria-border)]">
                <h2 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                  Biografía &amp; Ficha
                </h2>
                <div className="text-xs sm:text-sm text-[var(--lunaria-ink)] leading-relaxed break-words">
                  <RoleplayRichText text={ch.bio || 'Sin biografía escrita aún.'} snippets={snippets} />
                </div>
              </div>

              {ch.attachments && ch.attachments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--lunaria-border)]">
                  <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                    Galería del personaje ✦
                  </h3>
                  <AttachmentGallery attachments={ch.attachments} />
                </div>
              )}

              {(ch.iconicQuote || ch.quote) && (
                <>
                  <div className="moon-divider py-1">☾ ✦ ☽</div>
                  <div className="p-4 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
                    <div className="font-serif font-bold text-sm text-[var(--lunaria-ink)] mb-1">
                      Frases icónicas:
                    </div>
                    <p className="font-serif italic text-sm text-[var(--lunaria-ink-muted)] break-words">
                      {ch.iconicQuote || ch.quote}
                    </p>
                  </div>
                </>
              )}

              {ch.linkUrl && (
                <div>
                  <a
                    href={ch.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--lunaria-accent)] hover:underline break-all"
                  >
                    <Music className="w-3.5 h-3.5 shrink-0" />
                    <span>Escuchar playlist / tablero de inspiración &rarr;</span>
                  </a>
                </div>
              )}
            </div>

            <div className={isMobileLayout ? 'space-y-4 w-full min-w-0' : 'lg:col-span-3 space-y-4 w-full min-w-0'}>
              <div className="blush-panel rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif font-bold text-base text-[var(--lunaria-ink)]">
                    Relaciones
                  </h3>
                  {canManage ? (
                    <button
                      type="button"
                      onClick={() => openEditModal(ch)}
                      className="text-[11px] font-semibold text-[var(--lunaria-accent)] hover:underline inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{ch.relations.length > 0 ? 'Editar' : '+ Agregar'}</span>
                    </button>
                  ) : canCloneStarter ? (
                    <button
                      type="button"
                      onClick={() => openCloneModal(ch)}
                      className="text-[11px] font-semibold text-[var(--lunaria-accent)] hover:underline inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Personalizar</span>
                    </button>
                  ) : null}
                </div>
                {ch.relations.length === 0 ? (
                  <p className="text-xs text-[var(--lunaria-ink-muted)] italic">
                    Sin relaciones registradas aún.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {ch.relations.map((r, i) => {
                      const matchedWiki = characters.find(
                        (other) =>
                          other.id !== ch.id &&
                          (other.name.toLowerCase() === r.name.toLowerCase() ||
                            other.shortName.toLowerCase() === r.name.toLowerCase()),
                      );
                      return (
                        <div
                          key={i}
                          onClick={() => matchedWiki && onSelectWiki(matchedWiki.id)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] ${
                            matchedWiki ? 'cursor-pointer hover:border-[var(--lunaria-accent)] transition-colors' : ''
                          }`}
                        >
                          <img
                            src={r.avatar || '/assets/lunaria-portraits/asset_5.jpg'}
                            alt={r.name}
                            className="w-9 h-9 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                              {r.name}
                            </div>
                            <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                              ({r.role})
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="blush-panel rounded-2xl p-4 space-y-2">
                <h3 className="font-serif font-bold text-base text-[var(--lunaria-ink)]">
                  Gustos
                </h3>
                {ch.likes.length === 0 ? (
                  <p className="text-xs text-[var(--lunaria-ink-muted)] italic">
                    Sin gustos registrados aún.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[var(--lunaria-ink)]">
                    {ch.likes.map((l, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="text-[var(--lunaria-accent)]">♥</span>
                        <span>{l}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Reactions & Comments Section */}
          <div className="pt-4 border-t border-[var(--lunaria-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {REACTION_CHOICES.map((emoji) => {
                  const users = ch.reactions?.[emoji] || [];
                  const active = users.includes(user.username);
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onReactCharacter(ch.id, emoji)}
                      className={`px-2.5 py-1 rounded-full text-xs border transition-all inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)]'
                          : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                      }`}
                    >
                      <span>{emoji}</span>
                      {users.length > 0 && (
                        <span className="text-[11px] font-semibold">{users.length}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-xs text-[var(--lunaria-ink-muted)]">
                <button
                  type="button"
                  onClick={() => onReactCharacter(ch.id, '♡')}
                  className={`inline-flex items-center gap-1.5 font-medium px-2.5 py-1.5 rounded-full border transition-colors ${
                    isCharLiked
                      ? 'bg-[var(--lunaria-blush)] border-[var(--lunaria-accent)] text-[var(--lunaria-accent)] font-semibold'
                      : 'border-[var(--lunaria-border)] hover:text-[var(--lunaria-accent)]'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" fill={isCharLiked ? 'currentColor' : 'none'} />
                  <span className="tabular-nums">{charLikes.length}</span>
                  <span>Me gusta</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setOpenComments((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))
                  }
                  className={`inline-flex items-center gap-1.5 font-medium px-2.5 py-1.5 rounded-full border transition-colors ${
                    commentsVisible
                      ? 'bg-[var(--lunaria-blush)] border-[var(--lunaria-accent)] text-[var(--lunaria-accent)] font-semibold'
                      : 'border-[var(--lunaria-border)] hover:text-[var(--lunaria-accent)]'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{charComments.length}</span>
                  <span>Comentarios</span>
                </button>
              </div>
            </div>

            {(commentsVisible || charComments.length > 0) && (
              <div className="space-y-2 pt-1">
                {charComments.map((cmt) => (
                  <div
                    key={cmt.id}
                    className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[var(--lunaria-blush)]/70 border border-[var(--lunaria-border)] text-xs"
                  >
                    <img
                      src={cmt.authorAvatar}
                      alt={cmt.authorName}
                      className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-[var(--lunaria-ink)] mr-1.5">
                        {cmt.authorName}
                      </span>
                      <span className="text-[var(--lunaria-ink)] break-words">
                        {cmt.text}
                      </span>
                    </div>
                  </div>
                ))}

                {commentsVisible && (
                  <form
                    onSubmit={(e) => handleSubmitComment(e, ch.id)}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={commentDrafts[ch.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [ch.id]: e.target.value }))
                      }
                      placeholder={`Comentar en la ficha de ${ch.shortName || ch.name}...`}
                      className="flex-1 min-w-0 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-full px-3.5 py-2 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                    />
                    <button
                      type="submit"
                      disabled={commenting}
                      className="px-3.5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95 inline-flex items-center gap-1 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Enviar</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-2xl p-5 sm:p-6 space-y-3.5 text-xs max-h-[92dvh] overflow-y-auto pb-safe"
          >
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-2">
              <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                {modalMode === 'edit' ? 'Editar ficha de wiki ✦' : 'Nueva ficha de personaje ✦'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Portrait Picker (Gallery upload + URL fallback) */}
            <input
              ref={portraitInputRef}
              type="file"
              accept="image/*,.gif"
              onChange={handlePortraitSelected}
              className="hidden"
            />
            <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex flex-col sm:flex-row items-center gap-3">
              <img
                src={avatar || '/assets/lunaria-portraits/asset_5.jpg'}
                alt="Vista previa del retrato"
                className="w-16 h-16 rounded-2xl object-cover border border-[var(--lunaria-border)] shrink-0 bg-[var(--lunaria-dark)]"
              />
              <div className="flex-1 w-full min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingPortrait}
                    onClick={() => portraitInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
                  >
                    {uploadingPortrait ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {uploadingPortrait ? 'Subiendo foto...' : 'Elegir retrato de galería'}
                    </span>
                  </button>
                  <span className="text-[10px] text-[var(--lunaria-ink-muted)]">
                    O pega una URL debajo
                  </span>
                </div>
                <input
                  type="text"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  placeholder="URL del retrato principal"
                  className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre completo del personaje"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                type="text"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Subtítulo o frase corta"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
            </div>

            <input
              type="text"
              value={iconicQuote}
              onChange={(e) => setIconicQuote(e.target.value)}
              placeholder="Frase icónica del dossier"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={race}
                onChange={(e) => setRace(e.target.value)}
                placeholder="Raza / Especie"
                className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Edad"
                className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="Origen"
                className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Rol / Arquetipo"
                className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
            </div>

            {/* Rich Formatting & </> Templates Editor for Wiki Sheet */}
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                Historia, secciones y formato (&lt;titulo&gt;, &lt;cita&gt;, &lt;caja&gt;, &lt;/&gt;)
              </div>
              <SnippetBar
                snippets={snippets}
                currentText={bio}
                onInsert={(chunk) =>
                  setBio((prev) => (prev ? `${prev}\n${chunk}` : chunk))
                }
                onCreateSnippet={onCreateSnippet}
                onDeleteSnippet={onDeleteSnippet}
                compact={false}
              />
              <textarea
                rows={5}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Organiza la ficha con <titulo>Historia</titulo>, <cita>Lema</cita>, <caja color=&quot;#B86B84&quot;>Habilidades</caja>, <spoiler>Secretos</spoiler> o tus plantillas </>"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-2xl px-3.5 py-2.5 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)] resize-y"
              />
            </div>

            {/* Gallery & Multimedia Attachments */}
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                Galería y multimedia de la ficha (opcional)
              </div>
              <AttachmentPicker
                token={token}
                attachments={attachments}
                onChange={setAttachments}
                compact={isMobileLayout}
                onError={onError}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={likesInput}
                onChange={(e) => setLikesInput(e.target.value)}
                placeholder="Gustos separados por coma"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Enlace a playlist o tablero (opcional)"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
            </div>

            {/* Character Relations Editor */}
            <div className="space-y-2 pt-2 border-t border-[var(--lunaria-border)]">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                  Relaciones del personaje ({relations.length}/20)
                </div>
                <span className="text-[10px] text-[var(--lunaria-ink-muted)]">
                  Amigos, rivales, familia, pareja...
                </span>
              </div>

              {relations.length > 0 && (
                <div className="space-y-1.5">
                  {relations.map((rel, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 rounded-xl bg-[var(--lunaria-blush)]/75 border border-[var(--lunaria-border)]"
                    >
                      <img
                        src={rel.avatar || '/assets/lunaria-portraits/asset_5.jpg'}
                        alt={rel.name}
                        className="w-8 h-8 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0"
                      />
                      <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={rel.name}
                          onChange={(e) =>
                            setRelations((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Nombre"
                          className="bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                        />
                        <input
                          type="text"
                          value={rel.role}
                          onChange={(e) =>
                            setRelations((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, role: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Vínculo (ej: Confidente)"
                          className="bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-lg px-2.5 py-1 text-[11px]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setRelations((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-full text-rose-700 hover:bg-rose-50 shrink-0"
                        title="Quitar relación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick-pick from existing characters */}
              {characters.some((other) => other.id !== editingId) && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                  <span className="text-[10px] text-[var(--lunaria-ink-muted)] whitespace-nowrap shrink-0">
                    Vincular ficha:
                  </span>
                  {characters
                    .filter((other) => other.id !== editingId)
                    .map((other) => (
                      <button
                        key={other.id}
                        type="button"
                        onClick={() => {
                          setRelName(other.shortName || other.name);
                          setRelAvatar(other.avatar);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)] text-[10px] font-medium whitespace-nowrap shrink-0"
                      >
                        <img
                          src={other.avatar}
                          alt={other.name}
                          className="w-4 h-4 rounded-full object-cover"
                        />
                        <span>{other.shortName || other.name}</span>
                      </button>
                    ))}
                </div>
              )}

              <input
                ref={relAvatarInputRef}
                type="file"
                accept="image/*,.gif"
                onChange={handleRelationAvatarSelected}
                className="hidden"
              />
              <div className="p-2.5 rounded-2xl bg-[var(--lunaria-blush)]/55 border border-[var(--lunaria-border)] space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={relName}
                    onChange={(e) => setRelName(e.target.value)}
                    placeholder="Nombre del personaje o contacto"
                    className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={relRole}
                    onChange={(e) => setRelRole(e.target.value)}
                    placeholder="Tipo de relación (ej: Mejor amigo, Rival)"
                    className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingRelAvatar}
                    onClick={() => relAvatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-semibold hover:border-[var(--lunaria-accent)]"
                  >
                    {uploadingRelAvatar ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3 h-3 text-[var(--lunaria-accent)]" />
                    )}
                    <span>{uploadingRelAvatar ? 'Subiendo...' : 'Subir foto (opcional)'}</span>
                  </button>
                  <input
                    type="text"
                    value={relAvatar}
                    onChange={(e) => setRelAvatar(e.target.value)}
                    placeholder="O URL de avatar (opcional)"
                    className="flex-1 min-w-[140px] bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddRelation}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold hover:brightness-95"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Agregar relación</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || uploadingPortrait || uploadingRelAvatar}
                className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white font-semibold"
              >
                {saving
                  ? 'Guardando...'
                  : modalMode === 'edit'
                    ? 'Guardar cambios ✦'
                    : 'Guardar ficha ✦'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
