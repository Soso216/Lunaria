import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  HeartHandshake,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  Star,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { UserProfile } from '../types/lunaria';

interface UserSearchModalProps {
  open: boolean;
  token: string;
  isCloudMode?: boolean;
  currentUser: UserProfile;
  usersDirectory: UserProfile[];
  initialQuery?: string;
  initialTab?: 'buscar' | 'red';
  onFilterUserPosts: (displayName: string) => void;
  onVisitProfile: (username: string) => void;
  onStartDirectChat: (username: string) => void;
  onFollowUser: (username: string) => Promise<void>;
  onToggleFavorite: (username: string) => Promise<void>;
  onSendFriendRequest: (username: string) => Promise<void>;
  onAcceptFriendRequest: (username: string) => Promise<void>;
  onRejectFriendRequest: (username: string) => Promise<void>;
  onRemoveFriend: (username: string) => Promise<void>;
  onClose: () => void;
}

export function UserSearchModal({
  open,
  token,
  isCloudMode = false,
  currentUser,
  usersDirectory,
  initialQuery = '',
  initialTab = 'buscar',
  onFilterUserPosts,
  onVisitProfile,
  onStartDirectChat,
  onFollowUser,
  onToggleFavorite,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onRemoveFriend,
  onClose,
}: UserSearchModalProps) {
  const [tab, setTab] = useState<'buscar' | 'red'>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUsername, setSelectedUsername] = useState<string | null>(null);

  const friends = currentUser.friends || [];
  const following = currentUser.following || [];
  const favorites = currentUser.favorites || [];
  const incoming = currentUser.incomingRequests || [];
  const outgoing = currentUser.outgoingRequests || [];

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setSelectedUsername(null);
      setTab(incoming.length > 0 && !initialQuery ? 'red' : initialTab);
    }
  }, [open, initialQuery, initialTab]);

  useEffect(() => {
    if (!open) return;

    const filterDirectory = (list: UserProfile[], qText: string) => {
      const q = qText.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (u) =>
          u.username.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q) ||
          u.mbti.toLowerCase().includes(q) ||
          u.quote.toLowerCase().includes(q) ||
          u.interests.some((i) => i.toLowerCase().includes(q)),
      );
    };

    if (isCloudMode || !token) {
      setResults(filterDirectory(usersDirectory, query));
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const apiUsers: UserProfile[] = data.users || [];
          const mergedMap = new Map<string, UserProfile>();
          for (const u of usersDirectory) mergedMap.set(u.username, u);
          for (const u of apiUsers) mergedMap.set(u.username, u);
          setResults(filterDirectory(Array.from(mergedMap.values()), query));
        } else {
          setResults(filterDirectory(usersDirectory, query));
        }
      } catch {
        setResults(filterDirectory(usersDirectory, query));
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [open, token, isCloudMode, query, usersDirectory]);

  if (!open) return null;

  const selectedUser =
    selectedUsername
      ? results.find((u) => u.username === selectedUsername) ||
        usersDirectory.find((u) => u.username === selectedUsername) ||
        null
      : null;

  const findUser = (uname: string) =>
    usersDirectory.find((u) => u.username === uname) ||
    results.find((u) => u.username === uname);

  function renderSocialButtons(target: UserProfile, compact = false) {
    if (target.username === currentUser.username) return null;
    const isFriend = friends.includes(target.username);
    const isFollowing = following.includes(target.username);
    const isFav = favorites.includes(target.username);
    const hasIncoming = incoming.includes(target.username);
    const hasOutgoing = outgoing.includes(target.username);

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {isFriend ? (
          <button
            type="button"
            onClick={() => onRemoveFriend(target.username)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap"
            title="Son amigos (clic para quitar amistad)"
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Amigos</span>
          </button>
        ) : hasIncoming ? (
          <>
            <button
              type="button"
              onClick={() => onAcceptFriendRequest(target.username)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold hover:brightness-95 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Aceptar</span>
            </button>
            <button
              type="button"
              onClick={() => onRejectFriendRequest(target.username)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink-muted)] text-[11px] font-semibold hover:text-rose-700 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              {!compact && <span>Rechazar</span>}
            </button>
          </>
        ) : hasOutgoing ? (
          <button
            type="button"
            onClick={() => onRejectFriendRequest(target.username)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink-muted)] text-[11px] font-medium hover:text-rose-700 whitespace-nowrap"
            title="Cancelar solicitud enviada"
          >
            <span>Solicitud enviada</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSendFriendRequest(target.username)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] text-[11px] font-semibold hover:border-[var(--lunaria-accent)] whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
            <span>Agregar amigo</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onFollowUser(target.username)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold transition-colors whitespace-nowrap ${
            isFollowing
              ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)]'
              : 'bg-[var(--lunaria-surface)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>{isFollowing ? 'Siguiendo' : 'Seguir'}</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(target.username)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold transition-colors whitespace-nowrap ${
            isFav
              ? 'bg-amber-50 border-amber-300 text-amber-700'
              : 'bg-[var(--lunaria-surface)] border-[var(--lunaria-border)] text-[var(--lunaria-ink-muted)] hover:text-amber-600'
          }`}
          title={isFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
        >
          <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
          {!compact && <span>{isFav ? 'Favorito' : 'Favorito'}</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            onStartDirectChat(target.username);
            onClose();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--lunaria-dark)] text-[#FFF5F7] text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#F4C6D5]" />
          <span>{compact ? 'Chat' : 'Chatear 1v1'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-2xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto pb-safe">
        <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {selectedUser ? (
              <button
                type="button"
                onClick={() => setSelectedUsername(null)}
                className="p-1.5 rounded-full bg-[var(--lunaria-blush)] hover:brightness-95 text-[var(--lunaria-ink)] shrink-0"
                title="Volver a la búsqueda"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <Users className="w-5 h-5 text-[var(--lunaria-accent)] shrink-0" />
            )}
            <h3 className="font-serif font-bold text-base sm:text-lg text-[var(--lunaria-ink)] truncate">
              {selectedUser ? selectedUser.displayName : 'Comunidad, Amigos y Solicitudes'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {selectedUser ? (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden border border-[var(--lunaria-border)]">
              <div className="relative h-28 sm:h-32 bg-[var(--lunaria-dark)]">
                <img
                  src={selectedUser.cover}
                  alt={selectedUser.displayName}
                  className="w-full h-full object-cover opacity-85"
                />
              </div>
              <div className="px-4 pb-4 -mt-10 relative z-10 space-y-2.5">
                <img
                  src={selectedUser.avatar}
                  alt={selectedUser.displayName}
                  className="w-20 h-20 rounded-full object-cover border-4 border-[var(--lunaria-surface)] shadow-md"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-serif font-bold text-xl text-[var(--lunaria-ink)]">
                    {selectedUser.displayName}
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-[var(--lunaria-accent)]">
                    {selectedUser.mbti}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      selectedUser.isOnline
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-[var(--lunaria-blush)] border-[var(--lunaria-border)] text-[var(--lunaria-ink-muted)]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        selectedUser.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {selectedUser.isOnline ? 'En línea' : 'Desconectado'}
                  </span>
                </div>
                <div className="text-xs text-[var(--lunaria-ink-muted)] font-medium">
                  {selectedUser.handle} • {(selectedUser.followers || []).length} seguidores •{' '}
                  {(selectedUser.friends || []).length} amigos
                </div>
                <p className="font-serif italic text-xs text-[var(--lunaria-ink-muted)]">
                  {selectedUser.quote}
                </p>
                <div className="inline-flex items-center gap-1 text-[11px] text-[var(--lunaria-ink-muted)]">
                  <MapPin className="w-3 h-3 text-[var(--lunaria-accent)]" />
                  <span>{selectedUser.meta}</span>
                </div>

                <div className="pt-1">{renderSocialButtons(selectedUser, false)}</div>
              </div>
            </div>

            {selectedUser.interests.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[var(--lunaria-ink)]">Intereses</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedUser.interests.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] text-[var(--lunaria-ink)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {selectedUser.links.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[var(--lunaria-ink)]">Enlaces</div>
                <div className="space-y-1.5">
                  {selectedUser.links.map((l) => (
                    <a
                      key={l.id}
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--lunaria-blush)] text-xs text-[var(--lunaria-ink)] hover:brightness-95"
                    >
                      <span>{l.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--lunaria-accent)]" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onFilterUserPosts(selectedUser.displayName);
                  onClose();
                }}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[var(--lunaria-ink)] text-xs font-semibold hover:brightness-95"
              >
                Ver sus publicaciones
              </button>
              <button
                type="button"
                onClick={() => {
                  onVisitProfile(selectedUser.username);
                  onClose();
                }}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
              >
                Visitar perfil y muro de rol ✦
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tabs: Explorar vs Solicitudes & Red */}
            <div className="flex rounded-full p-1 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
              <button
                type="button"
                onClick={() => setTab('buscar')}
                className={`flex-1 py-2 rounded-full text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
                  tab === 'buscar'
                    ? 'bg-[var(--lunaria-accent)] text-white shadow-xs'
                    : 'text-[var(--lunaria-ink-muted)]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Explorar miembros</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('red')}
                className={`flex-1 py-2 rounded-full text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
                  tab === 'red'
                    ? 'bg-[var(--lunaria-accent)] text-white shadow-xs'
                    : 'text-[var(--lunaria-ink-muted)]'
                }`}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Mi Red &amp; Solicitudes</span>
                {incoming.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none">
                    {incoming.length}
                  </span>
                )}
              </button>
            </div>

            {tab === 'buscar' ? (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--lunaria-accent)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por @usuario, nombre, MBTI o intereses..."
                    className="w-full pl-10 pr-8 py-2.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs sm:text-sm text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--lunaria-ink-muted)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--lunaria-ink-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--lunaria-accent)]" />
                    <span>Buscando miembros de Lunaria...</span>
                  </div>
                ) : results.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--lunaria-ink-muted)] italic">
                    No se encontraron usuarios con ese criterio.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-[11px] text-[var(--lunaria-ink-muted)] px-1">
                      Mostrando {results.length}{' '}
                      {results.length === 1 ? 'usuario guardado' : 'usuarios guardados'} (en
                      línea o desconectados — puedes agregarlos o chatear siempre)
                    </div>
                    {results.map((u) => {
                      const isSelf = u.username === currentUser.username;
                      return (
                        <div
                          key={u.id}
                          className="p-3 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <button
                              type="button"
                              onClick={() => setSelectedUsername(u.username)}
                              className="flex items-center gap-3 min-w-0 flex-1 text-left"
                            >
                              <div className="relative shrink-0">
                                <img
                                  src={u.avatar}
                                  alt={u.displayName}
                                  className="w-11 h-11 rounded-full object-cover border border-[var(--lunaria-border)]"
                                />
                                <span
                                  className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[var(--lunaria-blush)] ${
                                    u.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                                  }`}
                                  title={u.isOnline ? 'En línea' : 'Desconectado'}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-xs sm:text-sm text-[var(--lunaria-ink)] truncate">
                                    {u.displayName}
                                  </span>
                                  {isSelf && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-[var(--lunaria-accent)] text-white text-[9px] font-semibold">
                                      Tú
                                    </span>
                                  )}
                                  <span className="text-[10px] text-[var(--lunaria-ink-muted)] shrink-0">
                                    • {u.isOnline ? 'En línea' : 'Offline'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--lunaria-accent)] font-medium truncate">
                                  {u.handle} • {u.mbti}
                                </div>
                                <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                                  {u.quote}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                onVisitProfile(u.username);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-[11px] font-semibold text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)] whitespace-nowrap shrink-0"
                            >
                              Ver muro
                            </button>
                          </div>

                          {!isSelf && renderSocialButtons(u, true)}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                {/* Incoming Friend Requests */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--lunaria-ink)] flex items-center justify-between">
                    <span>Solicitudes de amistad recibidas ({incoming.length})</span>
                  </div>
                  {incoming.length === 0 ? (
                    <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/60 text-xs text-[var(--lunaria-ink-muted)] italic">
                      No tienes solicitudes de amistad pendientes por ahora.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {incoming.map((uname) => {
                        const u = findUser(uname);
                        if (!u) return null;
                        return (
                          <div
                            key={uname}
                            className="p-3 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-accent)]/50 flex flex-wrap items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onVisitProfile(u.username);
                                onClose();
                              }}
                              className="flex items-center gap-2.5 min-w-0 text-left"
                            >
                              <img
                                src={u.avatar}
                                alt={u.displayName}
                                className="w-10 h-10 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                                  {u.displayName}
                                </div>
                                <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                                  {u.handle} quiere ser tu amigo/a
                                </div>
                              </div>
                            </button>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onAcceptFriendRequest(u.username)}
                                className="px-3 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold hover:brightness-95"
                              >
                                Aceptar ♡
                              </button>
                              <button
                                type="button"
                                onClick={() => onRejectFriendRequest(u.username)}
                                className="px-3 py-1.5 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-xs font-semibold text-[var(--lunaria-ink-muted)]"
                              >
                                Rechazar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Favorites */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--lunaria-ink)] flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
                    <span>Favoritos ({favorites.length})</span>
                  </div>
                  {favorites.length === 0 ? (
                    <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/60 text-xs text-[var(--lunaria-ink-muted)] italic">
                      Marca usuarios con ★ para tener acceso rápido a su muro y chat.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {favorites.map((uname) => {
                        const u = findUser(uname);
                        if (!u) return null;
                        return (
                          <div
                            key={uname}
                            className="p-2.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onVisitProfile(u.username);
                                onClose();
                              }}
                              className="flex items-center gap-2 min-w-0 text-left flex-1"
                            >
                              <img
                                src={u.avatar}
                                alt={u.displayName}
                                className="w-9 h-9 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                                  {u.displayName}
                                </div>
                                <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                                  {u.handle}
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onStartDirectChat(u.username);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-[var(--lunaria-dark)] text-white text-[11px] font-semibold shrink-0"
                            >
                              Chat
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Friends */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--lunaria-ink)]">
                    Amigos ({friends.length})
                  </div>
                  {friends.length === 0 ? (
                    <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/60 text-xs text-[var(--lunaria-ink-muted)] italic">
                      Envía solicitudes en la pestaña Explorar para agregar amigos.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {friends.map((uname) => {
                        const u = findUser(uname);
                        if (!u) return null;
                        return (
                          <div
                            key={uname}
                            className="p-2.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onVisitProfile(u.username);
                                onClose();
                              }}
                              className="flex items-center gap-2 min-w-0 text-left flex-1"
                            >
                              <img
                                src={u.avatar}
                                alt={u.displayName}
                                className="w-9 h-9 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-xs text-[var(--lunaria-ink)] truncate">
                                  {u.displayName}
                                </div>
                                <div className="text-[10px] text-[var(--lunaria-ink-muted)] truncate">
                                  {u.handle}
                                </div>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onStartDirectChat(u.username);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold shrink-0"
                            >
                              Rol 1v1
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Following */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--lunaria-ink)]">
                    Siguiendo ({following.length})
                  </div>
                  {following.length === 0 ? (
                    <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/60 text-xs text-[var(--lunaria-ink-muted)] italic">
                      Aún no sigues a ningún usuario.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {following.map((uname) => {
                        const u = findUser(uname);
                        if (!u) return null;
                        return (
                          <button
                            key={uname}
                            type="button"
                            onClick={() => {
                              onVisitProfile(u.username);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-medium text-[var(--lunaria-ink)] hover:border-[var(--lunaria-accent)]"
                          >
                            <img
                              src={u.avatar}
                              alt={u.displayName}
                              className="w-5 h-5 rounded-full object-cover"
                            />
                            <span>{u.displayName}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
