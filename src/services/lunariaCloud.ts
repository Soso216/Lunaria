import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  handleFirestoreError,
  increment,
  limit,
  onSnapshot,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from '../firebase';
import {
  AttachmentItem,
  CharacterRelation,
  CharacterWiki,
  ChatMessage,
  ChatRoom,
  Community,
  PinnedChatMessage,
  PostComment,
  PostItem,
  RoomThread,
  SnippetItem,
  ThemePreferences,
  UserGender,
  UserProfile,
  WallNoteItem,
} from '../types/lunaria';

const DEFAULT_COVER = '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg';
const DEFAULT_AVATAR = '/assets/lunaria-portraits/asset_5.jpg';

const STARTER_GROUP_ROOMS: Array<{ id: string; name: string; desc: string; avatar: string }> = [
  {
    id: 'hogwarts',
    name: 'Hogwarts RP',
    desc: 'Gran Comedor, Torre de Astronomía y pasillos nocturnos.',
    avatar: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
  },
  {
    id: 'tokyo',
    name: 'Tokyo Nights ♡',
    desc: 'Misterio urbano bajo la lluvia y luces de neón en Shibuya.',
    avatar: '/src/assets/images/tokyo_nights_neon_1796756054406.jpg',
  },
  {
    id: 'escritores',
    name: 'Escritores Unidos',
    desc: 'Intercambio de tramas, lore y escenas literarias.',
    avatar: '/src/assets/images/hogwarts_library_1796756053313.jpg',
  },
  {
    id: 'fantasy',
    name: 'Fantasy World',
    desc: 'Alta fantasía, cortes antiguas y reinos olvidados.',
    avatar: '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
  },
];

const STARTER_COMMUNITIES: Array<{
  id: string;
  name: string;
  subtitle: string;
  members: string;
  avatar: string;
  bannerQuote: string;
  desc: string;
  pinnedRoomIds: string[];
}> = [
  {
    id: 'hogwarts',
    name: 'Hogwarts RP',
    subtitle: 'Comunidad de rol • Fantasía',
    members: '124.7k miembros',
    avatar: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
    bannerQuote: '“Donde la magia comienza bajo el cielo nocturno.” ✦',
    desc: 'Sumérgete en el mundo mágico, crea tu personaje y vive mil aventuras en Hogwarts.',
    pinnedRoomIds: ['hogwarts'],
  },
  {
    id: 'tokyo',
    name: 'Tokyo Nights ♡',
    subtitle: 'Comunidad de rol • Misterio Urbano',
    members: '84.2k miembros',
    avatar: '/src/assets/images/tokyo_nights_neon_1796756054406.jpg',
    bannerQuote: '“Bajo las luces de neón de Shibuya cada secreto cobra vida.” ☾',
    desc: 'Luces de neón, lluvia sobre Shibuya, misterio urbano y romance sobrenatural.',
    pinnedRoomIds: ['amigos'],
  },
  {
    id: 'escritores',
    name: 'Escritores Unidos',
    subtitle: 'Literatura • Lore & Poesía',
    members: '96.1k miembros',
    avatar: '/src/assets/images/hogwarts_library_1796756053313.jpg',
    bannerQuote: '“Las palabras son el puente entre dos mundos.” ✦',
    desc: 'Comparte relatos largos, construcción de mundos, poesía y críticas literarias.',
    pinnedRoomIds: ['escritores'],
  },
  {
    id: 'fantasy',
    name: 'Fantasy World',
    subtitle: 'Alta Fantasía • Reinos',
    members: '65.5k miembros',
    avatar: '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
    bannerQuote: '“Donde las coronas antiguas y los dragones aún despiertan.”',
    desc: 'Reinos antiguos, corte feérica, caballeros y profecías olvidadas.',
    pinnedRoomIds: ['fantasy'],
  },
];

const STARTER_CHARACTERS = [
  {
    id: 'char-lewis',
    name: 'Lewis Kennedy ♡',
    shortName: 'Lewis',
    quote: '“Quizás en otra vida…” ✦',
    iconicQuote: '“Aún quedan cosas por vivir.”',
    race: 'Humano',
    age: 'Aparenta 26 años',
    origin: 'Londres',
    role: 'Caballero',
    avatar: '/assets/lunaria-portraits/asset_2.jpg',
    bio: 'Nacido en una familia de académicos en Londres, Lewis oculta un pasado marcado por juramentos rotos y cartas que nunca envió. Suele recorrer la biblioteca de medianoche buscando respuestas.',
    likes: ['El té', 'Los libros', 'Las estrellas'],
    linkUrl: 'https://open.spotify.com',
  },
  {
    id: 'char-opalo',
    name: 'Ópalo Vane ♡',
    shortName: 'Ópalo',
    quote: '“Los cristales recuerdan lo que el corazón olvida.” ☾',
    iconicQuote: '“Las estrellas nunca mienten, solo esperan.”',
    race: 'Hechicera',
    age: '23 años',
    origin: 'Edimburgo',
    role: 'Adivina',
    avatar: '/assets/lunaria-portraits/asset_3.jpg',
    bio: 'Estudiosa de la astrología antigua y recolectora de pociones lunares. Siempre lleva consigo un relicario de plata heredado de su abuela.',
    likes: ['La lluvia', 'Las velas', 'El tarot'],
    linkUrl: 'https://pinterest.com',
  },
  {
    id: 'char-sophie',
    name: 'Sophie Laurent ♡',
    shortName: 'Sophie',
    quote: '“Entre páginas viejas encontré mi hogar.” ✦',
    iconicQuote: '“Cada cicatriz es un capítulo sobrevivido.”',
    race: 'Humana',
    age: '25 años',
    origin: 'París',
    role: 'Bibliotecaria',
    avatar: '/assets/lunaria-portraits/asset_5.jpg',
    bio: 'Restauradora de manuscritos antiguos con un talento especial para descubrir cartas escondidas entre los lomos de los libros.',
    likes: ['El café', 'La poesía', 'Los gatos'],
    linkUrl: '',
  },
  {
    id: 'char-lucien',
    name: 'Lucien ♡',
    shortName: 'Lucien',
    quote: '“La noche siempre guarda un secreto.” ✦',
    iconicQuote: '“No todas las sombras esconden monstruos.”',
    race: 'Humano',
    age: 'Aparenta 28 años',
    origin: 'Desconocido',
    role: 'Confidente',
    avatar: '/assets/lunaria-portraits/asset_4.jpg',
    bio: 'De cabello plateado y mirada verde, Lucien es elegante, reservado y difícil de descifrar. Su presencia parece salida de una historia escrita a medianoche.',
    likes: ['Los secretos', 'La luna', 'Los libros antiguos'],
    linkUrl: '',
  },
];

function cleanId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${raw}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeAttachmentForFirestore(a: AttachmentItem): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: String(a.id || cleanId('att')).slice(0, 40),
    kind: a.kind || 'link',
    name: String(a.name || 'Archivo').slice(0, 120),
    mimeType: String(a.mimeType || 'application/octet-stream').slice(0, 100),
    size: typeof a.size === 'number' && Number.isFinite(a.size) ? Math.max(0, a.size) : 0,
    url: String(a.url || '').slice(0, 500),
  };
  if (typeof a.textPreview === 'string' && a.textPreview.trim()) {
    base.textPreview = a.textPreview.slice(0, 2000);
  }
  return base;
}

function sanitizeRelationForFirestore(r: CharacterRelation): CharacterRelation {
  return {
    name: String(r.name || '').trim().slice(0, 80),
    role: String(r.role || '').trim().slice(0, 80) || 'Vínculo',
    avatar: String(r.avatar || DEFAULT_AVATAR).trim().slice(0, 500) || DEFAULT_AVATAR,
  };
}

function formatTs(ts: unknown): { label: string; ms: number } {
  if (ts instanceof Timestamp) {
    const d = ts.toDate();
    return {
      label: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ms: d.getTime(),
    };
  }
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    const d = (ts as Timestamp).toDate();
    return {
      label: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ms: d.getTime(),
    };
  }
  return { label: 'Ahora', ms: Date.now() };
}

export function buildPairId(uidA: string, uidB: string): string {
  const [min, max] = [uidA, uidB].sort();
  return `${min}_${max}`;
}

export function buildDirectChatId(uidA: string, uidB: string): string {
  const [min, max] = [uidA, uidB].sort();
  return `dm_${min}_${max}`;
}

export async function ensureStarterGroupRooms(uid: string): Promise<void> {
  for (const room of STARTER_GROUP_ROOMS) {
    const path = `groupRooms/${room.id}`;
    try {
      const ref = doc(db, 'groupRooms', room.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          id: room.id,
          name: room.name.slice(0, 60),
          desc: room.desc.slice(0, 200),
          avatar: room.avatar.slice(0, 512),
          creatorUid: uid,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function ensureStarterCommunities(uid: string): Promise<void> {
  for (const comm of STARTER_COMMUNITIES) {
    const path = `communities/${comm.id}`;
    try {
      const ref = doc(db, 'communities', comm.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          id: comm.id,
          creatorUid: uid,
          creatorUsername: 'system',
          name: comm.name.slice(0, 60),
          subtitle: comm.subtitle.slice(0, 80),
          bannerQuote: comm.bannerQuote.slice(0, 200),
          desc: comm.desc.slice(0, 400),
          avatar: comm.avatar.slice(0, 512),
          members: comm.members.slice(0, 40),
          pinnedRoomIds: comm.pinnedRoomIds.slice(0, 15),
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function ensureStarterCharacters(uid: string): Promise<void> {
  const sentinelPath = 'characters/char-lewis';
  try {
    const sentinelSnap = await getDoc(doc(db, 'characters', 'char-lewis'));
    if (sentinelSnap.exists()) return;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, sentinelPath);
  }

  for (const ch of STARTER_CHARACTERS) {
    const path = `characters/${ch.id}`;
    try {
      const ref = doc(db, 'characters', ch.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          id: ch.id,
          ownerUid: uid,
          ownerUsername: 'system',
          name: ch.name.slice(0, 80),
          shortName: ch.shortName.slice(0, 40),
          quote: ch.quote.slice(0, 280),
          iconicQuote: ch.iconicQuote.slice(0, 280),
          race: ch.race.slice(0, 60),
          age: ch.age.slice(0, 40),
          origin: ch.origin.slice(0, 80),
          role: ch.role.slice(0, 60),
          avatar: ch.avatar.slice(0, 500),
          bio: ch.bio.slice(0, 4000),
          likes: ch.likes,
          attachments: [],
          linkUrl: ch.linkUrl.slice(0, 500),
          isPublic: true,
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function ensureCloudUserProfile(
  fbUser: FirebaseUser,
  preferred?: {
    username?: string;
    displayName?: string;
    quote?: string;
    avatar?: string;
    gender?: UserGender;
  },
): Promise<void> {
  const uid = fbUser.uid;
  const userPath = `users/${uid}`;
  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (existingSnap && existingSnap.exists()) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        isOnline: true,
        lastSeenAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  } else {
    const emailPrefix = (fbUser.email || 'luna').split('@')[0] || 'luna';
    const rawUsername = (preferred?.username || emailPrefix)
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/[^a-z0-9_.-]/g, '');
    const username = (rawUsername.length >= 2 ? rawUsername : `luna_${uid.slice(0, 6)}`).slice(0, 38);
    const displayName = (preferred?.displayName?.trim() || fbUser.displayName || username).slice(0, 75);
    const avatar = (preferred?.avatar || fbUser.photoURL || DEFAULT_AVATAR).slice(0, 500);
    const genderQuote =
      preferred?.gender === 'male'
        ? '“Listo para escribir nuevas historias bajo la luna.” ♡'
        : preferred?.gender === 'neutral'
          ? '“List@ para escribir nuevas historias bajo la luna.” ♡'
          : '“Lista para escribir nuevas historias bajo la luna.” ♡';
    const quote = (preferred?.quote?.trim() || genderQuote).slice(0, 260);

    try {
      await setDoc(doc(db, 'users', uid), {
        uid,
        username,
        displayName,
        handle: `@${username}`.slice(0, 44),
        ...(preferred?.gender ? { gender: preferred.gender } : {}),
        mbti: 'INFP-T ♡',
        avatar,
        cover: DEFAULT_COVER,
        quote,
        meta: 'Miembro de Lunaria ☾',
        interests: ['Roleplay', 'Fantasía', 'Literatura', 'Tramas'],
        isPublic: true,
        isOnline: true,
        lastSeenAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    const privPath = `users/${uid}/private/info`;
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: (fbUser.email || `${username}@lunaria.local`).slice(0, 250),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, privPath);
    }
  }

  await ensureStarterGroupRooms(uid);
  await ensureStarterCommunities(uid);
  await ensureStarterCharacters(uid);
}

export async function setCloudUserOffline(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      isOnline: false,
      lastSeenAt: serverTimestamp(),
    });
  } catch (err) {
    // Ignore permission/offline errors during logout
    console.warn('Could not mark user offline:', path, err);
  }
}

export async function updateCloudUserProfile(
  uid: string,
  next: Partial<UserProfile>,
  existingLinks: { id: number; title: string; url: string }[],
): Promise<void> {
  const userPath = `users/${uid}`;
  const updatePayload: Record<string, unknown> = {
    lastSeenAt: serverTimestamp(),
  };
  if (typeof next.displayName === 'string' && next.displayName.trim()) {
    updatePayload.displayName = next.displayName.trim().slice(0, 80);
  }
  if (next.gender === 'female' || next.gender === 'male' || next.gender === 'neutral') {
    updatePayload.gender = next.gender;
  }
  if (typeof next.mbti === 'string') {
    updatePayload.mbti = (next.mbti.trim() || 'INFP-T ♡').slice(0, 24);
  }
  if (typeof next.quote === 'string') {
    updatePayload.quote = next.quote.trim().slice(0, 280);
  }
  if (typeof next.meta === 'string') {
    updatePayload.meta = next.meta.trim().slice(0, 120);
  }
  if (typeof next.avatar === 'string' && next.avatar.trim()) {
    updatePayload.avatar = next.avatar.trim().slice(0, 500);
  }
  if (typeof next.cover === 'string' && next.cover.trim()) {
    updatePayload.cover = next.cover.trim().slice(0, 500);
  }
  if (Array.isArray(next.interests)) {
    updatePayload.interests = next.interests
      .map((s) => String(s).trim().slice(0, 38))
      .filter(Boolean)
      .slice(0, 15);
  }

  if (Object.keys(updatePayload).length > 1) {
    try {
      await updateDoc(doc(db, 'users', uid), updatePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }

  if (Array.isArray(next.links)) {
    const existingIds = new Set(existingLinks.map((l) => String(l.id)));
    const nextIds = new Set(next.links.map((l) => String(l.id)));
    for (const oldLink of existingLinks) {
      const lid = `lnk-${oldLink.id}`;
      if (!nextIds.has(String(oldLink.id))) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'links', lid));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/links/${lid}`);
        }
      }
    }
    for (const newLink of next.links) {
      if (!existingIds.has(String(newLink.id))) {
        const lid = `lnk-${newLink.id}`;
        try {
          await setDoc(doc(db, 'users', uid, 'links', lid), {
            id: lid,
            uid,
            title: String(newLink.title || 'Enlace').slice(0, 60),
            url: String(newLink.url || '').slice(0, 500),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/links/${lid}`);
        }
      }
    }
  }
}

export async function saveCloudTheme(uid: string, theme: ThemePreferences): Promise<void> {
  const path = `users/${uid}/preferences/theme`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'theme'), {
      uid,
      presetId: String(theme.presetId || 'custom').slice(0, 40),
      bgPrimary: String(theme.bgPrimary).slice(0, 20),
      bgSurface: String(theme.bgSurface).slice(0, 20),
      bgBlush: String(theme.bgBlush).slice(0, 20),
      bgDark: String(theme.bgDark).slice(0, 20),
      textPrimary: String(theme.textPrimary).slice(0, 20),
      accentPrimary: String(theme.accentPrimary).slice(0, 20),
      accentSecondary: String(theme.accentSecondary).slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createCloudSnippet(
  uid: string,
  payload: { trigger: string; label: string; template: string },
): Promise<string> {
  const id = cleanId('snip');
  let trigger = payload.trigger.trim().toLowerCase().replace(/\s+/g, '-');
  if (!trigger.startsWith('</')) trigger = `</${trigger.replace(/^\/+/, '')}`;
  if (!trigger.endsWith('>')) trigger = `${trigger}>`;
  const path = `users/${uid}/snippets/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'snippets', id), {
      id,
      uid,
      trigger: trigger.slice(0, 40),
      label: payload.label.trim().slice(0, 60),
      template: payload.template.trim().slice(0, 1200),
      createdAt: serverTimestamp(),
    });
    return trigger;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCloudSnippet(uid: string, snippetId: string): Promise<void> {
  const path = `users/${uid}/snippets/${snippetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'snippets', snippetId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function followCloudUser(
  myUid: string,
  targetUid: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  const id = buildPairId(myUid, targetUid) === `${myUid}_${targetUid}`
    ? `${myUid}_${targetUid}`
    : `${myUid}_${targetUid}`;
  const path = `follows/${id}`;
  try {
    if (currentlyFollowing) {
      await deleteDoc(doc(db, 'follows', id));
      return false;
    } else {
      await setDoc(doc(db, 'follows', id), {
        id,
        followerUid: myUid,
        targetUid,
        isPublic: true,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function toggleCloudFavorite(
  myUid: string,
  targetUid: string,
  currentlyFavorited: boolean,
): Promise<boolean> {
  const path = `users/${myUid}/favorites/${targetUid}`;
  try {
    if (currentlyFavorited) {
      await deleteDoc(doc(db, 'users', myUid, 'favorites', targetUid));
      return false;
    } else {
      await setDoc(doc(db, 'users', myUid, 'favorites', targetUid), {
        uid: myUid,
        targetUid,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendCloudFriendRequest(
  myUid: string,
  targetUid: string,
): Promise<'friends' | 'pending'> {
  const id = buildPairId(myUid, targetUid);
  const path = `friendships/${id}`;
  try {
    const ref = doc(db, 'friendships', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (data.status === 'accepted') return 'friends';
      if (data.status === 'pending' && data.recipientUid === myUid) {
        await updateDoc(ref, {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });
        return 'friends';
      }
      return 'pending';
    }
    const participants = [myUid, targetUid].sort();
    await setDoc(ref, {
      id,
      participants,
      requesterUid: myUid,
      recipientUid: targetUid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'pending';
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function acceptCloudFriendRequest(myUid: string, requesterUid: string): Promise<void> {
  const id = buildPairId(myUid, requesterUid);
  const path = `friendships/${id}`;
  try {
    await updateDoc(doc(db, 'friendships', id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudFriendship(myUid: string, otherUid: string): Promise<void> {
  const id = buildPairId(myUid, otherUid);
  const path = `friendships/${id}`;
  try {
    await deleteDoc(doc(db, 'friendships', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function openOrCreateCloudDirectChat(
  myUid: string,
  targetUid: string,
): Promise<string> {
  const chatId = buildDirectChatId(myUid, targetUid);
  const path = `directChats/${chatId}`;
  try {
    const ref = doc(db, 'directChats', chatId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const participants = [myUid, targetUid].sort();
      await setDoc(ref, {
        id: chatId,
        participants,
        lastMessageText: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return chatId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createCloudGroupRoom(
  myUid: string,
  payload: { name: string; desc: string; avatar?: string; cover?: string; accentColor?: string },
): Promise<string> {
  const id = cleanId('room');
  const path = `groupRooms/${id}`;
  try {
    await setDoc(doc(db, 'groupRooms', id), {
      id,
      name: payload.name.trim().slice(0, 60),
      desc: (payload.desc.trim() || 'Nueva sala de roleplay en Lunaria.').slice(0, 200),
      avatar:
        payload.avatar?.trim().slice(0, 512) ||
        '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
      cover: payload.cover?.trim().slice(0, 512) || '',
      accentColor: payload.accentColor?.trim().slice(0, 24) || '',
      creatorUid: myUid,
      adminUids: [],
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudGroupRoom(
  roomId: string,
  payload: { name: string; desc: string; avatar: string; cover?: string; accentColor?: string },
): Promise<void> {
  const path = `groupRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'groupRooms', roomId), {
      name: payload.name.trim().slice(0, 60),
      desc: payload.desc.trim().slice(0, 200),
      avatar:
        payload.avatar.trim().slice(0, 512) ||
        '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
      cover: (payload.cover || '').trim().slice(0, 512),
      accentColor: (payload.accentColor || '').trim().slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCloudGroupRoomAdmins(
  roomId: string,
  adminUids: string[],
): Promise<void> {
  const path = `groupRooms/${roomId}`;
  const cleanAdmins = Array.from(new Set(adminUids.map((u) => u.trim()).filter(Boolean))).slice(
    0,
    10,
  );
  try {
    await updateDoc(doc(db, 'groupRooms', roomId), {
      adminUids: cleanAdmins,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pinCloudGroupMessage(
  roomId: string,
  pinnedMessage: PinnedChatMessage | null,
): Promise<void> {
  const path = `groupRooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'groupRooms', roomId), {
      pinnedMessage: pinnedMessage
        ? {
            id: String(pinnedMessage.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'msg',
            authorName: (pinnedMessage.authorName.trim() || 'Usuario').slice(0, 80),
            authorAvatar: (pinnedMessage.authorAvatar.trim() || DEFAULT_AVATAR).slice(0, 512),
            text: (pinnedMessage.text.trim() || 'Archivo adjunto ✦').slice(0, 1000),
            time: (pinnedMessage.time.trim() || 'Ahora').slice(0, 30),
            pinnedByName: (pinnedMessage.pinnedByName.trim() || 'Moderación').slice(0, 80),
          }
        : null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudGroupRoom(roomId: string): Promise<void> {
  const path = `groupRooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'groupRooms', roomId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteCloudChatMessage(
  roomId: string,
  isDirect: boolean,
  messageId: string,
): Promise<void> {
  const parentColl = isDirect ? 'directChats' : 'groupRooms';
  const path = `${parentColl}/${roomId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, parentColl, roomId, 'messages', messageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateCloudGroupRoomThreads(
  roomId: string,
  threads: RoomThread[],
): Promise<void> {
  const path = `groupRooms/${roomId}`;
  const cleanThreads = threads.slice(0, 20).map((t) => ({
    id: String(t.id || cleanId('thr')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'thr',
    name: (String(t.name || '').trim() || 'Hilo').slice(0, 60),
    desc: String(t.desc || '').trim().slice(0, 160),
    createdByName: String(t.createdByName || '').trim().slice(0, 80),
  }));
  try {
    await updateDoc(doc(db, 'groupRooms', roomId), {
      threads: cleanThreads,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createCloudCommunity(
  myUid: string,
  myUsername: string,
  payload: {
    name: string;
    subtitle?: string;
    bannerQuote?: string;
    desc?: string;
    avatar?: string;
    pinnedRoomIds?: string[];
  },
): Promise<string> {
  const id = cleanId('comm');
  const path = `communities/${id}`;
  const cleanPins = Array.from(
    new Set((payload.pinnedRoomIds || []).map((x) => String(x).replace(/[^a-zA-Z0-9_-]/g, '')).filter(Boolean)),
  ).slice(0, 15);
  try {
    await setDoc(doc(db, 'communities', id), {
      id,
      creatorUid: myUid,
      creatorUsername: myUsername.slice(0, 60),
      name: payload.name.trim().slice(0, 60),
      subtitle: (payload.subtitle?.trim() || 'Comunidad de rol • Lunaria').slice(0, 80),
      bannerQuote: (
        payload.bannerQuote?.trim() || '“Un nuevo universo listo para explorar.” ✦'
      ).slice(0, 200),
      desc: (
        payload.desc?.trim() ||
        'Comunidad abierta para tramas, salas grupales e hilos de lugares.'
      ).slice(0, 400),
      avatar: (payload.avatar?.trim() || DEFAULT_COVER).slice(0, 512),
      members: '1 miembro',
      pinnedRoomIds: cleanPins,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudCommunity(
  communityId: string,
  payload: {
    name?: string;
    subtitle?: string;
    bannerQuote?: string;
    desc?: string;
    avatar?: string;
    pinnedRoomIds?: string[];
  },
): Promise<void> {
  const path = `communities/${communityId}`;
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof payload.name === 'string') {
    updates.name = payload.name.trim().slice(0, 60);
  }
  if (typeof payload.subtitle === 'string') {
    updates.subtitle = payload.subtitle.trim().slice(0, 80);
  }
  if (typeof payload.bannerQuote === 'string') {
    updates.bannerQuote = payload.bannerQuote.trim().slice(0, 200);
  }
  if (typeof payload.desc === 'string') {
    updates.desc = payload.desc.trim().slice(0, 400);
  }
  if (typeof payload.avatar === 'string') {
    updates.avatar = (payload.avatar.trim() || DEFAULT_COVER).slice(0, 512);
  }
  if (Array.isArray(payload.pinnedRoomIds)) {
    updates.pinnedRoomIds = Array.from(
      new Set(
        payload.pinnedRoomIds
          .map((x) => String(x).replace(/[^a-zA-Z0-9_-]/g, ''))
          .filter(Boolean),
      ),
    ).slice(0, 15);
  }
  try {
    await updateDoc(doc(db, 'communities', communityId), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudCommunity(communityId: string): Promise<void> {
  const path = `communities/${communityId}`;
  try {
    await deleteDoc(doc(db, 'communities', communityId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function sendCloudChatMessage(
  roomId: string,
  isDirect: boolean,
  author: { uid: string; name: string; avatar: string },
  payload: { text: string; offRol: boolean; attachments: AttachmentItem[]; threadId?: string },
): Promise<void> {
  const msgId = cleanId('msg');
  const parentColl = isDirect ? 'directChats' : 'groupRooms';
  const msgPath = `${parentColl}/${roomId}/messages/${msgId}`;
  const cleanAttachments = payload.attachments.slice(0, 4).map(sanitizeAttachmentForFirestore);
  const cleanText = payload.text.trim().slice(0, 4000);
  const effectiveOffRol = payload.offRol || cleanText.startsWith('//');
  const cleanThreadId =
    !isDirect && typeof payload.threadId === 'string'
      ? payload.threadId.trim().slice(0, 128)
      : '';

  try {
    if (isDirect) {
      const batch = writeBatch(db);
      batch.set(doc(db, parentColl, roomId, 'messages', msgId), {
        id: msgId,
        roomId,
        authorUid: author.uid,
        authorName: author.name.slice(0, 80),
        authorAvatar: author.avatar.slice(0, 500),
        offRol: effectiveOffRol,
        text: cleanText,
        attachments: cleanAttachments,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'directChats', roomId), {
        lastMessageText: (cleanText || 'Archivo adjunto').slice(0, 280),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await setDoc(doc(db, parentColl, roomId, 'messages', msgId), {
        id: msgId,
        roomId,
        authorUid: author.uid,
        authorName: author.name.slice(0, 80),
        authorAvatar: author.avatar.slice(0, 500),
        offRol: effectiveOffRol,
        text: cleanText,
        attachments: cleanAttachments,
        ...(cleanThreadId ? { threadId: cleanThreadId } : {}),
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, msgPath);
  }
}

export async function publishCloudPost(
  author: { uid: string; username: string; name: string; avatar: string },
  payload: {
    content: string;
    community: string;
    tags: string[];
    attachments: AttachmentItem[];
    repostOf?: { id: string; author: string; avatar: string; content: string; community: string };
  },
): Promise<void> {
  const postId = cleanId('post');
  const path = `posts/${postId}`;
  try {
    await setDoc(doc(db, 'posts', postId), {
      id: postId,
      authorUid: author.uid,
      authorUsername: author.username.slice(0, 60),
      authorName: author.name.slice(0, 80),
      authorAvatar: author.avatar.slice(0, 500),
      community: (payload.community || 'En Mi Mundo ♡').slice(0, 80),
      content: payload.content.trim().slice(0, 4000),
      tags: payload.tags.map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 8),
      attachments: payload.attachments.slice(0, 4).map(sanitizeAttachmentForFirestore),
      ...(payload.repostOf ? { repostOf: payload.repostOf } : {}),
      isPublic: true,
      likesCount: 0,
      repostsCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleCloudPostLike(
  postId: string,
  myUid: string,
  emoji: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  const path = `posts/${postId}/likes/${myUid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'posts', postId, 'likes', myUid);
    const postRef = doc(db, 'posts', postId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        userId: myUid,
        postId,
        reaction: emoji.slice(0, 20),
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function commentCloudPost(
  postId: string,
  author: { uid: string; name: string; avatar: string },
  text: string,
): Promise<PostComment> {
  const commentId = cleanId('cmt');
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId, 'comments', commentId), {
      id: commentId,
      postId,
      authorUid: author.uid,
      authorName: author.name.slice(0, 80),
      authorAvatar: author.avatar.slice(0, 500),
      text: text.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', postId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: commentId,
      authorUsername: author.uid,
      authorName: author.name,
      authorAvatar: author.avatar,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchPostComments(postId: string): Promise<PostComment[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const v = d.data();
      return {
        id: v.id || d.id,
        authorUsername: v.authorUid || '',
        authorName: v.authorName || 'Usuario',
        authorAvatar: v.authorAvatar || DEFAULT_AVATAR,
        text: v.text || '',
        createdAt: v.createdAt instanceof Timestamp ? v.createdAt.toDate().toISOString() : '',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteCloudPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addCloudWallNote(
  author: { uid: string; name: string; avatar: string },
  targetUid: string,
  text: string,
  attachments: AttachmentItem[],
): Promise<void> {
  const noteId = cleanId('wall');
  const path = `wallNotes/${noteId}`;
  try {
    await setDoc(doc(db, 'wallNotes', noteId), {
      id: noteId,
      targetUid,
      authorUid: author.uid,
      authorName: author.name.slice(0, 80),
      authorAvatar: author.avatar.slice(0, 500),
      text: text.trim().slice(0, 4000),
      attachments: attachments.slice(0, 4).map(sanitizeAttachmentForFirestore),
      isPublic: true,
      likesCount: 0,
      repostsCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleCloudWallNoteLike(
  noteId: string,
  myUid: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  const path = `wallNotes/${noteId}/likes/${myUid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'wallNotes', noteId, 'likes', myUid);
    const noteRef = doc(db, 'wallNotes', noteId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(noteRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        userId: myUid,
        noteId,
        createdAt: serverTimestamp(),
      });
      batch.update(noteRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function commentCloudWallNote(
  noteId: string,
  author: { uid: string; name: string; avatar: string },
  text: string,
): Promise<PostComment> {
  const commentId = cleanId('wcmt');
  const path = `wallNotes/${noteId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'wallNotes', noteId, 'comments', commentId), {
      id: commentId,
      noteId,
      authorUid: author.uid,
      authorName: author.name.slice(0, 80),
      authorAvatar: author.avatar.slice(0, 500),
      text: text.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'wallNotes', noteId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: commentId,
      authorUsername: author.uid,
      authorName: author.name,
      authorAvatar: author.avatar,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchWallNoteComments(noteId: string): Promise<PostComment[]> {
  const path = `wallNotes/${noteId}/comments`;
  try {
    const q = query(
      collection(db, 'wallNotes', noteId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const v = d.data();
      return {
        id: v.id || d.id,
        authorUsername: v.authorUid || '',
        authorName: v.authorName || 'Usuario',
        authorAvatar: v.authorAvatar || DEFAULT_AVATAR,
        text: v.text || '',
        createdAt: v.createdAt instanceof Timestamp ? v.createdAt.toDate().toISOString() : '',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteCloudWallNote(noteId: string): Promise<void> {
  const path = `wallNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'wallNotes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCloudCharacter(
  uid: string,
  ownerUsername: string,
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
): Promise<string> {
  const id = cleanId('char');
  const path = `characters/${id}`;
  const cleanRelations = (payload.relations || [])
    .map(sanitizeRelationForFirestore)
    .filter((r) => Boolean(r.name))
    .slice(0, 20);
  try {
    await setDoc(doc(db, 'characters', id), {
      id,
      ownerUid: uid,
      ownerUsername: ownerUsername.slice(0, 60),
      name: payload.name.trim().slice(0, 80),
      shortName: payload.name.trim().split(' ')[0].slice(0, 40),
      quote: payload.quote.trim().slice(0, 280),
      iconicQuote: payload.iconicQuote.trim().slice(0, 280),
      race: payload.race.trim().slice(0, 60),
      age: payload.age.trim().slice(0, 40),
      origin: payload.origin.trim().slice(0, 80),
      role: payload.role.trim().slice(0, 60),
      avatar: (payload.avatar.trim() || DEFAULT_AVATAR).slice(0, 500),
      bio: payload.bio.trim().slice(0, 4000),
      likes: payload.likes.map((s) => s.trim().slice(0, 40)).filter(Boolean).slice(0, 15),
      relations: cleanRelations,
      attachments: (payload.attachments || []).slice(0, 4).map(sanitizeAttachmentForFirestore),
      linkUrl: payload.linkUrl.trim().slice(0, 500),
      isPublic: true,
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudCharacter(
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
): Promise<void> {
  const path = `characters/${id}`;
  const cleanRelations = (payload.relations || [])
    .map(sanitizeRelationForFirestore)
    .filter((r) => Boolean(r.name))
    .slice(0, 20);
  try {
    await updateDoc(doc(db, 'characters', id), {
      name: payload.name.trim().slice(0, 80),
      shortName: payload.name.trim().split(' ')[0].slice(0, 40),
      quote: payload.quote.trim().slice(0, 280),
      iconicQuote: payload.iconicQuote.trim().slice(0, 280),
      race: payload.race.trim().slice(0, 60),
      age: payload.age.trim().slice(0, 40),
      origin: payload.origin.trim().slice(0, 80),
      role: payload.role.trim().slice(0, 60),
      avatar: (payload.avatar.trim() || DEFAULT_AVATAR).slice(0, 500),
      bio: payload.bio.trim().slice(0, 4000),
      likes: payload.likes.map((s) => s.trim().slice(0, 40)).filter(Boolean).slice(0, 15),
      relations: cleanRelations,
      attachments: (payload.attachments || []).slice(0, 4).map(sanitizeAttachmentForFirestore),
      linkUrl: payload.linkUrl.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudCharacter(id: string): Promise<void> {
  const path = `characters/${id}`;
  try {
    await deleteDoc(doc(db, 'characters', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleCloudCharacterLike(
  charId: string,
  myUid: string,
  emoji: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  const path = `characters/${charId}/likes/${myUid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'characters', charId, 'likes', myUid);
    const charRef = doc(db, 'characters', charId);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(charRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return false;
    } else {
      batch.set(likeRef, {
        userId: myUid,
        charId,
        reaction: emoji.slice(0, 20),
        createdAt: serverTimestamp(),
      });
      batch.update(charRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function commentCloudCharacter(
  charId: string,
  author: { uid: string; name: string; avatar: string },
  text: string,
): Promise<PostComment> {
  const commentId = cleanId('ccmt');
  const path = `characters/${charId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'characters', charId, 'comments', commentId), {
      id: commentId,
      charId,
      authorUid: author.uid,
      authorName: author.name.slice(0, 80),
      authorAvatar: author.avatar.slice(0, 500),
      text: text.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'characters', charId), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: commentId,
      authorUsername: author.uid,
      authorName: author.name,
      authorAvatar: author.avatar,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchCharacterComments(charId: string): Promise<PostComment[]> {
  const path = `characters/${charId}/comments`;
  try {
    const q = query(
      collection(db, 'characters', charId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const v = d.data();
      return {
        id: v.id || d.id,
        authorUsername: v.authorUid || '',
        authorName: v.authorName || 'Usuario',
        authorAvatar: v.authorAvatar || DEFAULT_AVATAR,
        text: v.text || '',
        createdAt: v.createdAt instanceof Timestamp ? v.createdAt.toDate().toISOString() : '',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchMyCharacterReaction(charId: string, myUid: string): Promise<string | null> {
  const path = `characters/${charId}/likes/${myUid}`;
  try {
    const snap = await getDoc(doc(db, 'characters', charId, 'likes', myUid));
    if (!snap.exists()) return null;
    return String(snap.data().reaction || '♡');
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export interface CloudSyncSnapshot {
  rawUsers: Array<{
    uid: string;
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
    isOnline: boolean;
    lastSeenMs: number;
  }>;
  friendships: Array<{
    id: string;
    participants: string[];
    requesterUid: string;
    recipientUid: string;
    status: 'pending' | 'accepted';
  }>;
  follows: Array<{ followerUid: string; targetUid: string }>;
  myFavorites: string[];
  myLinks: { id: number; title: string; url: string }[];
  mySnippets: SnippetItem[];
  directChats: Array<{
    id: string;
    participants: string[];
    lastMessageText: string;
    updatedMs: number;
  }>;
  groupRooms: ChatRoom[];
  communities: Community[];
  wallNotesRaw: Array<{
    id: string;
    targetUid: string;
    authorUid: string;
    authorName: string;
    authorAvatar: string;
    text: string;
    attachments: AttachmentItem[];
    likesCount: number;
    repostsCount: number;
    commentsCount: number;
    time: string;
    createdMs: number;
  }>;
  postsRaw: Array<{
    id: string;
    authorUid: string;
    authorUsername: string;
    authorName: string;
    authorAvatar: string;
    community: string;
    content: string;
    tags: string[];
    attachments: AttachmentItem[];
    repostOf?: PostItem['repostOf'];
    likesCount: number;
    repostsCount: number;
    commentsCount: number;
    time: string;
    createdAtIso: string;
    createdMs: number;
  }>;
  charactersRaw: CharacterWiki[];
  characterCounts: Record<string, { likesCount: number; commentsCount: number }>;
}

export function subscribeLunariaCloud(
  myUid: string,
  onSnapshotChange: (updater: (prev: CloudSyncSnapshot) => CloudSyncSnapshot) => void,
): () => void {
  const unsubs: Array<() => void> = [];

  // 1. All public users (online AND offline)
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users'), where('isPublic', '==', true), limit(100)),
      (snap) => {
        const rawUsers = snap.docs.map((d) => {
          const v = d.data();
          const lastSeen = formatTs(v.lastSeenAt);
          return {
            uid: String(v.uid || d.id),
            username: String(v.username || d.id),
            displayName: String(v.displayName || v.username || 'Usuario'),
            handle: String(v.handle || `@${v.username || d.id}`),
            gender:
              v.gender === 'female' || v.gender === 'male' || v.gender === 'neutral'
                ? (v.gender as UserGender)
                : undefined,
            mbti: String(v.mbti || 'INFP-T ♡'),
            avatar: String(v.avatar || DEFAULT_AVATAR),
            cover: String(v.cover || DEFAULT_COVER),
            quote: String(v.quote || ''),
            meta: String(v.meta || 'Miembro de Lunaria ☾'),
            interests: Array.isArray(v.interests) ? v.interests.map(String) : [],
            isOnline: Boolean(v.isOnline),
            lastSeenMs: lastSeen.ms,
          };
        });
        onSnapshotChange((prev) => ({ ...prev, rawUsers }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    ),
  );

  // 2. Friendships involving current user
  unsubs.push(
    onSnapshot(
      query(collection(db, 'friendships'), where('participants', 'array-contains', myUid), limit(200)),
      (snap) => {
        const friendships = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id || d.id),
            participants: Array.isArray(v.participants) ? v.participants.map(String) : [],
            requesterUid: String(v.requesterUid || ''),
            recipientUid: String(v.recipientUid || ''),
            status: (v.status === 'accepted' ? 'accepted' : 'pending') as 'pending' | 'accepted',
          };
        });
        onSnapshotChange((prev) => ({ ...prev, friendships }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendships'),
    ),
  );

  // 3. Follows graph
  unsubs.push(
    onSnapshot(
      query(collection(db, 'follows'), where('isPublic', '==', true), limit(300)),
      (snap) => {
        const follows = snap.docs.map((d) => {
          const v = d.data();
          return {
            followerUid: String(v.followerUid || ''),
            targetUid: String(v.targetUid || ''),
          };
        });
        onSnapshotChange((prev) => ({ ...prev, follows }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows'),
    ),
  );

  // 4. My favorites
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', myUid, 'favorites'), where('uid', '==', myUid), limit(100)),
      (snap) => {
        const myFavorites = snap.docs.map((d) => String(d.data().targetUid || d.id));
        onSnapshotChange((prev) => ({ ...prev, myFavorites }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${myUid}/favorites`),
    ),
  );

  // 5. My links
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', myUid, 'links'), where('uid', '==', myUid), limit(20)),
      (snap) => {
        const myLinks = snap.docs.map((d) => {
          const v = d.data();
          const numId = Number(String(d.id).replace(/^lnk-/, '')) || Date.now();
          return { id: numId, title: String(v.title || 'Enlace'), url: String(v.url || '') };
        });
        onSnapshotChange((prev) => ({ ...prev, myLinks }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${myUid}/links`),
    ),
  );

  // 6. My snippets
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', myUid, 'snippets'), where('uid', '==', myUid), limit(50)),
      (snap) => {
        const mySnippets: SnippetItem[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id || d.id),
            ownerUsername: myUid,
            trigger: String(v.trigger || '</nota>'),
            label: String(v.label || 'Atajo'),
            template: String(v.template || ''),
            description: 'Atajo guardado en tu nube ✦',
          };
        });
        onSnapshotChange((prev) => ({ ...prev, mySnippets }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${myUid}/snippets`),
    ),
  );

  // 7. Direct 1v1 chats
  unsubs.push(
    onSnapshot(
      query(collection(db, 'directChats'), where('participants', 'array-contains', myUid), limit(50)),
      (snap) => {
        const directChats = snap.docs
          .map((d) => {
            const v = d.data();
            const ts = formatTs(v.updatedAt);
            return {
              id: String(v.id || d.id),
              participants: Array.isArray(v.participants) ? v.participants.map(String) : [],
              lastMessageText: String(v.lastMessageText || ''),
              updatedMs: ts.ms,
            };
          })
          .sort((a, b) => b.updatedMs - a.updatedMs);
        onSnapshotChange((prev) => ({ ...prev, directChats }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directChats'),
    ),
  );

  // 8. Public group rooms
  unsubs.push(
    onSnapshot(
      query(collection(db, 'groupRooms'), where('isPublic', '==', true), limit(30)),
      (snap) => {
        const groupRooms: ChatRoom[] = snap.docs.map((d) => {
          const v = d.data();
          const pmRaw = v.pinnedMessage && typeof v.pinnedMessage === 'object' ? (v.pinnedMessage as Record<string, unknown>) : null;
          const pinnedMessage: PinnedChatMessage | null =
            pmRaw && typeof pmRaw.id === 'string'
              ? {
                  id: String(pmRaw.id),
                  authorName: String(pmRaw.authorName || 'Usuario'),
                  authorAvatar: String(pmRaw.authorAvatar || DEFAULT_AVATAR),
                  text: String(pmRaw.text || ''),
                  time: String(pmRaw.time || ''),
                  pinnedByName: String(pmRaw.pinnedByName || 'Moderación'),
                }
              : null;
          return {
            id: String(v.id || d.id),
            name: String(v.name || 'Sala'),
            online: 1,
            badge: 1,
            avatar: String(v.avatar || DEFAULT_COVER),
            desc: String(v.desc || ''),
            cover: typeof v.cover === 'string' ? v.cover : '',
            accentColor: typeof v.accentColor === 'string' ? v.accentColor : '',
            creatorUid: typeof v.creatorUid === 'string' ? v.creatorUid : '',
            adminUids: Array.isArray(v.adminUids)
              ? v.adminUids.map((x) => String(x)).filter(Boolean)
              : [],
            pinnedMessage,
            threads: Array.isArray(v.threads)
              ? v.threads
                  .filter(
                    (t): t is Record<string, unknown> =>
                      Boolean(t) && typeof t === 'object' && typeof (t as Record<string, unknown>).id === 'string',
                  )
                  .map((t) => ({
                    id: String(t.id),
                    name: String(t.name || 'Hilo'),
                    desc: typeof t.desc === 'string' ? t.desc : '',
                    createdByName: typeof t.createdByName === 'string' ? t.createdByName : '',
                  }))
              : [],
            isDirect: false,
          };
        });
        onSnapshotChange((prev) => ({ ...prev, groupRooms }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'groupRooms'),
    ),
  );

  // 8b. Public roleplay communities
  unsubs.push(
    onSnapshot(
      query(collection(db, 'communities'), where('isPublic', '==', true), limit(40)),
      (snap) => {
        const communities: Community[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id || d.id),
            creatorUid: typeof v.creatorUid === 'string' ? v.creatorUid : '',
            creatorUsername: typeof v.creatorUsername === 'string' ? v.creatorUsername : '',
            name: String(v.name || 'Comunidad'),
            subtitle: String(v.subtitle || ''),
            members: String(v.members || '1 miembro'),
            avatar: String(v.avatar || DEFAULT_COVER),
            bannerQuote: String(v.bannerQuote || ''),
            desc: String(v.desc || ''),
            pinnedRoomIds: Array.isArray(v.pinnedRoomIds)
              ? v.pinnedRoomIds.map((x) => String(x)).filter(Boolean)
              : [],
          };
        });
        onSnapshotChange((prev) => ({ ...prev, communities }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'communities'),
    ),
  );

  // 9. Shared wall notes across user profiles
  unsubs.push(
    onSnapshot(
      query(collection(db, 'wallNotes'), where('isPublic', '==', true), limit(100)),
      (snap) => {
        const wallNotesRaw = snap.docs
          .map((d) => {
            const v = d.data();
            const ts = formatTs(v.createdAt);
            return {
              id: String(v.id || d.id),
              targetUid: String(v.targetUid || ''),
              authorUid: String(v.authorUid || ''),
              authorName: String(v.authorName || 'Usuario'),
              authorAvatar: String(v.authorAvatar || DEFAULT_AVATAR),
              text: String(v.text || ''),
              attachments: Array.isArray(v.attachments) ? (v.attachments as AttachmentItem[]) : [],
              likesCount: typeof v.likesCount === 'number' ? v.likesCount : 0,
              repostsCount: typeof v.repostsCount === 'number' ? v.repostsCount : 0,
              commentsCount: typeof v.commentsCount === 'number' ? v.commentsCount : 0,
              time: ts.label,
              createdMs: ts.ms,
            };
          })
          .sort((a, b) => b.createdMs - a.createdMs);
        onSnapshotChange((prev) => ({ ...prev, wallNotesRaw }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wallNotes'),
    ),
  );

  // 10. Community wall posts
  unsubs.push(
    onSnapshot(
      query(collection(db, 'posts'), where('isPublic', '==', true), limit(80)),
      (snap) => {
        const postsRaw = snap.docs
          .map((d) => {
            const v = d.data();
            const ts = formatTs(v.createdAt);
            return {
              id: String(v.id || d.id),
              authorUid: String(v.authorUid || ''),
              authorUsername: String(v.authorUsername || v.authorUid || ''),
              authorName: String(v.authorName || 'Usuario'),
              authorAvatar: String(v.authorAvatar || DEFAULT_AVATAR),
              community: String(v.community || 'En Mi Mundo ♡'),
              content: String(v.content || ''),
              tags: Array.isArray(v.tags) ? v.tags.map(String) : [],
              attachments: Array.isArray(v.attachments) ? (v.attachments as AttachmentItem[]) : [],
              repostOf: v.repostOf as PostItem['repostOf'] | undefined,
              likesCount: typeof v.likesCount === 'number' ? v.likesCount : 0,
              repostsCount: typeof v.repostsCount === 'number' ? v.repostsCount : 0,
              commentsCount: typeof v.commentsCount === 'number' ? v.commentsCount : 0,
              time: ts.label,
              createdAtIso: new Date(ts.ms).toISOString(),
              createdMs: ts.ms,
            };
          })
          .sort((a, b) => b.createdMs - a.createdMs);
        onSnapshotChange((prev) => ({ ...prev, postsRaw }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts'),
    ),
  );

  // 11. Shared character wikis
  unsubs.push(
    onSnapshot(
      query(collection(db, 'characters'), where('isPublic', '==', true), limit(80)),
      (snap) => {
        const characterCounts: Record<string, { likesCount: number; commentsCount: number }> = {};
        const charactersRaw: CharacterWiki[] = snap.docs.map((d) => {
          const v = d.data();
          const cid = String(v.id || d.id);
          characterCounts[cid] = {
            likesCount: typeof v.likesCount === 'number' ? v.likesCount : 0,
            commentsCount: typeof v.commentsCount === 'number' ? v.commentsCount : 0,
          };
          return {
            id: cid,
            ownerUid: String(v.ownerUid || ''),
            ownerUsername: String(v.ownerUsername || v.ownerUid || ''),
            name: String(v.name || 'Personaje'),
            shortName: String(v.shortName || v.name || 'OC'),
            quote: String(v.quote || ''),
            iconicQuote: String(v.iconicQuote || ''),
            race: String(v.race || ''),
            age: String(v.age || ''),
            origin: String(v.origin || ''),
            role: String(v.role || ''),
            avatar: String(v.avatar || DEFAULT_AVATAR),
            bio: String(v.bio || ''),
            likes: Array.isArray(v.likes) ? v.likes.map(String) : [],
            attachments: Array.isArray(v.attachments) ? (v.attachments as AttachmentItem[]) : [],
            linkUrl: String(v.linkUrl || ''),
            relations: Array.isArray(v.relations)
              ? v.relations
                  .map((r: unknown) => {
                    const obj = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
                    return {
                      name: String(obj.name || '').trim(),
                      role: String(obj.role || '').trim() || 'Vínculo',
                      avatar: String(obj.avatar || DEFAULT_AVATAR).trim() || DEFAULT_AVATAR,
                    };
                  })
                  .filter((r) => Boolean(r.name))
              : [],
            notes: '',
          };
        });
        onSnapshotChange((prev) => ({ ...prev, charactersRaw, characterCounts }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'characters'),
    ),
  );

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export function subscribeRoomMessages(
  roomId: string,
  isDirect: boolean,
  onMessages: (msgs: ChatMessage[]) => void,
): () => void {
  const parentColl = isDirect ? 'directChats' : 'groupRooms';
  const path = `${parentColl}/${roomId}/messages`;
  const q = query(collection(db, parentColl, roomId, 'messages'), orderBy('createdAt', 'asc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessage[] = snap.docs.map((d) => {
        const v = d.data();
        const ts = formatTs(v.createdAt);
        return {
          id: String(v.id || d.id),
          authorUsername: String(v.authorUid || ''),
          author: String(v.authorName || 'Usuario'),
          avatar: String(v.authorAvatar || DEFAULT_AVATAR),
          offRol: Boolean(v.offRol),
          time: ts.label,
          text: String(v.text || ''),
          attachments: Array.isArray(v.attachments) ? (v.attachments as AttachmentItem[]) : [],
          threadId: typeof v.threadId === 'string' ? v.threadId : '',
        };
      });
      onMessages(msgs);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function repostCloudPost(
  author: { uid: string; username: string; name: string; avatar: string },
  original: {
    id: string;
    isCloudDoc: boolean;
    author: string;
    avatar: string;
    content: string;
    community: string;
  },
  quote: string,
): Promise<void> {
  await publishCloudPost(author, {
    content: quote.trim(),
    community: original.community || 'En Mi Mundo ♡',
    tags: [],
    attachments: [],
    repostOf: {
      id: original.id,
      author: original.author,
      avatar: original.avatar,
      content: original.content,
      community: original.community,
    },
  });
  if (original.isCloudDoc) {
    const path = `posts/${original.id}`;
    try {
      await updateDoc(doc(db, 'posts', original.id), {
        repostsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function repostCloudWallNote(
  author: { uid: string; username: string; name: string; avatar: string },
  note: { id: string; author: string; avatar: string; text: string },
): Promise<void> {
  await publishCloudPost(author, {
    content: '',
    community: 'Muro compartido ♡',
    tags: [],
    attachments: [],
    repostOf: {
      id: note.id,
      author: note.author,
      avatar: note.avatar,
      content: note.text,
      community: 'Muro de perfil ♡',
    },
  });
  const path = `wallNotes/${note.id}`;
  try {
    await updateDoc(doc(db, 'wallNotes', note.id), {
      repostsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchMyPostReaction(postId: string, myUid: string): Promise<string | null> {
  const path = `posts/${postId}/likes/${myUid}`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', myUid));
    if (!snap.exists()) return null;
    return String(snap.data().reaction || '♡');
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchMyWallNoteLiked(noteId: string, myUid: string): Promise<boolean> {
  const path = `wallNotes/${noteId}/likes/${myUid}`;
  try {
    const snap = await getDoc(doc(db, 'wallNotes', noteId, 'likes', myUid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

