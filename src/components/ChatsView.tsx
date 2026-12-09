import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crown,
  HelpCircle,
  ImagePlus,
  Lock,
  MapPin,
  MessageCircle,
  Palette,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AttachmentItem,
  CharacterWiki,
  ChatMessage,
  ChatRoom,
  Community,
  SnippetItem,
  UserProfile,
} from '../types/lunaria';
import { AttachmentPicker } from './AttachmentPicker';
import { AttachmentGallery } from './AttachmentGallery';
import { SnippetBar } from './SnippetBar';
import { RoleplayRichText } from '../utils/markupParser';

const DEFAULT_ROOM_AVATAR = '/src/assets/images/fantasy_crown_realm_1796756053645.jpg';

const ROOM_ACCENT_SWATCHES: Array<{ label: string; value: string }> = [
  { label: 'Tema', value: '' },
  { label: 'Rosa Nocturna', value: '#B86B84' },
  { label: 'Lavanda', value: '#8B6BB8' },
  { label: 'Carmesí', value: '#9E3B52' },
  { label: 'Esmeralda', value: '#2E7D67' },
  { label: 'Dorado', value: '#C28B3C' },
  { label: 'Zafiro', value: '#3D6B9E' },
];

const STARTER_ROOM_IDS = new Set([
  'hogwarts',
  'tokyo',
  'escritores',
  'fantasy',
  'amigos',
  'cafe',
  'biblioteca',
]);

interface ChatsViewProps {
  token: string;
  user: UserProfile;
  usersDirectory: UserProfile[];
  communities: Community[];
  rooms: ChatRoom[];
  activeRoomId: string;
  activeThreadId: string;
  messagesByRoom: Record<string, ChatMessage[]>;
  characters: CharacterWiki[];
  snippets: SnippetItem[];
  defaultSpeakerId: string;
  onSelectRoom: (id: string) => void;
  onSelectThread: (threadId: string) => void;
  onSelectSpeaker: (id: string) => void;
  onSendMessage: (payload: {
    roomId: string;
    text: string;
    offRol: boolean;
    speakerId: string;
    attachments: AttachmentItem[];
    threadId?: string;
    simulate?: boolean;
  }) => Promise<void>;
  onCreateRoom: (payload: {
    name: string;
    desc: string;
    avatar?: string;
    cover?: string;
    accentColor?: string;
  }) => Promise<void>;
  onUpdateRoom: (
    roomId: string,
    payload: {
      name: string;
      desc: string;
      avatar: string;
      cover?: string;
      accentColor?: string;
    },
  ) => Promise<void>;
  onUpdateRoomAdmins: (roomId: string, adminUsernames: string[]) => Promise<void>;
  onPinRoomMessage: (roomId: string, message: ChatMessage | null) => Promise<void>;
  onCreateThread: (roomId: string, payload: { name: string; desc?: string }) => Promise<void>;
  onDeleteThread: (roomId: string, threadId: string) => Promise<void>;
  onDeleteChatMessage: (roomId: string, messageId: string) => Promise<void>;
  onDeleteRoom: (roomId: string) => Promise<void>;
  onStartDirectChat: (targetUsername: string) => Promise<void>;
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

export function ChatsView({
  token,
  user,
  usersDirectory,
  communities,
  rooms,
  activeRoomId,
  activeThreadId,
  messagesByRoom,
  characters,
  snippets,
  defaultSpeakerId,
  onSelectRoom,
  onSelectThread,
  onSelectSpeaker,
  onSendMessage,
  onCreateRoom,
  onUpdateRoom,
  onUpdateRoomAdmins,
  onPinRoomMessage,
  onCreateThread,
  onDeleteThread,
  onDeleteChatMessage,
  onDeleteRoom,
  onStartDirectChat,
  onCreateSnippet,
  onDeleteSnippet,
  onGetUploadToken,
  onError,
  isMobileLayout = false,
}: ChatsViewProps) {
  const [text, setText] = useState('');
  const [offRol, setOffRol] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [sending, setSending] = useState(false);
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [showDirectPicker, setShowDirectPicker] = useState(false);
  const [directSearch, setDirectSearch] = useState('');
  const [showMobileGuide, setShowMobileGuide] = useState(false);
  const [pinnedExpanded, setPinnedExpanded] = useState(false);

  // New Room form state
  const [roomName, setRoomName] = useState('');
  const [roomDesc, setRoomDesc] = useState('');
  const [roomAvatar, setRoomAvatar] = useState('');
  const [roomCover, setRoomCover] = useState('');
  const [roomAccent, setRoomAccent] = useState('');

  // Room Settings / Decor / Admins modal state
  const [showRoomSettings, setShowRoomSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'decor' | 'team'>('decor');
  const [editRoomName, setEditRoomName] = useState('');
  const [editRoomDesc, setEditRoomDesc] = useState('');
  const [editRoomAvatar, setEditRoomAvatar] = useState('');
  const [editRoomCover, setEditRoomCover] = useState('');
  const [editRoomAccent, setEditRoomAccent] = useState('');
  const [draftAdmins, setDraftAdmins] = useState<string[]>([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [showNewThread, setShowNewThread] = useState(false);
  const [newThreadName, setNewThreadName] = useState('');
  const [newThreadDesc, setNewThreadDesc] = useState('');

  const createAvatarInputRef = useRef<HTMLInputElement>(null);
  const createCoverInputRef = useRef<HTMLInputElement>(null);
  const editAvatarInputRef = useRef<HTMLInputElement>(null);
  const editCoverInputRef = useRef<HTMLInputElement>(null);

  const directRooms = rooms.filter((r) => r.isDirect);
  const groupRooms = rooms.filter((r) => !r.isDirect);
  const otherUsers = usersDirectory.filter((u) => u.username !== user.username);
  const filteredDirectUsers = otherUsers.filter((u) => {
    const q = directSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q)
    );
  });

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];
  const allRoomMessages = activeRoom ? messagesByRoom[activeRoom.id] || [] : [];
  const roomThreads = !activeRoom?.isDirect ? activeRoom?.threads || [] : [];
  const activeThreadObj = roomThreads.find((t) => t.id === activeThreadId) || null;
  const effectiveThreadId = activeThreadObj ? activeThreadObj.id : '';
  const messages =
    activeRoom && !activeRoom.isDirect
      ? allRoomMessages.filter((m) => (m.threadId || '') === effectiveThreadId)
      : allRoomMessages;
  const linkedCommunities =
    activeRoom && !activeRoom.isDirect
      ? communities.filter((c) => (c.pinnedRoomIds || []).includes(activeRoom.id))
      : [];
  const speakerChar = characters.find((c) => c.id === defaultSpeakerId);

  function isRoomOwner(room?: ChatRoom): boolean {
    if (!room || room.isDirect) return false;
    return Boolean(
      (room.creatorUsername && room.creatorUsername === user.username) ||
        (room.creatorUid && room.creatorUid === user.id),
    );
  }

  function isRoomAdmin(room?: ChatRoom): boolean {
    if (!room || room.isDirect) return false;
    return Boolean(
      (room.adminUsernames || []).includes(user.username) ||
        (room.adminUids || []).includes(user.id),
    );
  }

  const activeIsOwner = isRoomOwner(activeRoom);
  const activeIsAdmin = isRoomAdmin(activeRoom);
  const canEditActiveRoom = Boolean(activeRoom && !activeRoom.isDirect && (activeIsOwner || activeIsAdmin));

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    setPinnedExpanded(false);
  }, [messages.length, activeRoom?.id]);

  function openRoomSettings(initialTab: 'decor' | 'team') {
    if (!activeRoom || activeRoom.isDirect) return;
    setEditRoomName(activeRoom.name);
    setEditRoomDesc(activeRoom.desc);
    setEditRoomAvatar(activeRoom.avatar || DEFAULT_ROOM_AVATAR);
    setEditRoomCover(activeRoom.cover || '');
    setEditRoomAccent(activeRoom.accentColor || '');
    setDraftAdmins(activeRoom.adminUsernames ? [...activeRoom.adminUsernames] : []);
    setAdminSearch('');
    setConfirmDeleteRoom(false);
    setSettingsTab(initialTab);
    setShowRoomSettings(true);
  }

  async function handleUploadRoomImage(
    target: 'create-avatar' | 'create-cover' | 'edit-avatar' | 'edit-cover',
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
    setUploadingField(target);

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
        if (target === 'create-avatar') setRoomAvatar(uploaded.url);
        else if (target === 'create-cover') setRoomCover(uploaded.url);
        else if (target === 'edit-avatar') setEditRoomAvatar(uploaded.url);
        else setEditRoomCover(uploaded.url);
      }
    } catch {
      onError('No se pudo conectar con el servidor de imágenes.');
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRoom || (!text.trim() && attachments.length === 0)) return;
    setSending(true);
    try {
      await onSendMessage({
        roomId: activeRoom.id,
        text: text.trim(),
        offRol,
        speakerId: defaultSpeakerId,
        attachments,
        threadId: !activeRoom.isDirect && effectiveThreadId ? effectiveThreadId : undefined,
      });
      setText('');
      setAttachments([]);
    } finally {
      setSending(false);
    }
  }

  async function handleCreateThreadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRoom || !newThreadName.trim()) return;
    await onCreateThread(activeRoom.id, {
      name: newThreadName.trim(),
      desc: newThreadDesc.trim(),
    });
    setNewThreadName('');
    setNewThreadDesc('');
    setShowNewThread(false);
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!roomName.trim()) return;
    await onCreateRoom({
      name: roomName.trim(),
      desc: roomDesc.trim(),
      avatar: roomAvatar.trim() || undefined,
      cover: roomCover.trim() || undefined,
      accentColor: roomAccent || undefined,
    });
    setRoomName('');
    setRoomDesc('');
    setRoomAvatar('');
    setRoomCover('');
    setRoomAccent('');
    setShowNewRoom(false);
  }

  async function handleSaveRoomDecor(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRoom || !canEditActiveRoom) return;
    if (!editRoomName.trim()) {
      onError('El título de la sala no puede estar vacío.');
      return;
    }
    setSavingSettings(true);
    try {
      await onUpdateRoom(activeRoom.id, {
        name: editRoomName.trim(),
        desc: editRoomDesc.trim(),
        avatar: editRoomAvatar.trim() || DEFAULT_ROOM_AVATAR,
        cover: editRoomCover.trim(),
        accentColor: editRoomAccent,
      });
      setShowRoomSettings(false);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveAdmins() {
    if (!activeRoom || !activeIsOwner) return;
    setSavingSettings(true);
    try {
      await onUpdateRoomAdmins(activeRoom.id, draftAdmins);
      setShowRoomSettings(false);
    } finally {
      setSavingSettings(false);
    }
  }

  function toggleDraftAdmin(username: string) {
    setDraftAdmins((prev) => {
      if (prev.includes(username)) return prev.filter((u) => u !== username);
      if (prev.length >= 10) {
        onError('Puedes designar hasta 10 administradores por sala.');
        return prev;
      }
      return [...prev, username];
    });
  }

  const ownerProfile = activeRoom
    ? usersDirectory.find(
        (u) =>
          (activeRoom.creatorUsername && u.username === activeRoom.creatorUsername) ||
          (activeRoom.creatorUid && u.id === activeRoom.creatorUid),
      )
    : undefined;

  const filteredCandidateAdmins = usersDirectory.filter((u) => {
    if (!activeRoom) return false;
    if (u.username === activeRoom.creatorUsername || u.id === activeRoom.creatorUid) return false;
    const q = adminSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q)
    );
  });

  const activeAccent = !activeRoom?.isDirect ? activeRoom?.accentColor || '' : '';

  return (
    <div
      className={`parchment-card rounded-2xl overflow-hidden ${
        isMobileLayout
          ? 'flex flex-col h-full min-h-0'
          : 'flex flex-col h-[calc(100dvh-8.25rem)] lg:grid lg:grid-cols-12 lg:h-[76vh] lg:min-h-[540px]'
      }`}
    >
      {/* Mobile Compact Room Strip (< lg or Mobile Simulator) */}
      <div
        className={`${
          isMobileLayout ? 'flex' : 'flex lg:hidden'
        } flex-col gap-2 bg-[var(--lunaria-blush)] border-b border-[var(--lunaria-border)] p-2.5`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
            Chats y Salas RP ☾
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowMobileGuide((v) => !v)}
              className="px-2 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-medium text-[var(--lunaria-ink-muted)] inline-flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
              <span>Guía</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDirectPicker(true)}
              className="px-2.5 py-1 rounded-full bg-[var(--lunaria-dark)] text-[#FFF5F7] text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <MessageCircle className="w-3 h-3 text-[#F4C6D5]" />
              <span>+ 1v1</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNewRoom(true)}
              className="px-2.5 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Sala</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {[...directRooms, ...groupRooms].map((room) => {
            const active = activeRoom?.id === room.id;
            const owner = isRoomOwner(room);
            const admin = isRoomAdmin(room);
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                style={
                  !active && room.accentColor ? { borderColor: room.accentColor } : undefined
                }
                className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)] shadow-xs'
                    : 'bg-[var(--lunaria-surface)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)]'
                }`}
              >
                <img
                  src={room.avatar}
                  alt={room.name}
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
                <span>{room.name}</span>
                {owner && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                {!owner && admin && <Shield className="w-3 h-3 text-emerald-400 shrink-0" />}
                {room.isDirect && (
                  <span
                    className={`px-1 rounded text-[9px] font-bold ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-accent)]'
                    }`}
                  >
                    1v1
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {showMobileGuide && (
          <div className="p-2.5 rounded-xl bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] text-[var(--lunaria-ink-muted)] space-y-0.5">
            <p>
              • <code className="bg-[var(--lunaria-blush)] px-1 rounded">*acción*</code> para narrar •{' '}
              <code className="bg-[var(--lunaria-blush)] px-1 rounded">**énfasis**</code> para resaltar
            </p>
            <p>
              • <code className="bg-[var(--lunaria-blush)] px-1 rounded">&lt;/&gt;</code> abre plantillas •{' '}
              <code className="bg-[var(--lunaria-blush)] px-1 rounded">//</code> al inicio para Off-Rol
            </p>
          </div>
        )}
      </div>

      {/* Desktop Rooms Sidebar */}
      {!isMobileLayout && (
        <div className="hidden lg:flex lg:col-span-4 bg-[var(--lunaria-blush)] border-r border-[var(--lunaria-border)] p-4 flex-col justify-between overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                Chats RP ☾
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowDirectPicker(true)}
                  className="px-2.5 py-1 rounded-full bg-[var(--lunaria-dark)] text-[#FFF5F7] text-[11px] font-semibold hover:opacity-90 inline-flex items-center gap-1"
                >
                  <MessageCircle className="w-3 h-3 text-[#F4C6D5]" />
                  <span>+ Chat 1v1</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewRoom(true)}
                  className="px-2.5 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold hover:brightness-95 inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Sala</span>
                </button>
              </div>
            </div>

            {/* Direct 1v1 Chats */}
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-[0.16em] font-bold text-[var(--lunaria-ink-muted)] px-1 flex items-center justify-between">
                <span>Chats Privados 1v1</span>
                <span>{directRooms.length}</span>
              </div>
              {directRooms.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setShowDirectPicker(true)}
                  className="w-full p-2.5 rounded-xl border border-dashed border-[var(--lunaria-border)] text-[11px] text-[var(--lunaria-ink-muted)] hover:border-[var(--lunaria-accent)] text-center"
                >
                  + Iniciar rol privado con un usuario
                </button>
              ) : (
                <div className="space-y-1.5">
                  {directRooms.map((room) => {
                    const active = activeRoom?.id === room.id;
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => onSelectRoom(room.id)}
                        className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-[var(--lunaria-surface)] border-[var(--lunaria-accent)] shadow-xs'
                            : 'bg-[var(--lunaria-surface)]/70 border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={room.avatar}
                            alt={room.name}
                            className="w-9 h-9 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                              {room.name}
                            </div>
                            <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                              {room.desc}
                            </div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--lunaria-blush)] text-[var(--lunaria-accent)] text-[10px] font-bold shrink-0">
                          1v1
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Group Rooms */}
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-[0.16em] font-bold text-[var(--lunaria-ink-muted)] px-1 flex items-center justify-between">
                <span>Salas Grupales</span>
                <span>{groupRooms.length}</span>
              </div>
              <div className="space-y-1.5">
                {groupRooms.map((room) => {
                  const active = activeRoom?.id === room.id;
                  const owner = isRoomOwner(room);
                  const admin = isRoomAdmin(room);
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onSelectRoom(room.id)}
                      style={
                        room.accentColor
                          ? { borderLeftWidth: '4px', borderLeftColor: room.accentColor }
                          : undefined
                      }
                      className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-[var(--lunaria-surface)] border-[var(--lunaria-accent)] shadow-xs'
                          : 'bg-[var(--lunaria-surface)]/70 border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={room.avatar}
                          alt={room.name}
                          className="w-10 h-10 rounded-xl object-cover border border-[var(--lunaria-border)] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                              {room.name}
                            </span>
                            {owner && (
                              <span title="Eres Owner">
                                <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                              </span>
                            )}
                            {!owner && admin && (
                              <span title="Eres Administrador">
                                <Shield className="w-3 h-3 text-emerald-600 shrink-0" />
                              </span>
                            )}
                            {room.pinnedMessage && (
                              <span title="Tiene un mensaje fijado">
                                <Pin className="w-3 h-3 text-[var(--lunaria-accent)] shrink-0" />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                            {room.threads && room.threads.length > 0
                              ? `${room.threads.length} hilos • ${room.desc}`
                              : room.desc}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--lunaria-blush)] text-[var(--lunaria-accent)] text-[10px] font-bold shrink-0">
                        {room.online}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--lunaria-border)] text-[11px] text-[var(--lunaria-ink-muted)] space-y-0.5">
            <p className="font-semibold text-[var(--lunaria-ink)] mb-1">
              Guía rápida de narración:
            </p>
            <p>• Usa <code className="bg-white/70 px-1 rounded">*asteriscos*</code> para acciones.</p>
            <p>• Usa <code className="bg-white/70 px-1 rounded">**doble**</code> para énfasis.</p>
            <p>• Usa <code className="bg-white/70 px-1 rounded">&lt;/&gt;</code> para plantillas y cajas.</p>
            <p>• Empieza con <code className="bg-white/70 px-1 rounded">//</code> para Off-Rol.</p>
          </div>
        </div>
      )}

      {/* Chat Active Room */}
      <div
        className={`${
          isMobileLayout
            ? 'flex-1 flex flex-col min-h-0'
            : 'flex-1 flex flex-col min-h-0 lg:col-span-8 lg:h-[76vh]'
        }`}
      >
        {/* Optional Decorated Room Banner Strip */}
        {activeRoom && !activeRoom.isDirect && activeRoom.cover && (
          <div className="relative h-14 sm:h-16 w-full overflow-hidden shrink-0 border-b border-[var(--lunaria-border)]">
            <img
              src={activeRoom.cover}
              alt={`Portada de ${activeRoom.name}`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--lunaria-dark)]/75 via-[var(--lunaria-dark)]/25 to-transparent" />
            <div className="absolute bottom-1.5 left-3 right-3 flex items-center justify-between text-[11px] text-white/95">
              <span className="inline-flex items-center gap-1 font-medium drop-shadow">
                <Palette className="w-3 h-3" />
                <span>Sala decorada</span>
              </span>
              {activeAccent && (
                <span
                  className="w-3 h-3 rounded-full border border-white/80 shadow-xs"
                  style={{ backgroundColor: activeAccent }}
                />
              )}
            </div>
          </div>
        )}

        {activeRoom && (
          <div
            style={
              activeAccent
                ? {
                    borderBottomColor: activeAccent,
                    borderTop: activeRoom.cover ? undefined : `3px solid ${activeAccent}`,
                  }
                : undefined
            }
            className="px-3 sm:px-4 py-2.5 sm:py-3 bg-[var(--lunaria-surface)] border-b border-[var(--lunaria-border)] flex items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={activeRoom.avatar}
                alt={activeRoom.name}
                style={activeAccent ? { borderColor: activeAccent } : undefined}
                className={`w-9 h-9 sm:w-10 sm:h-10 object-cover border-2 border-[var(--lunaria-border)] shrink-0 ${
                  activeRoom.isDirect ? 'rounded-full' : 'rounded-xl'
                }`}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="font-serif font-bold text-sm sm:text-base text-[var(--lunaria-ink)] truncate">
                    {activeRoom.name}
                  </h3>
                  {activeRoom.isDirect ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--lunaria-dark)] text-[#F4C6D5] text-[10px] font-semibold shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      <span>Privado 1v1</span>
                    </span>
                  ) : (
                    <>
                      {activeIsOwner && (
                        <span
                          style={activeAccent ? { backgroundColor: activeAccent } : undefined}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-bold shrink-0"
                          title="Eres el creador y propietario de esta sala"
                        >
                          <Crown className="w-2.5 h-2.5" />
                          <span>Owner</span>
                        </span>
                      )}
                      {!activeIsOwner && activeIsAdmin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 text-[10px] font-bold shrink-0">
                          <Shield className="w-2.5 h-2.5" />
                          <span>Admin</span>
                        </span>
                      )}
                      {linkedCommunities.slice(0, 2).map((comm) => (
                        <span
                          key={comm.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[10px] font-semibold text-[var(--lunaria-accent)] shrink-0"
                        >
                          <span>☾ {comm.name}</span>
                        </span>
                      ))}
                    </>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-[var(--lunaria-ink-muted)] truncate">
                  {activeRoom.desc}
                </p>
              </div>
            </div>

            {!activeRoom.isDirect && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openRoomSettings(canEditActiveRoom ? 'decor' : 'team')}
                  className="px-2.5 py-1.5 rounded-full bg-[var(--lunaria-blush)] hover:brightness-95 border border-[var(--lunaria-border)] text-[11px] sm:text-xs font-medium text-[var(--lunaria-ink)] inline-flex items-center gap-1 shrink-0"
                  title={
                    canEditActiveRoom
                      ? 'Editar título, decorar sala o gestionar administradores'
                      : 'Ver propietario y administradores de la sala'
                  }
                >
                  {canEditActiveRoom ? (
                    <>
                      <Settings className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                      <span className="hidden sm:inline">Editar sala</span>
                    </>
                  ) : (
                    <>
                      <Users className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                      <span className="hidden sm:inline">Equipo</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendMessage({
                      roomId: activeRoom.id,
                      text: '',
                      offRol: false,
                      speakerId: defaultSpeakerId,
                      attachments: [],
                      threadId: effectiveThreadId || undefined,
                      simulate: true,
                    })
                  }
                  className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[var(--lunaria-blush)] hover:brightness-95 border border-[var(--lunaria-border)] text-[11px] sm:text-xs font-medium text-[var(--lunaria-ink)] inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                  title="Simular respuesta de personaje"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                  <span className="hidden sm:inline">Simular</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Location Threads Bar (Hilos de lugares dentro de la sala) */}
        {activeRoom && !activeRoom.isDirect && (roomThreads.length > 0 || canEditActiveRoom) && (
          <div className="px-3 sm:px-4 py-2 bg-[var(--lunaria-surface)]/90 border-b border-[var(--lunaria-border)] space-y-1.5 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => onSelectThread('')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                  effectiveThreadId === ''
                    ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)] shadow-xs'
                    : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                }`}
              >
                <span>General</span>
                <span className="opacity-75 text-[10px]">
                  ({allRoomMessages.filter((m) => !m.threadId).length})
                </span>
              </button>

              {roomThreads.map((thr) => {
                const selected = effectiveThreadId === thr.id;
                const count = allRoomMessages.filter((m) => m.threadId === thr.id).length;
                return (
                  <button
                    key={thr.id}
                    type="button"
                    onClick={() => onSelectThread(thr.id)}
                    title={thr.desc || thr.name}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                      selected
                        ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)] shadow-xs'
                        : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                    }`}
                  >
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>{thr.name}</span>
                    <span className="opacity-75 text-[10px]">({count})</span>
                  </button>
                );
              })}

              {canEditActiveRoom && (
                <button
                  type="button"
                  onClick={() => setShowNewThread(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-dashed border-[var(--lunaria-accent)] text-[var(--lunaria-accent)] hover:bg-[var(--lunaria-blush)] text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Hilo / Lugar</span>
                </button>
              )}
            </div>

            {activeThreadObj && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--lunaria-ink-muted)] bg-[var(--lunaria-blush)]/65 rounded-xl px-2.5 py-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3 h-3 text-[var(--lunaria-accent)] shrink-0" />
                  <span className="font-semibold text-[var(--lunaria-ink)] truncate">
                    {activeThreadObj.name}
                  </span>
                  {activeThreadObj.desc && (
                    <span className="truncate">— {activeThreadObj.desc}</span>
                  )}
                </div>
                {canEditActiveRoom && (
                  <button
                    type="button"
                    onClick={() => onDeleteThread(activeRoom.id, activeThreadObj.id)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline shrink-0"
                    title="Eliminar este hilo de lugar"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pinned Message Banner */}
        {activeRoom && !activeRoom.isDirect && activeRoom.pinnedMessage && (
          <div
            style={
              activeAccent
                ? { borderBottomColor: `${activeAccent}40`, borderLeft: `4px solid ${activeAccent}` }
                : undefined
            }
            className="px-3 sm:px-4 py-2 bg-[var(--lunaria-blush)]/85 border-b border-[var(--lunaria-border)] flex items-start justify-between gap-2 shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                const targetEl = document.getElementById(
                  `chat-msg-${activeRoom.pinnedMessage?.id}`,
                );
                if (targetEl) {
                  targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                } else {
                  setPinnedExpanded((v) => !v);
                }
              }}
              className="flex items-start gap-2 min-w-0 flex-1 text-left"
            >
              <Pin
                style={activeAccent ? { color: activeAccent } : undefined}
                className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0 mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--lunaria-ink-muted)]">
                  <span className="font-bold text-[var(--lunaria-ink)]">
                    Mensaje fijado • {activeRoom.pinnedMessage.authorName}
                  </span>
                  <span>({activeRoom.pinnedMessage.time})</span>
                  <span>• fijado por {activeRoom.pinnedMessage.pinnedByName}</span>
                </div>
                <p
                  onClick={(e) => {
                    e.stopPropagation();
                    setPinnedExpanded((v) => !v);
                  }}
                  className={`text-xs text-[var(--lunaria-ink)] mt-0.5 ${
                    pinnedExpanded ? 'whitespace-pre-wrap' : 'line-clamp-2'
                  }`}
                >
                  {activeRoom.pinnedMessage.text}
                </p>
              </div>
            </button>
            {canEditActiveRoom && (
              <button
                type="button"
                onClick={() => onPinRoomMessage(activeRoom.id, null)}
                className="p-1.5 rounded-full hover:bg-[var(--lunaria-surface)] text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-accent)] shrink-0"
                title="Desfijar mensaje"
              >
                <PinOff className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 bg-[var(--lunaria-bg)]"
        >
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[var(--lunaria-ink-muted)] italic text-center px-4">
              Esta sala espera su primer turno de rol ✦
            </div>
          ) : (
            messages.map((msg) => {
              const isPinned = activeRoom?.pinnedMessage?.id === msg.id;
              const isAuthor =
                msg.authorUsername === user.username || msg.authorUsername === user.id;
              const canDeleteMsg = isAuthor || canEditActiveRoom;
              return (
                <div
                  key={msg.id}
                  id={`chat-msg-${msg.id}`}
                  className="flex items-start gap-2.5 sm:gap-3 group"
                >
                  <img
                    src={msg.avatar}
                    alt={msg.author}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                        <span className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                          {msg.author}
                        </span>
                        {msg.offRol && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--lunaria-blush)] text-[10px] font-mono text-[var(--lunaria-ink-muted)]">
                            OFF-ROL
                          </span>
                        )}
                        {isPinned && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--lunaria-blush)] text-[var(--lunaria-accent)] text-[10px] font-semibold">
                            <Pin className="w-2.5 h-2.5" />
                            <span>Fijado</span>
                          </span>
                        )}
                        <span className="text-[10px] text-[var(--lunaria-ink-muted)]">
                          {msg.time}
                        </span>
                      </div>
                      {activeRoom && (canEditActiveRoom || canDeleteMsg) && (
                        <div className="flex items-center gap-1 shrink-0">
                          {!activeRoom.isDirect && canEditActiveRoom && (
                            <button
                              type="button"
                              onClick={() =>
                                onPinRoomMessage(activeRoom.id, isPinned ? null : msg)
                              }
                              className={`p-1 rounded-full transition-colors ${
                                isPinned
                                  ? 'text-[var(--lunaria-accent)] bg-[var(--lunaria-blush)]'
                                  : 'text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-accent)] hover:bg-[var(--lunaria-blush)]'
                              }`}
                              title={isPinned ? 'Desfijar mensaje' : 'Fijar mensaje en la sala'}
                            >
                              {isPinned ? (
                                <PinOff className="w-3.5 h-3.5" />
                              ) : (
                                <Pin className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {canDeleteMsg && (
                            <button
                              type="button"
                              onClick={() => onDeleteChatMessage(activeRoom.id, msg.id)}
                              className="p-1 rounded-full text-[var(--lunaria-ink-muted)] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Eliminar mensaje"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <div
                      style={
                        isPinned && activeAccent ? { borderColor: activeAccent } : undefined
                      }
                      className="parchment-card rounded-2xl rounded-tl-sm p-2.5 sm:p-3 space-y-2 text-xs sm:text-sm text-[var(--lunaria-ink)] leading-relaxed break-words"
                    >
                      {msg.text && (
                        <RoleplayRichText text={msg.text} snippets={snippets} />
                      )}
                      <AttachmentGallery attachments={msg.attachments} />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Message Form */}
        <form
          onSubmit={handleSubmit}
          className="p-2.5 sm:p-3 bg-[var(--lunaria-surface)] border-t border-[var(--lunaria-border)] space-y-2 shrink-0"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <img
                src={speakerChar ? speakerChar.avatar : user.avatar}
                alt="Personaje"
                className="w-6 h-6 rounded-full object-cover border border-[var(--lunaria-accent)] shrink-0"
              />
              <select
                value={defaultSpeakerId}
                onChange={(e) => onSelectSpeaker(e.target.value)}
                className="min-w-0 max-w-[175px] sm:max-w-[230px] bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--lunaria-ink)] focus:outline-none truncate"
              >
                <option value="self">{user.displayName}</option>
                {characters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] sm:text-xs text-[var(--lunaria-ink-muted)] select-none shrink-0 whitespace-nowrap">
              <input
                type="checkbox"
                checked={offRol}
                onChange={(e) => setOffRol(e.target.checked)}
                className="accent-[var(--lunaria-accent)]"
              />
              <span>Off-Rol</span>
            </label>
          </div>

          <SnippetBar
            snippets={snippets}
            currentText={text}
            onInsert={(chunk) => setText((prev) => (prev ? `${prev}\n${chunk}` : chunk))}
            onCreateSnippet={onCreateSnippet}
            onDeleteSnippet={onDeleteSnippet}
            compact
          />

          <AttachmentPicker
            token={token}
            attachments={attachments}
            onChange={setAttachments}
            compact
            onError={onError}
          />

          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                activeThreadObj
                  ? `Escribe tu turno en ${activeThreadObj.name} o usa </>...`
                  : 'Escribe tu turno de rol o usa </>...'
              }
              className="flex-1 min-w-0 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-2xl px-3 py-2 text-xs sm:text-sm text-[var(--lunaria-ink)] placeholder-[var(--lunaria-ink-muted)]/70 focus:outline-none focus:border-[var(--lunaria-accent)] resize-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-3.5 sm:px-4 min-h-[44px] rounded-2xl bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white font-semibold text-xs shadow-sm hover:brightness-95 shrink-0 inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </div>
        </form>
      </div>

      {/* Modal New Location Thread */}
      {showNewThread && activeRoom && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateThreadSubmit}
            className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-md p-5 space-y-3.5 pb-safe"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--lunaria-accent)]" />
                <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                  Nuevo hilo de lugar ✦
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewThread(false)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-[var(--lunaria-ink-muted)]">
              Divide <strong>{activeRoom.name}</strong> en lugares o escenarios (ej: Academia Polaris, Torre Norte, Plaza Central).
            </p>
            <input
              type="text"
              required
              maxLength={60}
              value={newThreadName}
              onChange={(e) => setNewThreadName(e.target.value)}
              placeholder="Nombre del lugar / hilo (ej: Academia Polaris)"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--lunaria-ink)]"
            />
            <textarea
              rows={2}
              maxLength={160}
              value={newThreadDesc}
              onChange={(e) => setNewThreadDesc(e.target.value)}
              placeholder="Descripción breve de este lugar (opcional)"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewThread(false)}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold"
              >
                Crear hilo ✦
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal New Room */}
      {showNewRoom && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateRoom}
            className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-md p-5 space-y-3.5 max-h-[90dvh] overflow-y-auto pb-safe"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                  Crear nueva sala de rol ☾
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewRoom(false)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-[var(--lunaria-ink-muted)]">
              Como creador serás el <strong>Owner</strong> de la sala y podrás designar administradores, fijar mensajes y decorarla.
            </p>

            <input
              type="text"
              required
              maxLength={60}
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Título de la sala (ej: Jardín de Medianoche)"
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--lunaria-ink)]"
            />
            <textarea
              rows={2}
              maxLength={200}
              value={roomDesc}
              onChange={(e) => setRoomDesc(e.target.value)}
              placeholder="Ambientación breve de la sala..."
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--lunaria-ink)]"
            />

            {/* Room Avatar Picker */}
            <input
              ref={createAvatarInputRef}
              type="file"
              accept="image/*,.gif"
              onChange={(e) => handleUploadRoomImage('create-avatar', e)}
              className="hidden"
            />
            <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex items-center gap-3">
              <img
                src={roomAvatar || DEFAULT_ROOM_AVATAR}
                alt="Avatar de la sala"
                className="w-12 h-12 rounded-xl object-cover border border-[var(--lunaria-border)] shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingField === 'create-avatar'}
                    onClick={() => createAvatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>
                      {uploadingField === 'create-avatar' ? 'Subiendo...' : 'Foto de sala'}
                    </span>
                  </button>
                </div>
                <input
                  type="text"
                  value={roomAvatar}
                  onChange={(e) => setRoomAvatar(e.target.value)}
                  placeholder="O pega URL de imagen..."
                  className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1.5 text-[11px]"
                />
              </div>
            </div>

            {/* Optional Banner Cover */}
            <input
              ref={createCoverInputRef}
              type="file"
              accept="image/*,.gif"
              onChange={(e) => handleUploadRoomImage('create-cover', e)}
              className="hidden"
            />
            <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex items-center gap-3">
              {roomCover ? (
                <img
                  src={roomCover}
                  alt="Portada de la sala"
                  className="w-16 h-10 rounded-lg object-cover border border-[var(--lunaria-border)] shrink-0"
                />
              ) : (
                <div className="w-16 h-10 rounded-lg border border-dashed border-[var(--lunaria-border)] flex items-center justify-center text-[10px] text-[var(--lunaria-ink-muted)] shrink-0">
                  Sin banner
                </div>
              )}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingField === 'create-cover'}
                    onClick={() => createCoverInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] text-[11px] font-semibold"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                    <span>
                      {uploadingField === 'create-cover' ? 'Subiendo...' : 'Portada (opcional)'}
                    </span>
                  </button>
                  {roomCover && (
                    <button
                      type="button"
                      onClick={() => setRoomCover('')}
                      className="text-[11px] text-[var(--lunaria-ink-muted)] hover:underline"
                    >
                      Quitar
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={roomCover}
                  onChange={(e) => setRoomCover(e.target.value)}
                  placeholder="URL de portada decorativa (opcional)"
                  className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1.5 text-[11px]"
                />
              </div>
            </div>

            {/* Accent Color Swatches */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                Color decorativo de sala
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ROOM_ACCENT_SWATCHES.map((swatch) => {
                  const selected = roomAccent === swatch.value;
                  return (
                    <button
                      key={swatch.label}
                      type="button"
                      onClick={() => setRoomAccent(swatch.value)}
                      title={swatch.label}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all ${
                        selected
                          ? 'border-[var(--lunaria-ink)] bg-[var(--lunaria-surface)] shadow-xs'
                          : 'border-[var(--lunaria-border)] bg-[var(--lunaria-blush)]/60'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{
                          backgroundColor: swatch.value || 'var(--lunaria-accent)',
                        }}
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowNewRoom(false)}
                className="px-4 py-2.5 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold"
              >
                Crear sala ✦
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Room Settings, Decoration & Owner/Admins */}
      {showRoomSettings && activeRoom && !activeRoom.isDirect && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 space-y-4 max-h-[90dvh] flex flex-col pb-safe">
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-4 h-4 text-[var(--lunaria-accent)] shrink-0" />
                <h3 className="font-serif font-bold text-base sm:text-lg text-[var(--lunaria-ink)] truncate">
                  {canEditActiveRoom ? `Editar sala: ${activeRoom.name}` : `Equipo: ${activeRoom.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomSettings(false)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsTab('decor')}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  settingsTab === 'decor'
                    ? 'bg-[var(--lunaria-accent)] text-white'
                    : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Decoración y Perfil</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('team')}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  settingsTab === 'team'
                    ? 'bg-[var(--lunaria-accent)] text-white'
                    : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Owner y Admins</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5">
              {settingsTab === 'decor' ? (
                <form id="room-decor-form" onSubmit={handleSaveRoomDecor} className="space-y-3.5">
                  {!canEditActiveRoom && (
                    <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink-muted)]">
                      Solo el <strong>Owner</strong> o los <strong>Administradores</strong> designados pueden modificar el título, foto o decoración de esta sala.
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                      Título de la sala
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!canEditActiveRoom}
                      maxLength={60}
                      value={editRoomName}
                      onChange={(e) => setEditRoomName(e.target.value)}
                      className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)] disabled:opacity-65"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                      Ambientación / Descripción
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEditActiveRoom}
                      maxLength={200}
                      value={editRoomDesc}
                      onChange={(e) => setEditRoomDesc(e.target.value)}
                      className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)] disabled:opacity-65"
                    />
                  </div>

                  {/* Room Profile Picture */}
                  <input
                    ref={editAvatarInputRef}
                    type="file"
                    accept="image/*,.gif"
                    onChange={(e) => handleUploadRoomImage('edit-avatar', e)}
                    className="hidden"
                  />
                  <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex items-center gap-3">
                    <img
                      src={editRoomAvatar || DEFAULT_ROOM_AVATAR}
                      alt="Foto de perfil de sala"
                      className="w-14 h-14 rounded-xl object-cover border border-[var(--lunaria-border)] shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                        Foto de perfil de la sala
                      </div>
                      {canEditActiveRoom && (
                        <>
                          <button
                            type="button"
                            disabled={uploadingField === 'edit-avatar'}
                            onClick={() => editAvatarInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>
                              {uploadingField === 'edit-avatar'
                                ? 'Subiendo...'
                                : 'Subir de galería'}
                            </span>
                          </button>
                          <input
                            type="text"
                            value={editRoomAvatar}
                            onChange={(e) => setEditRoomAvatar(e.target.value)}
                            placeholder="O pega un enlace de imagen..."
                            className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1.5 text-[11px]"
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {/* Room Banner / Cover */}
                  <input
                    ref={editCoverInputRef}
                    type="file"
                    accept="image/*,.gif"
                    onChange={(e) => handleUploadRoomImage('edit-cover', e)}
                    className="hidden"
                  />
                  <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex items-center gap-3">
                    {editRoomCover ? (
                      <img
                        src={editRoomCover}
                        alt="Portada de sala"
                        className="w-20 h-12 rounded-lg object-cover border border-[var(--lunaria-border)] shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-12 rounded-lg border border-dashed border-[var(--lunaria-border)] flex items-center justify-center text-[10px] text-[var(--lunaria-ink-muted)] shrink-0">
                        Sin banner
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                        Banner / Portada decorativa
                      </div>
                      {canEditActiveRoom && (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={uploadingField === 'edit-cover'}
                              onClick={() => editCoverInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] text-[11px] font-semibold"
                            >
                              <ImagePlus className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                              <span>
                                {uploadingField === 'edit-cover'
                                  ? 'Subiendo...'
                                  : 'Subir banner'}
                              </span>
                            </button>
                            {editRoomCover && (
                              <button
                                type="button"
                                onClick={() => setEditRoomCover('')}
                                className="text-[11px] text-[var(--lunaria-ink-muted)] hover:underline"
                              >
                                Quitar
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={editRoomCover}
                            onChange={(e) => setEditRoomCover(e.target.value)}
                            placeholder="O pega URL del banner..."
                            className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-2.5 py-1.5 text-[11px]"
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {/* Accent Swatches */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[var(--lunaria-ink)]">
                      Color de decoración
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {ROOM_ACCENT_SWATCHES.map((swatch) => {
                        const selected = editRoomAccent === swatch.value;
                        return (
                          <button
                            key={swatch.label}
                            type="button"
                            disabled={!canEditActiveRoom}
                            onClick={() => setEditRoomAccent(swatch.value)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all disabled:opacity-65 ${
                              selected
                                ? 'border-[var(--lunaria-ink)] bg-[var(--lunaria-surface)] shadow-xs'
                                : 'border-[var(--lunaria-border)] bg-[var(--lunaria-blush)]/60'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{
                                backgroundColor: swatch.value || 'var(--lunaria-accent)',
                              }}
                            />
                            <span>{swatch.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Owner Delete Custom Room */}
                  {activeIsOwner && !STARTER_ROOM_IDS.has(activeRoom.id) && (
                    <div className="pt-2 border-t border-[var(--lunaria-border)] flex items-center justify-between gap-2">
                      {confirmDeleteRoom ? (
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-xs text-rose-600 font-semibold">
                            ¿Eliminar esta sala permanentemente?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRoom(false)}
                              className="px-3 py-1.5 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
                            >
                              No
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteRoom(activeRoom.id);
                                setShowRoomSettings(false);
                              }}
                              className="px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold"
                            >
                              Sí, eliminar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoom(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar sala</span>
                        </button>
                      )}
                    </div>
                  )}
                </form>
              ) : (
                <div className="space-y-3.5">
                  {/* Owner Card */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--lunaria-ink-muted)]">
                      Propietario (Owner)
                    </div>
                    <div className="p-2.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] flex items-center justify-between gap-2">
                      {ownerProfile ? (
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={ownerProfile.avatar}
                            alt={ownerProfile.displayName}
                            className="w-9 h-9 rounded-full object-cover border border-amber-500/50 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                              {ownerProfile.displayName}
                            </div>
                            <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                              {ownerProfile.handle}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--lunaria-ink-muted)]">
                          {activeRoom.creatorUsername === 'system' || !activeRoom.creatorUsername
                            ? 'Sala oficial de Lunaria ☾'
                            : `@${activeRoom.creatorUsername}`}
                        </div>
                      )}
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/30 text-[11px] font-bold shrink-0">
                        <Crown className="w-3 h-3" />
                        <span>Owner</span>
                      </span>
                    </div>
                  </div>

                  {/* Current Admins */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--lunaria-ink-muted)]">
                      <span>Administradores ({draftAdmins.length}/10)</span>
                      {!activeIsOwner && <span>Solo el Owner puede editar</span>}
                    </div>
                    {draftAdmins.length === 0 ? (
                      <div className="p-3 rounded-2xl border border-dashed border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink-muted)] text-center italic">
                        Aún no hay administradores designados en esta sala.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {draftAdmins.map((uname) => {
                          const adminUser = usersDirectory.find((u) => u.username === uname);
                          return (
                            <div
                              key={uname}
                              className="p-2 rounded-xl bg-[var(--lunaria-blush)]/75 border border-[var(--lunaria-border)] flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img
                                  src={adminUser?.avatar || '/assets/lunaria-portraits/asset_5.jpg'}
                                  alt={adminUser?.displayName || uname}
                                  className="w-8 h-8 rounded-full object-cover shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                                    {adminUser?.displayName || uname}
                                  </div>
                                  <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                                    @{uname}
                                  </div>
                                </div>
                              </div>
                              {activeIsOwner ? (
                                <button
                                  type="button"
                                  onClick={() => toggleDraftAdmin(uname)}
                                  className="px-2.5 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                                >
                                  Quitar
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-bold">
                                  <Shield className="w-3 h-3" />
                                  <span>Admin</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Owner-Only: Appoint Admins */}
                  {activeIsOwner && (
                    <div className="space-y-2 pt-2 border-t border-[var(--lunaria-border)]">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--lunaria-ink-muted)]">
                        Designar administradores
                      </div>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[var(--lunaria-accent)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={adminSearch}
                          onChange={(e) => setAdminSearch(e.target.value)}
                          placeholder="Buscar usuario (en línea u offline)..."
                          className="w-full pl-8 pr-3 py-2 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                        />
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                        {filteredCandidateAdmins.length === 0 ? (
                          <div className="py-4 text-center text-xs text-[var(--lunaria-ink-muted)] italic">
                            No se encontraron otros usuarios registrados.
                          </div>
                        ) : (
                          filteredCandidateAdmins.map((cand) => {
                            const selected = draftAdmins.includes(cand.username);
                            return (
                              <button
                                key={cand.username}
                                type="button"
                                onClick={() => toggleDraftAdmin(cand.username)}
                                className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all ${
                                  selected
                                    ? 'bg-[var(--lunaria-surface)] border-[var(--lunaria-accent)]'
                                    : 'bg-[var(--lunaria-blush)]/55 border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="relative shrink-0">
                                    <img
                                      src={cand.avatar}
                                      alt={cand.displayName}
                                      className="w-8 h-8 rounded-full object-cover"
                                    />
                                    <span
                                      className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white ${
                                        cand.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                                      }`}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                                      {cand.displayName}
                                    </div>
                                    <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                                      {cand.handle} • {cand.isOnline ? 'En línea' : 'Offline'}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                                    selected
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-[var(--lunaria-accent)] text-white'
                                  }`}
                                >
                                  {selected ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>Admin</span>
                                    </>
                                  ) : (
                                    <>
                                      <Shield className="w-3 h-3" />
                                      <span>Designar</span>
                                    </>
                                  )}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--lunaria-border)]">
              <button
                type="button"
                onClick={() => setShowRoomSettings(false)}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
              >
                Cerrar
              </button>
              {settingsTab === 'decor' && canEditActiveRoom && (
                <button
                  type="submit"
                  form="room-decor-form"
                  disabled={savingSettings}
                  className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {savingSettings ? 'Guardando...' : 'Guardar decoración ✦'}
                </button>
              )}
              {settingsTab === 'team' && activeIsOwner && (
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={handleSaveAdmins}
                  className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {savingSettings ? 'Guardando...' : 'Guardar administradores ✦'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Start 1v1 Direct Chat */}
      {showDirectPicker && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-md p-5 space-y-3.5 max-h-[85dvh] flex flex-col pb-safe">
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-[var(--lunaria-accent)]" />
                <h3 className="font-serif font-bold text-base sm:text-lg text-[var(--lunaria-ink)]">
                  Iniciar chat privado 1v1
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectPicker(false)}
                className="p-2 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[var(--lunaria-accent)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={directSearch}
                onChange={(e) => setDirectSearch(e.target.value)}
                placeholder="Buscar usuario para chatear..."
                className="w-full pl-9 pr-4 py-2 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
              {filteredDirectUsers.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--lunaria-ink-muted)] italic">
                  No hay usuarios disponibles con ese nombre.
                </div>
              ) : (
                filteredDirectUsers.map((target) => {
                  const isFav = (user.favorites || []).includes(target.username);
                  const isFriend = (user.friends || []).includes(target.username);
                  const isFollowing = (user.following || []).includes(target.username);

                  return (
                    <button
                      key={target.username}
                      type="button"
                      onClick={async () => {
                        await onStartDirectChat(target.username);
                        setShowDirectPicker(false);
                        setDirectSearch('');
                      }}
                      className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)] text-left transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={target.avatar}
                            alt={target.displayName}
                            className="w-10 h-10 rounded-full object-cover border border-[var(--lunaria-border)]"
                          />
                          <span
                            className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[var(--lunaria-blush)] ${
                              target.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                            title={target.isOnline ? 'En línea' : 'Desconectado'}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                              {target.displayName}
                            </span>
                            {isFav && (
                              <Star className="w-3 h-3 text-amber-500 shrink-0" fill="currentColor" />
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                            {target.handle}
                            {isFriend ? ' • Amigo' : isFollowing ? ' • Siguiendo' : ''}
                            {' • '}
                            {target.isOnline ? 'En línea' : 'Offline'}
                          </div>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                        <UserPlus className="w-3 h-3" />
                        <span>Abrir</span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
