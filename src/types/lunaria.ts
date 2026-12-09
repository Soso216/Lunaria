export type AppView = 'inicio' | 'chats' | 'perfil' | 'wikis' | 'comunidades';

export type UserGender = 'female' | 'male' | 'neutral';

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  handle: string;
  gender?: UserGender;
  mbti: string;
  avatar: string;
  cover: string;
  quote: string;
  meta: string;
  interests: string[];
  links: { id: number; title: string; url: string }[];
  friends?: string[];
  following?: string[];
  followers?: string[];
  favorites?: string[];
  incomingRequests?: string[];
  outgoingRequests?: string[];
  isOnline?: boolean;
  lastSeenAt?: string;
  createdAt?: string;
}

export interface AttachmentItem {
  id: string;
  kind: 'image' | 'gif' | 'video' | 'doc' | 'txt' | 'link';
  name: string;
  mimeType: string;
  size: number;
  url: string;
  textPreview?: string;
}

export interface PostComment {
  id: string;
  authorUsername: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAt: string;
}

export interface PostItem {
  id: string;
  authorUsername: string;
  author: string;
  avatar: string;
  community: string;
  time: string;
  createdAt: string;
  galleryBadge: string;
  content: string;
  attachments: AttachmentItem[];
  tags: string[];
  likesBy: string[];
  reactions: Record<string, string[]>;
  bookmarksBy: string[];
  repostsBy: string[];
  repostOf?: {
    id: string;
    author: string;
    avatar: string;
    content: string;
    community: string;
  };
  comments: PostComment[];
}

export interface WallNoteItem {
  id: string;
  targetUsername?: string;
  authorUsername: string;
  author: string;
  avatar: string;
  time: string;
  text: string;
  attachments: AttachmentItem[];
  likesBy: string[];
  repostsBy: string[];
  comments: PostComment[];
}

export interface PinnedChatMessage {
  id: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  time: string;
  pinnedByName: string;
}

export interface RoomThread {
  id: string;
  name: string;
  desc?: string;
  createdByName?: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  online: number;
  badge: number;
  avatar: string;
  desc: string;
  cover?: string;
  accentColor?: string;
  creatorUid?: string;
  creatorUsername?: string;
  adminUids?: string[];
  adminUsernames?: string[];
  pinnedMessage?: PinnedChatMessage | null;
  threads?: RoomThread[];
  isDirect?: boolean;
  participants?: string[];
}

export interface ChatMessage {
  id: string;
  authorUsername: string;
  author: string;
  avatar: string;
  offRol: boolean;
  time: string;
  text: string;
  attachments: AttachmentItem[];
  threadId?: string;
}

export interface CharacterRelation {
  name: string;
  role: string;
  avatar: string;
}

export interface CharacterWiki {
  id: string;
  ownerUid?: string;
  ownerUsername: string;
  name: string;
  shortName: string;
  quote: string;
  race: string;
  age: string;
  origin: string;
  role: string;
  avatar: string;
  bio: string;
  iconicQuote: string;
  likes: string[];
  linkUrl: string;
  attachments?: AttachmentItem[];
  relations: CharacterRelation[];
  notes: string;
  likesBy?: string[];
  reactions?: Record<string, string[]>;
  comments?: PostComment[];
}

export interface Community {
  id: string;
  creatorUid?: string;
  creatorUsername?: string;
  name: string;
  subtitle: string;
  members: string;
  avatar: string;
  bannerQuote: string;
  desc: string;
  pinnedRoomIds?: string[];
}

export interface Track {
  title: string;
  artist: string;
  cover: string;
}

export interface SnippetItem {
  id: string;
  ownerUsername: string;
  trigger: string;
  label: string;
  template: string;
  description: string;
  isDefault?: boolean;
}

export interface ThemePreferences {
  presetId: string;
  bgPrimary: string;
  bgSurface: string;
  bgBlush: string;
  bgDark: string;
  textPrimary: string;
  accentPrimary: string;
  accentSecondary: string;
}
