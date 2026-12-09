import React, { useRef, useState } from 'react';
import {
  Check,
  Crown,
  ImagePlus,
  MapPin,
  MessageSquare,
  Pin,
  Plus,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AttachmentItem, ChatRoom, Community, UserProfile } from '../types/lunaria';

const DEFAULT_COMMUNITY_AVATAR = '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg';
const STARTER_COMMUNITY_IDS = new Set(['hogwarts', 'tokyo', 'escritores', 'fantasy']);

interface CommunitiesViewProps {
  token: string;
  user: UserProfile;
  communities: Community[];
  groupRooms: ChatRoom[];
  onGoToBoard: (commName: string) => void;
  onEnterRoom: (roomId: string, threadId?: string) => void;
  onCreateCommunity: (payload: {
    name: string;
    subtitle?: string;
    bannerQuote?: string;
    desc?: string;
    avatar?: string;
    pinnedRoomIds?: string[];
  }) => Promise<void>;
  onUpdateCommunity: (
    communityId: string,
    payload: {
      name?: string;
      subtitle?: string;
      bannerQuote?: string;
      desc?: string;
      avatar?: string;
      pinnedRoomIds?: string[];
    },
  ) => Promise<void>;
  onDeleteCommunity: (communityId: string) => Promise<void>;
  onCreateRoomForCommunity: (
    communityId: string,
    roomPayload: { name: string; desc: string },
  ) => Promise<string | undefined>;
  onGetUploadToken?: () => Promise<string>;
  onError: (msg: string) => void;
  isMobileLayout?: boolean;
}

export function CommunitiesView({
  token,
  user,
  communities,
  groupRooms,
  onGoToBoard,
  onEnterRoom,
  onCreateCommunity,
  onUpdateCommunity,
  onDeleteCommunity,
  onCreateRoomForCommunity,
  onGetUploadToken,
  onError,
  isMobileLayout = false,
}: CommunitiesViewProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newQuote, setNewQuote] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newAvatar, setNewAvatar] = useState('');
  const [newPinnedIds, setNewPinnedIds] = useState<string[]>([]);

  const [editingCommunity, setEditingCommunity] = useState<Community | null>(null);
  const [editTab, setEditTab] = useState<'pins' | 'profile'>('pins');
  const [editName, setEditName] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editQuote, setEditQuote] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editPinnedIds, setEditPinnedIds] = useState<string[]>([]);
  const [quickRoomName, setQuickRoomName] = useState('');
  const [quickRoomDesc, setQuickRoomDesc] = useState('');
  const [creatingQuickRoom, setCreatingQuickRoom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<'create' | 'edit' | null>(null);

  const createAvatarRef = useRef<HTMLInputElement>(null);
  const editAvatarRef = useRef<HTMLInputElement>(null);

  function isCommunityOwner(comm: Community): boolean {
    return Boolean(
      (comm.creatorUsername && comm.creatorUsername === user.username) ||
        (comm.creatorUid && comm.creatorUid === user.id),
    );
  }

  function openEditCommunity(comm: Community, tab: 'pins' | 'profile' = 'pins') {
    setEditingCommunity(comm);
    setEditTab(tab);
    setEditName(comm.name);
    setEditSubtitle(comm.subtitle);
    setEditQuote(comm.bannerQuote);
    setEditDesc(comm.desc);
    setEditAvatar(comm.avatar);
    setEditPinnedIds(comm.pinnedRoomIds ? [...comm.pinnedRoomIds] : []);
    setQuickRoomName('');
    setQuickRoomDesc('');
    setConfirmDelete(false);
  }

  async function handleUploadImage(
    target: 'create' | 'edit',
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|gif|webp)$/i.test(file.name)) {
      onError('Por favor selecciona una imagen (JPG, PNG, WEBP o GIF).');
      e.target.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('files', file);
    setUploadingTarget(target);
    try {
      const authToken = onGetUploadToken ? await onGetUploadToken() : token;
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data.error || 'No se pudo subir la imagen.');
        return;
      }
      const uploaded = (data.attachments || [])[0] as AttachmentItem | undefined;
      if (uploaded?.url) {
        if (target === 'create') setNewAvatar(uploaded.url);
        else setEditAvatar(uploaded.url);
      }
    } catch {
      onError('No se pudo conectar con el servidor de imágenes.');
    } finally {
      setUploadingTarget(null);
      e.target.value = '';
    }
  }

  function togglePinSelection(list: string[], setList: (v: string[]) => void, roomId: string) {
    if (list.includes(roomId)) {
      setList(list.filter((id) => id !== roomId));
      return;
    }
    if (list.length >= 15) {
      onError('Puedes fijar hasta 15 salas por comunidad.');
      return;
    }
    setList([...list, roomId]);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      await onCreateCommunity({
        name: newName.trim(),
        subtitle: newSubtitle.trim() || undefined,
        bannerQuote: newQuote.trim() || undefined,
        desc: newDesc.trim() || undefined,
        avatar: newAvatar.trim() || undefined,
        pinnedRoomIds: newPinnedIds,
      });
      setNewName('');
      setNewSubtitle('');
      setNewQuote('');
      setNewDesc('');
      setNewAvatar('');
      setNewPinnedIds([]);
      setShowCreateModal(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePins() {
    if (!editingCommunity) return;
    setSaving(true);
    try {
      await onUpdateCommunity(editingCommunity.id, { pinnedRoomIds: editPinnedIds });
      setEditingCommunity(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCommunity || !editName.trim()) return;
    setSaving(true);
    try {
      await onUpdateCommunity(editingCommunity.id, {
        name: editName.trim(),
        subtitle: editSubtitle.trim(),
        bannerQuote: editQuote.trim(),
        desc: editDesc.trim(),
        avatar: editAvatar.trim() || DEFAULT_COMMUNITY_AVATAR,
      });
      setEditingCommunity(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickCreateAndPin() {
    if (!editingCommunity || !quickRoomName.trim()) return;
    setCreatingQuickRoom(true);
    try {
      const createdId = await onCreateRoomForCommunity(editingCommunity.id, {
        name: quickRoomName.trim(),
        desc: quickRoomDesc.trim() || `Sala oficial de ${editingCommunity.name}`,
      });
      if (createdId && !editPinnedIds.includes(createdId)) {
        setEditPinnedIds((prev) => [...prev, createdId].slice(0, 15));
      }
      setQuickRoomName('');
      setQuickRoomDesc('');
    } finally {
      setCreatingQuickRoom(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5 w-full">
      <div className="parchment-card rounded-2xl p-4 sm:p-5 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif font-bold text-xl sm:text-2xl text-[var(--lunaria-ink)]">
            Comunidades &amp; Reinos de Rol ☾
          </h1>
          <p className="text-xs text-[var(--lunaria-ink-muted)] mt-1">
            Crea comunidades, fija salas grupales y organízalas en hilos por cada lugar de tu mundo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95 inline-flex items-center justify-center gap-1.5 shrink-0 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Crear Comunidad</span>
        </button>
      </div>

      <div
        className={
          isMobileLayout
            ? 'space-y-3.5 w-full'
            : 'space-y-3.5 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 w-full'
        }
      >
        {communities.map((c) => {
          const isOwner = isCommunityOwner(c);
          const pinnedRooms = (c.pinnedRoomIds || [])
            .map((rid) => groupRooms.find((r) => r.id === rid))
            .filter((r): r is ChatRoom => Boolean(r));
          const fallbackRoomId =
            pinnedRooms[0]?.id || (c.id === 'hogwarts' ? 'hogwarts' : groupRooms[0]?.id || 'hogwarts');

          return (
            <div
              key={c.id}
              className="w-full parchment-card rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-36 bg-[var(--lunaria-dark)]">
                  <img
                    src={c.avatar}
                    alt={c.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--lunaria-dark)]/90 via-[var(--lunaria-dark)]/35 to-transparent flex flex-col justify-between p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      {isOwner ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/35 text-[10px] font-bold backdrop-blur-xs">
                          <Crown className="w-3 h-3" />
                          <span>Tu Comunidad</span>
                        </span>
                      ) : (
                        <span />
                      )}
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openEditCommunity(c, 'pins')}
                          className="px-2.5 py-1 rounded-full bg-black/45 hover:bg-black/65 text-white text-[10px] font-semibold inline-flex items-center gap-1 backdrop-blur-xs"
                        >
                          <Settings className="w-3 h-3" />
                          <span>Fijar salas / Editar</span>
                        </button>
                      )}
                    </div>
                    <div>
                      <div className="font-serif font-bold text-lg text-white">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-[#F4D8E1]">{c.subtitle}</div>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div className="space-y-1.5">
                    <p className="font-serif italic text-xs text-[var(--lunaria-accent)]">
                      {c.bannerQuote}
                    </p>
                    <p className="text-xs text-[var(--lunaria-ink)] leading-relaxed">
                      {c.desc}
                    </p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--lunaria-ink-muted)]">
                      <Users className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                      <span>{c.members}</span>
                    </div>
                  </div>

                  {/* Pinned Group Rooms & Location Threads */}
                  <div className="pt-2.5 border-t border-[var(--lunaria-border)] space-y-2">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] font-bold text-[var(--lunaria-ink-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Pin className="w-3 h-3 text-[var(--lunaria-accent)]" />
                        <span>Salas fijadas ({pinnedRooms.length})</span>
                      </span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openEditCommunity(c, 'pins')}
                          className="text-[var(--lunaria-accent)] hover:underline normal-case tracking-normal font-semibold"
                        >
                          + Gestionar
                        </button>
                      )}
                    </div>

                    {pinnedRooms.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-[var(--lunaria-blush)]/60 border border-dashed border-[var(--lunaria-border)] text-[11px] text-[var(--lunaria-ink-muted)] italic">
                        {isOwner
                          ? 'Aún no fijaste salas grupales aquí. Pulsa "+ Gestionar" para fijar una.'
                          : 'Aún no hay salas fijadas en esta comunidad.'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {pinnedRooms.map((room) => (
                          <div
                            key={room.id}
                            className="p-2.5 rounded-xl bg-[var(--lunaria-blush)]/75 border border-[var(--lunaria-border)] space-y-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => onEnterRoom(room.id)}
                              className="w-full flex items-center justify-between gap-2 text-left group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img
                                  src={room.avatar}
                                  alt={room.name}
                                  className="w-7 h-7 rounded-lg object-cover border border-[var(--lunaria-border)] shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[var(--lunaria-ink)] group-hover:text-[var(--lunaria-accent)] truncate">
                                    {room.name}
                                  </div>
                                  <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                                    {room.desc}
                                  </div>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[10px] font-semibold text-[var(--lunaria-accent)] shrink-0">
                                Entrar
                              </span>
                            </button>

                            {room.threads && room.threads.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--lunaria-border)]/60">
                                <span className="text-[10px] font-semibold text-[var(--lunaria-ink-muted)] mr-0.5">
                                  Hilos:
                                </span>
                                {room.threads.map((thr) => (
                                  <button
                                    key={thr.id}
                                    type="button"
                                    onClick={() => onEnterRoom(room.id, thr.id)}
                                    title={thr.desc || thr.name}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--lunaria-surface)] hover:border-[var(--lunaria-accent)] border border-[var(--lunaria-border)] text-[10px] font-medium text-[var(--lunaria-ink)]"
                                  >
                                    <MapPin className="w-2.5 h-2.5 text-[var(--lunaria-accent)]" />
                                    <span>{thr.name}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-4 pb-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onGoToBoard(c.name.replace(' ♡', ''))}
                  className="flex-1 py-2 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-semibold text-[var(--lunaria-ink)] hover:brightness-95"
                >
                  Ir al tablón
                </button>
                <button
                  type="button"
                  onClick={() => onEnterRoom(fallbackRoomId)}
                  className="flex-1 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95 inline-flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Entrar a Sala</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Community Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 space-y-3.5 max-h-[90dvh] overflow-y-auto pb-safe"
          >
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                  Crear nueva comunidad ☾
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              required
              maxLength={60}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre (ej: Comunidad Atlas)"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--lunaria-ink)]"
            />
            <input
              type="text"
              maxLength={80}
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="Temática breve (ej: Academia Astral • Fantasía)"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
            />
            <input
              type="text"
              maxLength={200}
              value={newQuote}
              onChange={(e) => setNewQuote(e.target.value)}
              placeholder="Frase insignia (opcional)"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
            />
            <textarea
              rows={2}
              maxLength={400}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Descripción del mundo o comunidad..."
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
            />

            {/* Cover / Avatar */}
            <input
              ref={createAvatarRef}
              type="file"
              accept="image/*,.gif"
              onChange={(e) => handleUploadImage('create', e)}
              className="hidden"
            />
            <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex items-center gap-3">
              <img
                src={newAvatar || DEFAULT_COMMUNITY_AVATAR}
                alt="Portada comunidad"
                className="w-16 h-12 rounded-xl object-cover border border-[var(--lunaria-border)] shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <button
                  type="button"
                  disabled={uploadingTarget === 'create'}
                  onClick={() => createAvatarRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingTarget === 'create' ? 'Subiendo...' : 'Subir portada'}</span>
                </button>
                <input
                  type="text"
                  value={newAvatar}
                  onChange={(e) => setNewAvatar(e.target.value)}
                  placeholder="O pega URL de imagen..."
                  className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1.5 text-[11px]"
                />
              </div>
            </div>

            {/* Pin existing group rooms */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[var(--lunaria-ink)]">
                Fijar salas grupales iniciales (opcional)
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                {groupRooms.map((room) => {
                  const selected = newPinnedIds.includes(room.id);
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => togglePinSelection(newPinnedIds, setNewPinnedIds, room.id)}
                      className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all ${
                        selected
                          ? 'bg-[var(--lunaria-surface)] border-[var(--lunaria-accent)]'
                          : 'bg-[var(--lunaria-blush)]/60 border-[var(--lunaria-border)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={room.avatar}
                          alt={room.name}
                          className="w-7 h-7 rounded-lg object-cover shrink-0"
                        />
                        <span className="text-xs font-semibold text-[var(--lunaria-ink)] truncate">
                          {room.name}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                          selected
                            ? 'bg-[var(--lunaria-accent)] text-white'
                            : 'bg-[var(--lunaria-surface)] text-[var(--lunaria-ink-muted)]'
                        }`}
                      >
                        {selected ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Fijada</span>
                          </>
                        ) : (
                          <span>Fijar</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold disabled:opacity-60"
              >
                {saving ? 'Creando...' : 'Crear Comunidad ✦'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit & Pin Rooms Modal */}
      {editingCommunity && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 space-y-4 max-h-[90dvh] flex flex-col pb-safe">
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Pin className="w-4 h-4 text-[var(--lunaria-accent)] shrink-0" />
                <h3 className="font-serif font-bold text-base sm:text-lg text-[var(--lunaria-ink)] truncate">
                  {editingCommunity.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCommunity(null)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditTab('pins')}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                  editTab === 'pins'
                    ? 'bg-[var(--lunaria-accent)] text-white'
                    : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>Fijar Salas ({editPinnedIds.length}/15)</span>
              </button>
              <button
                type="button"
                onClick={() => setEditTab('profile')}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                  editTab === 'profile'
                    ? 'bg-[var(--lunaria-accent)] text-white'
                    : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Editar Comunidad</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5">
              {editTab === 'pins' ? (
                <>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-[var(--lunaria-ink-muted)] uppercase tracking-wider">
                      Selecciona salas grupales para fijar
                    </div>
                    <div className="max-h-52 overflow-y-auto space-y-1.5 pr-0.5">
                      {groupRooms.map((room) => {
                        const selected = editPinnedIds.includes(room.id);
                        return (
                          <button
                            key={room.id}
                            type="button"
                            onClick={() =>
                              togglePinSelection(editPinnedIds, setEditPinnedIds, room.id)
                            }
                            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-all ${
                              selected
                                ? 'bg-[var(--lunaria-surface)] border-[var(--lunaria-accent)]'
                                : 'bg-[var(--lunaria-blush)]/60 border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={room.avatar}
                                alt={room.name}
                                className="w-8 h-8 rounded-lg object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[var(--lunaria-ink)] truncate">
                                  {room.name}
                                </div>
                                <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                                  {room.threads && room.threads.length > 0
                                    ? `${room.threads.length} hilos de lugar`
                                    : room.desc}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                                selected
                                  ? 'bg-[var(--lunaria-accent)] text-white'
                                  : 'bg-[var(--lunaria-surface)] text-[var(--lunaria-ink-muted)]'
                              }`}
                            >
                              {selected ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Fijada</span>
                                </>
                              ) : (
                                <>
                                  <Pin className="w-3 h-3" />
                                  <span>Fijar</span>
                                </>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick create & pin a new room */}
                  <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] space-y-2">
                    <div className="text-[11px] font-bold text-[var(--lunaria-ink)]">
                      + Crear nueva sala y fijarla aquí
                    </div>
                    <input
                      type="text"
                      maxLength={60}
                      value={quickRoomName}
                      onChange={(e) => setQuickRoomName(e.target.value)}
                      placeholder="Nombre de sala (ej: Armetis)"
                      className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={200}
                        value={quickRoomDesc}
                        onChange={(e) => setQuickRoomDesc(e.target.value)}
                        placeholder="Ambientación breve (opcional)"
                        className="flex-1 bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={!quickRoomName.trim() || creatingQuickRoom}
                        onClick={handleQuickCreateAndPin}
                        className="px-3 py-1.5 rounded-full bg-[var(--lunaria-dark)] text-white text-[11px] font-semibold disabled:opacity-50 shrink-0"
                      >
                        {creatingQuickRoom ? 'Creando...' : 'Crear y fijar'}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <form id="edit-community-form" onSubmit={handleSaveProfile} className="space-y-3">
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Nombre de la comunidad"
                    className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    placeholder="Subtítulo / temática"
                    className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={editQuote}
                    onChange={(e) => setEditQuote(e.target.value)}
                    placeholder="Frase insignia"
                    className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
                  />
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Descripción"
                    className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
                  />

                  <input
                    ref={editAvatarRef}
                    type="file"
                    accept="image/*,.gif"
                    onChange={(e) => handleUploadImage('edit', e)}
                    className="hidden"
                  />
                  <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex items-center gap-3">
                    <img
                      src={editAvatar || DEFAULT_COMMUNITY_AVATAR}
                      alt="Portada"
                      className="w-16 h-12 rounded-xl object-cover border border-[var(--lunaria-border)] shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <button
                        type="button"
                        disabled={uploadingTarget === 'edit'}
                        onClick={() => editAvatarRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{uploadingTarget === 'edit' ? 'Subiendo...' : 'Cambiar portada'}</span>
                      </button>
                      <input
                        type="text"
                        value={editAvatar}
                        onChange={(e) => setEditAvatar(e.target.value)}
                        placeholder="O pega URL de portada..."
                        className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1.5 text-[11px]"
                      />
                    </div>
                  </div>

                  {!STARTER_COMMUNITY_IDS.has(editingCommunity.id) && (
                    <div className="pt-2 border-t border-[var(--lunaria-border)]">
                      {confirmDelete ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-rose-600 font-semibold">
                            ¿Eliminar esta comunidad?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              className="px-3 py-1 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
                            >
                              No
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteCommunity(editingCommunity.id);
                                setEditingCommunity(null);
                              }}
                              className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-semibold"
                            >
                              Sí, eliminar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar comunidad</span>
                        </button>
                      )}
                    </div>
                  )}
                </form>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--lunaria-border)]">
              <button
                type="button"
                onClick={() => setEditingCommunity(null)}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
              >
                Cerrar
              </button>
              {editTab === 'pins' ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSavePins}
                  className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Guardando...' : 'Guardar salas fijadas ✦'}
                </button>
              ) : (
                <button
                  type="submit"
                  form="edit-community-form"
                  disabled={saving}
                  className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Guardando...' : 'Guardar comunidad ✦'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
