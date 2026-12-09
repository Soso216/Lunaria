import React, { useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  AttachmentItem,
  CharacterWiki,
  ChatRoom,
  Community,
  PostItem,
  SnippetItem,
  UserProfile,
} from '../types/lunaria';
import { AttachmentPicker } from './AttachmentPicker';
import { AttachmentGallery } from './AttachmentGallery';
import { SnippetBar } from './SnippetBar';
import { RoleplayRichText } from '../utils/markupParser';
import { getWelcomeWord } from '../utils/genderText';

interface FeedViewProps {
  token: string;
  user: UserProfile;
  usersDirectory: UserProfile[];
  posts: PostItem[];
  characters: CharacterWiki[];
  communities: Community[];
  chatRooms: ChatRoom[];
  snippets: SnippetItem[];
  searchQuery: string;
  activeTagFilter: string | null;
  activeCommunityFilter: string | null;
  onClearFilters: () => void;
  onFilterTag: (tag: string) => void;
  onFilterCommunity: (comm: string) => void;
  onPublishPost: (payload: {
    content: string;
    voiceCharId: string;
    community: string;
    tags: string[];
    attachments: AttachmentItem[];
  }) => Promise<void>;
  onReactPost: (postId: string, emoji: string) => Promise<void>;
  onBookmarkPost: (postId: string) => Promise<void>;
  onCommentPost: (postId: string, text: string) => Promise<void>;
  onRepostPost: (postId: string, quote: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSharePost: (post: PostItem) => void;
  onCreateSnippet: (payload: {
    trigger: string;
    label: string;
    template: string;
    description: string;
  }) => Promise<void>;
  onDeleteSnippet: (id: string) => Promise<void>;
  onOpenChatRoom: (roomId: string) => void;
  onOpenWiki: (charId: string) => void;
  onVisitProfile: (username: string) => void;
  onFollowUser: (username: string) => Promise<void>;
  onNavigate: (view: 'chats' | 'wikis') => void;
  onError: (msg: string) => void;
  isMobileLayout?: boolean;
}

const REACTION_CHOICES = ['♡', '✦', '🌙', '🔥'];

export function FeedView({
  token,
  user,
  usersDirectory,
  posts,
  characters,
  communities,
  chatRooms,
  snippets,
  searchQuery,
  activeTagFilter,
  activeCommunityFilter,
  onClearFilters,
  onFilterTag,
  onFilterCommunity,
  onPublishPost,
  onReactPost,
  onBookmarkPost,
  onCommentPost,
  onRepostPost,
  onDeletePost,
  onSharePost,
  onCreateSnippet,
  onDeleteSnippet,
  onOpenChatRoom,
  onOpenWiki,
  onVisitProfile,
  onFollowUser,
  onNavigate,
  onError,
  isMobileLayout = false,
}: FeedViewProps) {
  const [content, setContent] = useState('');
  const [voiceCharId, setVoiceCharId] = useState('self');
  const [community, setCommunity] = useState('En Mi Mundo ♡');
  const [tagsInput, setTagsInput] = useState('');
  const [showTags, setShowTags] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [feedScope, setFeedScope] = useState<'todos' | 'red' | 'favoritos'>('todos');

  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [repostTarget, setRepostTarget] = useState<PostItem | null>(null);
  const [repostQuote, setRepostQuote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedVoiceChar = characters.find((c) => c.id === voiceCharId);
  const composerAvatar = selectedVoiceChar ? selectedVoiceChar.avatar : user.avatar;
  const firstName = user.displayName.replace('♡', '').trim().split(' ')[0];

  const friendsSet = new Set(user.friends || []);
  const followingSet = new Set(user.following || []);
  const favoritesSet = new Set(user.favorites || []);

  function resolvePostOwnerUsername(post: PostItem): string | null {
    if (post.authorUsername !== 'system') return post.authorUsername;
    const low = post.author.toLowerCase();
    if (low.includes('sophie')) return 'sophie_rp';
    if (low.includes('lewis')) return 'lewis_rp';
    if (low.includes('ópalo') || low.includes('opalo')) return 'opalo_rp';
    return null;
  }

  const filteredPosts = posts.filter((p) => {
    const resolvedOwner = resolvePostOwnerUsername(p);
    if (feedScope === 'red') {
      if (
        resolvedOwner &&
        resolvedOwner !== user.username &&
        !friendsSet.has(resolvedOwner) &&
        !followingSet.has(resolvedOwner)
      ) {
        return false;
      }
      if (!resolvedOwner) return false;
    }
    if (feedScope === 'favoritos') {
      if (!resolvedOwner || !favoritesSet.has(resolvedOwner)) {
        return false;
      }
    }
    if (activeTagFilter && !p.tags.some((t) => t.toLowerCase() === activeTagFilter.toLowerCase())) {
      return false;
    }
    if (
      activeCommunityFilter &&
      !p.community.toLowerCase().includes(activeCommunityFilter.toLowerCase())
    ) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${p.author} ${p.community} ${p.content} ${p.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && attachments.length === 0) return;
    setPublishing(true);
    try {
      const tags = tagsInput
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);
      await onPublishPost({
        content: content.trim(),
        voiceCharId,
        community,
        tags,
        attachments,
      });
      setContent('');
      setTagsInput('');
      setAttachments([]);
    } finally {
      setPublishing(false);
    }
  }

  async function handleSendComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    const draft = (commentDrafts[postId] || '').trim();
    if (!draft) return;
    await onCommentPost(postId, draft);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setOpenComments((prev) => ({ ...prev, [postId]: true }));
  }

  async function handleConfirmRepost(e: React.FormEvent) {
    e.preventDefault();
    if (!repostTarget) return;
    await onRepostPost(repostTarget.id, repostQuote.trim());
    setRepostTarget(null);
    setRepostQuote('');
  }

  return (
    <div
      className={
        isMobileLayout
          ? 'space-y-4 w-full'
          : 'space-y-4 xl:grid xl:grid-cols-12 xl:gap-5 xl:items-start w-full'
      }
    >
      {/* Main Feed Column */}
      <div className={isMobileLayout ? 'space-y-3.5 w-full min-w-0' : 'xl:col-span-8 space-y-4 sm:space-y-5 w-full min-w-0'}>
        {/* Hero Welcome Banner */}
        <div className="relative rounded-2xl overflow-hidden shadow-md border border-[var(--lunaria-border)] min-h-[128px] sm:min-h-[155px] flex items-end">
          <img
            src="/src/assets/images/nocturnal_castle_hero_1796756053063.jpg"
            alt="Castillo nocturno Lunaria"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--lunaria-dark)]/90 via-[var(--lunaria-dark)]/45 to-transparent" />
          <div className="relative z-10 p-3.5 sm:p-6 w-full flex flex-wrap items-end justify-between gap-2.5 sm:gap-3">
            <div className="min-w-0">
              <h1 className="font-serif font-bold text-lg sm:text-2xl text-[#FFF5F7] drop-shadow leading-snug">
                {getWelcomeWord(user.gender)} a tu muro, {firstName} ♡
              </h1>
              <p className="text-[11px] sm:text-sm text-[#F4D8E1] mt-0.5 line-clamp-2">
                Comparte escenas con <span className="font-mono">&lt;/&gt;</span>, adjunta
                archivos e interactúa bajo la luna rosa.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('chats')}
              className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white text-xs font-semibold shadow-sm hover:brightness-95 whitespace-nowrap shrink-0"
            >
              Salas de Rol ☾
            </button>
          </div>
        </div>

        {/* Composer Card */}
        <form
          onSubmit={handlePublish}
          className="w-full min-w-0 parchment-card rounded-2xl p-3.5 sm:p-5 space-y-2.5 sm:space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <img
              src={composerAvatar}
              alt="Avatar compositor"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-[var(--lunaria-accent-2)] shrink-0"
            />
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
              <select
                value={voiceCharId}
                onChange={(e) => setVoiceCharId(e.target.value)}
                className="w-full sm:w-auto min-w-0 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-full px-2.5 sm:px-3 py-1.5 sm:py-1 text-xs font-semibold text-[var(--lunaria-ink)] focus:outline-none truncate"
              >
                <option value="self">Como: {user.displayName}</option>
                {characters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Personaje: {ch.name}
                  </option>
                ))}
              </select>
              <select
                value={community}
                onChange={(e) => setCommunity(e.target.value)}
                className="w-full sm:w-auto min-w-0 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-full px-2.5 sm:px-3 py-1.5 sm:py-1 text-xs font-medium text-[var(--lunaria-ink)] focus:outline-none truncate"
              >
                <option value="En Mi Mundo ♡">En Mi Mundo ♡</option>
                {communities.map((c) => (
                  <option key={c.id} value={`En ${c.name}`}>
                    En {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="w-full space-y-2.5 min-w-0">

              <SnippetBar
                snippets={snippets}
                currentText={content}
                onInsert={(chunk) =>
                  setContent((prev) => (prev ? `${prev}\n${chunk}` : chunk))
                }
                onCreateSnippet={onCreateSnippet}
                onDeleteSnippet={onDeleteSnippet}
                compact={isMobileLayout}
              />

              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="¿Qué historia comienza hoy? Usa *acciones*, **énfasis** o atajos </> como </turno>..."
                className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--lunaria-ink)] placeholder-[var(--lunaria-ink-muted)]/70 focus:outline-none focus:border-[var(--lunaria-accent)] resize-y"
              />

              <AttachmentPicker
                token={token}
                attachments={attachments}
                onChange={setAttachments}
                compact={isMobileLayout}
                onError={onError}
              />

              {showTags && (
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Etiquetas separadas por coma o espacio (ej: Rol, Fantasía, Luna)"
                  className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTags((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs font-medium text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-ink)] min-h-[38px] whitespace-nowrap shrink-0"
                >
                  <Tag className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
                  <span>Etiquetas</span>
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white text-xs font-semibold shadow-sm hover:brightness-95 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[40px]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{publishing ? 'Publicando...' : 'Publicar'}</span>
                </button>
              </div>
          </div>
        </form>

        {/* Active Filters Banner */}
        {(activeTagFilter || activeCommunityFilter || searchQuery) && (
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs">
            <span className="text-[var(--lunaria-ink)] font-medium">
              Filtrando muro por:{' '}
              <strong>
                {activeTagFilter
                  ? `#${activeTagFilter}`
                  : activeCommunityFilter || searchQuery}
              </strong>
            </span>
            <button
              type="button"
              onClick={onClearFilters}
              className="text-[var(--lunaria-accent)] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          </div>
        )}

        {/* Feed Scope Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'todos', label: 'Todo el muro' },
              { id: 'red', label: 'Amigos y Siguiendo' },
              { id: 'favoritos', label: 'Favoritos ★' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFeedScope(item.id)}
              className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                feedScope === item.id
                  ? 'bg-[var(--lunaria-accent)] text-white shadow-xs'
                  : 'text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-ink)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Feed Posts List */}
        {filteredPosts.length === 0 ? (
          <div className="parchment-card rounded-2xl p-8 text-center space-y-2">
            <p className="font-serif italic text-base text-[var(--lunaria-ink-muted)]">
              No hay publicaciones que coincidan con este filtro ☾
            </p>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isLiked = post.likesBy.includes(user.username);
            const isBookmarked = post.bookmarksBy.includes(user.username);
            const isReposted = post.repostsBy.includes(user.username);
            const commentsVisible = openComments[post.id] || false;
            const resolvedOwner = resolvePostOwnerUsername(post);
            const canVisitAuthor =
              Boolean(resolvedOwner) &&
              usersDirectory.some((u) => u.username === resolvedOwner);
            const isFollowingAuthor = Boolean(
              resolvedOwner && followingSet.has(resolvedOwner),
            );
            const isOtherUser = Boolean(
              resolvedOwner && resolvedOwner !== user.username && canVisitAuthor,
            );

            return (
              <article
                key={post.id}
                className="w-full min-w-0 parchment-card rounded-2xl p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 overflow-hidden"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={!canVisitAuthor}
                      onClick={() => resolvedOwner && onVisitProfile(resolvedOwner)}
                      className={`shrink-0 rounded-full ${
                        canVisitAuthor ? 'cursor-pointer hover:ring-2 hover:ring-[var(--lunaria-accent)]' : 'cursor-default'
                      }`}
                      title={canVisitAuthor ? 'Visitar perfil y muro' : undefined}
                    >
                      <img
                        src={post.avatar}
                        alt={post.author}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-[var(--lunaria-border)]"
                      />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          disabled={!canVisitAuthor}
                          onClick={() => resolvedOwner && onVisitProfile(resolvedOwner)}
                          className={`font-bold text-sm text-[var(--lunaria-ink)] truncate max-w-[160px] sm:max-w-none text-left ${
                            canVisitAuthor ? 'hover:text-[var(--lunaria-accent)] hover:underline' : ''
                          }`}
                        >
                          {post.author}
                        </button>
                        {isOtherUser && resolvedOwner && (
                          <button
                            type="button"
                            onClick={() => onFollowUser(resolvedOwner)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                              isFollowingAuthor
                                ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)]'
                                : 'bg-[var(--lunaria-surface)] text-[var(--lunaria-accent)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                            }`}
                          >
                            {isFollowingAuthor ? 'Siguiendo' : '+ Seguir'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onFilterCommunity(post.community.replace(/^En\s+/i, '').replace(' ♡', ''))
                          }
                          className="px-2 py-0.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[10px] sm:text-[11px] font-medium text-[var(--lunaria-accent)] hover:brightness-95 truncate max-w-[140px]"
                        >
                          {post.community}
                        </button>
                      </div>
                      <div className="text-[11px] text-[var(--lunaria-ink-muted)]">
                        {post.time}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    {(post.authorUsername === user.username ||
                      post.authorUsername === 'system') &&
                      (confirmDeleteId === post.id ? (
                        <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-full px-2 py-1">
                          <span className="text-[10px] font-semibold text-rose-700">
                            ¿Borrar?
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeletePost(post.id);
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
                          onClick={() => setConfirmDeleteId(post.id)}
                          className="p-2 rounded-full text-[var(--lunaria-ink-muted)] hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          title="Eliminar publicación"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() => onBookmarkPost(post.id)}
                      className={`p-2 rounded-full transition-colors ${
                        isBookmarked
                          ? 'text-[var(--lunaria-accent)] bg-[var(--lunaria-blush)]'
                          : 'text-[var(--lunaria-ink-muted)] hover:bg-[var(--lunaria-blush)]'
                      }`}
                      title="Guardar publicación"
                    >
                      <Bookmark
                        className="w-4 h-4"
                        fill={isBookmarked ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                </div>

                {/* Repost Quote Origin */}
                {post.repostOf && (
                  <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)]/75 border border-[var(--lunaria-border)] space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <Repeat2 className="w-3.5 h-3.5 text-[var(--lunaria-accent)] shrink-0" />
                      <img
                        src={post.repostOf.avatar}
                        alt={post.repostOf.author}
                        className="w-5 h-5 rounded-full object-cover shrink-0"
                      />
                      <span className="font-bold text-[var(--lunaria-ink)] truncate">
                        {post.repostOf.author}
                      </span>
                      <span className="text-[var(--lunaria-ink-muted)] truncate">
                        • {post.repostOf.community}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--lunaria-ink)] break-words">
                      <RoleplayRichText text={post.repostOf.content} snippets={snippets} />
                    </div>
                  </div>
                )}

                {/* Content rendered safely via </> AST */}
                {post.content && (
                  <div className="text-xs sm:text-sm text-[var(--lunaria-ink)] leading-relaxed break-words">
                    <RoleplayRichText text={post.content} snippets={snippets} />
                  </div>
                )}

                {/* Attachments (Images, GIF, Videos, Docs, TXT) */}
                <AttachmentGallery
                  attachments={post.attachments}
                  galleryBadge={post.galleryBadge}
                />

                {/* Tags */}
                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {post.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => onFilterTag(tag)}
                        className="px-2.5 py-0.5 rounded-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-[11px] font-medium text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-accent)]"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick Reactions Bar */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {REACTION_CHOICES.map((emoji) => {
                    const users = post.reactions?.[emoji] || [];
                    const active = users.includes(user.username);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onReactPost(post.id, emoji)}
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

                {/* Primary Action Bar: Like, Comment, Repost, Share */}
                <div className="grid grid-cols-4 sm:flex sm:items-center sm:justify-between gap-1 pt-2 border-t border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink-muted)]">
                  <button
                    type="button"
                    onClick={() => onReactPost(post.id, '♡')}
                    className={`inline-flex items-center justify-center sm:justify-start gap-1.5 font-medium transition-colors min-h-[38px] rounded-xl hover:bg-[var(--lunaria-blush)]/60 sm:hover:bg-transparent px-1 ${
                      isLiked
                        ? 'text-[var(--lunaria-accent)] font-semibold'
                        : 'hover:text-[var(--lunaria-accent)]'
                    }`}
                  >
                    <Heart
                      className="w-4 h-4 shrink-0"
                      fill={isLiked ? 'currentColor' : 'none'}
                    />
                    <span className="tabular-nums">{post.likesBy.length}</span>
                    <span className="hidden sm:inline">Me gusta</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({
                        ...prev,
                        [post.id]: !commentsVisible,
                      }))
                    }
                    className="inline-flex items-center justify-center sm:justify-start gap-1.5 font-medium hover:text-[var(--lunaria-accent)] min-h-[38px] rounded-xl hover:bg-[var(--lunaria-blush)]/60 sm:hover:bg-transparent px-1"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">{post.comments.length}</span>
                    <span className="hidden sm:inline">Comentarios</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRepostTarget(post)}
                    className={`inline-flex items-center justify-center sm:justify-start gap-1.5 font-medium min-h-[38px] rounded-xl hover:bg-[var(--lunaria-blush)]/60 sm:hover:bg-transparent px-1 transition-colors ${
                      isReposted
                        ? 'text-[var(--lunaria-accent)] font-semibold'
                        : 'hover:text-[var(--lunaria-accent)]'
                    }`}
                  >
                    <Repeat2 className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">{post.repostsBy.length}</span>
                    <span className="hidden sm:inline">Repostear</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSharePost(post)}
                    className="inline-flex items-center justify-center sm:justify-end gap-1.5 font-medium hover:text-[var(--lunaria-accent)] min-h-[38px] rounded-xl hover:bg-[var(--lunaria-blush)]/60 sm:hover:bg-transparent px-1"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">Compartir</span>
                  </button>
                </div>

                {/* Comments Thread & Reply Input */}
                {(commentsVisible || post.comments.length > 0) && (
                  <div className="space-y-2 pt-1">
                    {post.comments.map((cmt) => (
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
                        onSubmit={(e) => handleSendComment(e, post.id)}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [post.id]: e.target.value,
                            }))
                          }
                          placeholder="Escribe un comentario en el muro..."
                          className="flex-1 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-full px-3.5 py-1.5 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                        />
                        <button
                          type="submit"
                          className="p-2 rounded-full bg-[var(--lunaria-accent)] text-white hover:brightness-95"
                          aria-label="Enviar comentario"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Right Column Widgets (Desktop) */}
      {!isMobileLayout && (
        <div className="xl:col-span-4 space-y-5">
          {/* Active Chats */}
          <div className="blush-panel rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif font-bold text-base text-[var(--lunaria-ink)]">
                Chats activos ☾
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('chats')}
                className="text-xs font-medium text-[var(--lunaria-accent)] hover:underline"
              >
                Ver todos &rarr;
              </button>
            </div>
            <div className="space-y-2.5">
              {chatRooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    onOpenChatRoom(room.id);
                    onNavigate('chats');
                  }}
                  className="w-full flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)] transition-all text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={room.avatar}
                      alt={room.name}
                      className="w-9 h-9 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-[var(--lunaria-ink)] truncate">
                        {room.name}
                      </div>
                      <div className="text-[11px] text-[var(--lunaria-ink-muted)] truncate">
                        {room.online} en línea
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--lunaria-blush)] text-[var(--lunaria-accent)] text-[10px] font-bold">
                    {room.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Featured Characters */}
          <div className="blush-panel rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif font-bold text-base text-[var(--lunaria-ink)]">
                Personajes destacados ✦
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('wikis')}
                className="text-xs font-medium text-[var(--lunaria-accent)] hover:underline"
              >
                Ver todos &rarr;
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {characters.slice(0, 4).map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    onOpenWiki(ch.id);
                    onNavigate('wikis');
                  }}
                  className="group text-center space-y-1"
                >
                  <div className="aspect-square rounded-xl overflow-hidden border border-[var(--lunaria-border)] group-hover:border-[var(--lunaria-accent)]">
                    <img
                      src={ch.avatar}
                      alt={ch.shortName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--lunaria-ink)] truncate">
                    {ch.shortName}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Sunflowers Quote Card */}
          <div className="relative rounded-2xl overflow-hidden border border-[var(--lunaria-border)] shadow-sm">
            <img
              src="/src/assets/images/sunset_sunflowers_quote_1796756054077.jpg"
              alt="Atardecer y girasoles"
              className="w-full h-36 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--lunaria-dark)]/90 via-[var(--lunaria-dark)]/50 to-[var(--lunaria-dark)]/25 flex flex-col items-center justify-center p-4 text-center">
              <p className="font-serif italic text-sm text-[#FFF5F7] leading-relaxed drop-shadow">
                “Nunca me sentí merecedora de rosas, entonces me sembré girasoles. ♡”
              </p>
              <span className="text-xs text-[#F4C6D5] mt-1.5">🌻 ☾ ✦</span>
            </div>
          </div>
        </div>
      )}

      {/* Repost Modal */}
      {repostTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmRepost}
            className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-md p-5 space-y-4 pb-safe"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)] flex items-center gap-2">
                <Repeat2 className="w-4 h-4 text-[var(--lunaria-accent)]" />
                <span>Repostear en tu muro</span>
              </h3>
              <button
                type="button"
                onClick={() => setRepostTarget(null)}
                className="p-1.5 rounded-full hover:bg-[var(--lunaria-blush)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={repostQuote}
              onChange={(e) => setRepostQuote(e.target.value)}
              placeholder="Agrega un comentario o cita opcional..."
              className="w-full bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] rounded-2xl px-3.5 py-2 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
            />
            <div className="p-3 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs space-y-1">
              <div className="font-bold text-[var(--lunaria-ink)]">
                {repostTarget.author}
              </div>
              <div className="text-[var(--lunaria-ink-muted)] line-clamp-3">
                {repostTarget.content || 'Publicación multimedia'}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRepostTarget(null)}
                className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold"
              >
                Publicar Repost ✦
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
