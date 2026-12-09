import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Compass,
  Home,
  Loader2,
  LogOut,
  MessageCircle,
  Palette,
  Search,
  Smartphone,
  Monitor,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  db,
  doc,
  getDoc,
  handleFirestoreError,
  OperationType,
  signOutFirebase,
  testFirestoreConnection,
} from './firebase';
import {
  AppView,
  AttachmentItem,
  CharacterRelation,
  CharacterWiki,
  ChatMessage,
  ChatRoom,
  Community,
  PostComment,
  PostItem,
  SnippetItem,
  ThemePreferences,
  Track,
  UserGender,
  UserProfile,
  WallNoteItem,
} from './types/lunaria';
import {
  acceptCloudFriendRequest,
  addCloudWallNote,
  CloudSyncSnapshot,
  commentCloudCharacter,
  commentCloudPost,
  commentCloudWallNote,
  createCloudCharacter,
  createCloudCommunity,
  createCloudGroupRoom,
  createCloudSnippet,
  deleteCloudCharacter,
  deleteCloudChatMessage,
  deleteCloudCommunity,
  deleteCloudFriendship,
  deleteCloudGroupRoom,
  deleteCloudPost,
  deleteCloudSnippet,
  deleteCloudWallNote,
  ensureCloudUserProfile,
  fetchCharacterComments,
  fetchMyCharacterReaction,
  fetchMyPostReaction,
  fetchMyWallNoteLiked,
  fetchPostComments,
  fetchWallNoteComments,
  followCloudUser,
  openOrCreateCloudDirectChat,
  pinCloudGroupMessage,
  publishCloudPost,
  repostCloudPost,
  repostCloudWallNote,
  saveCloudTheme,
  sendCloudChatMessage,
  sendCloudFriendRequest,
  setCloudUserOffline,
  subscribeLunariaCloud,
  subscribeRoomMessages,
  toggleCloudCharacterLike,
  toggleCloudFavorite,
  toggleCloudPostLike,
  toggleCloudWallNoteLike,
  updateCloudCharacter,
  updateCloudCommunity,
  updateCloudGroupRoom,
  updateCloudGroupRoomAdmins,
  updateCloudGroupRoomThreads,
  updateCloudUserProfile,
} from './services/lunariaCloud';
import { AuthGate } from './components/AuthGate';
import { FeedView } from './components/FeedView';
import { ChatsView } from './components/ChatsView';
import { ProfileView } from './components/ProfileView';
import { WikisView } from './components/WikisView';
import { CommunitiesView } from './components/CommunitiesView';
import { ColorCustomizerModal, THEME_PRESETS } from './components/ColorCustomizerModal';
import { UserSearchModal } from './components/UserSearchModal';
import { ShuiAssistantModal } from './components/ShuiAssistantModal';
import {
  getConnectedWord,
  getDefaultBioQuote,
  getWelcomeWord,
} from './utils/genderText';

const SHUI_MASCOT_URL = '/src/assets/images/shui_bunny_mascot_1796831460144.jpg';
const SHUI_HINT_KEY = 'lunaria_shui_hint_dismissed';

const LOCAL_TOKEN_KEY = 'lunaria_local_token';

const EMPTY_CLOUD_SNAPSHOT: CloudSyncSnapshot = {
  rawUsers: [],
  friendships: [],
  follows: [],
  myFavorites: [],
  myLinks: [],
  mySnippets: [],
  directChats: [],
  groupRooms: [],
  communities: [],
  wallNotesRaw: [],
  postsRaw: [],
  charactersRaw: [],
  characterCounts: {},
};

interface CatalogData {
  communities: Community[];
  tracks: Track[];
  defaultSnippets: SnippetItem[];
  starterCharacters: CharacterWiki[];
  starterRooms: ChatRoom[];
  starterPosts: PostItem[];
}

const EMPTY_CATALOG: CatalogData = {
  communities: [],
  tracks: [],
  defaultSnippets: [],
  starterCharacters: [],
  starterRooms: [],
  starterPosts: [],
};

class LunariaErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#271521] text-[#FFF5F7]">
          <div className="max-w-md w-full p-6 rounded-3xl bg-[#341C2C] border border-white/15 space-y-3 text-center">
            <h2 className="font-serif font-bold text-xl">Algo ocurrió en Lunaria</h2>
            <p className="text-xs text-[#F4D8E1]">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="px-4 py-2 rounded-full bg-[#B86B84] text-white text-xs font-semibold"
            >
              Reintentar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function applyThemeCssVariables(theme: ThemePreferences) {
  const root = document.documentElement;
  root.style.setProperty('--lunaria-bg', theme.bgPrimary);
  root.style.setProperty('--lunaria-surface', theme.bgSurface);
  root.style.setProperty('--lunaria-blush', theme.bgBlush);
  root.style.setProperty('--lunaria-dark', theme.bgDark);
  root.style.setProperty('--lunaria-ink', theme.textPrimary);
  root.style.setProperty('--lunaria-accent', theme.accentPrimary);
  root.style.setProperty('--lunaria-accent-2', theme.accentSecondary);
}

function makeCountArray(count: number, includesSelf: boolean, selfUsername: string, prefix: string): string[] {
  const safeCount = Math.max(0, count);
  if (includesSelf) {
    const rest = Math.max(0, safeCount - 1);
    return [selfUsername, ...Array.from({ length: rest }, (_, i) => `__${prefix}_${i}`)];
  }
  return Array.from({ length: safeCount }, (_, i) => `__${prefix}_${i}`);
}

function LunariaApp() {
  const [authMode, setAuthMode] = useState<'cloud' | 'local' | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [catalog, setCatalog] = useState<CatalogData>(EMPTY_CATALOG);
  const [localUser, setLocalUser] = useState<UserProfile | null>(null);
  const [localUsersDirectory, setLocalUsersDirectory] = useState<UserProfile[]>([]);
  const [theme, setTheme] = useState<ThemePreferences>(THEME_PRESETS[0].theme);
  const [localPosts, setLocalPosts] = useState<PostItem[]>([]);
  const [localWallNotes, setLocalWallNotes] = useState<WallNoteItem[]>([]);
  const [localChatRooms, setLocalChatRooms] = useState<ChatRoom[]>([]);
  const [localChatMessages, setLocalChatMessages] = useState<Record<string, ChatMessage[]>>({});
  const [localCharacters, setLocalCharacters] = useState<CharacterWiki[]>([]);
  const [localCommunities, setLocalCommunities] = useState<Community[]>([]);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [localSnippets, setLocalSnippets] = useState<SnippetItem[]>([]);

  // Cloud Firestore real-time state
  const [cloudSnap, setCloudSnap] = useState<CloudSyncSnapshot>(EMPTY_CLOUD_SNAPSHOT);
  const [cloudMessages, setCloudMessages] = useState<Record<string, ChatMessage[]>>({});
  const [cloudPostComments, setCloudPostComments] = useState<Record<string, PostComment[]>>({});
  const [cloudWallComments, setCloudWallComments] = useState<Record<string, PostComment[]>>({});
  const [cloudCharComments, setCloudCharComments] = useState<Record<string, PostComment[]>>({});
  const [cloudLikedPosts, setCloudLikedPosts] = useState<Record<string, string>>({});
  const [cloudLikedWallNotes, setCloudLikedWallNotes] = useState<Record<string, boolean>>({});
  const [cloudLikedChars, setCloudLikedChars] = useState<Record<string, string>>({});
  const [cloudBookmarks, setCloudBookmarks] = useState<Record<string, boolean>>({});
  const [cloudRepostedIds, setCloudRepostedIds] = useState<Record<string, boolean>>({});

  const checkedPostLikesRef = useRef<Set<string>>(new Set());
  const checkedNoteLikesRef = useRef<Set<string>>(new Set());
  const checkedCharLikesRef = useRef<Set<string>>(new Set());
  const fetchedPostCommentsRef = useRef<Record<string, number>>({});
  const fetchedNoteCommentsRef = useRef<Record<string, number>>({});
  const fetchedCharCommentsRef = useRef<Record<string, number>>({});

  const [activeView, setActiveView] = useState<AppView>('inicio');
  const [viewingProfileUsername, setViewingProfileUsername] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState('hogwarts');
  const [activeThreadId, setActiveThreadId] = useState('');
  const [activeSpeakerId, setActiveSpeakerId] = useState('self');
  const [selectedWikiId, setSelectedWikiId] = useState('char-lewis');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [activeCommunityFilter, setActiveCommunityFilter] = useState<string | null>(null);

  const [isMobileSim, setIsMobileSim] = useState(false);
  const [isColorOpen, setIsColorOpen] = useState(false);
  const [isUserSearchOpen, setIsUserSearchOpen] = useState(false);
  const [isShuiOpen, setIsShuiOpen] = useState(false);
  const [shuiHintDismissed, setShuiHintDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SHUI_HINT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [cloudGenderDismissed, setCloudGenderDismissed] = useState(false);
  const [savingGenderChoice, setSavingGenderChoice] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  function openShuiGuide() {
    setIsShuiOpen(true);
    if (!shuiHintDismissed) {
      setShuiHintDismissed(true);
      try {
        window.localStorage.setItem(SHUI_HINT_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }
  }

  function dismissShuiHint() {
    setShuiHintDismissed(true);
    try {
      window.localStorage.setItem(SHUI_HINT_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }

  function showToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  useEffect(() => {
    applyThemeCssVariables(theme);
  }, [theme]);

  // Load shared catalog (communities, music tracks, starter posts/characters/rooms/snippets)
  useEffect(() => {
    fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setCatalog({
            communities: data.communities || [],
            tracks: data.tracks || [],
            defaultSnippets: data.defaultSnippets || [],
            starterCharacters: data.starterCharacters || [],
            starterRooms: data.starterRooms || [],
            starterPosts: data.starterPosts || [],
          });
        }
      })
      .catch(() => {});
  }, []);

  async function fetchFullState(authToken: string, isBackgroundSync = false) {
    try {
      const res = await fetch('/api/state', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 && !isBackgroundSync) {
        window.localStorage.removeItem(LOCAL_TOKEN_KEY);
        setToken(null);
        setLocalUser(null);
        setAuthMode(null);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setLocalUser(data.user);
      if (Array.isArray(data.usersDirectory)) {
        setLocalUsersDirectory(data.usersDirectory);
      }
      if (!isBackgroundSync && data.theme) {
        setTheme(data.theme);
      }
      setLocalPosts(data.posts || []);
      setLocalWallNotes(data.wallNotes || []);
      setLocalChatRooms(data.chatRooms || []);
      setLocalChatMessages(data.chatMessages || {});
      setLocalCharacters(data.characters || []);
      setLocalCommunities(data.communities || []);
      setLocalTracks(data.tracks || []);
      setLocalSnippets(data.snippets || []);
    } catch {
      // Ignore transient polling errors
    }
  }

  async function activateCloudSession(userCred: FirebaseUser) {
    setFbUser(userCred);
    setAuthMode('cloud');
    try {
      await ensureCloudUserProfile(userCred);
      const idToken = await userCred.getIdToken();
      setToken(idToken);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error sincronizando perfil en la nube.');
    }
  }

  // Bootstrap authentication: Firebase Google Cloud first, else saved local token
  useEffect(() => {
    testFirestoreConnection();
    let mounted = true;
    const unsub = onAuthStateChanged(auth, async (nextFbUser) => {
      if (!mounted) return;
      if (nextFbUser && nextFbUser.emailVerified) {
        await activateCloudSession(nextFbUser);
        if (mounted) setAuthReady(true);
        return;
      }

      setFbUser(null);
      const savedLocalToken = window.localStorage.getItem(LOCAL_TOKEN_KEY);
      if (savedLocalToken) {
        try {
          const meRes = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${savedLocalToken}` },
          });
          if (meRes.ok && mounted) {
            const meData = await meRes.json();
            setToken(savedLocalToken);
            setLocalUser(meData.user);
            if (meData.theme) setTheme(meData.theme);
            setAuthMode('local');
            await fetchFullState(savedLocalToken);
            if (mounted) setAuthReady(true);
            return;
          }
          window.localStorage.removeItem(LOCAL_TOKEN_KEY);
        } catch {
          // Ignore network glitches
        }
      }

      if (mounted) {
        setAuthMode(null);
        setToken(null);
        setLocalUser(null);
        setAuthReady(true);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Load cloud theme + subscribe to Firestore world when in Cloud Mode
  useEffect(() => {
    if (authMode !== 'cloud' || !fbUser) return;
    const uid = fbUser.uid;

    let unsubCloud: (() => void) | undefined;
    checkedPostLikesRef.current.clear();
    checkedNoteLikesRef.current.clear();
    checkedCharLikesRef.current.clear();
    fetchedPostCommentsRef.current = {};
    fetchedNoteCommentsRef.current = {};
    fetchedCharCommentsRef.current = {};

    async function loadCloudTheme() {
      const path = `users/${uid}/preferences/theme`;
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'theme'));
        if (snap.exists()) {
          const data = snap.data() as Partial<ThemePreferences>;
          if (data.bgPrimary && data.accentPrimary) {
            setTheme((prev) => ({ ...prev, ...data }));
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    }

    loadCloudTheme();
    unsubCloud = subscribeLunariaCloud(uid, (updater) => {
      setCloudSnap((prev) => updater(prev));
    });

    // Keep Firebase ID token fresh for attachment uploads
    const tokenRefreshTimer = window.setInterval(async () => {
      try {
        if (auth.currentUser) {
          const fresh = await auth.currentUser.getIdToken();
          setToken(fresh);
        }
      } catch {
        // Ignore refresh glitches
      }
    }, 40 * 60 * 1000);

    const handleBeforeUnload = () => {
      void setCloudUserOffline(uid);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      if (unsubCloud) unsubCloud();
      window.clearInterval(tokenRefreshTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [authMode, fbUser?.uid]);

  // Local mode background polling
  useEffect(() => {
    if (authMode !== 'local' || !token) return;
    const interval = window.setInterval(() => {
      fetchFullState(token, true);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [authMode, token]);

  // Subscribe to active chat room messages in Cloud Mode
  useEffect(() => {
    if (authMode !== 'cloud' || !fbUser || !activeRoomId) return;
    const isDirect =
      activeRoomId.startsWith('dm_') ||
      cloudSnap.directChats.some((c) => c.id === activeRoomId);
    const roomReady = isDirect
      ? cloudSnap.directChats.some((c) => c.id === activeRoomId)
      : cloudSnap.groupRooms.some((r) => r.id === activeRoomId);
    if (!roomReady) return;

    const unsub = subscribeRoomMessages(activeRoomId, isDirect, (msgs) => {
      setCloudMessages((prev) => ({ ...prev, [activeRoomId]: msgs }));
    });
    return () => unsub();
  }, [authMode, fbUser?.uid, activeRoomId, cloudSnap.directChats, cloudSnap.groupRooms]);

  // Lazily load personal likes & comment threads for Cloud posts
  useEffect(() => {
    if (authMode !== 'cloud' || !fbUser) return;
    const uid = fbUser.uid;
    cloudSnap.postsRaw.slice(0, 30).forEach((p) => {
      if (!checkedPostLikesRef.current.has(p.id)) {
        checkedPostLikesRef.current.add(p.id);
        fetchMyPostReaction(p.id, uid)
          .then((emoji) => {
            if (emoji) {
              setCloudLikedPosts((prev) => ({ ...prev, [p.id]: emoji }));
            }
          })
          .catch(() => {});
      }
      if (p.commentsCount > 0 && fetchedPostCommentsRef.current[p.id] !== p.commentsCount) {
        fetchedPostCommentsRef.current[p.id] = p.commentsCount;
        fetchPostComments(p.id)
          .then((comments) => {
            setCloudPostComments((prev) => ({ ...prev, [p.id]: comments }));
          })
          .catch(() => {});
      }
    });
  }, [authMode, fbUser?.uid, cloudSnap.postsRaw]);

  // Lazily load personal likes & comment threads for Cloud wall notes
  useEffect(() => {
    if (authMode !== 'cloud' || !fbUser) return;
    const uid = fbUser.uid;
    cloudSnap.wallNotesRaw.slice(0, 40).forEach((n) => {
      if (!checkedNoteLikesRef.current.has(n.id)) {
        checkedNoteLikesRef.current.add(n.id);
        fetchMyWallNoteLiked(n.id, uid)
          .then((liked) => {
            if (liked) {
              setCloudLikedWallNotes((prev) => ({ ...prev, [n.id]: true }));
            }
          })
          .catch(() => {});
      }
      if (n.commentsCount > 0 && fetchedNoteCommentsRef.current[n.id] !== n.commentsCount) {
        fetchedNoteCommentsRef.current[n.id] = n.commentsCount;
        fetchWallNoteComments(n.id)
          .then((comments) => {
            setCloudWallComments((prev) => ({ ...prev, [n.id]: comments }));
          })
          .catch(() => {});
      }
    });
  }, [authMode, fbUser?.uid, cloudSnap.wallNotesRaw]);

  // Lazily load personal reactions & comment threads for Cloud character wikis
  useEffect(() => {
    if (authMode !== 'cloud' || !fbUser) return;
    const uid = fbUser.uid;
    cloudSnap.charactersRaw.slice(0, 50).forEach((c) => {
      if (!checkedCharLikesRef.current.has(c.id)) {
        checkedCharLikesRef.current.add(c.id);
        fetchMyCharacterReaction(c.id, uid)
          .then((emoji) => {
            if (emoji) {
              setCloudLikedChars((prev) => ({ ...prev, [c.id]: emoji }));
            }
          })
          .catch(() => {});
      }
      const cmtCount = cloudSnap.characterCounts[c.id]?.commentsCount || 0;
      if (cmtCount > 0 && fetchedCharCommentsRef.current[c.id] !== cmtCount) {
        fetchedCharCommentsRef.current[c.id] = cmtCount;
        fetchCharacterComments(c.id)
          .then((comments) => {
            setCloudCharComments((prev) => ({ ...prev, [c.id]: comments }));
          })
          .catch(() => {});
      }
    });
  }, [authMode, fbUser?.uid, cloudSnap.charactersRaw, cloudSnap.characterCounts]);

  // --- DERIVED CLOUD VIEW MODELS ---
  const cloudDerived = useMemo(() => {
    if (authMode !== 'cloud' || !fbUser) return null;

    const myUid = fbUser.uid;
    const uidToRaw = new Map(cloudSnap.rawUsers.map((u) => [u.uid, u]));

    // Ensure unique usernames across directory
    const usedUsernames = new Set<string>();
    const uidToUsername = new Map<string, string>();
    const usernameToUid = new Map<string, string>();

    for (const raw of cloudSnap.rawUsers) {
      let uname = raw.username.trim().toLowerCase() || raw.uid.slice(0, 12);
      if (usedUsernames.has(uname)) {
        uname = `${uname}_${raw.uid.slice(0, 5).toLowerCase()}`;
      }
      usedUsernames.add(uname);
      uidToUsername.set(raw.uid, uname);
      usernameToUid.set(uname, raw.uid);
    }

    const friendsByUid = new Map<string, string[]>();
    const myIncoming: string[] = [];
    const myOutgoing: string[] = [];

    for (const f of cloudSnap.friendships) {
      if (f.status === 'accepted') {
        const [a, b] = f.participants;
        const unameA = uidToUsername.get(a);
        const unameB = uidToUsername.get(b);
        if (unameA && unameB) {
          friendsByUid.set(a, [...(friendsByUid.get(a) || []), unameB]);
          friendsByUid.set(b, [...(friendsByUid.get(b) || []), unameA]);
        }
      } else if (f.status === 'pending') {
        if (f.recipientUid === myUid) {
          const reqUname = uidToUsername.get(f.requesterUid);
          if (reqUname) myIncoming.push(reqUname);
        } else if (f.requesterUid === myUid) {
          const recUname = uidToUsername.get(f.recipientUid);
          if (recUname) myOutgoing.push(recUname);
        }
      }
    }

    const followingByUid = new Map<string, string[]>();
    const followersByUid = new Map<string, string[]>();
    for (const fl of cloudSnap.follows) {
      const fUname = uidToUsername.get(fl.followerUid);
      const tUname = uidToUsername.get(fl.targetUid);
      if (fUname && tUname) {
        followingByUid.set(fl.followerUid, [...(followingByUid.get(fl.followerUid) || []), tUname]);
        followersByUid.set(fl.targetUid, [...(followersByUid.get(fl.targetUid) || []), fUname]);
      }
    }

    const myFavorites = cloudSnap.myFavorites
      .map((targetUid) => uidToUsername.get(targetUid))
      .filter((x): x is string => Boolean(x));

    const directory: UserProfile[] = cloudSnap.rawUsers
      .map((raw) => {
        const uname = uidToUsername.get(raw.uid) || raw.username;
        const isSelf = raw.uid === myUid;
        return {
          id: raw.uid,
          username: uname,
          displayName: raw.displayName,
          handle: `@${uname}`,
          gender: raw.gender,
          mbti: raw.mbti,
          avatar: raw.avatar,
          cover: raw.cover,
          quote: raw.quote,
          meta: raw.meta,
          interests: raw.interests,
          links: isSelf ? cloudSnap.myLinks : [],
          friends: friendsByUid.get(raw.uid) || [],
          following: followingByUid.get(raw.uid) || [],
          followers: followersByUid.get(raw.uid) || [],
          favorites: isSelf ? myFavorites : [],
          incomingRequests: isSelf ? myIncoming : [],
          outgoingRequests: isSelf ? myOutgoing : [],
          isOnline: raw.isOnline,
          lastSeenAt: new Date(raw.lastSeenMs).toISOString(),
        };
      })
      .sort((a, b) => {
        if (a.id === myUid) return -1;
        if (b.id === myUid) return 1;
        if (Boolean(a.isOnline) !== Boolean(b.isOnline)) return a.isOnline ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });

    const cloudSelfRaw = uidToRaw.get(myUid);
    const needsGenderOnboarding = Boolean(
      cloudSelfRaw && !cloudSelfRaw.gender && !cloudGenderDismissed,
    );

    const fallbackPrefix = (fbUser.email || 'luna').split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g, '') || 'luna';
    const currentCloudUser: UserProfile =
      directory.find((u) => u.id === myUid) || {
        id: myUid,
        username: fallbackPrefix,
        displayName: fbUser.displayName || fallbackPrefix,
        handle: `@${fallbackPrefix}`,
        gender: cloudSelfRaw?.gender,
        mbti: 'INFP-T ♡',
        avatar: fbUser.photoURL || '/assets/lunaria-portraits/asset_5.jpg',
        cover: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
        quote: getDefaultBioQuote(cloudSelfRaw?.gender),
        meta: 'Miembro de Lunaria ☾',
        interests: ['Roleplay', 'Fantasía', 'Literatura', 'Tramas'],
        links: cloudSnap.myLinks,
        friends: [],
        following: [],
        followers: [],
        favorites: myFavorites,
        incomingRequests: myIncoming,
        outgoingRequests: myOutgoing,
        isOnline: true,
      };

    const directRooms: ChatRoom[] = cloudSnap.directChats.map((dc) => {
      const partnerUid = dc.participants.find((p) => p !== myUid) || myUid;
      const partner = uidToRaw.get(partnerUid);
      const partnerUname = uidToUsername.get(partnerUid) || partner?.username || 'usuario';
      return {
        id: dc.id,
        name: partner?.displayName || 'Chat privado',
        online: partner?.isOnline ? 1 : 0,
        badge: 0,
        avatar: partner?.avatar || '/assets/lunaria-portraits/asset_5.jpg',
        desc:
          dc.lastMessageText ||
          (partner?.isOnline
            ? 'En línea • Chat privado 1v1'
            : 'Desconectado • Chat privado 1v1'),
        isDirect: true,
        participants: [currentCloudUser.username, partnerUname],
        partnerUsername: partnerUname,
      };
    });

    const rawGroupRooms =
      cloudSnap.groupRooms.length > 0 ? cloudSnap.groupRooms : catalog.starterRooms;
    const groupRooms: ChatRoom[] = rawGroupRooms.map((r) => ({
      ...r,
      creatorUsername: r.creatorUid
        ? uidToUsername.get(r.creatorUid) || r.creatorUsername
        : r.creatorUsername,
      adminUsernames: Array.isArray(r.adminUids)
        ? r.adminUids.map((uid) => uidToUsername.get(uid)).filter((x): x is string => Boolean(x))
        : r.adminUsernames || [],
    }));
    const rooms: ChatRoom[] = [...directRooms, ...groupRooms];

    const cloudPostIdSet = new Set(cloudSnap.postsRaw.map((p) => p.id));
    const mappedCloudPosts: PostItem[] = cloudSnap.postsRaw.map((p) => {
      const authorUname = uidToUsername.get(p.authorUid) || p.authorUsername;
      const likedEmoji = cloudLikedPosts[p.id];
      const likesBy = makeCountArray(
        p.likesCount,
        Boolean(likedEmoji),
        currentCloudUser.username,
        'like',
      );
      const repostsBy = makeCountArray(
        p.repostsCount,
        Boolean(cloudRepostedIds[p.id]),
        currentCloudUser.username,
        'repost',
      );
      return {
        id: p.id,
        authorUsername: authorUname,
        author: p.authorName,
        avatar: p.authorAvatar,
        community: p.community,
        time: p.time,
        createdAt: p.createdAtIso,
        galleryBadge: '',
        content: p.content,
        attachments: p.attachments,
        tags: p.tags,
        likesBy,
        reactions: likedEmoji ? { [likedEmoji]: [currentCloudUser.username] } : {},
        bookmarksBy: cloudBookmarks[p.id] ? [currentCloudUser.username] : [],
        repostsBy,
        repostOf: p.repostOf,
        comments: cloudPostComments[p.id] || [],
      };
    });

    const starterPostIds = new Set(catalog.starterPosts.map((s) => s.id));
    const mergedPosts: PostItem[] = [
      ...mappedCloudPosts,
      ...catalog.starterPosts.filter((s) => !cloudPostIdSet.has(s.id)),
    ];

    const mappedWallNotes: WallNoteItem[] = cloudSnap.wallNotesRaw.map((n) => ({
      id: n.id,
      targetUsername: uidToUsername.get(n.targetUid) || '',
      authorUsername: uidToUsername.get(n.authorUid) || '',
      author: n.authorName,
      avatar: n.authorAvatar,
      time: n.time,
      text: n.text,
      attachments: n.attachments,
      likesBy: makeCountArray(
        n.likesCount,
        Boolean(cloudLikedWallNotes[n.id]),
        currentCloudUser.username,
        'wlike',
      ),
      repostsBy: makeCountArray(n.repostsCount, false, currentCloudUser.username, 'wrepost'),
      comments: cloudWallComments[n.id] || [],
    }));

    const cloudCharIds = new Set(cloudSnap.charactersRaw.map((c) => c.id));
    const mergedChars: CharacterWiki[] = [
      ...cloudSnap.charactersRaw.map((c) => {
        const counts = cloudSnap.characterCounts[c.id] || { likesCount: 0, commentsCount: 0 };
        const likedEmoji = cloudLikedChars[c.id];
        return {
          ...c,
          ownerUsername: uidToUsername.get(c.ownerUsername) || c.ownerUsername,
          likesBy: makeCountArray(
            counts.likesCount,
            Boolean(likedEmoji),
            currentCloudUser.username,
            'clike',
          ),
          reactions: likedEmoji ? { [likedEmoji]: [currentCloudUser.username] } : {},
          comments: cloudCharComments[c.id] || [],
        };
      }),
      ...catalog.starterCharacters.filter((c) => !cloudCharIds.has(c.id)),
    ];

    const mergedSnippets: SnippetItem[] = [...catalog.defaultSnippets, ...cloudSnap.mySnippets];
    const rawCommunities =
      cloudSnap.communities.length > 0 ? cloudSnap.communities : catalog.communities;
    const mappedCommunities: Community[] = rawCommunities.map((c) => ({
      ...c,
      creatorUsername: c.creatorUid
        ? uidToUsername.get(c.creatorUid) || c.creatorUsername
        : c.creatorUsername,
    }));

    return {
      user: currentCloudUser,
      needsGenderOnboarding,
      usersDirectory: directory,
      uidToUsername,
      usernameToUid,
      rooms,
      posts: mergedPosts,
      starterPostIds,
      wallNotes: mappedWallNotes,
      characters: mergedChars,
      snippets: mergedSnippets,
      communities: mappedCommunities,
      tracks: catalog.tracks,
    };
  }, [
    authMode,
    fbUser,
    cloudSnap,
    catalog,
    cloudGenderDismissed,
    cloudLikedPosts,
    cloudLikedWallNotes,
    cloudLikedChars,
    cloudBookmarks,
    cloudRepostedIds,
    cloudPostComments,
    cloudWallComments,
    cloudCharComments,
  ]);

  // Select active values based on mode
  const user = authMode === 'cloud' ? cloudDerived?.user || null : localUser;
  const usersDirectory = authMode === 'cloud' ? cloudDerived?.usersDirectory || [] : localUsersDirectory;
  const posts = authMode === 'cloud' ? cloudDerived?.posts || [] : localPosts;
  const wallNotes = authMode === 'cloud' ? cloudDerived?.wallNotes || [] : localWallNotes;
  const chatRooms = authMode === 'cloud' ? cloudDerived?.rooms || [] : localChatRooms;
  const chatMessages = authMode === 'cloud' ? cloudMessages : localChatMessages;
  const characters = authMode === 'cloud' ? cloudDerived?.characters || [] : localCharacters;
  const communities = authMode === 'cloud' ? cloudDerived?.communities || [] : localCommunities;
  const tracks = authMode === 'cloud' ? cloudDerived?.tracks || [] : localTracks;
  const snippets = authMode === 'cloud' ? cloudDerived?.snippets || [] : localSnippets;

  async function handleLocalAuthenticated(payload: {
    token: string;
    user: UserProfile;
    theme: ThemePreferences;
  }) {
    window.localStorage.setItem(LOCAL_TOKEN_KEY, payload.token);
    setAuthMode('local');
    setToken(payload.token);
    setLocalUser(payload.user);
    setTheme(payload.theme);
    setViewingProfileUsername(null);
    setCloudGenderDismissed(false);
    await fetchFullState(payload.token);
    showToast(`${getWelcomeWord(payload.user.gender)}, ${payload.user.displayName} ♡`);
  }

  async function handleGoogleCloudAuthenticated(userCred: FirebaseUser) {
    setCloudGenderDismissed(false);
    await activateCloudSession(userCred);
    try {
      const snap = await getDoc(doc(db, 'users', userCred.uid));
      const g = snap.exists() ? (snap.data().gender as UserGender | undefined) : undefined;
      if (g) {
        showToast(`${getConnectedWord(g)} en la nube como ${userCred.displayName || userCred.email} ✦`);
      } else {
        showToast(`Sesión iniciada en la nube como ${userCred.displayName || userCred.email} ✦`);
      }
    } catch {
      showToast(`Sesión iniciada en la nube como ${userCred.displayName || userCred.email} ✦`);
    }
  }

  async function handleSelectCloudGender(chosen: UserGender) {
    if (!fbUser || !user) return;
    setSavingGenderChoice(true);
    try {
      const isStockQuote =
        user.quote.includes('Lista para escribir nuevas historias') ||
        user.quote.includes('Listo para escribir nuevas historias') ||
        user.quote.includes('List@ para escribir nuevas historias');
      await updateCloudUserProfile(
        fbUser.uid,
        {
          gender: chosen,
          ...(isStockQuote ? { quote: getDefaultBioQuote(chosen) } : {}),
        },
        user.links,
      );
      setCloudGenderDismissed(true);
      showToast(`¡${getWelcomeWord(chosen)}, ${user.displayName}! ♡`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar tu preferencia.');
    } finally {
      setSavingGenderChoice(false);
    }
  }

  async function handleLogout() {
    if (authMode === 'cloud' && fbUser) {
      await setCloudUserOffline(fbUser.uid);
    }
    window.localStorage.removeItem(LOCAL_TOKEN_KEY);
    setAuthMode(null);
    setToken(null);
    setLocalUser(null);
    setLocalUsersDirectory([]);
    setCloudSnap(EMPTY_CLOUD_SNAPSHOT);
    setCloudMessages({});
    setCloudPostComments({});
    setCloudWallComments({});
    setCloudCharComments({});
    setCloudLikedPosts({});
    setCloudLikedWallNotes({});
    setCloudLikedChars({});
    setCloudBookmarks({});
    setCloudRepostedIds({});
    setViewingProfileUsername(null);
    setCloudGenderDismissed(false);
    if (auth.currentUser) {
      await signOutFirebase();
    }
    showToast('Sesión cerrada.');
  }

  async function apiRequest(url: string, options: RequestInit = {}) {
    if (!token) throw new Error('Sesión no iniciada');
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Error en la operación');
    }
    return data;
  }

  async function getActiveUploadToken(forceRefresh = false): Promise<string> {
    if (authMode === 'cloud' && auth.currentUser) {
      try {
        const fresh = await auth.currentUser.getIdToken(forceRefresh);
        setToken(fresh);
        return fresh;
      } catch {
        return token || '';
      }
    }
    return token || '';
  }

  function resolveCloudUid(targetUsername: string): string | null {
    return cloudDerived?.usernameToUid.get(targetUsername) || null;
  }

  // --- HANDLERS (CLOUD FIRESTORE OR LOCAL SERVER) ---
  async function handleSaveTheme(nextTheme: ThemePreferences) {
    try {
      if (authMode === 'cloud' && fbUser) {
        setTheme(nextTheme);
        await saveCloudTheme(fbUser.uid, nextTheme);
        showToast('Colores guardados en tu nube ✦');
        return;
      }
      const data = await apiRequest('/api/theme', {
        method: 'PUT',
        body: JSON.stringify(nextTheme),
      });
      setTheme(data.theme);
      showToast('Colores personalizados guardados ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudieron guardar los colores.');
    }
  }

  async function handleCreateSnippet(payload: {
    trigger: string;
    label: string;
    template: string;
    description: string;
  }) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const trigger = await createCloudSnippet(fbUser.uid, payload);
        showToast(`Plantilla ${trigger} guardada </>`);
        return;
      }
      const data = await apiRequest('/api/snippets', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalSnippets((prev) => [...prev, data.snippet]);
      showToast(`Plantilla ${data.snippet.trigger} guardada </>`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar plantilla.');
    }
  }

  async function handleDeleteSnippet(id: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        await deleteCloudSnippet(fbUser.uid, id);
        showToast('Plantilla eliminada.');
        return;
      }
      await apiRequest(`/api/snippets/${id}`, { method: 'DELETE' });
      setLocalSnippets((prev) => prev.filter((s) => s.id !== id));
      showToast('Plantilla eliminada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar.');
    }
  }

  async function handlePublishPost(payload: {
    content: string;
    voiceCharId: string;
    community: string;
    tags: string[];
    attachments: AttachmentItem[];
  }) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const speakerChar =
          payload.voiceCharId !== 'self'
            ? characters.find((c) => c.id === payload.voiceCharId)
            : null;
        await publishCloudPost(
          {
            uid: fbUser.uid,
            username: user.username,
            name: speakerChar ? speakerChar.name : user.displayName,
            avatar: speakerChar ? speakerChar.avatar : user.avatar,
          },
          {
            content: payload.content,
            community: payload.community,
            tags: payload.tags,
            attachments: payload.attachments,
          },
        );
        showToast('Publicación compartida en el muro ✦');
        return;
      }
      const data = await apiRequest('/api/posts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalPosts((prev) => [data.post, ...prev]);
      showToast('Publicación compartida en el muro ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al publicar.');
    }
  }

  async function handleReactPost(postId: string, emoji: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        if (cloudDerived?.starterPostIds.has(postId)) {
          showToast('Las historias de bienvenida son de ejemplo; publica o interactúa en posts reales ✦');
          return;
        }
        const currentlyLiked = Boolean(cloudLikedPosts[postId]);
        const nextLiked = await toggleCloudPostLike(postId, fbUser.uid, emoji, currentlyLiked);
        setCloudLikedPosts((prev) => {
          const next = { ...prev };
          if (nextLiked) next[postId] = emoji;
          else delete next[postId];
          return next;
        });
        return;
      }
      const data = await apiRequest(`/api/posts/${postId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      setLocalPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al reaccionar.');
    }
  }

  async function handleBookmarkPost(postId: string) {
    if (authMode === 'cloud') {
      setCloudBookmarks((prev) => ({ ...prev, [postId]: !prev[postId] }));
      return;
    }
    try {
      const data = await apiRequest(`/api/posts/${postId}/bookmark`, { method: 'POST' });
      setLocalPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar.');
    }
  }

  async function handleCommentPost(postId: string, text: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        if (cloudDerived?.starterPostIds.has(postId)) {
          showToast('Publica un post o comenta en las publicaciones de miembros reales ✦');
          return;
        }
        const newComment = await commentCloudPost(
          postId,
          { uid: fbUser.uid, name: user.displayName, avatar: user.avatar },
          text,
        );
        setCloudPostComments((prev) => ({
          ...prev,
          [postId]: [...(prev[postId] || []), newComment],
        }));
        showToast('Comentario agregado ♡');
        return;
      }
      const data = await apiRequest(`/api/posts/${postId}/comment`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setLocalPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
      showToast('Comentario agregado ♡');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al comentar.');
    }
  }

  async function handleRepostPost(postId: string, quote: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const target = posts.find((p) => p.id === postId);
        if (!target) return;
        const isCloudDoc = !cloudDerived?.starterPostIds.has(postId);
        await repostCloudPost(
          { uid: fbUser.uid, username: user.username, name: user.displayName, avatar: user.avatar },
          {
            id: target.id,
            isCloudDoc,
            author: target.author,
            avatar: target.avatar,
            content: target.content,
            community: target.community,
          },
          quote,
        );
        setCloudRepostedIds((prev) => ({ ...prev, [postId]: true }));
        showToast('Publicación reposteada en el muro ✦');
        return;
      }
      const data = await apiRequest(`/api/posts/${postId}/repost`, {
        method: 'POST',
        body: JSON.stringify({ quote }),
      });
      setLocalPosts((prev) => [
        data.post,
        ...prev.map((p) => (p.id === postId ? data.originalPost : p)),
      ]);
      showToast('Publicación reposteada en el muro ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al repostear.');
    }
  }

  async function handleDeletePost(postId: string) {
    try {
      if (authMode === 'cloud') {
        if (cloudDerived?.starterPostIds.has(postId)) {
          showToast('Las publicaciones de ejemplo no se pueden borrar.');
          return;
        }
        await deleteCloudPost(postId);
        showToast('Publicación eliminada del muro.');
        return;
      }
      await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
      setLocalPosts((prev) => prev.filter((p) => p.id !== postId));
      showToast('Publicación eliminada del muro.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la publicación.');
    }
  }

  function handleShareText(label: string, text: string) {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(label)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(`${text.slice(0, 140)} — ${shareUrl}`).catch(() => {});
    }
    showToast('Enlace e historia copiados para compartir ♡');
  }

  async function handleAddWallNote(payload: {
    text: string;
    attachments: AttachmentItem[];
    targetUsername: string;
  }) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const targetUid = resolveCloudUid(payload.targetUsername) || fbUser.uid;
        await addCloudWallNote(
          { uid: fbUser.uid, name: user.displayName, avatar: user.avatar },
          targetUid,
          payload.text,
          payload.attachments,
        );
        showToast(
          targetUid === fbUser.uid
            ? 'Nota publicada en tu muro ♡'
            : 'Publicación agregada al muro de rol ♡',
        );
        return;
      }
      const data = await apiRequest('/api/wall-notes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalWallNotes((prev) => [data.note, ...prev]);
      showToast(
        payload.targetUsername === user?.username
          ? 'Nota publicada en tu muro ♡'
          : 'Publicación agregada al muro de rol ♡',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al publicar nota.');
    }
  }

  async function handleLikeWallNote(id: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const currentlyLiked = Boolean(cloudLikedWallNotes[id]);
        const nextLiked = await toggleCloudWallNoteLike(id, fbUser.uid, currentlyLiked);
        setCloudLikedWallNotes((prev) => ({ ...prev, [id]: nextLiked }));
        return;
      }
      const data = await apiRequest(`/api/wall-notes/${id}/like`, { method: 'POST' });
      setLocalWallNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al dar me gusta.');
    }
  }

  async function handleCommentWallNote(id: string, text: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const newComment = await commentCloudWallNote(
          id,
          { uid: fbUser.uid, name: user.displayName, avatar: user.avatar },
          text,
        );
        setCloudWallComments((prev) => ({
          ...prev,
          [id]: [...(prev[id] || []), newComment],
        }));
        return;
      }
      const data = await apiRequest(`/api/wall-notes/${id}/comment`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setLocalWallNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al comentar.');
    }
  }

  async function handleRepostWallNote(id: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const note = wallNotes.find((n) => n.id === id);
        if (!note) return;
        await repostCloudWallNote(
          { uid: fbUser.uid, username: user.username, name: user.displayName, avatar: user.avatar },
          { id: note.id, author: note.author, avatar: note.avatar, text: note.text },
        );
        showToast('Nota reposteada al muro principal ✦');
        return;
      }
      const data = await apiRequest(`/api/wall-notes/${id}/repost`, { method: 'POST' });
      setLocalWallNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
      setLocalPosts((prev) => [data.post, ...prev]);
      showToast('Nota reposteada al muro principal ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al repostear.');
    }
  }

  async function handleDeleteWallNote(id: string) {
    try {
      if (authMode === 'cloud') {
        await deleteCloudWallNote(id);
        showToast('Nota eliminada del muro.');
        return;
      }
      await apiRequest(`/api/wall-notes/${id}`, { method: 'DELETE' });
      setLocalWallNotes((prev) => prev.filter((n) => n.id !== id));
      showToast('Nota eliminada de tu muro.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la nota.');
    }
  }

  async function handleSendMessage(payload: {
    roomId: string;
    text: string;
    offRol: boolean;
    speakerId: string;
    attachments: AttachmentItem[];
    threadId?: string;
    simulate?: boolean;
  }) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const room = chatRooms.find((r) => r.id === payload.roomId);
        const isDirect = Boolean(room?.isDirect || payload.roomId.startsWith('dm_'));
        const speakerChar =
          payload.speakerId !== 'self'
            ? characters.find((c) => c.id === payload.speakerId)
            : null;
        await sendCloudChatMessage(
          payload.roomId,
          isDirect,
          {
            uid: fbUser.uid,
            name: speakerChar ? speakerChar.name : user.displayName,
            avatar: speakerChar ? speakerChar.avatar : user.avatar,
          },
          {
            text: payload.text,
            offRol: payload.offRol,
            attachments: payload.attachments,
            threadId: payload.threadId,
          },
        );
        return;
      }
      const data = await apiRequest(`/api/rooms/${payload.roomId}/messages`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalChatMessages((prev) => ({
        ...prev,
        [payload.roomId]: [...(prev[payload.roomId] || []), data.message],
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar el mensaje.');
    }
  }

  async function handleCreateRoom(payload: {
    name: string;
    desc: string;
    avatar?: string;
    cover?: string;
    accentColor?: string;
  }): Promise<string | undefined> {
    try {
      if (authMode === 'cloud' && fbUser) {
        const roomId = await createCloudGroupRoom(fbUser.uid, payload);
        setActiveRoomId(roomId);
        setActiveThreadId('');
        showToast(`Sala "${payload.name}" creada. ¡Eres el Owner! ✦`);
        return roomId;
      }
      const data = await apiRequest('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalChatRooms((prev) => [...prev, data.room]);
      setLocalChatMessages((prev) => ({ ...prev, [data.room.id]: [] }));
      setActiveRoomId(data.room.id);
      setActiveThreadId('');
      showToast(`Sala "${data.room.name}" creada. ¡Eres el Owner! ✦`);
      return data.room.id as string;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear sala.');
      return undefined;
    }
  }

  async function handleUpdateRoom(
    roomId: string,
    payload: { name: string; desc: string; avatar: string; cover?: string; accentColor?: string },
  ) {
    try {
      if (authMode === 'cloud' && fbUser) {
        await updateCloudGroupRoom(roomId, payload);
        showToast('Sala actualizada y decorada ✦');
        return;
      }
      const data = await apiRequest(`/api/rooms/${roomId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setLocalChatRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      showToast('Sala actualizada y decorada ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar la sala.');
    }
  }

  async function handleUpdateRoomAdmins(roomId: string, adminUsernames: string[]) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const adminUids = adminUsernames
          .map((uname) => resolveCloudUid(uname))
          .filter((uid): uid is string => Boolean(uid) && uid !== fbUser.uid);
        await updateCloudGroupRoomAdmins(roomId, adminUids);
        showToast('Administradores de la sala actualizados ✦');
        return;
      }
      const data = await apiRequest(`/api/rooms/${roomId}/admins`, {
        method: 'PUT',
        body: JSON.stringify({ adminUsernames }),
      });
      setLocalChatRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      showToast('Administradores de la sala actualizados ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudieron actualizar los administradores.');
    }
  }

  async function handlePinRoomMessage(roomId: string, message: ChatMessage | null) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        await pinCloudGroupMessage(
          roomId,
          message
            ? {
                id: message.id,
                authorName: message.author,
                authorAvatar: message.avatar,
                text: message.text || 'Archivo adjunto ✦',
                time: message.time,
                pinnedByName: user.displayName,
              }
            : null,
        );
        showToast(message ? 'Mensaje fijado en la sala ✦' : 'Mensaje desfijado.');
        return;
      }
      const data = await apiRequest(`/api/rooms/${roomId}/pin`, {
        method: 'PUT',
        body: JSON.stringify({ messageId: message ? message.id : null }),
      });
      setLocalChatRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      showToast(message ? 'Mensaje fijado en la sala ✦' : 'Mensaje desfijado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo fijar el mensaje.');
    }
  }

  async function handleDeleteChatMessage(roomId: string, messageId: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const room = chatRooms.find((r) => r.id === roomId);
        const isDirect = Boolean(room?.isDirect || roomId.startsWith('dm_'));
        await deleteCloudChatMessage(roomId, isDirect, messageId);
        if (
          !isDirect &&
          room?.pinnedMessage?.id === messageId &&
          (room.creatorUid === fbUser.uid || (room.adminUids || []).includes(fbUser.uid))
        ) {
          await pinCloudGroupMessage(roomId, null);
        }
        showToast('Mensaje eliminado.');
        return;
      }
      const data = await apiRequest(`/api/rooms/${roomId}/messages/${messageId}`, {
        method: 'DELETE',
      });
      setLocalChatMessages((prev) => ({
        ...prev,
        [roomId]: (prev[roomId] || []).filter((m) => m.id !== messageId),
      }));
      if (data.room) {
        setLocalChatRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      }
      showToast('Mensaje eliminado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el mensaje.');
    }
  }

  async function handleDeleteRoom(roomId: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        await deleteCloudGroupRoom(roomId);
        const remaining = chatRooms.filter((r) => r.id !== roomId);
        setActiveRoomId(remaining[0]?.id || 'hogwarts');
        showToast('Sala eliminada.');
        return;
      }
      await apiRequest(`/api/rooms/${roomId}`, { method: 'DELETE' });
      const remaining = localChatRooms.filter((r) => r.id !== roomId);
      setLocalChatRooms(remaining);
      setActiveRoomId(remaining[0]?.id || 'hogwarts');
      setActiveThreadId('');
      showToast('Sala eliminada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la sala.');
    }
  }

  async function handleCreateThread(
    roomId: string,
    payload: { name: string; desc?: string },
  ) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const room = chatRooms.find((r) => r.id === roomId);
        const current = room?.threads || [];
        const newThread = {
          id: `thr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: payload.name.trim().slice(0, 60),
          desc: (payload.desc || '').trim().slice(0, 160),
          createdByName: user.displayName.slice(0, 80),
        };
        await updateCloudGroupRoomThreads(roomId, [...current, newThread]);
        setActiveThreadId(newThread.id);
        showToast(`Hilo "${newThread.name}" creado ✦`);
        return;
      }
      const data = await apiRequest(`/api/rooms/${roomId}/threads`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalChatRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      if (data.thread?.id) {
        setActiveThreadId(data.thread.id);
      }
      showToast(`Hilo "${payload.name}" creado ✦`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo crear el hilo.');
    }
  }

  async function handleDeleteThread(roomId: string, threadId: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const room = chatRooms.find((r) => r.id === roomId);
        const nextThreads = (room?.threads || []).filter((t) => t.id !== threadId);
        await updateCloudGroupRoomThreads(roomId, nextThreads);
        if (activeThreadId === threadId) setActiveThreadId('');
        showToast('Hilo eliminado.');
        return;
      }
      const data = await apiRequest(`/api/rooms/${roomId}/threads/${threadId}`, {
        method: 'DELETE',
      });
      setLocalChatRooms((prev) => prev.map((r) => (r.id === roomId ? data.room : r)));
      setLocalChatMessages((prev) => ({
        ...prev,
        [roomId]: (prev[roomId] || []).filter((m) => m.threadId !== threadId),
      }));
      if (activeThreadId === threadId) setActiveThreadId('');
      showToast('Hilo eliminado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el hilo.');
    }
  }

  async function handleCreateCommunity(payload: {
    name: string;
    subtitle?: string;
    bannerQuote?: string;
    desc?: string;
    avatar?: string;
    pinnedRoomIds?: string[];
  }) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        await createCloudCommunity(fbUser.uid, user.username, payload);
        showToast(`Comunidad "${payload.name}" creada ✦`);
        return;
      }
      const data = await apiRequest('/api/communities', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalCommunities((prev) => [data.community, ...prev]);
      showToast(`Comunidad "${data.community.name}" creada ✦`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo crear la comunidad.');
    }
  }

  async function handleUpdateCommunity(
    communityId: string,
    payload: {
      name?: string;
      subtitle?: string;
      bannerQuote?: string;
      desc?: string;
      avatar?: string;
      pinnedRoomIds?: string[];
    },
  ) {
    try {
      if (authMode === 'cloud' && fbUser) {
        await updateCloudCommunity(communityId, payload);
        showToast('Comunidad actualizada ✦');
        return;
      }
      const data = await apiRequest(`/api/communities/${communityId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setLocalCommunities((prev) =>
        prev.map((c) => (c.id === communityId ? data.community : c)),
      );
      showToast('Comunidad actualizada ✦');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar la comunidad.');
    }
  }

  async function handleDeleteCommunity(communityId: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        await deleteCloudCommunity(communityId);
        showToast('Comunidad eliminada.');
        return;
      }
      await apiRequest(`/api/communities/${communityId}`, { method: 'DELETE' });
      setLocalCommunities((prev) => prev.filter((c) => c.id !== communityId));
      showToast('Comunidad eliminada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la comunidad.');
    }
  }

  function syncUsersInDirectory(updatedList: (UserProfile | undefined)[]) {
    const valid = updatedList.filter((u): u is UserProfile => Boolean(u));
    if (valid.length === 0) return;
    setLocalUsersDirectory((prev) => {
      const map = new Map(prev.map((u) => [u.username, u]));
      for (const u of valid) {
        map.set(u.username, u);
      }
      return Array.from(map.values());
    });
  }

  async function handleFollowUser(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) return;
        const currentlyFollowing = (user.following || []).includes(targetUsername);
        const nowFollowing = await followCloudUser(fbUser.uid, targetUid, currentlyFollowing);
        showToast(nowFollowing ? 'Ahora sigues a este usuario ♡' : 'Dejaste de seguir a este usuario.');
        return;
      }
      const data = await apiRequest(`/api/social/follow/${encodeURIComponent(targetUsername)}`, {
        method: 'POST',
      });
      setLocalUser(data.user);
      syncUsersInDirectory([data.user, data.targetUser]);
      showToast(data.following ? 'Ahora sigues a este usuario ♡' : 'Dejaste de seguir a este usuario.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar seguimiento.');
    }
  }

  async function handleToggleFavorite(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) return;
        const currentlyFav = (user.favorites || []).includes(targetUsername);
        const nowFav = await toggleCloudFavorite(fbUser.uid, targetUid, currentlyFav);
        showToast(nowFav ? 'Agregado a favoritos ★' : 'Quitado de favoritos.');
        return;
      }
      const data = await apiRequest(`/api/social/favorite/${encodeURIComponent(targetUsername)}`, {
        method: 'POST',
      });
      setLocalUser(data.user);
      syncUsersInDirectory([data.user]);
      showToast(data.favorited ? 'Agregado a favoritos ★' : 'Quitado de favoritos.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar favoritos.');
    }
  }

  async function handleSendFriendRequest(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) return;
        const status = await sendCloudFriendRequest(fbUser.uid, targetUid);
        showToast(
          status === 'friends'
            ? '¡Solicitud mutua aceptada! Ya son amigos ♡'
            : 'Solicitud de amistad enviada ✦',
        );
        return;
      }
      const data = await apiRequest(
        `/api/social/friend-request/${encodeURIComponent(targetUsername)}`,
        { method: 'POST' },
      );
      setLocalUser(data.user);
      syncUsersInDirectory([data.user, data.targetUser]);
      showToast(
        data.status === 'friends'
          ? '¡Solicitud mutua aceptada! Ya son amigos ♡'
          : 'Solicitud de amistad enviada ✦',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.');
    }
  }

  async function handleAcceptFriendRequest(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) return;
        await acceptCloudFriendRequest(fbUser.uid, targetUid);
        showToast('Solicitud de amistad aceptada ♡');
        return;
      }
      const data = await apiRequest(
        `/api/social/friend-accept/${encodeURIComponent(targetUsername)}`,
        { method: 'POST' },
      );
      setLocalUser(data.user);
      syncUsersInDirectory([data.user, data.targetUser]);
      showToast('Solicitud de amistad aceptada ♡');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo aceptar la solicitud.');
    }
  }

  async function handleRejectFriendRequest(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) return;
        await deleteCloudFriendship(fbUser.uid, targetUid);
        showToast('Solicitud actualizada.');
        return;
      }
      const data = await apiRequest(
        `/api/social/friend-reject/${encodeURIComponent(targetUsername)}`,
        { method: 'POST' },
      );
      setLocalUser(data.user);
      syncUsersInDirectory([data.user, data.targetUser]);
      showToast('Solicitud actualizada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo cancelar la solicitud.');
    }
  }

  async function handleRemoveFriend(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) return;
        await deleteCloudFriendship(fbUser.uid, targetUid);
        showToast('Amistad eliminada.');
        return;
      }
      const data = await apiRequest(
        `/api/social/friend-remove/${encodeURIComponent(targetUsername)}`,
        { method: 'POST' },
      );
      setLocalUser(data.user);
      syncUsersInDirectory([data.user, data.targetUser]);
      showToast('Amistad eliminada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo quitar amistad.');
    }
  }

  async function handleStartDirectChat(targetUsername: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const targetUid = resolveCloudUid(targetUsername);
        if (!targetUid) {
          showToast('No se encontró el usuario en la nube.');
          return;
        }
        const chatId = await openOrCreateCloudDirectChat(fbUser.uid, targetUid);
        const partner = usersDirectory.find((u) => u.username === targetUsername);
        setActiveRoomId(chatId);
        setActiveView('chats');
        showToast(`Chat privado 1v1 con ${partner?.displayName || targetUsername} abierto ☾`);
        return;
      }
      const data = await apiRequest('/api/rooms/direct', {
        method: 'POST',
        body: JSON.stringify({ targetUsername }),
      });
      const room: ChatRoom = data.room;
      setLocalChatRooms((prev) => {
        const exists = prev.some((r) => r.id === room.id);
        return exists ? prev.map((r) => (r.id === room.id ? room : r)) : [room, ...prev];
      });
      setLocalChatMessages((prev) => ({
        ...prev,
        [room.id]: data.messages || prev[room.id] || [],
      }));
      setActiveRoomId(room.id);
      setActiveView('chats');
      showToast(`Chat privado 1v1 con ${room.name} abierto ☾`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo abrir el chat privado.');
    }
  }

  function handleVisitProfile(targetUsername: string) {
    if (!user) return;
    setViewingProfileUsername(targetUsername === user.username ? null : targetUsername);
    setActiveView('perfil');
  }

  async function handleUpdateProfile(next: Partial<UserProfile>): Promise<boolean> {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        await updateCloudUserProfile(fbUser.uid, next, user.links);
        showToast('Perfil guardado en la nube ♡');
        return true;
      }
      const data = await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setLocalUser(data.user);
      syncUsersInDirectory([data.user]);
      showToast('Perfil actualizado ♡');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar perfil.');
      return false;
    }
  }

  async function handleCreateCharacter(payload: {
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
    relations?: CharacterRelation[];
  }): Promise<boolean> {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const newId = await createCloudCharacter(fbUser.uid, user.username, payload);
        setSelectedWikiId(newId);
        showToast(`Ficha de ${payload.name} creada en la nube ✦`);
        return true;
      }
      const data = await apiRequest('/api/characters', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLocalCharacters((prev) => [...prev, data.character]);
      setSelectedWikiId(data.character.id);
      showToast(`Ficha de ${data.character.name} creada ✦`);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al crear personaje.');
      return false;
    }
  }

  async function handleUpdateCharacter(
    id: string,
    payload: {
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
      relations?: CharacterRelation[];
    },
  ): Promise<boolean> {
    try {
      if (authMode === 'cloud') {
        await updateCloudCharacter(id, payload);
        showToast(`Wiki de ${payload.name} actualizada ✦`);
        return true;
      }
      const data = await apiRequest(`/api/characters/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setLocalCharacters((prev) => prev.map((c) => (c.id === id ? data.character : c)));
      showToast(`Wiki de ${data.character.name} actualizada ✦`);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar la wiki.');
      return false;
    }
  }

  async function handleDeleteCharacter(id: string) {
    try {
      if (authMode === 'cloud') {
        await deleteCloudCharacter(id);
        const remaining = characters.filter((c) => c.id !== id);
        if (selectedWikiId === id) {
          setSelectedWikiId(remaining[0]?.id || '');
        }
        if (activeSpeakerId === id) {
          setActiveSpeakerId('self');
        }
        showToast('Ficha de wiki eliminada.');
        return;
      }
      await apiRequest(`/api/characters/${id}`, { method: 'DELETE' });
      const remaining = localCharacters.filter((c) => c.id !== id);
      setLocalCharacters(remaining);
      if (selectedWikiId === id) {
        setSelectedWikiId(remaining[0]?.id || '');
      }
      if (activeSpeakerId === id) {
        setActiveSpeakerId('self');
      }
      showToast('Ficha de wiki eliminada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la wiki.');
    }
  }

  async function handleReactCharacter(charId: string, emoji: string) {
    try {
      if (authMode === 'cloud' && fbUser) {
        const isCloudDoc = cloudSnap.charactersRaw.some((c) => c.id === charId);
        if (!isCloudDoc) {
          showToast('Sincronizando esta ficha en la nube, intenta en un momento ✦');
          return;
        }
        const currentlyLiked = Boolean(cloudLikedChars[charId]);
        const nextLiked = await toggleCloudCharacterLike(charId, fbUser.uid, emoji, currentlyLiked);
        setCloudLikedChars((prev) => {
          const next = { ...prev };
          if (nextLiked) next[charId] = emoji;
          else delete next[charId];
          return next;
        });
        return;
      }
      const data = await apiRequest(`/api/characters/${charId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      setLocalCharacters((prev) => prev.map((c) => (c.id === charId ? data.character : c)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al reaccionar en la ficha.');
    }
  }

  async function handleCommentCharacter(charId: string, text: string) {
    try {
      if (authMode === 'cloud' && fbUser && user) {
        const isCloudDoc = cloudSnap.charactersRaw.some((c) => c.id === charId);
        if (!isCloudDoc) {
          showToast('Sincronizando esta ficha en la nube, intenta en un momento ✦');
          return;
        }
        const newComment = await commentCloudCharacter(
          charId,
          { uid: fbUser.uid, name: user.displayName, avatar: user.avatar },
          text,
        );
        setCloudCharComments((prev) => ({
          ...prev,
          [charId]: [...(prev[charId] || []), newComment],
        }));
        showToast('Comentario agregado a la ficha ♡');
        return;
      }
      const data = await apiRequest(`/api/characters/${charId}/comment`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setLocalCharacters((prev) => prev.map((c) => (c.id === charId ? data.character : c)));
      showToast('Comentario agregado a la ficha ♡');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al comentar en la ficha.');
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-dvh w-full nocturnal-stars flex items-center justify-center p-6 text-[#FFF5F7]">
        <div className="flex items-center gap-3 text-sm font-serif">
          <Loader2 className="w-5 h-5 animate-spin text-[#F4C6D5]" />
          <span>Despertando Lunaria...</span>
        </div>
      </div>
    );
  }

  if (!authMode || !user) {
    return (
      <AuthGate
        onAuthenticated={handleLocalAuthenticated}
        onGoogleCloudAuthenticated={handleGoogleCloudAuthenticated}
      />
    );
  }

  const activeToken = token || '';
  const navItems: { id: AppView; label: string; icon: React.ReactNode }[] = [
    { id: 'inicio', label: 'Inicio', icon: <Home className="w-4 h-4" /> },
    { id: 'chats', label: 'Chats RP', icon: <MessageCircle className="w-4 h-4" /> },
    { id: 'perfil', label: 'Mi Perfil', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'wikis', label: 'Wikis', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'comunidades', label: 'Comunidades', icon: <Compass className="w-4 h-4" /> },
  ];

  const viewingUser =
    (viewingProfileUsername &&
      usersDirectory.find((u) => u.username === viewingProfileUsername)) ||
    user;

  const incomingRequestCount = (user.incomingRequests || []).length;

  const mainContent = (mobileMode: boolean) => {
    if (activeView === 'inicio') {
      return (
        <FeedView
          token={activeToken}
          user={user}
          usersDirectory={usersDirectory}
          posts={posts}
          characters={characters}
          communities={communities}
          chatRooms={chatRooms}
          snippets={snippets}
          searchQuery={searchQuery}
          activeTagFilter={activeTagFilter}
          activeCommunityFilter={activeCommunityFilter}
          onClearFilters={() => {
            setActiveTagFilter(null);
            setActiveCommunityFilter(null);
            setSearchQuery('');
          }}
          onFilterTag={(t) => {
            setActiveTagFilter(t);
            setActiveView('inicio');
          }}
          onFilterCommunity={(c) => {
            setActiveCommunityFilter(c);
            setActiveView('inicio');
          }}
          onPublishPost={async (payload) => {
            await getActiveUploadToken();
            await handlePublishPost(payload);
          }}
          onReactPost={handleReactPost}
          onBookmarkPost={handleBookmarkPost}
          onCommentPost={handleCommentPost}
          onRepostPost={handleRepostPost}
          onDeletePost={handleDeletePost}
          onSharePost={(post) => handleShareText(post.id, post.content || post.author)}
          onCreateSnippet={handleCreateSnippet}
          onDeleteSnippet={handleDeleteSnippet}
          onOpenChatRoom={(id) => setActiveRoomId(id)}
          onOpenWiki={(id) => setSelectedWikiId(id)}
          onVisitProfile={handleVisitProfile}
          onFollowUser={handleFollowUser}
          onNavigate={(v) => setActiveView(v)}
          onError={showToast}
          isMobileLayout={mobileMode}
        />
      );
    }
    if (activeView === 'chats') {
      return (
        <ChatsView
          token={activeToken}
          user={user}
          usersDirectory={usersDirectory}
          communities={communities}
          rooms={chatRooms}
          activeRoomId={activeRoomId}
          activeThreadId={activeThreadId}
          messagesByRoom={chatMessages}
          characters={characters}
          snippets={snippets}
          defaultSpeakerId={activeSpeakerId}
          onSelectRoom={(id) => {
            setActiveRoomId(id);
            setActiveThreadId('');
          }}
          onSelectThread={setActiveThreadId}
          onSelectSpeaker={setActiveSpeakerId}
          onSendMessage={async (payload) => {
            await getActiveUploadToken();
            await handleSendMessage(payload);
          }}
          onCreateRoom={async (payload) => {
            await handleCreateRoom(payload);
          }}
          onUpdateRoom={handleUpdateRoom}
          onUpdateRoomAdmins={handleUpdateRoomAdmins}
          onPinRoomMessage={handlePinRoomMessage}
          onCreateThread={handleCreateThread}
          onDeleteThread={handleDeleteThread}
          onDeleteChatMessage={handleDeleteChatMessage}
          onDeleteRoom={handleDeleteRoom}
          onStartDirectChat={handleStartDirectChat}
          onCreateSnippet={handleCreateSnippet}
          onDeleteSnippet={handleDeleteSnippet}
          onGetUploadToken={getActiveUploadToken}
          onError={showToast}
          isMobileLayout={mobileMode}
        />
      );
    }
    if (activeView === 'perfil') {
      return (
        <ProfileView
          token={activeToken}
          user={user}
          viewingUser={viewingUser}
          usersDirectory={usersDirectory}
          characters={characters}
          communities={communities}
          posts={posts}
          wallNotes={wallNotes}
          tracks={tracks}
          snippets={snippets}
          onUpdateProfile={handleUpdateProfile}
          onGetUploadToken={getActiveUploadToken}
          onAddWallNote={async (payload) => {
            await getActiveUploadToken();
            await handleAddWallNote(payload);
          }}
          onLikeWallNote={handleLikeWallNote}
          onCommentWallNote={handleCommentWallNote}
          onRepostWallNote={handleRepostWallNote}
          onDeleteWallNote={handleDeleteWallNote}
          onShareNote={(n) => handleShareText(n.id, n.text || n.author)}
          onCreateSnippet={handleCreateSnippet}
          onDeleteSnippet={handleDeleteSnippet}
          onOpenWiki={(id) => {
            setSelectedWikiId(id);
            setActiveView('wikis');
          }}
          onFilterCommunity={(comm) => {
            setActiveCommunityFilter(comm);
            setActiveView('inicio');
          }}
          onOpenColorCustomizer={() => setIsColorOpen(true)}
          onVisitUser={handleVisitProfile}
          onBackToSelf={() => setViewingProfileUsername(null)}
          onFollowUser={handleFollowUser}
          onToggleFavorite={handleToggleFavorite}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onRejectFriendRequest={handleRejectFriendRequest}
          onRemoveFriend={handleRemoveFriend}
          onStartDirectChat={handleStartDirectChat}
          onError={showToast}
          isMobileLayout={mobileMode}
        />
      );
    }
    if (activeView === 'wikis') {
      return (
        <WikisView
          token={activeToken}
          isCloudMode={authMode === 'cloud'}
          user={user}
          characters={characters}
          snippets={snippets}
          selectedWikiId={selectedWikiId}
          onSelectWiki={setSelectedWikiId}
          onRoleplayWithCharacter={(charId) => {
            setActiveSpeakerId(charId);
            setActiveView('chats');
            showToast('Personaje activado en la sala de rol ✦');
          }}
          onCreateCharacter={async (payload) => {
            await getActiveUploadToken();
            return handleCreateCharacter(payload);
          }}
          onUpdateCharacter={async (id, payload) => {
            await getActiveUploadToken();
            return handleUpdateCharacter(id, payload);
          }}
          onDeleteCharacter={handleDeleteCharacter}
          onReactCharacter={handleReactCharacter}
          onCommentCharacter={handleCommentCharacter}
          onCreateSnippet={handleCreateSnippet}
          onDeleteSnippet={handleDeleteSnippet}
          onGetUploadToken={getActiveUploadToken}
          onError={showToast}
          isMobileLayout={mobileMode}
        />
      );
    }
    return (
      <CommunitiesView
        token={activeToken}
        user={user}
        communities={communities}
        groupRooms={chatRooms.filter((r) => !r.isDirect)}
        onGoToBoard={(comm) => {
          setActiveCommunityFilter(comm);
          setActiveView('inicio');
        }}
        onEnterRoom={(roomId, threadId) => {
          setActiveRoomId(roomId);
          setActiveThreadId(threadId || '');
          setActiveView('chats');
        }}
        onCreateCommunity={handleCreateCommunity}
        onUpdateCommunity={handleUpdateCommunity}
        onDeleteCommunity={handleDeleteCommunity}
        onCreateRoomForCommunity={async (communityId, roomPayload) => {
          const newRoomId = await handleCreateRoom(roomPayload);
          if (newRoomId) {
            const targetComm = communities.find((c) => c.id === communityId);
            const nextPins = Array.from(
              new Set([...(targetComm?.pinnedRoomIds || []), newRoomId]),
            ).slice(0, 15);
            await handleUpdateCommunity(communityId, { pinnedRoomIds: nextPins });
          }
          return newRoomId;
        }}
        onGetUploadToken={getActiveUploadToken}
        onError={showToast}
        isMobileLayout={mobileMode}
      />
    );
  };

  return (
    <div className="min-h-dvh w-full max-w-full bg-[var(--lunaria-bg)] text-[var(--lunaria-ink)] overflow-x-clip">
      {/* Top Global Navbar */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 w-full nocturnal-stars border-b champagne-border px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 shadow-md">
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setActiveView('inicio')}
            className="flex items-center gap-1.5 sm:gap-2 text-left min-h-[40px]"
          >
            <span className="text-lg sm:text-xl text-[#F4C6D5]">☾</span>
            <div>
              <div className="font-serif font-bold text-base sm:text-lg text-[#FFF5F7] leading-none">
                Lunaria
              </div>
              <div className="hidden sm:block text-[10px] tracking-[0.18em] text-[#F4C6D5]/80 uppercase mt-0.5">
                {authMode === 'cloud' ? 'Nube Compartida ✦' : 'Edición Floral'}
              </div>
            </div>
          </button>
        </div>

        {/* Search (Desktop) */}
        <div className="hidden md:flex items-center flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-[#F4C6D5]/70 absolute left-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (activeView !== 'inicio') setActiveView('inicio');
            }}
            placeholder="Buscar historias, etiquetas o personajes..."
            className="w-full pl-9 pr-8 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder-white/60 focus:outline-none focus:border-[#F4C6D5]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 text-white/70 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsUserSearchOpen(true)}
            className="relative w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-[#FFF5F7] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            title="Buscar usuarios (en línea o desconectados), amigos y solicitudes"
          >
            <Users className="w-3.5 h-3.5 text-[#F4C6D5]" />
            <span className="hidden sm:inline">Usuarios</span>
            {incomingRequestCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold leading-none">
                {incomingRequestCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={openShuiGuide}
            className="w-8 h-8 sm:w-auto sm:h-auto sm:pl-1.5 sm:pr-3 sm:py-1 rounded-full bg-white/10 hover:bg-white/20 border border-[#F4C6D5]/40 text-xs font-medium text-[#FFF5F7] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            title="Pregúntale a Shui (Conejito Guía)"
          >
            <img
              src={SHUI_MASCOT_URL}
              alt="Shui"
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-full object-cover border border-[#F4C6D5]/70"
            />
            <span className="hidden sm:inline">Shui Guía</span>
          </button>

          <button
            type="button"
            onClick={() => setIsColorOpen(true)}
            className="w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-[#FFF5F7] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            title="Customizar colores"
          >
            <Palette className="w-3.5 h-3.5 text-[#F4C6D5]" />
            <span className="hidden sm:inline">Colores</span>
          </button>

          <button
            type="button"
            onClick={() => setIsMobileSim((v) => !v)}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-[#FFF5F7] whitespace-nowrap shrink-0"
          >
            {isMobileSim ? (
              <>
                <Monitor className="w-3.5 h-3.5 text-[#F4C6D5]" />
                <span>Escritorio</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5 text-[#F4C6D5]" />
                <span>Simular Móvil</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (incomingRequestCount > 0) {
                setIsUserSearchOpen(true);
              } else {
                showToast('Tu bandeja de solicitudes está al día ☾');
              }
            }}
            className="relative hidden sm:inline-flex items-center justify-center p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#FFF5F7]"
            title="Notificaciones"
          >
            <Bell className="w-4 h-4" />
            {incomingRequestCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-[#271521]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setViewingProfileUsername(null);
              setActiveView('perfil');
            }}
            className="flex items-center gap-2 p-1 sm:pl-1 sm:pr-2.5 sm:py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15"
            title="Mi Perfil"
          >
            <img
              src={user.avatar}
              alt={user.displayName}
              className="w-7 h-7 rounded-full object-cover"
            />
            <span className="hidden sm:inline text-xs font-semibold text-[#FFF5F7] max-w-[100px] truncate">
              {user.handle}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-8 h-8 sm:w-auto sm:h-auto sm:p-2 rounded-full bg-white/10 hover:bg-rose-500/30 text-[#F4D8E1] inline-flex items-center justify-center"
            title="Cerrar sesión"
          >
            <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </header>

      {/* Main Layout */}
      {isMobileSim ? (
        <div className="py-2 px-2 flex justify-center">
          <div className="mobile-sim-shell flex flex-col">
            <div className="flex-1 min-h-0 w-full min-w-0 p-2.5 overflow-y-auto space-y-3">
              {activeView === 'inicio' && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--lunaria-accent)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar en el muro..."
                      className="w-full pl-8 pr-7 py-2 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--lunaria-ink-muted)]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
              {mainContent(true)}
            </div>
            <nav className="sticky bottom-0 z-30 nocturnal-stars border-t champagne-border grid grid-cols-5 h-14 shrink-0">
              {navItems.map((item) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'perfil') setViewingProfileUsername(null);
                      setActiveView(item.id);
                    }}
                    className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                      active ? 'text-[#F4C6D5] font-semibold' : 'text-white/65'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-0 w-6 h-0.5 rounded-full bg-[#F4C6D5]" />
                    )}
                    {item.icon}
                    <span className="truncate max-w-full px-1">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      ) : (
        <div className="block md:flex min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)] w-full">
          {/* Desktop Left Sidebar */}
          <aside className="hidden md:flex sticky top-16 h-[calc(100vh-4rem)] w-64 nocturnal-stars border-r champagne-border flex-col justify-between p-4 overflow-y-auto shrink-0">
            <div className="space-y-6">
              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'perfil') setViewingProfileUsername(null);
                        setActiveView(item.id);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                        active
                          ? 'bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white shadow-sm'
                          : 'text-[#F4D8E1]/85 hover:bg-white/10'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="pt-4 border-t champagne-border space-y-2">
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#F4C6D5]/70 px-2">
                  Mis Reinos ☾
                </div>
                <div className="space-y-1">
                  {communities.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveCommunityFilter(c.name.replace(' ♡', ''));
                        setActiveView('inicio');
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-[#F4D8E1]/85 hover:bg-white/10 text-left"
                    >
                      <img
                        src={c.avatar}
                        alt={c.name}
                        className="w-6 h-6 rounded-lg object-cover shrink-0"
                      />
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/10 border border-white/10 space-y-2 text-[#FFF5F7]">
              <div className="flex items-center gap-2.5">
                <img
                  src={user.avatar}
                  alt={user.displayName}
                  className="w-9 h-9 rounded-full object-cover border border-[#F4C6D5]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{user.displayName}</div>
                  <div className="text-[10px] text-[#F4C6D5] truncate">
                    {user.handle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsColorOpen(true)}
                className="w-full py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Palette className="w-3 h-3 text-[#F4C6D5]" />
                <span>Personalizar paleta</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace */}
          <main
            className={`block w-full md:flex-1 min-w-0 max-w-7xl mx-auto ${
              activeView === 'chats'
                ? 'p-2 pb-[4.25rem] sm:p-6 md:pb-8'
                : 'p-2.5 sm:p-6 pb-20 md:pb-8'
            }`}
          >
            {activeView === 'inicio' && (
              <div className="md:hidden mb-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--lunaria-accent)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar historias, etiquetas o personajes..."
                    className="w-full pl-9 pr-9 py-2 rounded-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--lunaria-ink-muted)] p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
            {mainContent(false)}
          </main>

          {/* Real Mobile Bottom Bar (<768px) */}
          <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 nocturnal-stars border-t champagne-border grid grid-cols-5 h-14 pb-safe">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'perfil') setViewingProfileUsername(null);
                    setActiveView(item.id);
                  }}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-h-[44px] ${
                    active ? 'text-[#F4C6D5] font-semibold' : 'text-white/70'
                  }`}
                >
                  {active && (
                    <span className="absolute top-0 w-6 h-0.5 rounded-full bg-[#F4C6D5]" />
                  )}
                  {item.icon}
                  <span className="truncate max-w-full px-1">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <ColorCustomizerModal
        open={isColorOpen}
        theme={theme}
        onChange={setTheme}
        onSave={handleSaveTheme}
        onClose={() => setIsColorOpen(false)}
      />

      <UserSearchModal
        open={isUserSearchOpen}
        token={activeToken}
        isCloudMode={authMode === 'cloud'}
        currentUser={user}
        usersDirectory={usersDirectory}
        initialQuery={searchQuery}
        onFilterUserPosts={(displayName) => {
          setSearchQuery(displayName);
          setActiveTagFilter(null);
          setActiveCommunityFilter(null);
          setActiveView('inicio');
        }}
        onVisitProfile={handleVisitProfile}
        onStartDirectChat={handleStartDirectChat}
        onFollowUser={handleFollowUser}
        onToggleFavorite={handleToggleFavorite}
        onSendFriendRequest={handleSendFriendRequest}
        onAcceptFriendRequest={handleAcceptFriendRequest}
        onRejectFriendRequest={handleRejectFriendRequest}
        onRemoveFriend={handleRemoveFriend}
        onClose={() => setIsUserSearchOpen(false)}
      />

      {authMode === 'cloud' && cloudDerived?.needsGenderOnboarding && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="parchment-card rounded-3xl w-full max-w-md p-6 space-y-4 text-xs shadow-2xl border border-[var(--lunaria-border)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
                  ¡Hola! ¿Cómo prefieres que te saludemos? ☾
                </h3>
                <p className="text-[11px] text-[var(--lunaria-ink-muted)] mt-1">
                  Elige una opción para adaptar la bienvenida en Lunaria (puedes cambiarlo cuando quieras desde Mi Perfil).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloudGenderDismissed(true)}
                className="p-1.5 rounded-full hover:bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]"
                title="Decidir más tarde"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'male', title: 'Hombre', sub: '“Bienvenido”' },
                  { id: 'female', title: 'Mujer', sub: '“Bienvenida”' },
                  { id: 'neutral', title: 'Neutro', sub: '“Bienvenide”' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={savingGenderChoice}
                  onClick={() => handleSelectCloudGender(opt.id)}
                  className="p-3 rounded-2xl border border-[var(--lunaria-border)] bg-[var(--lunaria-blush)] hover:border-[var(--lunaria-accent)] hover:bg-[var(--lunaria-accent)] hover:text-white transition-all text-center space-y-0.5"
                >
                  <div className="font-bold text-sm">{opt.title}</div>
                  <div className="text-[11px] opacity-80">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-16 md:bottom-6 left-3 right-3 sm:left-auto sm:right-4 z-50 px-4 py-2.5 rounded-2xl sm:rounded-full bg-[var(--lunaria-dark)] text-[#FFF5F7] text-xs font-semibold shadow-xl border border-white/15 text-center sm:text-left">
          {toastMsg}
        </div>
      )}

      {/* Floating Shui Bunny Newcomer Guide */}
      {!isShuiOpen && activeView !== 'chats' && (
        <div className="fixed bottom-16 md:bottom-5 right-3 md:right-5 z-40 flex items-end gap-2">
          {!shuiHintDismissed && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl rounded-br-sm bg-[var(--lunaria-dark)] text-[#FFF5F7] border border-[#F4C6D5]/40 shadow-xl text-[11px] max-w-[215px]">
              <button
                type="button"
                onClick={openShuiGuide}
                className="text-left leading-snug hover:underline"
              >
                ¿Eres nuev@? ¡Pregúntame lo que quieras, soy <strong>Shui</strong>! 🐇
              </button>
              <button
                type="button"
                onClick={dismissShuiHint}
                className="p-0.5 rounded-full hover:bg-white/15 text-[#F4C6D5] shrink-0"
                title="Ocultar aviso"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={openShuiGuide}
            className="group relative flex items-center gap-2 p-1.5 sm:pr-3.5 rounded-full nocturnal-stars border border-[#F4C6D5]/55 shadow-2xl hover:scale-105 transition-transform"
            title="Abrir asistente Shui el Conejito Guía"
          >
            <img
              src={SHUI_MASCOT_URL}
              alt="Shui el Conejito Guía"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border-2 border-[#F4C6D5]"
            />
            <div className="hidden sm:block text-left">
              <div className="text-xs font-bold text-[#FFF5F7] leading-tight">Shui 🐇</div>
              <div className="text-[10px] text-[#F4C6D5] leading-tight">¿Dudas?</div>
            </div>
          </button>
        </div>
      )}

      <ShuiAssistantModal
        open={isShuiOpen}
        user={user}
        activeView={activeView}
        onGetToken={getActiveUploadToken}
        onNavigate={(nextView, openSearch) => {
          if (nextView === 'perfil') setViewingProfileUsername(null);
          setActiveView(nextView);
          if (openSearch) {
            setIsUserSearchOpen(true);
          }
        }}
        onClose={() => setIsShuiOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <LunariaErrorBoundary>
      <LunariaApp />
    </LunariaErrorBoundary>
  );
}
