import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  Edit3,
  Heart,
  HeartHandshake,
  ImagePlus,
  Link as LinkIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Palette,
  Pause,
  Play,
  Repeat2,
  Send,
  Share2,
  SkipBack,
  SkipForward,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AttachmentItem,
  CharacterWiki,
  Community,
  PostItem,
  SnippetItem,
  Track,
  UserGender,
  UserProfile,
  WallNoteItem,
} from '../types/lunaria';
import { AttachmentPicker } from './AttachmentPicker';
import { AttachmentGallery } from './AttachmentGallery';
import { SnippetBar } from './SnippetBar';
import { RoleplayRichText } from '../utils/markupParser';

interface ProfileViewProps {
  token: string;
  user: UserProfile;
  viewingUser: UserProfile;
  usersDirectory: UserProfile[];
  characters: CharacterWiki[];
  communities: Community[];
  posts: PostItem[];
  wallNotes: WallNoteItem[];
  tracks: Track[];
  snippets: SnippetItem[];
  onUpdateProfile: (next: Partial<UserProfile>) => Promise<boolean | void>;
  onGetUploadToken?: () => Promise<string>;
  onAddWallNote: (payload: {
    text: string;
    attachments: AttachmentItem[];
    targetUsername: string;
  }) => Promise<void>;
  onLikeWallNote: (id: string) => Promise<void>;
  onCommentWallNote: (id: string, text: string) => Promise<void>;
  onRepostWallNote: (id: string) => Promise<void>;
  onDeleteWallNote: (id: string) => Promise<void>;
  onShareNote: (note: WallNoteItem) => void;
  onCreateSnippet: (payload: {
    trigger: string;
    label: string;
    template: string;
    description: string;
  }) => Promise<void>;
  onDeleteSnippet: (id: string) => Promise<void>;
  onOpenWiki: (id: string) => void;
  onFilterCommunity: (comm: string) => void;
  onOpenColorCustomizer: () => void;
  onVisitUser: (username: string) => void;
  onBackToSelf: () => void;
  onFollowUser: (username: string) => Promise<void>;
  onToggleFavorite: (username: string) => Promise<void>;
  onSendFriendRequest: (username: string) => Promise<void>;
  onAcceptFriendRequest: (username: string) => Promise<void>;
  onRejectFriendRequest: (username: string) => Promise<void>;
  onRemoveFriend: (username: string) => Promise<void>;
  onStartDirectChat: (username: string) => Promise<void>;
  onError: (msg: string) => void;
  isMobileLayout?: boolean;
}

export function ProfileView({
  token,
  user,
  viewingUser,
  usersDirectory,
  characters,
  communities,
  posts,
  wallNotes,
  tracks,
  snippets,
  onUpdateProfile,
  onGetUploadToken,
  onAddWallNote,
  onLikeWallNote,
  onCommentWallNote,
  onRepostWallNote,
  onDeleteWallNote,
  onShareNote,
  onCreateSnippet,
  onDeleteSnippet,
  onOpenWiki,
  onFilterCommunity,
  onOpenColorCustomizer,
  onVisitUser,
  onBackToSelf,
  onFollowUser,
  onToggleFavorite,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onRemoveFriend,
  onStartDirectChat,
  onError,
  isMobileLayout = false,
}: ProfileViewProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [subtab, setSubtab] = useState<'muro' | 'personajes' | 'blogs'>('muro');
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [wallText, setWallText] = useState('');
  const [wallAttachments, setWallAttachments] = useState<AttachmentItem[]>([]);
  const [openNoteComments, setOpenNoteComments] = useState<Record<string, boolean>>({});
  const [noteCommentDrafts, setNoteCommentDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(user.displayName);
  const [editGender, setEditGender] = useState<UserGender>(user.gender || 'female');
  const [editMbti, setEditMbti] = useState(user.mbti);
  const [editQuote, setEditQuote] = useState(user.quote);
  const [editMeta, setEditMeta] = useState(user.meta);
  const [editAvatar, setEditAvatar] = useState(user.avatar);
  const [editCover, setEditCover] = useState(user.cover);
  const [editInterests, setEditInterests] = useState(user.interests.join(', '));
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const isOwnProfile = viewingUser.username === user.username;
  const track = tracks[trackIdx] || tracks[0];

  const profileWallNotes = wallNotes.filter((n) => {
    if (n.targetUsername) {
      return n.targetUsername === viewingUser.username;
    }
    if (isOwnProfile) {
      return n.authorUsername === user.username || n.authorUsername === 'system';
    }
    return n.authorUsername === viewingUser.username;
  });

  const profileCharacters = characters.filter(
    (c) =>
      (c.ownerUid && c.ownerUid === viewingUser.id) ||
      c.ownerUsername === viewingUser.username ||
      (isOwnProfile && c.ownerUsername === 'system'),
  );

  const userPosts = posts.filter(
    (p) => p.authorUsername === viewingUser.username || p.author === viewingUser.displayName,
  );

  const myFriends = user.friends || [];
  const myFollowing = user.following || [];
  const myFavorites = user.favorites || [];
  const myIncoming = user.incomingRequests || [];
  const myOutgoing = user.outgoingRequests || [];

  const isFriend = myFriends.includes(viewingUser.username);
  const isFollowing = myFollowing.includes(viewingUser.username);
  const isFavorite = myFavorites.includes(viewingUser.username);
  const hasIncoming = myIncoming.includes(viewingUser.username);
  const hasOutgoing = myOutgoing.includes(viewingUser.username);

  const findUserByUsername = (uname: string) =>
    usersDirectory.find((u) => u.username === uname);

  async function handlePublishWall(e: React.FormEvent) {
    e.preventDefault();
    if (!wallText.trim() && wallAttachments.length === 0) return;
    await onAddWallNote({
      text: wallText.trim(),
      attachments: wallAttachments,
      targetUsername: viewingUser.username,
    });
    setWallText('');
    setWallAttachments([]);
  }

  async function handleNoteComment(e: React.FormEvent, noteId: string) {
    e.preventDefault();
    const draft = (noteCommentDrafts[noteId] || '').trim();
    if (!draft) return;
    await onCommentWallNote(noteId, draft);
    setNoteCommentDrafts((prev) => ({ ...prev, [noteId]: '' }));
    setOpenNoteComments((prev) => ({ ...prev, [noteId]: true }));
  }

  function normalizeImageOrLink(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      return `https://${trimmed}`;
    }
    return trimmed;
  }

  async function handleUploadProfileImage(
    target: 'avatar' | 'cover',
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

    if (target === 'avatar') setUploadingAvatar(true);
    else setUploadingCover(true);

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
        if (target === 'avatar') setEditAvatar(uploaded.url);
        else setEditCover(uploaded.url);
      }
    } catch {
      onError('No se pudo conectar con el servidor de imágenes.');
    } finally {
      if (target === 'avatar') {
        setUploadingAvatar(false);
        if (avatarInputRef.current) avatarInputRef.current.value = '';
      } else {
        setUploadingCover(false);
        if (coverInputRef.current) coverInputRef.current.value = '';
      }
    }
  }

  function openEdit() {
    setEditName(user.displayName);
    setEditGender(user.gender || 'female');
    setEditMbti(user.mbti);
    setEditQuote(user.quote);
    setEditMeta(user.meta);
    setEditAvatar(user.avatar);
    setEditCover(user.cover);
    setEditInterests(user.interests.join(', '));
    setShowEditModal(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const ok = await onUpdateProfile({
        displayName: editName.trim(),
        gender: editGender,
        mbti: editMbti.trim(),
        quote: editQuote.trim(),
        meta: editMeta.trim(),
        avatar: normalizeImageOrLink(editAvatar),
        cover: normalizeImageOrLink(editCover),
        interests: editInterests
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (ok !== false) {
        setShowEditModal(false);
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddLink(e: React.FormEvent) {
    e.preventDefault();
    if (!newLinkTitle.trim() || !newLinkUrl.trim()) return;
    await onUpdateProfile({
      links: [
        ...user.links,
        {
          id: Date.now(),
          title: newLinkTitle.trim(),
          url: normalizeImageOrLink(newLinkUrl),
        },
      ],
    });
    setNewLinkTitle('');
    setNewLinkUrl('');
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {!isOwnProfile && (
        <div className="parchment-card rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToSelf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-semibold text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)]"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
            <span>Volver a mi perfil</span>
          </button>
          <span className="text-[11px] sm:text-xs text-[var(--lunaria-ink-muted)]">
            Perfil y muro de rol de <strong className="text-[var(--lunaria-ink)]">{viewingUser.displayName}</strong>
          </span>
        </div>
      )}

      {/* Profile Hero Header */}
      <div className="parchment-card rounded-2xl sm:rounded-3xl overflow-hidden">
        <div className="relative h-32 sm:h-52 bg-[var(--lunaria-dark)]">
          <img
            src={viewingUser.cover}
            alt="Portada"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--lunaria-dark)]/85 via-transparent to-transparent" />
          {isOwnProfile && (
            <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onOpenColorCustomizer}
                className="px-2.5 sm:px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xs text-white text-[11px] sm:text-xs font-semibold border border-white/20 hover:bg-black/70 inline-flex items-center gap-1.5"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Colores</span>
              </button>
              <button
                type="button"
                onClick={openEdit}
                className="px-2.5 sm:px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xs text-white text-[11px] sm:text-xs font-semibold border border-white/20 hover:bg-black/70 inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-5 pb-4 sm:pb-5 -mt-10 sm:-mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2.5 sm:gap-4 min-w-0">
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
              <img
                src={viewingUser.avatar}
                alt={viewingUser.displayName}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-[var(--lunaria-surface)] shadow-md"
              />
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={openEdit}
                  title="Cambiar foto de perfil"
                  className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[var(--lunaria-accent)] text-white border-2 border-[var(--lunaria-surface)] shadow-sm flex items-center justify-center hover:brightness-95"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif font-bold text-xl sm:text-2xl text-[var(--lunaria-ink)] truncate">
                  {viewingUser.displayName}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[10px] sm:text-[11px] font-semibold text-[var(--lunaria-accent)]">
                  {viewingUser.mbti}
                </span>
              </div>
              <div className="text-xs text-[var(--lunaria-ink-muted)] font-medium">
                {viewingUser.handle}
              </div>
              <p className="font-serif italic text-xs sm:text-sm text-[var(--lunaria-ink-muted)]">
                {viewingUser.quote}
              </p>
              <div className="inline-flex items-center gap-1 text-[11px] text-[var(--lunaria-ink-muted)]">
                <MapPin className="w-3 h-3 text-[var(--lunaria-accent)] shrink-0" />
                <span className="truncate">{viewingUser.meta}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:flex items-center gap-2 sm:gap-3 text-center">
            <div className="px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
              <div className="font-serif font-bold text-sm sm:text-base text-[var(--lunaria-ink)] tabular-nums">
                {profileCharacters.length}
              </div>
              <div className="text-[10px] text-[var(--lunaria-ink-muted)]">Fichas</div>
            </div>
            <div className="px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
              <div className="font-serif font-bold text-sm sm:text-base text-[var(--lunaria-ink)] tabular-nums">
                {profileWallNotes.length}
              </div>
              <div className="text-[10px] text-[var(--lunaria-ink-muted)]">Muro</div>
            </div>
            <div className="px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
              <div className="font-serif font-bold text-sm sm:text-base text-[var(--lunaria-ink)] tabular-nums">
                {(viewingUser.friends || []).length}
              </div>
              <div className="text-[10px] text-[var(--lunaria-ink-muted)]">Amigos</div>
            </div>
            <div className="px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
              <div className="font-serif font-bold text-sm sm:text-base text-[var(--lunaria-ink)] tabular-nums">
                {(viewingUser.followers || []).length}
              </div>
              <div className="text-[10px] text-[var(--lunaria-ink-muted)]">Seguidores</div>
            </div>
          </div>
        </div>

        {/* Social action bar when visiting another user */}
        {!isOwnProfile && (
          <div className="px-4 sm:px-5 pb-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--lunaria-border)]/70 pt-3">
            {isFriend ? (
              <button
                type="button"
                onClick={() => onRemoveFriend(viewingUser.username)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                title="Quitar amistad"
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Amigos</span>
              </button>
            ) : hasIncoming ? (
              <>
                <button
                  type="button"
                  onClick={() => onAcceptFriendRequest(viewingUser.username)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Aceptar solicitud</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRejectFriendRequest(viewingUser.username)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-semibold text-[var(--lunaria-ink-muted)]"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Rechazar</span>
                </button>
              </>
            ) : hasOutgoing ? (
              <button
                type="button"
                onClick={() => onRejectFriendRequest(viewingUser.username)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-medium text-[var(--lunaria-ink-muted)] hover:text-rose-700"
              >
                <span>Solicitud enviada (cancelar)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSendFriendRequest(viewingUser.username)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-semibold text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)]"
              >
                <UserPlus className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                <span>Agregar amigo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onFollowUser(viewingUser.username)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                isFollowing
                  ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)]'
                  : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{isFollowing ? 'Siguiendo' : 'Seguir'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(viewingUser.username)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                isFavorite
                  ? 'bg-amber-50 border-amber-300 text-amber-700'
                  : 'bg-[var(--lunaria-blush)] border-[var(--lunaria-border)] text-[var(--lunaria-ink-muted)] hover:text-amber-600'
              }`}
            >
              <Star className="w-3.5 h-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
              <span>{isFavorite ? 'En favoritos' : 'Favorito'}</span>
            </button>

            <button
              type="button"
              onClick={() => onStartDirectChat(viewingUser.username)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--lunaria-dark)] text-[#FFF5F7] text-xs font-semibold hover:opacity-90 ml-auto"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#F4C6D5]" />
              <span>Chatear 1v1</span>
            </button>
          </div>
        )}

        {/* Subtabs */}
        <div className="px-4 sm:px-5 border-t border-[var(--lunaria-border)] flex items-center gap-5 sm:gap-6 text-xs font-semibold overflow-x-auto no-scrollbar">
          {(['muro', 'personajes', 'blogs'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubtab(t)}
              className={`min-h-[44px] py-2.5 border-b-2 transition-colors capitalize whitespace-nowrap shrink-0 ${
                subtab === t
                  ? 'border-[var(--lunaria-accent)] text-[var(--lunaria-accent)]'
                  : 'border-transparent text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-ink)]'
              }`}
            >
              {t === 'muro'
                ? isOwnProfile
                  ? 'Mi muro'
                  : 'Muro de rol'
                : t === 'personajes'
                ? 'Personajes'
                : isOwnProfile
                ? 'Mis blogs'
                : 'Publicaciones'}
            </button>
          ))}
        </div>
      </div>

      {/* Subtab Content */}
      {subtab === 'muro' && (
        <div
          className={
            isMobileLayout
              ? 'flex flex-col gap-4 w-full'
              : 'flex flex-col gap-4 w-full lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start'
          }
        >
          {/* Left Column on Desktop, Below Wall on Mobile */}
          <div
            className={
              isMobileLayout
                ? 'order-2 space-y-4 w-full min-w-0'
                : 'order-2 lg:order-1 lg:col-span-4 space-y-4 w-full min-w-0'
            }
          >
            {track && (
              <div className="parchment-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-serif font-bold text-[var(--lunaria-ink)]">
                    Banda sonora ♡
                  </span>
                  <div
                    className={`flex items-end gap-0.5 h-4 ${isPlaying ? 'music-playing' : ''}`}
                  >
                    <span className="w-1 bg-[var(--lunaria-accent)] rounded-full bar-1 h-1" />
                    <span className="w-1 bg-[var(--lunaria-accent)] rounded-full bar-2 h-2" />
                    <span className="w-1 bg-[var(--lunaria-accent)] rounded-full bar-3 h-1.5" />
                    <span className="w-1 bg-[var(--lunaria-accent)] rounded-full bar-4 h-1" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src={track.cover}
                    alt={track.title}
                    className="w-12 h-12 rounded-xl object-cover border border-[var(--lunaria-border)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-xs text-[var(--lunaria-ink)] truncate">
                      {track.title}
                    </div>
                    <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                      {track.artist}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-4 text-[var(--lunaria-ink-muted)]">
                  <button
                    type="button"
                    onClick={() => {
                      setTrackIdx((i) => (i - 1 + tracks.length) % tracks.length);
                      setIsPlaying(true);
                    }}
                    className="hover:text-[var(--lunaria-accent)]"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((v) => !v)}
                    className="w-9 h-9 rounded-full bg-[var(--lunaria-accent)] text-white flex items-center justify-center shadow-xs hover:brightness-95"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackIdx((i) => (i + 1) % tracks.length);
                      setIsPlaying(true);
                    }}
                    className="hover:text-[var(--lunaria-accent)]"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="parchment-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                {isOwnProfile ? 'Mis intereses ♡' : 'Intereses ♡'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {viewingUser.interests.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-medium text-[var(--lunaria-ink)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="parchment-card rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                  {isOwnProfile ? 'Mis enlaces ✦' : 'Enlaces ✦'}
                </h3>
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={openEdit}
                    className="text-[11px] text-[var(--lunaria-accent)] hover:underline"
                  >
                    + editar
                  </button>
                )}
              </div>
              <div className="space-y-1.5 text-xs">
                {viewingUser.links.length === 0 ? (
                  <p className="text-[11px] text-[var(--lunaria-ink-muted)] italic">
                    {isOwnProfile
                      ? 'Agrega tus playlists o tableros en Editar perfil.'
                      : 'Sin enlaces compartidos.'}
                  </p>
                ) : (
                  viewingUser.links.map((l) => (
                    <a
                      key={l.id}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[var(--lunaria-blush)] hover:brightness-95 text-[var(--lunaria-ink)]"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <LinkIcon className="w-3 h-3 text-[var(--lunaria-accent)] shrink-0" />
                        <span className="truncate">{l.title}</span>
                      </span>
                      <ArrowUpRight className="w-3 h-3 text-[var(--lunaria-accent)] shrink-0" />
                    </a>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Center Column: Interactive Wall Notes (First on mobile) */}
          <div
            className={
              isMobileLayout
                ? 'order-1 space-y-4 w-full min-w-0'
                : 'order-1 lg:order-2 lg:col-span-5 space-y-4 w-full min-w-0'
            }
          >
            <div className="parchment-card rounded-2xl p-3.5 sm:p-4 space-y-3">
              <h3 className="font-serif font-bold text-base text-[var(--lunaria-ink)]">
                {isOwnProfile
                  ? 'Mi muro interactivo ✦'
                  : `Muro de rol de ${viewingUser.displayName} ✦`}
              </h3>
              <form onSubmit={handlePublishWall} className="space-y-2.5">
                <SnippetBar
                  snippets={snippets}
                  currentText={wallText}
                  onInsert={(chunk) =>
                    setWallText((prev) => (prev ? `${prev}\n${chunk}` : chunk))
                  }
                  onCreateSnippet={onCreateSnippet}
                  onDeleteSnippet={onDeleteSnippet}
                  compact
                />
                <textarea
                  rows={2}
                  value={wallText}
                  onChange={(e) => setWallText(e.target.value)}
                  placeholder={
                    isOwnProfile
                      ? 'Escribe algo en tu muro, usa </> o adjunta archivos...'
                      : `Deja una escena de rol, saludo o archivo en el muro de ${viewingUser.displayName}...`
                  }
                  className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-2xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                />
                <AttachmentPicker
                  token={token}
                  attachments={wallAttachments}
                  onChange={setWallAttachments}
                  compact
                  onError={onError}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
                  >
                    {isOwnProfile ? 'Publicar en muro' : `Publicar en muro de ${viewingUser.displayName}`}
                  </button>
                </div>
              </form>

              <div className="space-y-3 pt-1">
                {profileWallNotes.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-[var(--lunaria-blush)]/60 border border-[var(--lunaria-border)] text-center text-xs text-[var(--lunaria-ink-muted)] italic">
                    Aún no hay escenas ni notas en este muro. ¡Sé la primera persona en escribir! ✦
                  </div>
                ) : (
                  profileWallNotes.map((note) => {
                    const liked = note.likesBy.includes(user.username);
                    const commentsOpen = openNoteComments[note.id] || false;
                    const canDeleteNote =
                      note.authorUsername === user.username ||
                      note.targetUsername === user.username ||
                      (isOwnProfile && note.authorUsername === 'system');
                    const canVisitAuthor =
                      note.authorUsername &&
                      note.authorUsername !== 'system' &&
                      note.authorUsername !== viewingUser.username;

                    return (
                      <div
                        key={note.id}
                        className="p-3.5 rounded-2xl bg-[var(--lunaria-blush)]/75 border border-[var(--lunaria-border)] space-y-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => canVisitAuthor && onVisitUser(note.authorUsername)}
                            disabled={!canVisitAuthor}
                            className="shrink-0"
                          >
                            <img
                              src={note.avatar}
                              alt={note.author}
                              className="w-9 h-9 rounded-full object-cover border border-[var(--lunaria-border)]"
                            />
                          </button>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => canVisitAuthor && onVisitUser(note.authorUsername)}
                                disabled={!canVisitAuthor}
                                className={`font-bold text-[var(--lunaria-ink)] truncate text-left ${
                                  canVisitAuthor ? 'hover:text-[var(--lunaria-accent)] hover:underline' : ''
                                }`}
                              >
                                {note.author}
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] text-[var(--lunaria-ink-muted)]">
                                  {note.time}
                                </span>
                                {canDeleteNote &&
                                  (confirmDeleteNoteId === note.id ? (
                                    <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-full px-1.5 py-0.5">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await onDeleteWallNote(note.id);
                                          setConfirmDeleteNoteId(null);
                                        }}
                                        className="text-[10px] font-bold text-rose-700 hover:underline px-1"
                                      >
                                        Eliminar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteNoteId(null)}
                                        className="text-[10px] text-slate-600 px-1"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteNoteId(note.id)}
                                      className="p-1 rounded-full text-[var(--lunaria-ink-muted)] hover:text-rose-700 hover:bg-rose-50"
                                      title="Eliminar nota del muro"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ))}
                              </div>
                            </div>
                          {note.text && (
                            <div className="text-xs text-[var(--lunaria-ink)] leading-relaxed">
                              <RoleplayRichText text={note.text} snippets={snippets} />
                            </div>
                          )}
                          <AttachmentGallery attachments={note.attachments} />
                        </div>
                      </div>

                      {/* Interactive Wall Actions */}
                      <div className="grid grid-cols-4 sm:flex sm:items-center sm:justify-between gap-1 pt-1.5 border-t border-[var(--lunaria-border)] text-[11px] text-[var(--lunaria-ink-muted)]">
                        <button
                          type="button"
                          onClick={() => onLikeWallNote(note.id)}
                          className={`inline-flex items-center justify-center sm:justify-start gap-1 font-medium min-h-[36px] ${
                            liked ? 'text-[var(--lunaria-accent)] font-semibold' : ''
                          }`}
                        >
                          <Heart
                            className="w-3.5 h-3.5 shrink-0"
                            fill={liked ? 'currentColor' : 'none'}
                          />
                          <span className="tabular-nums">{note.likesBy.length}</span>
                          <span className="hidden sm:inline">Like</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setOpenNoteComments((prev) => ({
                              ...prev,
                              [note.id]: !commentsOpen,
                            }))
                          }
                          className="inline-flex items-center justify-center sm:justify-start gap-1 font-medium min-h-[36px]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="tabular-nums">{note.comments.length}</span>
                          <span className="hidden sm:inline">Comentar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onRepostWallNote(note.id)}
                          className="inline-flex items-center justify-center sm:justify-start gap-1 font-medium hover:text-[var(--lunaria-accent)] min-h-[36px]"
                        >
                          <Repeat2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="tabular-nums">{note.repostsBy.length}</span>
                          <span className="hidden sm:inline">Repostear</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onShareNote(note)}
                          className="inline-flex items-center justify-center sm:justify-end gap-1 font-medium hover:text-[var(--lunaria-accent)] min-h-[36px]"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden sm:inline">Compartir</span>
                        </button>
                      </div>

                      {(commentsOpen || note.comments.length > 0) && (
                        <div className="space-y-1.5 pt-1">
                          {note.comments.map((c) => (
                            <div
                              key={c.id}
                              className="px-2.5 py-1.5 rounded-xl bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px]"
                            >
                              <strong className="text-[var(--lunaria-ink)] mr-1">
                                {c.authorName}:
                              </strong>
                              <span className="text-[var(--lunaria-ink-muted)]">{c.text}</span>
                            </div>
                          ))}
                          {commentsOpen && (
                            <form
                              onSubmit={(e) => handleNoteComment(e, note.id)}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={noteCommentDrafts[note.id] || ''}
                                onChange={(e) =>
                                  setNoteCommentDrafts((prev) => ({
                                    ...prev,
                                    [note.id]: e.target.value,
                                  }))
                                }
                                placeholder="Comentar nota..."
                                className="flex-1 bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-full px-3 py-1 text-[11px]"
                              />
                              <button
                                type="submit"
                                className="p-1.5 rounded-full bg-[var(--lunaria-accent)] text-white"
                              >
                                <Send className="w-3 h-3" />
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Social Network, Requests, Favorites & Communities */}
          <div
            className={
              isMobileLayout
                ? 'order-3 space-y-4 w-full min-w-0'
                : 'order-3 lg:col-span-3 space-y-4 w-full min-w-0'
            }
          >
            {isOwnProfile && myIncoming.length > 0 && (
              <div className="parchment-card rounded-2xl p-4 space-y-2.5 border border-[var(--lunaria-accent)]/50">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                    Solicitudes pendientes
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                    {myIncoming.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {myIncoming.map((uname) => {
                    const reqUser = findUserByUsername(uname);
                    if (!reqUser) return null;
                    return (
                      <div
                        key={uname}
                        className="p-2.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] space-y-2"
                      >
                        <button
                          type="button"
                          onClick={() => onVisitUser(reqUser.username)}
                          className="flex items-center gap-2 text-left w-full"
                        >
                          <img
                            src={reqUser.avatar}
                            alt={reqUser.displayName}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                              {reqUser.displayName}
                            </div>
                            <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                              {reqUser.handle}
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAcceptFriendRequest(reqUser.username)}
                            className="flex-1 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold"
                          >
                            Aceptar
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectFriendRequest(reqUser.username)}
                            className="flex-1 py-1 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-medium text-[var(--lunaria-ink-muted)]"
                          >
                            Rechazar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Favorites */}
            <div className="parchment-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)] inline-flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
                  <span>{isOwnProfile ? 'Mis favoritos' : 'Favoritos'}</span>
                </h3>
                <span className="text-[11px] text-[var(--lunaria-accent)] font-semibold">
                  {(viewingUser.favorites || []).length}
                </span>
              </div>
              {(viewingUser.favorites || []).length === 0 ? (
                <p className="text-[11px] text-[var(--lunaria-ink-muted)] italic">
                  {isOwnProfile
                    ? 'Marca usuarios con ★ desde el buscador o su perfil.'
                    : 'Sin favoritos visibles.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(viewingUser.favorites || []).map((uname) => {
                    const favUser = findUserByUsername(uname);
                    if (!favUser) return null;
                    return (
                      <div
                        key={uname}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]"
                      >
                        <button
                          type="button"
                          onClick={() => onVisitUser(favUser.username)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left"
                        >
                          <img
                            src={favUser.avatar}
                            alt={favUser.displayName}
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <span className="text-xs font-semibold text-[var(--lunaria-ink)] truncate">
                            {favUser.displayName}
                          </span>
                        </button>
                        {favUser.username !== user.username && (
                          <button
                            type="button"
                            onClick={() => onStartDirectChat(favUser.username)}
                            className="p-1.5 rounded-full bg-[var(--lunaria-surface)] text-[var(--lunaria-accent)] hover:brightness-95 shrink-0"
                            title="Abrir chat 1v1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Friends */}
            <div className="parchment-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                  {isOwnProfile ? 'Mis amigos ♡' : 'Amigos ♡'}
                </h3>
                <span className="text-[11px] text-[var(--lunaria-accent)] font-semibold">
                  {(viewingUser.friends || []).length}
                </span>
              </div>
              {(viewingUser.friends || []).length === 0 ? (
                <p className="text-[11px] text-[var(--lunaria-ink-muted)] italic">
                  Aún no hay amistades agregadas.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(viewingUser.friends || []).map((uname) => {
                    const friendUser = findUserByUsername(uname);
                    if (!friendUser) return null;
                    return (
                      <div
                        key={uname}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]"
                      >
                        <button
                          type="button"
                          onClick={() => onVisitUser(friendUser.username)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left"
                        >
                          <img
                            src={friendUser.avatar}
                            alt={friendUser.displayName}
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--lunaria-ink)] truncate">
                              {friendUser.displayName}
                            </div>
                            <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                              {friendUser.handle}
                            </div>
                          </div>
                        </button>
                        {friendUser.username !== user.username && (
                          <button
                            type="button"
                            onClick={() => onStartDirectChat(friendUser.username)}
                            className="px-2 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[10px] font-semibold shrink-0"
                          >
                            Chat
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Following */}
            <div className="parchment-card rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                  Siguiendo
                </h3>
                <span className="text-[11px] text-[var(--lunaria-accent)] font-semibold">
                  {(viewingUser.following || []).length}
                </span>
              </div>
              {(viewingUser.following || []).length === 0 ? (
                <p className="text-[11px] text-[var(--lunaria-ink-muted)] italic">
                  Sin cuentas seguidas todavía.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {(viewingUser.following || []).map((uname) => {
                    const followed = findUserByUsername(uname);
                    if (!followed) return null;
                    return (
                      <button
                        key={uname}
                        type="button"
                        onClick={() => onVisitUser(followed.username)}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-medium text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)]"
                      >
                        <img
                          src={followed.avatar}
                          alt={followed.displayName}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span>{followed.displayName}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="parchment-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif font-bold text-sm text-[var(--lunaria-ink)]">
                Comunidades
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {communities.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onFilterCommunity(c.name.replace(' ♡', ''))}
                    className="aspect-square rounded-xl overflow-hidden border border-[var(--lunaria-border)] hover:opacity-85"
                    title={c.name}
                  >
                    <img
                      src={c.avatar}
                      alt={c.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {subtab === 'personajes' && (
        <div
          className={
            isMobileLayout
              ? 'grid grid-cols-2 gap-3'
              : 'grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4'
          }
        >
          {profileCharacters.length === 0 ? (
            <div className="col-span-full parchment-card rounded-2xl p-6 text-center text-xs text-[var(--lunaria-ink-muted)] italic">
              Este perfil aún no ha publicado fichas de personajes.
            </div>
          ) : (
            profileCharacters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onOpenWiki(ch.id)}
                className="parchment-card rounded-2xl overflow-hidden text-left group"
              >
                <div className="aspect-[4/5] overflow-hidden">
                  <img
                    src={ch.avatar}
                    alt={ch.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="p-3">
                  <div className="font-serif font-bold text-base text-[var(--lunaria-ink)]">
                    {ch.name}
                  </div>
                  <div className="text-xs text-[var(--lunaria-ink-muted)] italic truncate">
                    {ch.quote}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {subtab === 'blogs' && (
        <div className="space-y-4 max-w-3xl">
          {userPosts.length === 0 ? (
            <div className="parchment-card rounded-2xl p-6 text-center text-xs text-[var(--lunaria-ink-muted)]">
              Aún no hay publicaciones de esta cuenta en el muro principal.
            </div>
          ) : (
            userPosts.map((p) => (
              <div
                key={p.id}
                className="parchment-card rounded-2xl p-3.5 sm:p-4 space-y-2 overflow-hidden min-w-0"
              >
                <div className="font-bold text-sm text-[var(--lunaria-ink)] truncate">
                  {p.author}
                </div>
                <div className="text-xs text-[var(--lunaria-ink)] break-words">
                  <RoleplayRichText text={p.content} snippets={snippets} />
                </div>
                <AttachmentGallery attachments={p.attachments} />
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-safe">
            <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
              <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                Editar perfil de Lunaria
              </h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1.5 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Nombre visible"
                  className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  value={editMbti}
                  onChange={(e) => setEditMbti(e.target.value)}
                  placeholder="MBTI ej: INFP-T ♡"
                  className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--lunaria-ink)] mb-1">
                  Saludo / Género
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'female', label: 'Mujer (Bienvenida)' },
                      { id: 'male', label: 'Hombre (Bienvenido)' },
                      { id: 'neutral', label: 'Neutro (Bienvenide)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditGender(opt.id)}
                      className={`px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                        editGender === opt.id
                          ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)]'
                          : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={editQuote}
                onChange={(e) => setEditQuote(e.target.value)}
                placeholder="Frase personal"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                type="text"
                value={editMeta}
                onChange={(e) => setEditMeta(e.target.value)}
                placeholder="Ubicación o estado"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*,.gif"
                onChange={(e) => handleUploadProfileImage('avatar', e)}
                className="hidden"
              />
              <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex flex-col sm:flex-row items-center gap-3">
                <img
                  src={editAvatar || '/assets/lunaria-portraits/asset_5.jpg'}
                  alt="Vista previa foto de perfil"
                  className="w-16 h-16 rounded-full object-cover border-2 border-[var(--lunaria-border)] shrink-0 bg-[var(--lunaria-dark)]"
                />
                <div className="flex-1 w-full min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
                    >
                      {uploadingAvatar ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingAvatar ? 'Subiendo foto...' : 'Subir foto de perfil'}
                      </span>
                    </button>
                    <span className="text-[10px] text-[var(--lunaria-ink-muted)]">
                      O pega un enlace debajo
                    </span>
                  </div>
                  <input
                    type="text"
                    value={editAvatar}
                    onChange={(e) => setEditAvatar(e.target.value)}
                    placeholder="URL de foto de perfil (opcional si ya subiste una)"
                    className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <input
                ref={coverInputRef}
                type="file"
                accept="image/*,.gif"
                onChange={(e) => handleUploadProfileImage('cover', e)}
                className="hidden"
              />
              <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/65 border border-[var(--lunaria-border)] flex flex-col sm:flex-row items-center gap-3">
                <img
                  src={editCover || '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg'}
                  alt="Vista previa portada"
                  className="w-24 h-14 rounded-xl object-cover border border-[var(--lunaria-border)] shrink-0 bg-[var(--lunaria-dark)]"
                />
                <div className="flex-1 w-full min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingCover}
                      onClick={() => coverInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] text-xs font-semibold hover:border-[var(--lunaria-accent)]"
                    >
                      {uploadingCover ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--lunaria-accent)]" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                      )}
                      <span>
                        {uploadingCover ? 'Subiendo portada...' : 'Subir portada de galería'}
                      </span>
                    </button>
                    <span className="text-[10px] text-[var(--lunaria-ink-muted)]">
                      O pega un enlace debajo
                    </span>
                  </div>
                  <input
                    type="text"
                    value={editCover}
                    onChange={(e) => setEditCover(e.target.value)}
                    placeholder="URL de portada (opcional si ya subiste una)"
                    className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <input
                type="text"
                value={editInterests}
                onChange={(e) => setEditInterests(e.target.value)}
                placeholder="Intereses separados por coma"
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProfile || uploadingAvatar || uploadingCover}
                  className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white font-semibold"
                >
                  {savingProfile ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>

            <form
              onSubmit={handleAddLink}
              className="pt-3 border-t border-[var(--lunaria-border)] space-y-2.5 text-xs"
            >
              <div className="font-bold text-[var(--lunaria-ink)]">Mis enlaces ✦</div>
              {user.links.length > 0 && (
                <div className="space-y-1.5">
                  {user.links.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]"
                    >
                      <span className="truncate font-medium text-[var(--lunaria-ink)]">
                        {l.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            links: user.links.filter((item) => item.id !== l.id),
                          })
                        }
                        className="p-1 rounded-full text-rose-700 hover:bg-rose-50 shrink-0"
                        title="Eliminar enlace"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={newLinkTitle}
                  onChange={(e) => setNewLinkTitle(e.target.value)}
                  placeholder="Título ej: Mi Playlist"
                  className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  required
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] font-semibold text-[var(--lunaria-accent)]"
              >
                + Añadir enlace
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
