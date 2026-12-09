import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'lunaria-store.json');
const FIREBASE_CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

let FIREBASE_PROJECT_ID = '';
try {
  const fbCfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8'));
  FIREBASE_PROJECT_ID = typeof fbCfg?.projectId === 'string' ? fbCfg.projectId : '';
} catch {
  FIREBASE_PROJECT_ID = '';
}

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  handle: string;
  gender?: 'female' | 'male' | 'neutral';
  mbti: string;
  avatar: string;
  cover: string;
  quote: string;
  meta: string;
  interests: string[];
  links: { id: number; title: string; url: string }[];
  friends: string[];
  following: string[];
  followers: string[];
  favorites: string[];
  incomingRequests: string[];
  outgoingRequests: string[];
  passwordHash: string;
  passwordSalt: string;
  role: 'user';
  createdAt: string;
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

interface StoreData {
  users: StoredUser[];
  posts: PostItem[];
  wallNotes: WallNoteItem[];
  chatRooms: {
    id: string;
    name: string;
    online: number;
    badge: number;
    avatar: string;
    desc: string;
    cover?: string;
    accentColor?: string;
    creatorUsername?: string;
    adminUsernames?: string[];
    pinnedMessage?: {
      id: string;
      authorName: string;
      authorAvatar: string;
      text: string;
      time: string;
      pinnedByName: string;
    } | null;
    threads?: {
      id: string;
      name: string;
      desc?: string;
      createdByName?: string;
    }[];
    isDirect?: boolean;
    participants?: string[];
  }[];
  chatMessages: Record<
    string,
    {
      id: string;
      authorUsername: string;
      author: string;
      avatar: string;
      offRol: boolean;
      time: string;
      text: string;
      attachments: AttachmentItem[];
      threadId?: string;
    }[]
  >;
  characters: {
    id: string;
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
    relations: { name: string; role: string; avatar: string }[];
    notes: string;
    likesBy?: string[];
    reactions?: Record<string, string[]>;
    comments?: PostComment[];
  }[];
  communities: {
    id: string;
    creatorUsername?: string;
    name: string;
    subtitle: string;
    members: string;
    avatar: string;
    bannerQuote: string;
    desc: string;
    pinnedRoomIds?: string[];
  }[];
  tracks: {
    title: string;
    artist: string;
    cover: string;
  }[];
  snippets: SnippetItem[];
  themesByUser: Record<string, ThemePreferences>;
  sessionSecret?: string;
}

const DEFAULT_THEME: ThemePreferences = {
  presetId: 'rosa-nocturna',
  bgPrimary: '#FBF5F6',
  bgSurface: '#FFFDFD',
  bgBlush: '#F6ECEE',
  bgDark: '#271521',
  textPrimary: '#3D1F31',
  accentPrimary: '#B86B84',
  accentSecondary: '#C98299',
};

const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: 'snip-turno',
    ownerUsername: 'system',
    trigger: '</turno>',
    label: 'Turno Literario',
    description: 'Plantilla compacta con acción, diálogo y nota de ambiente',
    template: '<titulo>Escena Nocturna</titulo>\n*Observa el cielo estrellado en silencio.* —«Las sombras guardan secretos que solo la luna conoce.»\n<cita>El destino espera bajo el umbral.</cita>',
    isDefault: true,
  },
  {
    id: 'snip-carta',
    ownerUsername: 'system',
    trigger: '</carta>',
    label: 'Carta Sellada',
    description: 'Caja ornamental para misivas y diarios breves',
    template: '<caja color="#B86B84"><titulo>Misiva Sellada ☾</titulo>\nQuerido destinatario, te escribo mientras la vela se consume...\n<sep/>\n*Firmado con lacre carmesí.*</caja>',
    isDefault: true,
  },
  {
    id: 'snip-ficha',
    ownerUsername: 'system',
    trigger: '</ficha>',
    label: 'Mini Ficha RP',
    description: 'Resumen compacto de estado y ubicación del personaje',
    template: '<caja color="#8E465E">**Estado:** En escena ✦ **Lugar:** Gran Salón **Humor:** Pensativo</caja>',
    isDefault: true,
  },
  {
    id: 'snip-spoiler',
    ownerUsername: 'system',
    trigger: '</secreto>',
    label: 'Nota Oculta / Spoiler',
    description: 'Bloque desplegable para secretos o aclaraciones off-rol',
    template: '<spoiler titulo="Leer secreto del capítulo">Solo tú sabes lo que ocurrió realmente aquella medianoche.</spoiler>',
    isDefault: true,
  },
];

function createStarterUsers(): StoredUser[] {
  const { salt, hash } = hashPassword(crypto.randomBytes(24).toString('hex'));
  const now = new Date().toISOString();
  return [
    {
      id: 'usr-sophie-rp',
      username: 'sophie_rp',
      displayName: 'Sophie Laurent ♡',
      handle: '@sophie_rp',
      mbti: 'INFP-T ♡',
      avatar: '/assets/lunaria-portraits/asset_5.jpg',
      cover: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
      quote: '“Entre páginas viejas encontré mi hogar bajo la luna rosa.” ✦',
      meta: 'París • Rol Literario & Romance',
      interests: ['Romance Histórico', 'Cartas', 'Café', 'Poesía'],
      links: [{ id: 1, title: 'Playlist de Escenas', url: 'https://open.spotify.com' }],
      friends: ['lewis_rp'],
      following: ['lewis_rp', 'opalo_rp'],
      followers: ['lewis_rp', 'opalo_rp'],
      favorites: ['lewis_rp'],
      incomingRequests: [],
      outgoingRequests: [],
      passwordHash: hash,
      passwordSalt: salt,
      role: 'user',
      createdAt: now,
    },
    {
      id: 'usr-lewis-rp',
      username: 'lewis_rp',
      displayName: 'Lewis Kennedy ♡',
      handle: '@lewis_rp',
      mbti: 'INTJ-A ✦',
      avatar: '/assets/lunaria-portraits/asset_2.jpg',
      cover: '/src/assets/images/hogwarts_library_1796756053313.jpg',
      quote: '“Quizás en otra vida, bajo las mismas estrellas.”',
      meta: 'Londres • Misterio & Drama',
      interests: ['Misterio', 'Bibliotecas', 'Té Negro', 'Turnos Largos'],
      links: [],
      friends: ['sophie_rp'],
      following: ['sophie_rp'],
      followers: ['sophie_rp'],
      favorites: ['sophie_rp'],
      incomingRequests: [],
      outgoingRequests: [],
      passwordHash: hash,
      passwordSalt: salt,
      role: 'user',
      createdAt: now,
    },
    {
      id: 'usr-opalo-rp',
      username: 'opalo_rp',
      displayName: 'Ópalo Vane ☾',
      handle: '@opalo_rp',
      mbti: 'INFJ ☾',
      avatar: '/assets/lunaria-portraits/asset_3.jpg',
      cover: '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
      quote: '“Los cristales recuerdan lo que el corazón olvida.”',
      meta: 'Edimburgo • Fantasía & Tarot',
      interests: ['Fantasía', 'Astrología', 'Academias', 'Magia'],
      links: [],
      friends: [],
      following: ['sophie_rp'],
      followers: ['sophie_rp'],
      favorites: [],
      incomingRequests: [],
      outgoingRequests: [],
      passwordHash: hash,
      passwordSalt: salt,
      role: 'user',
      createdAt: now,
    },
  ];
}

function createInitialStore(): StoreData {
  return {
    users: createStarterUsers(),
    communities: [
      {
        id: 'hogwarts',
        creatorUsername: 'system',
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
        creatorUsername: 'system',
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
        creatorUsername: 'system',
        name: 'Escritores Unidos',
        subtitle: 'Literatura • Lore & Poesía',
        members: '96.1k miembros',
        avatar: '/src/assets/images/hogwarts_library_1796756053313.jpg',
        bannerQuote: '“Las palabras son el puente entre dos mundos.” ✦',
        desc: 'Comparte relatos largos, construcción de mundos, poesía y críticas literarias.',
        pinnedRoomIds: ['biblioteca'],
      },
      {
        id: 'fantasy',
        creatorUsername: 'system',
        name: 'Fantasy World',
        subtitle: 'Alta Fantasía • Reinos',
        members: '65.5k miembros',
        avatar: '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
        bannerQuote: '“Donde las coronas antiguas y los dragones aún despiertan.”',
        desc: 'Reinos antiguos, corte feérica, caballeros y profecías olvidadas.',
        pinnedRoomIds: ['cafe'],
      },
    ],
    characters: [
      {
        id: 'char-lewis',
        ownerUsername: 'system',
        name: 'Lewis Kennedy ♡',
        shortName: 'Lewis',
        quote: '“Quizás en otra vida...” ✦',
        race: 'Humano',
        age: '28 años',
        origin: 'Inglaterra',
        role: 'Esposo',
        avatar: '/assets/lunaria-portraits/asset_2.jpg',
        bio: 'Un hombre reservado, de mirada fría y corazón leal. Lewis es un oficial que ha visto demasiado, pero aún cree en el amor, en la familia y en los pequeños momentos.\n\nSu mayor debilidad... ella. ✦',
        iconicQuote: '“Aún quedan cosas por vivir.”',
        likes: ['El té', 'Los libros', 'Las estrellas'],
        linkUrl: 'https://open.spotify.com',
        relations: [
          { name: 'Sophie', role: 'Esposa ♡', avatar: '/assets/lunaria-portraits/asset_5.jpg' },
          { name: 'Ópalo', role: 'Amigo', avatar: '/assets/lunaria-portraits/asset_3.jpg' },
        ],
        notes: 'Prefiere escenas pausadas de drama histórico, cartas escritas a mano y diálogos profundos.',
      },
      {
        id: 'char-opalo',
        ownerUsername: 'system',
        name: 'Ópalo Vane ♡',
        shortName: 'Ópalo',
        quote: '“Los cristales recuerdan lo que el corazón olvida.” ☾',
        race: 'Hechicera',
        age: '23 años',
        origin: 'Edimburgo',
        role: 'Adivina',
        avatar: '/assets/lunaria-portraits/asset_3.jpg',
        bio: 'Estudiosa de la astrología antigua y recolectora de pociones lunares. Siempre lleva consigo un relicario de plata heredado de su abuela.',
        iconicQuote: '“Las estrellas nunca mienten, solo esperan.”',
        likes: ['La lluvia', 'Las velas', 'El tarot'],
        linkUrl: 'https://pinterest.com',
        relations: [{ name: 'Lewis', role: 'Confidente', avatar: '/assets/lunaria-portraits/asset_2.jpg' }],
        notes: 'Ideal para tramas de misterio mágico y academias.',
      },
      {
        id: 'char-sophie',
        ownerUsername: 'system',
        name: 'Sophie Laurent ♡',
        shortName: 'Sophie',
        quote: '“Entre páginas viejas encontré mi hogar.” ✦',
        race: 'Humana',
        age: '25 años',
        origin: 'París',
        role: 'Bibliotecaria',
        avatar: '/assets/lunaria-portraits/asset_5.jpg',
        bio: 'Restauradora de manuscritos antiguos con un talento especial para descubrir cartas escondidas entre los lomos de los libros.',
        iconicQuote: '“Cada cicatriz es un capítulo sobrevivido.”',
        likes: ['El café', 'La poesía', 'Los gatos'],
        linkUrl: '',
        relations: [],
        notes: 'Disponible para tramas románticas y slice of life.',
      },
      {
        id: 'char-lucien',
        ownerUsername: 'system',
        name: 'Lucien ♡',
        shortName: 'Lucien',
        quote: '“La noche siempre guarda un secreto.” ✦',
        race: 'Humano',
        age: 'Aparenta 28 años',
        origin: 'Desconocido',
        role: 'Confidente',
        avatar: '/assets/lunaria-portraits/asset_4.jpg',
        bio: 'De cabello plateado y mirada verde, Lucien es elegante, reservado y difícil de descifrar. Su presencia parece salida de una historia escrita a medianoche.',
        iconicQuote: '“No todas las sombras esconden monstruos.”',
        likes: ['Los secretos', 'La luna', 'Los libros antiguos'],
        linkUrl: '',
        relations: [],
        notes: 'Ideal para tramas de misterio, romance oscuro y alianzas inesperadas.',
      },
    ],
    tracks: [
      {
        title: 'Love Story (Versión Acústica)',
        artist: 'Taylor Swift',
        cover: '/src/assets/images/sunset_sunflowers_quote_1796756054077.jpg',
      },
      {
        title: 'Nocturne in Plum',
        artist: 'Lunaria Orchestra',
        cover: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
      },
      {
        title: 'Rain Over Shibuya',
        artist: 'Midnight Roleplay OST',
        cover: '/src/assets/images/tokyo_nights_neon_1796756054406.jpg',
      },
    ],
    chatRooms: [
      {
        id: 'hogwarts',
        name: 'Hogwarts RP',
        online: 12,
        badge: 12,
        avatar: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
        desc: 'El Gran Comedor y los pasillos iluminados por antorchas.',
      },
      {
        id: 'amigos',
        name: 'Amigos ♡',
        online: 5,
        badge: 5,
        avatar: '/assets/lunaria-portraits/asset_5.jpg',
        desc: 'Charla off-rol, planeación de tramas y risas nocturnas.',
      },
      {
        id: 'cafe',
        name: 'Charla de café ☕',
        online: 3,
        badge: 3,
        avatar: '/src/assets/images/cozy_rain_cafe_1796756053458.jpg',
        desc: 'Una cafetería acogedora en un día lluvioso.',
      },
      {
        id: 'biblioteca',
        name: 'Rol: La Biblioteca',
        online: 8,
        badge: 8,
        avatar: '/src/assets/images/hogwarts_library_1796756053313.jpg',
        desc: 'Estanterías infinitas, secretos antiguos y susurros entre libros.',
      },
    ],
    chatMessages: {
      hogwarts: [
        {
          id: 'msg-1',
          authorUsername: 'system',
          author: 'Sophie Laurent ♡',
          avatar: '/assets/lunaria-portraits/asset_5.jpg',
          offRol: false,
          time: '21:14',
          text: '*Camina lentamente por el borde de la mesa larga del Gran Comedor mientras las velas flotantes iluminan el techo encantado.* ¿Alguien más escuchó ese rumor sobre la sección prohibida?',
          attachments: [],
        },
        {
          id: 'msg-2',
          authorUsername: 'system',
          author: 'Lewis Kennedy ♡',
          avatar: '/assets/lunaria-portraits/asset_2.jpg',
          offRol: false,
          time: '21:16',
          text: '*Se acerca en silencio con un libro encuadernado en cuero bajo el brazo y le ofrece una leve sonrisa.* **Ten cuidado, Sophie.** Algunos libros prefieren no ser encontrados.',
          attachments: [],
        },
      ],
      amigos: [
        {
          id: 'msg-3',
          authorUsername: 'system',
          author: 'Sophie ♡',
          avatar: '/assets/lunaria-portraits/asset_5.jpg',
          offRol: true,
          time: '20:45',
          text: '// ¡Bienvenidos a Lunaria! Pueden usar </> para insertar plantillas rápidas y adjuntar imágenes, GIFs, videos, docs o .txt ♡',
          attachments: [],
        },
      ],
      cafe: [],
      biblioteca: [],
    },
    posts: [
      {
        id: 'post-1',
        authorUsername: 'system',
        author: 'Sophie ♡',
        avatar: '/assets/lunaria-portraits/asset_5.jpg',
        community: 'En Mi Mundo ♡',
        time: 'Hace 5 min',
        createdAt: new Date(Date.now() - 5 * 60000).toISOString(),
        galleryBadge: '1 / 3',
        content: 'Una luna rosa para los soñadores ✦ ♡\n<cita>Donde cada palabra guarda un destello de medianoche.</cita>',
        attachments: [
          {
            id: 'att-seed-1',
            kind: 'image',
            name: 'castillo-nocturno.jpg',
            mimeType: 'image/jpeg',
            size: 148000,
            url: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
          },
        ],
        tags: ['Lunaria', 'Soñadores', 'Noche'],
        likesBy: ['lewis_demo'],
        reactions: { '♡': ['lewis_demo'], '✦': [], '🌙': [] },
        bookmarksBy: [],
        repostsBy: [],
        comments: [
          {
            id: 'cmt-1',
            authorUsername: 'system',
            authorName: 'Lewis Kennedy ♡',
            authorAvatar: '/assets/lunaria-portraits/asset_2.jpg',
            text: 'Una vista mágica esta noche ✦',
            createdAt: new Date(Date.now() - 3 * 60000).toISOString(),
          },
        ],
      },
      {
        id: 'post-2',
        authorUsername: 'system',
        author: 'Lewis Kennedy ♡',
        avatar: '/assets/lunaria-portraits/asset_2.jpg',
        community: 'En Hogwarts RP',
        time: 'Hace 20 min',
        createdAt: new Date(Date.now() - 20 * 60000).toISOString(),
        galleryBadge: '',
        content: '¿Alguien para un rol literario en la Gran Biblioteca? ✨\n<caja color="#B86B84">**Disponibilidad:** Turnos medianos o largos • **Género:** Misterio & Romance</caja>',
        attachments: [
          {
            id: 'att-seed-2',
            kind: 'image',
            name: 'gran-biblioteca.jpg',
            mimeType: 'image/jpeg',
            size: 162000,
            url: '/src/assets/images/hogwarts_library_1796756053313.jpg',
          },
        ],
        tags: ['Rol', 'Hogwarts', 'Trama'],
        likesBy: [],
        reactions: { '♡': [], '✦': ['sophie_demo'], '🌙': [] },
        bookmarksBy: [],
        repostsBy: [],
        comments: [],
      },
      {
        id: 'post-3',
        authorUsername: 'system',
        author: 'Ópalo Vane ♡',
        avatar: '/assets/lunaria-portraits/asset_3.jpg',
        community: 'En Fantasy World',
        time: 'Hace 1 h',
        createdAt: new Date(Date.now() - 60 * 60000).toISOString(),
        galleryBadge: '',
        content: '¡Nueva trama disponible! Las puertas de la Ciudadela Estelar se abren bajo la luna llena...',
        attachments: [
          {
            id: 'att-seed-3',
            kind: 'image',
            name: 'ciudadela-estelar.jpg',
            mimeType: 'image/jpeg',
            size: 155000,
            url: '/src/assets/images/fantasy_crown_realm_1796756053645.jpg',
          },
        ],
        tags: ['Torneo', 'Fantasy', 'Evento'],
        likesBy: [],
        reactions: { '♡': [], '✦': [], '🌙': [] },
        bookmarksBy: [],
        repostsBy: [],
        comments: [],
      },
    ],
    wallNotes: [
      {
        id: 'wall-1',
        authorUsername: 'system',
        author: 'Sophie ♡',
        avatar: '/assets/lunaria-portraits/asset_5.jpg',
        time: 'Hace 1 h',
        text: 'Qué bonito es existir en un lugar donde también se puede soñar... ♡',
        attachments: [],
        likesBy: [],
        repostsBy: [],
        comments: [],
      },
      {
        id: 'wall-2',
        authorUsername: 'system',
        author: 'Lewis Kennedy ♡',
        avatar: '/assets/lunaria-portraits/asset_2.jpg',
        time: 'Ayer',
        text: 'Gracias por darme vida en tus historias. Siempre tuyo ✦',
        attachments: [],
        likesBy: [],
        repostsBy: [],
        comments: [],
      },
    ],
    snippets: [...DEFAULT_SNIPPETS],
    themesByUser: {},
    sessionSecret: crypto.randomBytes(32).toString('hex'),
  };
}

function normalizeUserSocialFields(u: Partial<StoredUser>): StoredUser {
  return {
    ...(u as StoredUser),
    friends: Array.isArray(u.friends) ? u.friends : [],
    following: Array.isArray(u.following) ? u.following : [],
    followers: Array.isArray(u.followers) ? u.followers : [],
    favorites: Array.isArray(u.favorites) ? u.favorites : [],
    incomingRequests: Array.isArray(u.incomingRequests) ? u.incomingRequests : [],
    outgoingRequests: Array.isArray(u.outgoingRequests) ? u.outgoingRequests : [],
  };
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<StoreData>;
      const base = createInitialStore();
      const loadedUsers = Array.isArray(parsed.users)
        ? parsed.users.map(normalizeUserSocialFields)
        : base.users;
      const existingUsernames = new Set(loadedUsers.map((u) => u.username));
      for (const starter of createStarterUsers()) {
        if (!existingUsernames.has(starter.username)) {
          loadedUsers.push(starter);
        }
      }
      return {
        ...base,
        ...parsed,
        users: loadedUsers,
        posts: Array.isArray(parsed.posts) ? parsed.posts : base.posts,
        wallNotes: Array.isArray(parsed.wallNotes) ? parsed.wallNotes : base.wallNotes,
        chatRooms: Array.isArray(parsed.chatRooms) ? parsed.chatRooms : base.chatRooms,
        chatMessages: parsed.chatMessages || base.chatMessages,
        characters: Array.isArray(parsed.characters) ? parsed.characters : base.characters,
        communities: Array.isArray(parsed.communities) ? parsed.communities : base.communities,
        tracks: Array.isArray(parsed.tracks) ? parsed.tracks : base.tracks,
        snippets: Array.isArray(parsed.snippets) && parsed.snippets.length > 0 ? parsed.snippets : base.snippets,
        themesByUser: parsed.themesByUser || {},
        sessionSecret:
          typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
            ? parsed.sessionSecret
            : base.sessionSecret,
      };
    }
  } catch (err) {
    console.error('Error reading store, initializing fresh store:', err);
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(store: StoreData) {
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

let store: StoreData = loadStore();
if (!store.sessionSecret) {
  store.sessionSecret = crypto.randomBytes(32).toString('hex');
  saveStore(store);
}
const SESSION_SECRET = process.env.SESSION_SECRET || store.sessionSecret;

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface TokenPayload {
  username: string;
  userId: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded.username || !decoded.userId || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < cachedFirebaseCerts.expiresAt && Object.keys(cachedFirebaseCerts.certs).length > 0) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) return {};
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/);
  const maxAgeMs = match ? Number(match[1]) * 1000 : 3600_000;
  cachedFirebaseCerts = { certs, expiresAt: Date.now() + maxAgeMs };
  return certs;
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email?: string } | null> {
  try {
    if (!FIREBASE_PROJECT_ID) return null;
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const validSig = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
    if (!validSig) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp < nowSec
    ) {
      return null;
    }
    return { uid: payload.sub, email: typeof payload.email === 'string' ? payload.email : undefined };
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser) {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = u;
  return {
    ...safe,
    friends: Array.isArray(safe.friends) ? safe.friends : [],
    following: Array.isArray(safe.following) ? safe.following : [],
    followers: Array.isArray(safe.followers) ? safe.followers : [],
    favorites: Array.isArray(safe.favorites) ? safe.favorites : [],
    incomingRequests: Array.isArray(safe.incomingRequests) ? safe.incomingRequests : [],
    outgoingRequests: Array.isArray(safe.outgoingRequests) ? safe.outgoingRequests : [],
  };
}

function formatRoomForUser(room: StoreData['chatRooms'][number], currentUsername: string) {
  if (!room.isDirect || !Array.isArray(room.participants)) return room;
  const partnerUsername =
    room.participants.find((p) => p !== currentUsername) || room.participants[0];
  const partner = store.users.find((u) => u.username === partnerUsername);
  if (!partner) return room;
  return {
    ...room,
    name: partner.displayName,
    avatar: partner.avatar,
    desc: `Chat privado 1v1 con ${partner.handle}`,
  };
}

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed.slice(0, 500);
  const candidate =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) &&
    /^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}/.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeAttachments(raw: unknown): AttachmentItem[] {
  if (!Array.isArray(raw)) return [];
  const allowedKinds = new Set<AttachmentItem['kind']>(['image', 'gif', 'video', 'doc', 'txt', 'link']);
  return raw
    .slice(0, 4)
    .map((item): AttachmentItem | null => {
      if (!item || typeof item !== 'object') return null;
      const a = item as Partial<AttachmentItem>;
      const safeUrl = sanitizeUrl(a.url);
      if (!safeUrl) return null;
      const kind = a.kind && allowedKinds.has(a.kind) ? a.kind : 'link';
      return {
        id: typeof a.id === 'string' ? a.id.slice(0, 40) : `att-${crypto.randomUUID().slice(0, 8)}`,
        kind,
        name: typeof a.name === 'string' ? a.name.slice(0, 120) : 'Archivo',
        mimeType: typeof a.mimeType === 'string' ? a.mimeType.slice(0, 100) : 'application/octet-stream',
        size: typeof a.size === 'number' && Number.isFinite(a.size) ? Math.max(0, a.size) : 0,
        url: safeUrl,
        textPreview: typeof a.textPreview === 'string' ? a.textPreview.slice(0, 3500) : undefined,
      };
    })
    .filter((x): x is AttachmentItem => x !== null);
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Debes iniciar sesión con tu usuario y contraseña.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' });
    return;
  }
  const user = store.users.find((u) => u.id === payload.userId && u.username === payload.username);
  if (!user) {
    res.status(401).json({ error: 'Usuario no encontrado.' });
    return;
  }
  req.authUser = user;
  next();
}

async function requireUploadAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Debes iniciar sesión para adjuntar archivos.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (payload) {
    const user = store.users.find((u) => u.id === payload.userId && u.username === payload.username);
    if (user) {
      req.authUser = user;
      next();
      return;
    }
  }
  const fbClaims = await verifyFirebaseIdToken(token);
  if (fbClaims) {
    next();
    return;
  }
  res.status(401).json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' });
}

const ALLOWED_EXTENSIONS: Record<string, { kind: AttachmentItem['kind']; mimeTypes: string[] }> = {
  '.jpg': { kind: 'image', mimeTypes: ['image/jpeg', 'image/pjpeg'] },
  '.jpeg': { kind: 'image', mimeTypes: ['image/jpeg', 'image/pjpeg'] },
  '.png': { kind: 'image', mimeTypes: ['image/png'] },
  '.webp': { kind: 'image', mimeTypes: ['image/webp'] },
  '.avif': { kind: 'image', mimeTypes: ['image/avif'] },
  '.gif': { kind: 'gif', mimeTypes: ['image/gif'] },
  '.mp4': { kind: 'video', mimeTypes: ['video/mp4'] },
  '.webm': { kind: 'video', mimeTypes: ['video/webm'] },
  '.mov': { kind: 'video', mimeTypes: ['video/quicktime', 'video/mp4'] },
  '.pdf': { kind: 'doc', mimeTypes: ['application/pdf'] },
  '.doc': { kind: 'doc', mimeTypes: ['application/msword', 'application/octet-stream'] },
  '.docx': {
    kind: 'doc',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip',
      'application/octet-stream',
    ],
  },
  '.txt': { kind: 'txt', mimeTypes: ['text/plain', 'application/octet-stream'] },
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeName = `${crypto.randomUUID()}${ALLOWED_EXTENSIONS[ext] ? ext : '.bin'}`;
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 4,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const rule = ALLOWED_EXTENSIONS[ext];
    if (!rule) {
      cb(new Error('Formato no permitido. Usa imágenes, GIF, videos, PDF/DOC/DOCX o TXT.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'lunaria' });
  });

  // --- AUTH: REGISTER & LOGIN ---
  app.post('/api/auth/register', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const quote = typeof req.body?.quote === 'string' ? req.body.quote.trim() : '';
    const avatar = sanitizeUrl(req.body?.avatar) || '/assets/lunaria-portraits/asset_5.jpg';
    const rawGender = req.body?.gender;
    const gender: 'female' | 'male' | 'neutral' =
      rawGender === 'male' || rawGender === 'neutral' ? rawGender : 'female';

    const username = rawUsername.trim().toLowerCase().replace(/^@/, '');
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
      res.status(400).json({
        error: 'El usuario debe tener entre 3 y 30 caracteres (letras, números, ".", "_" o "-").',
      });
      return;
    }
    if (password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
      return;
    }
    if (store.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'Ese nombre de usuario ya está registrado.' });
      return;
    }

    const defaultGenderQuote =
      gender === 'male'
        ? '“Listo para escribir nuevas historias bajo la luna.” ♡'
        : gender === 'neutral'
          ? '“List@ para escribir nuevas historias bajo la luna.” ♡'
          : '“Lista para escribir nuevas historias bajo la luna.” ♡';

    const { salt, hash } = hashPassword(password);
    const newUser: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 12)}`,
      username,
      displayName: (displayName || username).slice(0, 60),
      handle: `@${username}`,
      gender,
      mbti: 'INFP-T ♡',
      avatar,
      cover: '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg',
      quote: (quote || defaultGenderQuote).slice(0, 220),
      meta: 'Miembro de Lunaria ☾',
      interests: ['Roleplay', 'Fantasía', 'Literatura', 'Tramas'],
      links: [],
      friends: [],
      following: [],
      followers: [],
      favorites: [],
      incomingRequests: [],
      outgoingRequests: [],
      passwordHash: hash,
      passwordSalt: salt,
      role: 'user',
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    store.themesByUser[username] = { ...DEFAULT_THEME };
    saveStore(store);

    const token = signToken({
      username: newUser.username,
      userId: newUser.id,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      theme: store.themesByUser[username],
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const username = rawUsername.trim().toLowerCase().replace(/^@/, '');

    if (!username || !password) {
      res.status(400).json({ error: 'Ingresa tu usuario y contraseña.' });
      return;
    }

    const user = store.users.find((u) => u.username === username);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const token = signToken({
      username: user.username,
      userId: user.id,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token,
      user: sanitizeUser(user),
      theme: store.themesByUser[user.username] || DEFAULT_THEME,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    res.json({
      user: sanitizeUser(user),
      theme: store.themesByUser[user.username] || DEFAULT_THEME,
    });
  });

  app.get('/api/catalog', (_req, res) => {
    res.json({
      communities: store.communities,
      tracks: store.tracks,
      defaultSnippets: DEFAULT_SNIPPETS,
      starterCharacters: store.characters.filter((c) => c.ownerUsername === 'system'),
      starterRooms: store.chatRooms.filter((r) => !r.isDirect),
      starterPosts: store.posts.filter((p) => p.authorUsername === 'system'),
    });
  });

  // --- WORLD STATE ---
  app.get('/api/state', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const userSnippets = store.snippets.filter(
      (s) => s.isDefault || s.ownerUsername === user.username,
    );
    const visibleRooms = store.chatRooms
      .filter((r) => !r.isDirect || r.participants?.includes(user.username))
      .map((r) => formatRoomForUser(r, user.username));
    const visibleRoomIds = new Set(visibleRooms.map((r) => r.id));
    const visibleMessages: StoreData['chatMessages'] = {};
    for (const [rid, msgs] of Object.entries(store.chatMessages)) {
      if (visibleRoomIds.has(rid)) {
        visibleMessages[rid] = msgs;
      }
    }
    res.json({
      user: sanitizeUser(user),
      usersDirectory: store.users.map(sanitizeUser),
      theme: store.themesByUser[user.username] || DEFAULT_THEME,
      posts: store.posts,
      wallNotes: store.wallNotes,
      chatRooms: visibleRooms,
      chatMessages: visibleMessages,
      characters: store.characters,
      communities: store.communities,
      tracks: store.tracks,
      snippets: userSnippets,
    });
  });

  // --- USER DIRECTORY SEARCH ---
  app.get('/api/users/search', requireAuth, (req: AuthedRequest, res) => {
    const rawQ = typeof req.query?.q === 'string' ? req.query.q.trim().toLowerCase().replace(/^@/, '') : '';
    const matches = store.users
      .filter((u) => {
        if (!rawQ) return true;
        const hay = `${u.username} ${u.displayName} ${u.handle} ${u.mbti} ${u.quote} ${u.interests.join(' ')}`.toLowerCase();
        return hay.includes(rawQ);
      })
      .slice(0, 40)
      .map(sanitizeUser);
    res.json({ users: matches });
  });

  // --- SOCIAL RELATIONSHIPS: FOLLOW, FAVORITES, FRIEND REQUESTS ---
  app.post('/api/social/follow/:username', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername = String(req.params.username || '').trim().toLowerCase();
    if (!targetUsername || targetUsername === user.username) {
      res.status(400).json({ error: 'Usuario destino no válido.' });
      return;
    }
    const target = store.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    const isFollowing = user.following.includes(targetUsername);
    if (isFollowing) {
      user.following = user.following.filter((x) => x !== targetUsername);
      target.followers = target.followers.filter((x) => x !== user.username);
    } else {
      user.following.push(targetUsername);
      if (!target.followers.includes(user.username)) {
        target.followers.push(user.username);
      }
    }
    saveStore(store);
    res.json({
      user: sanitizeUser(user),
      targetUser: sanitizeUser(target),
      following: !isFollowing,
    });
  });

  app.post('/api/social/favorite/:username', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername = String(req.params.username || '').trim().toLowerCase();
    if (!targetUsername || targetUsername === user.username) {
      res.status(400).json({ error: 'No puedes agregarte a favoritos a ti mismo.' });
      return;
    }
    const target = store.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    const isFav = user.favorites.includes(targetUsername);
    if (isFav) {
      user.favorites = user.favorites.filter((x) => x !== targetUsername);
    } else {
      user.favorites.push(targetUsername);
    }
    saveStore(store);
    res.json({
      user: sanitizeUser(user),
      favorited: !isFav,
    });
  });

  app.post('/api/social/friend-request/:username', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername = String(req.params.username || '').trim().toLowerCase();
    if (!targetUsername || targetUsername === user.username) {
      res.status(400).json({ error: 'Usuario destino no válido.' });
      return;
    }
    const target = store.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }

    if (user.friends.includes(targetUsername)) {
      res.json({ user: sanitizeUser(user), targetUser: sanitizeUser(target), status: 'friends' });
      return;
    }

    // If target already sent us a request, accept mutually
    if (user.incomingRequests.includes(targetUsername)) {
      user.incomingRequests = user.incomingRequests.filter((x) => x !== targetUsername);
      target.outgoingRequests = target.outgoingRequests.filter((x) => x !== user.username);
      if (!user.friends.includes(targetUsername)) user.friends.push(targetUsername);
      if (!target.friends.includes(user.username)) target.friends.push(user.username);
      saveStore(store);
      res.json({ user: sanitizeUser(user), targetUser: sanitizeUser(target), status: 'friends' });
      return;
    }

    if (!user.outgoingRequests.includes(targetUsername)) {
      user.outgoingRequests.push(targetUsername);
    }
    if (!target.incomingRequests.includes(user.username)) {
      target.incomingRequests.push(user.username);
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user), targetUser: sanitizeUser(target), status: 'pending' });
  });

  app.post('/api/social/friend-accept/:username', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername = String(req.params.username || '').trim().toLowerCase();
    const target = store.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    user.incomingRequests = user.incomingRequests.filter((x) => x !== targetUsername);
    target.outgoingRequests = target.outgoingRequests.filter((x) => x !== user.username);
    if (!user.friends.includes(targetUsername)) user.friends.push(targetUsername);
    if (!target.friends.includes(user.username)) target.friends.push(user.username);
    saveStore(store);
    res.json({ user: sanitizeUser(user), targetUser: sanitizeUser(target) });
  });

  app.post('/api/social/friend-reject/:username', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername = String(req.params.username || '').trim().toLowerCase();
    const target = store.users.find((u) => u.username === targetUsername);
    user.incomingRequests = user.incomingRequests.filter((x) => x !== targetUsername);
    user.outgoingRequests = user.outgoingRequests.filter((x) => x !== targetUsername);
    if (target) {
      target.outgoingRequests = target.outgoingRequests.filter((x) => x !== user.username);
      target.incomingRequests = target.incomingRequests.filter((x) => x !== user.username);
    }
    saveStore(store);
    res.json({
      user: sanitizeUser(user),
      targetUser: target ? sanitizeUser(target) : undefined,
    });
  });

  app.post('/api/social/friend-remove/:username', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername = String(req.params.username || '').trim().toLowerCase();
    const target = store.users.find((u) => u.username === targetUsername);
    user.friends = user.friends.filter((x) => x !== targetUsername);
    if (target) {
      target.friends = target.friends.filter((x) => x !== user.username);
    }
    saveStore(store);
    res.json({
      user: sanitizeUser(user),
      targetUser: target ? sanitizeUser(target) : undefined,
    });
  });

  // --- PROFILE & THEME ---
  app.put('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const body = req.body || {};
    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      user.displayName = body.displayName.trim().slice(0, 60);
    }
    if (body.gender === 'female' || body.gender === 'male' || body.gender === 'neutral') {
      user.gender = body.gender;
    }
    if (typeof body.mbti === 'string') {
      user.mbti = body.mbti.trim().slice(0, 24) || 'INFP-T ♡';
    }
    if (typeof body.quote === 'string') {
      user.quote = body.quote.trim().slice(0, 220);
    }
    if (typeof body.meta === 'string') {
      user.meta = body.meta.trim().slice(0, 100);
    }
    const avatarUrl = sanitizeUrl(body.avatar);
    if (avatarUrl) user.avatar = avatarUrl;
    const coverUrl = sanitizeUrl(body.cover);
    if (coverUrl) user.cover = coverUrl;
    if (Array.isArray(body.interests)) {
      user.interests = body.interests
        .map((s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 30) : ''))
        .filter(Boolean)
        .slice(0, 15);
    }
    if (Array.isArray(body.links)) {
      user.links = body.links
        .filter((l: unknown) => l && typeof l === 'object')
        .map((l: { id?: number; title?: string; url?: string }, idx: number) => ({
          id: typeof l.id === 'number' ? l.id : Date.now() + idx,
          title: typeof l.title === 'string' ? l.title.trim().slice(0, 50) : 'Enlace',
          url: sanitizeUrl(l.url),
        }))
        .filter((l: { url: string }) => Boolean(l.url))
        .slice(0, 10);
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.put('/api/theme', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const b = req.body || {};
    const nextTheme: ThemePreferences = {
      presetId: typeof b.presetId === 'string' ? b.presetId.slice(0, 40) : 'custom',
      bgPrimary: sanitizeHexColor(b.bgPrimary, DEFAULT_THEME.bgPrimary),
      bgSurface: sanitizeHexColor(b.bgSurface, DEFAULT_THEME.bgSurface),
      bgBlush: sanitizeHexColor(b.bgBlush, DEFAULT_THEME.bgBlush),
      bgDark: sanitizeHexColor(b.bgDark, DEFAULT_THEME.bgDark),
      textPrimary: sanitizeHexColor(b.textPrimary, DEFAULT_THEME.textPrimary),
      accentPrimary: sanitizeHexColor(b.accentPrimary, DEFAULT_THEME.accentPrimary),
      accentSecondary: sanitizeHexColor(b.accentSecondary, DEFAULT_THEME.accentSecondary),
    };
    store.themesByUser[user.username] = nextTheme;
    saveStore(store);
    res.json({ theme: nextTheme });
  });

  // --- SNIPPETS </> ---
  app.post('/api/snippets', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rawTrigger = typeof req.body?.trigger === 'string' ? req.body.trigger.trim() : '';
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const template = typeof req.body?.template === 'string' ? req.body.template.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';

    let trigger = rawTrigger.toLowerCase().replace(/\s+/g, '-');
    if (!trigger.startsWith('</')) trigger = `</${trigger.replace(/^\/+/, '')}`;
    if (!trigger.endsWith('>')) trigger = `${trigger}>`;

    if (trigger.length < 4 || trigger.length > 32 || !label || !template) {
      res.status(400).json({ error: 'Completa el atajo </nombre>, el título y la plantilla.' });
      return;
    }

    const snippet: SnippetItem = {
      id: `snip-${crypto.randomUUID().slice(0, 10)}`,
      ownerUsername: user.username,
      trigger,
      label: label.slice(0, 50),
      template: template.slice(0, 1500),
      description: (description || 'Atajo personalizado </>').slice(0, 120),
    };
    store.snippets.push(snippet);
    saveStore(store);
    res.status(201).json({ snippet });
  });

  app.delete('/api/snippets/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const snip = store.snippets.find((s) => s.id === req.params.id);
    if (!snip) {
      res.status(404).json({ error: 'Plantilla no encontrada.' });
      return;
    }
    if (snip.isDefault || snip.ownerUsername !== user.username) {
      res.status(403).json({ error: 'Solo puedes eliminar tus propias plantillas.' });
      return;
    }
    store.snippets = store.snippets.filter((s) => s.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true });
  });

  // --- FILE UPLOADS (IMAGES, GIF, VIDEO, DOCS, TXT) ---
  app.post('/api/uploads', requireUploadAuth, (req: AuthedRequest, res) => {
    upload.array('files', 4)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'No se pudo subir el archivo.' });
        return;
      }
      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        res.status(400).json({ error: 'Selecciona al menos un archivo.' });
        return;
      }

      const attachments: AttachmentItem[] = files.map((file) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const rule = ALLOWED_EXTENSIONS[ext] || { kind: 'doc', mimeTypes: ['application/octet-stream'] };
        let textPreview: string | undefined;
        if (rule.kind === 'txt') {
          try {
            const raw = fs.readFileSync(file.path, 'utf8');
            textPreview = raw.slice(0, 3500);
          } catch {
            textPreview = undefined;
          }
        }
        return {
          id: `att-${crypto.randomUUID().slice(0, 10)}`,
          kind: rule.kind,
          name: path.basename(file.originalname || file.filename).slice(0, 120),
          mimeType: file.mimetype || rule.mimeTypes[0],
          size: file.size,
          url: `/api/uploads/${file.filename}`,
          textPreview,
        };
      });

      res.status(201).json({ attachments });
    });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.[a-z0-9]{1,8}$/.test(filename)) {
      res.status(400).json({ error: 'Nombre de archivo inválido.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Archivo no encontrado.' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (ext === '.doc' || ext === '.docx') {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    }
    res.sendFile(resolved);
  });

  // --- FEED POSTS & WALL INTERACTIONS ---
  app.post('/api/posts', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    const community =
      typeof req.body?.community === 'string' ? req.body.community.trim() : 'En Mi Mundo ♡';
    const attachments = sanitizeAttachments(req.body?.attachments);
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags
          .map((t: unknown) => (typeof t === 'string' ? t.replace(/^#/, '').trim().slice(0, 24) : ''))
          .filter(Boolean)
          .slice(0, 8)
      : ['Lunaria'];
    const voiceCharId = typeof req.body?.voiceCharId === 'string' ? req.body.voiceCharId : 'self';
    const voiceChar =
      voiceCharId !== 'self' ? store.characters.find((c) => c.id === voiceCharId) : undefined;

    if (!content && attachments.length === 0) {
      res.status(400).json({ error: 'Escribe algo o adjunta un archivo para publicar.' });
      return;
    }

    const post: PostItem = {
      id: `post-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      author: voiceChar ? voiceChar.name : user.displayName,
      avatar: voiceChar ? voiceChar.avatar : user.avatar,
      community: community.slice(0, 60) || 'En Mi Mundo ♡',
      time: 'Ahora mismo',
      createdAt: new Date().toISOString(),
      galleryBadge: attachments.length > 1 ? `1 / ${attachments.length}` : '',
      content: content.slice(0, 4000),
      attachments,
      tags: tags.length > 0 ? tags : ['Lunaria'],
      likesBy: [],
      reactions: { '♡': [], '✦': [], '🌙': [] },
      bookmarksBy: [],
      repostsBy: [],
      comments: [],
    };

    store.posts.unshift(post);
    saveStore(store);
    res.status(201).json({ post });
  });

  app.post('/api/posts/:id/react', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }
    const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji : '♡';
    if (!['♡', '✦', '🌙', '🔥'].includes(emoji)) {
      res.status(400).json({ error: 'Reacción no válida.' });
      return;
    }

    if (emoji === '♡') {
      const idx = post.likesBy.indexOf(user.username);
      if (idx >= 0) post.likesBy.splice(idx, 1);
      else post.likesBy.push(user.username);
    }

    if (!post.reactions[emoji]) post.reactions[emoji] = [];
    const rIdx = post.reactions[emoji].indexOf(user.username);
    if (rIdx >= 0) post.reactions[emoji].splice(rIdx, 1);
    else post.reactions[emoji].push(user.username);

    saveStore(store);
    res.json({ post });
  });

  app.post('/api/posts/:id/bookmark', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }
    const idx = post.bookmarksBy.indexOf(user.username);
    if (idx >= 0) post.bookmarksBy.splice(idx, 1);
    else post.bookmarksBy.push(user.username);
    saveStore(store);
    res.json({ post });
  });

  app.post('/api/posts/:id/comment', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Escribe un comentario antes de enviar.' });
      return;
    }
    post.comments.push({
      id: `cmt-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      authorName: user.displayName,
      authorAvatar: user.avatar,
      text: text.slice(0, 1000),
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({ post });
  });

  app.post('/api/posts/:id/repost', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const target = store.posts.find((p) => p.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }
    const quoteText = typeof req.body?.quote === 'string' ? req.body.quote.trim() : '';
    if (!target.repostsBy.includes(user.username)) {
      target.repostsBy.push(user.username);
    }

    const origin = target.repostOf
      ? target.repostOf
      : {
          id: target.id,
          author: target.author,
          avatar: target.avatar,
          content: target.content,
          community: target.community,
        };

    const repostItem: PostItem = {
      id: `post-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      author: user.displayName,
      avatar: user.avatar,
      community: target.community,
      time: 'Repost • Ahora',
      createdAt: new Date().toISOString(),
      galleryBadge: '',
      content: quoteText.slice(0, 1500),
      attachments: target.repostOf ? [] : target.attachments,
      tags: target.tags,
      likesBy: [],
      reactions: { '♡': [], '✦': [], '🌙': [] },
      bookmarksBy: [],
      repostsBy: [],
      repostOf: origin,
      comments: [],
    };

    store.posts.unshift(repostItem);
    saveStore(store);
    res.status(201).json({ post: repostItem, originalPost: target });
  });

  app.delete('/api/posts/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Publicación no encontrada.' });
      return;
    }
    if (post.authorUsername !== user.username && post.authorUsername !== 'system') {
      res.status(403).json({ error: 'Solo puedes eliminar tus propias publicaciones.' });
      return;
    }
    store.posts = store.posts.filter((p) => p.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true, id: req.params.id });
  });

  // --- PROFILE WALL NOTES (INTERACTIVE SHARED ROLEPLAY WALL) ---
  app.post('/api/wall-notes', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const rawTarget =
      typeof req.body?.targetUsername === 'string'
        ? req.body.targetUsername.trim().toLowerCase()
        : user.username;
    const targetUser = store.users.find((u) => u.username === rawTarget) || user;
    const attachments = sanitizeAttachments(req.body?.attachments);
    if (!text && attachments.length === 0) {
      res.status(400).json({ error: 'Escribe un mensaje o adjunta un archivo en el muro.' });
      return;
    }
    const note: WallNoteItem = {
      id: `wall-${crypto.randomUUID().slice(0, 10)}`,
      targetUsername: targetUser.username,
      authorUsername: user.username,
      author: user.displayName,
      avatar: user.avatar,
      time: 'Ahora mismo',
      text: text.slice(0, 2000),
      attachments,
      likesBy: [],
      repostsBy: [],
      comments: [],
    };
    store.wallNotes.unshift(note);
    saveStore(store);
    res.status(201).json({ note });
  });

  app.post('/api/wall-notes/:id/like', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const note = store.wallNotes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Nota no encontrada.' });
      return;
    }
    const idx = note.likesBy.indexOf(user.username);
    if (idx >= 0) note.likesBy.splice(idx, 1);
    else note.likesBy.push(user.username);
    saveStore(store);
    res.json({ note });
  });

  app.post('/api/wall-notes/:id/comment', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const note = store.wallNotes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Nota no encontrada.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Escribe una respuesta.' });
      return;
    }
    note.comments.push({
      id: `wcmt-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      authorName: user.displayName,
      authorAvatar: user.avatar,
      text: text.slice(0, 800),
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({ note });
  });

  app.post('/api/wall-notes/:id/repost', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const note = store.wallNotes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Nota no encontrada.' });
      return;
    }
    if (!note.repostsBy.includes(user.username)) {
      note.repostsBy.push(user.username);
    }
    const sharedPost: PostItem = {
      id: `post-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      author: user.displayName,
      avatar: user.avatar,
      community: 'En Mi Mundo ♡',
      time: 'Desde Mi Muro • Ahora',
      createdAt: new Date().toISOString(),
      galleryBadge: '',
      content: '',
      attachments: note.attachments,
      tags: ['Muro', 'Lunaria'],
      likesBy: [],
      reactions: { '♡': [], '✦': [], '🌙': [] },
      bookmarksBy: [],
      repostsBy: [],
      repostOf: {
        id: note.id,
        author: note.author,
        avatar: note.avatar,
        content: note.text,
        community: 'Mi Muro',
      },
      comments: [],
    };
    store.posts.unshift(sharedPost);
    saveStore(store);
    res.status(201).json({ note, post: sharedPost });
  });

  app.delete('/api/wall-notes/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const note = store.wallNotes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Nota no encontrada.' });
      return;
    }
    if (
      note.authorUsername !== user.username &&
      note.targetUsername !== user.username &&
      note.authorUsername !== 'system'
    ) {
      res.status(403).json({ error: 'Solo puedes eliminar tus propias notas del muro.' });
      return;
    }
    store.wallNotes = store.wallNotes.filter((n) => n.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true, id: req.params.id });
  });

  // --- CHAT ROOMS, 1v1 DIRECT CHATS & ROLEPLAY MESSAGES ---
  app.post('/api/rooms/direct', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const targetUsername =
      typeof req.body?.targetUsername === 'string'
        ? req.body.targetUsername.trim().toLowerCase().replace(/^@/, '')
        : '';
    if (!targetUsername || targetUsername === user.username) {
      res.status(400).json({ error: 'Elige otro usuario para iniciar el chat privado.' });
      return;
    }
    const target = store.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    const participants = [user.username, target.username].sort();
    const roomId = `dm__${participants[0]}__${participants[1]}`;
    let room = store.chatRooms.find((r) => r.id === roomId);
    if (!room) {
      room = {
        id: roomId,
        name: `${user.displayName} & ${target.displayName}`,
        online: 2,
        badge: 2,
        avatar: target.avatar,
        desc: `Chat privado 1v1 entre ${user.handle} y ${target.handle}`,
        isDirect: true,
        participants,
      };
      store.chatRooms.unshift(room);
      if (!store.chatMessages[roomId]) {
        store.chatMessages[roomId] = [];
      }
      saveStore(store);
    }
    res.status(201).json({
      room: formatRoomForUser(room, user.username),
      messages: store.chatMessages[roomId] || [],
    });
  });

  app.post('/api/rooms', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const desc = typeof req.body?.desc === 'string' ? req.body.desc.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Ingresa un nombre para la sala.' });
      return;
    }
    const avatar =
      sanitizeUrl(req.body?.avatar) || '/src/assets/images/fantasy_crown_realm_1796756053645.jpg';
    const cover = sanitizeUrl(req.body?.cover);
    const rawAccent = typeof req.body?.accentColor === 'string' ? req.body.accentColor.trim() : '';
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : '';

    const id = `room-${crypto.randomUUID().slice(0, 8)}`;
    const room = {
      id,
      name: name.slice(0, 60),
      online: 1,
      badge: 1,
      avatar,
      desc: (desc || 'Nueva sala de roleplay en Lunaria.').slice(0, 200),
      cover,
      accentColor,
      creatorUsername: user.username,
      adminUsernames: [],
      pinnedMessage: null,
    };
    store.chatRooms.push(room);
    store.chatMessages[id] = [];
    saveStore(store);
    res.status(201).json({ room });
  });

  app.put('/api/rooms/:roomId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room || room.isDirect) {
      res.status(404).json({ error: 'Sala grupal no encontrada.' });
      return;
    }
    const isOwner = room.creatorUsername === user.username;
    const isAdmin = Array.isArray(room.adminUsernames) && room.adminUsernames.includes(user.username);
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Solo el propietario o los administradores pueden editar esta sala.' });
      return;
    }
    if (typeof req.body?.name === 'string') {
      const nextName = req.body.name.trim();
      if (!nextName) {
        res.status(400).json({ error: 'El nombre de la sala no puede estar vacío.' });
        return;
      }
      room.name = nextName.slice(0, 60);
    }
    if (typeof req.body?.desc === 'string') {
      room.desc = req.body.desc.trim().slice(0, 200);
    }
    if (req.body?.avatar !== undefined) {
      const nextAvatar = sanitizeUrl(req.body.avatar);
      room.avatar = nextAvatar || '/src/assets/images/fantasy_crown_realm_1796756053645.jpg';
    }
    if (req.body?.cover !== undefined) {
      room.cover = sanitizeUrl(req.body.cover);
    }
    if (typeof req.body?.accentColor === 'string') {
      const rawAccent = req.body.accentColor.trim();
      room.accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : '';
    }
    saveStore(store);
    res.json({ room });
  });

  app.put('/api/rooms/:roomId/admins', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room || room.isDirect) {
      res.status(404).json({ error: 'Sala grupal no encontrada.' });
      return;
    }
    if (room.creatorUsername !== user.username) {
      res.status(403).json({ error: 'Solo el propietario (Owner) puede designar administradores.' });
      return;
    }
    const rawAdmins = Array.isArray(req.body?.adminUsernames) ? req.body.adminUsernames : [];
    const cleanAdmins = Array.from(
      new Set(
        rawAdmins
          .map((item: unknown) =>
            typeof item === 'string' ? item.trim().toLowerCase().replace(/^@/, '') : '',
          )
          .filter(
            (uname: string) =>
              Boolean(uname) &&
              uname !== room.creatorUsername &&
              store.users.some((u) => u.username === uname),
          ),
      ),
    ).slice(0, 10) as string[];
    room.adminUsernames = cleanAdmins;
    saveStore(store);
    res.json({ room });
  });

  app.put('/api/rooms/:roomId/pin', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room || room.isDirect) {
      res.status(404).json({ error: 'Sala grupal no encontrada.' });
      return;
    }
    const isOwner = room.creatorUsername === user.username;
    const isAdmin = Array.isArray(room.adminUsernames) && room.adminUsernames.includes(user.username);
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Solo el propietario o los administradores pueden fijar mensajes.' });
      return;
    }
    const messageId =
      typeof req.body?.messageId === 'string' ? req.body.messageId.trim() : '';
    if (!messageId) {
      room.pinnedMessage = null;
      saveStore(store);
      res.json({ room });
      return;
    }
    const msg = (store.chatMessages[roomId] || []).find((m) => m.id === messageId);
    if (!msg) {
      res.status(404).json({ error: 'Mensaje no encontrado en esta sala.' });
      return;
    }
    room.pinnedMessage = {
      id: msg.id,
      authorName: msg.author.slice(0, 80),
      authorAvatar: msg.avatar.slice(0, 512),
      text: (msg.text || 'Archivo adjunto ✦').slice(0, 1000),
      time: msg.time.slice(0, 30),
      pinnedByName: user.displayName.slice(0, 80),
    };
    saveStore(store);
    res.json({ room });
  });

  app.delete('/api/rooms/:roomId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room || room.isDirect) {
      res.status(404).json({ error: 'Sala no encontrada.' });
      return;
    }
    if (['hogwarts', 'amigos', 'cafe', 'biblioteca'].includes(roomId)) {
      res.status(403).json({ error: 'Las salas iniciales de Lunaria no se pueden eliminar.' });
      return;
    }
    if (room.creatorUsername !== user.username) {
      res.status(403).json({ error: 'Solo el propietario puede eliminar esta sala.' });
      return;
    }
    store.chatRooms = store.chatRooms.filter((r) => r.id !== roomId);
    delete store.chatMessages[roomId];
    for (const comm of store.communities) {
      if (Array.isArray(comm.pinnedRoomIds)) {
        comm.pinnedRoomIds = comm.pinnedRoomIds.filter((rid) => rid !== roomId);
      }
    }
    saveStore(store);
    res.json({ ok: true, id: roomId });
  });

  app.post('/api/rooms/:roomId/threads', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room || room.isDirect) {
      res.status(404).json({ error: 'Sala grupal no encontrada.' });
      return;
    }
    const isOwner = room.creatorUsername === user.username;
    const isAdmin = Array.isArray(room.adminUsernames) && room.adminUsernames.includes(user.username);
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Solo el Owner o los administradores pueden crear hilos de lugar.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const desc = typeof req.body?.desc === 'string' ? req.body.desc.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Ingresa un nombre para el hilo o lugar.' });
      return;
    }
    const currentThreads = Array.isArray(room.threads) ? room.threads : [];
    if (currentThreads.length >= 20) {
      res.status(400).json({ error: 'Límite de 20 hilos por sala alcanzado.' });
      return;
    }
    const thread = {
      id: `thr-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 60),
      desc: desc.slice(0, 160),
      createdByName: user.displayName.slice(0, 80),
    };
    room.threads = [...currentThreads, thread];
    saveStore(store);
    res.status(201).json({ room, thread });
  });

  app.delete('/api/rooms/:roomId/threads/:threadId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const threadId = String(req.params.threadId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room || room.isDirect) {
      res.status(404).json({ error: 'Sala grupal no encontrada.' });
      return;
    }
    const isOwner = room.creatorUsername === user.username;
    const isAdmin = Array.isArray(room.adminUsernames) && room.adminUsernames.includes(user.username);
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Solo el Owner o los administradores pueden eliminar hilos.' });
      return;
    }
    room.threads = (room.threads || []).filter((t) => t.id !== threadId);
    if (Array.isArray(store.chatMessages[roomId])) {
      store.chatMessages[roomId] = store.chatMessages[roomId].filter((m) => m.threadId !== threadId);
    }
    saveStore(store);
    res.json({ room });
  });

  // --- COMMUNITIES (CREATE, EDIT, PIN GROUP ROOMS) ---
  app.post('/api/communities', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Ingresa un nombre para la comunidad.' });
      return;
    }
    const subtitle =
      (typeof req.body?.subtitle === 'string' ? req.body.subtitle.trim() : '') ||
      'Comunidad de rol • Lunaria';
    const bannerQuote =
      (typeof req.body?.bannerQuote === 'string' ? req.body.bannerQuote.trim() : '') ||
      '“Un nuevo universo listo para explorar.” ✦';
    const desc =
      (typeof req.body?.desc === 'string' ? req.body.desc.trim() : '') ||
      'Comunidad abierta para tramas, salas grupales e hilos de lugares.';
    const avatar =
      sanitizeUrl(req.body?.avatar) || '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg';
    const validGroupRoomIds = new Set(store.chatRooms.filter((r) => !r.isDirect).map((r) => r.id));
    const pinnedRoomIds = Array.isArray(req.body?.pinnedRoomIds)
      ? Array.from(
          new Set(
            req.body.pinnedRoomIds
              .map((x: unknown) => String(x).trim())
              .filter((rid: string) => validGroupRoomIds.has(rid)),
          ),
        ).slice(0, 15) as string[]
      : [];

    const community = {
      id: `comm-${crypto.randomUUID().slice(0, 8)}`,
      creatorUsername: user.username,
      name: name.slice(0, 60),
      subtitle: subtitle.slice(0, 80),
      members: '1 miembro',
      avatar,
      bannerQuote: bannerQuote.slice(0, 200),
      desc: desc.slice(0, 400),
      pinnedRoomIds,
    };
    store.communities.unshift(community);
    saveStore(store);
    res.status(201).json({ community });
  });

  app.put('/api/communities/:communityId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const communityId = String(req.params.communityId || '');
    const comm = store.communities.find((c) => c.id === communityId);
    if (!comm) {
      res.status(404).json({ error: 'Comunidad no encontrada.' });
      return;
    }
    if (comm.creatorUsername !== user.username) {
      res.status(403).json({ error: 'Solo el creador de esta comunidad puede editarla o fijar salas.' });
      return;
    }
    if (typeof req.body?.name === 'string') {
      const nextName = req.body.name.trim();
      if (!nextName) {
        res.status(400).json({ error: 'El nombre de la comunidad no puede estar vacío.' });
        return;
      }
      comm.name = nextName.slice(0, 60);
    }
    if (typeof req.body?.subtitle === 'string') {
      comm.subtitle = req.body.subtitle.trim().slice(0, 80);
    }
    if (typeof req.body?.bannerQuote === 'string') {
      comm.bannerQuote = req.body.bannerQuote.trim().slice(0, 200);
    }
    if (typeof req.body?.desc === 'string') {
      comm.desc = req.body.desc.trim().slice(0, 400);
    }
    if (req.body?.avatar !== undefined) {
      comm.avatar =
        sanitizeUrl(req.body.avatar) || '/src/assets/images/nocturnal_castle_hero_1796756053063.jpg';
    }
    if (Array.isArray(req.body?.pinnedRoomIds)) {
      const validGroupRoomIds = new Set(store.chatRooms.filter((r) => !r.isDirect).map((r) => r.id));
      comm.pinnedRoomIds = Array.from(
        new Set(
          req.body.pinnedRoomIds
            .map((x: unknown) => String(x).trim())
            .filter((rid: string) => validGroupRoomIds.has(rid)),
        ),
      ).slice(0, 15) as string[];
    }
    saveStore(store);
    res.json({ community: comm });
  });

  app.delete('/api/communities/:communityId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const communityId = String(req.params.communityId || '');
    const comm = store.communities.find((c) => c.id === communityId);
    if (!comm) {
      res.status(404).json({ error: 'Comunidad no encontrada.' });
      return;
    }
    if (['hogwarts', 'tokyo', 'escritores', 'fantasy'].includes(communityId)) {
      res.status(403).json({ error: 'Las comunidades iniciales de Lunaria no se pueden eliminar.' });
      return;
    }
    if (comm.creatorUsername !== user.username) {
      res.status(403).json({ error: 'Solo el creador puede eliminar esta comunidad.' });
      return;
    }
    store.communities = store.communities.filter((c) => c.id !== communityId);
    saveStore(store);
    res.json({ ok: true, id: communityId });
  });

  app.delete('/api/rooms/:roomId/messages/:messageId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const messageId = String(req.params.messageId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room) {
      res.status(404).json({ error: 'Sala no encontrada.' });
      return;
    }
    const msgs = store.chatMessages[roomId] || [];
    const target = msgs.find((m) => m.id === messageId);
    if (!target) {
      res.status(404).json({ error: 'Mensaje no encontrado.' });
      return;
    }
    const isOwner = !room.isDirect && room.creatorUsername === user.username;
    const isAdmin =
      !room.isDirect &&
      Array.isArray(room.adminUsernames) &&
      room.adminUsernames.includes(user.username);
    if (target.authorUsername !== user.username && !isOwner && !isAdmin) {
      res.status(403).json({ error: 'No tienes permiso para eliminar este mensaje.' });
      return;
    }
    store.chatMessages[roomId] = msgs.filter((m) => m.id !== messageId);
    if (room.pinnedMessage?.id === messageId) {
      room.pinnedMessage = null;
    }
    saveStore(store);
    res.json({ ok: true, room: formatRoomForUser(room, user.username) });
  });

  app.post('/api/rooms/:roomId/messages', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const roomId = String(req.params.roomId || '');
    const room = store.chatRooms.find((r) => r.id === roomId);
    if (!room) {
      res.status(404).json({ error: 'Sala no encontrada.' });
      return;
    }
    if (room.isDirect && !room.participants?.includes(user.username)) {
      res.status(403).json({ error: 'No tienes acceso a este chat privado.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const offRol = Boolean(req.body?.offRol) || text.startsWith('//');
    const speakerId = typeof req.body?.speakerId === 'string' ? req.body.speakerId : 'self';
    const rawThreadId = typeof req.body?.threadId === 'string' ? req.body.threadId.trim() : '';
    const threadId =
      !room.isDirect &&
      rawThreadId &&
      Array.isArray(room.threads) &&
      room.threads.some((t) => t.id === rawThreadId)
        ? rawThreadId
        : '';
    const attachments = sanitizeAttachments(req.body?.attachments);
    const simulate = Boolean(req.body?.simulate);

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    let msgAuthor = user.displayName;
    let msgAvatar = user.avatar;
    let msgText = text;

    if (simulate) {
      msgAuthor = 'Ópalo Vane ♡';
      msgAvatar = '/assets/lunaria-portraits/asset_3.jpg';
      msgText =
        '*Observa el reflejo de la luna a través del ventanal gótico mientras sostiene su taza de té tibio.* **Las cartas anunciaron que esta noche cambiaría el destino de todos.**';
    } else {
      if (!text && attachments.length === 0) {
        res.status(400).json({ error: 'Escribe un turno o adjunta un archivo.' });
        return;
      }
      const ch = speakerId !== 'self' ? store.characters.find((c) => c.id === speakerId) : undefined;
      if (ch) {
        msgAuthor = ch.name;
        msgAvatar = ch.avatar;
      }
    }

    const message = {
      id: `msg-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      author: msgAuthor,
      avatar: msgAvatar,
      offRol,
      time,
      text: msgText.slice(0, 4000),
      attachments,
      ...(threadId ? { threadId } : {}),
    };

    if (!store.chatMessages[roomId]) store.chatMessages[roomId] = [];
    store.chatMessages[roomId].push(message);
    saveStore(store);
    res.status(201).json({ message });
  });

  function sanitizeRelations(raw: unknown) {
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
        const role = typeof obj.role === 'string' ? obj.role.trim().slice(0, 80) : '';
        const avatar = sanitizeUrl(obj.avatar) || '/assets/lunaria-portraits/asset_5.jpg';
        return { name, role: role || 'Vínculo', avatar };
      })
      .filter((r) => Boolean(r.name))
      .slice(0, 20);
  }

  // --- CHARACTER WIKIS ---
  app.post('/api/characters', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del personaje es obligatorio.' });
      return;
    }
    const char = {
      id: `char-${crypto.randomUUID().slice(0, 10)}`,
      ownerUsername: user.username,
      name: name.slice(0, 60),
      shortName: name.split(' ')[0].slice(0, 24),
      quote: (typeof req.body?.quote === 'string' ? req.body.quote.trim() : '') || '“Una nueva historia comienza...” ✦',
      race: (typeof req.body?.race === 'string' ? req.body.race.trim() : '') || 'Humano',
      age: (typeof req.body?.age === 'string' ? req.body.age.trim() : '') || 'Desconocida',
      origin: (typeof req.body?.origin === 'string' ? req.body.origin.trim() : '') || 'Lunaria',
      role: (typeof req.body?.role === 'string' ? req.body.role.trim() : '') || 'Viajero',
      avatar: sanitizeUrl(req.body?.avatar) || '/assets/lunaria-portraits/asset_5.jpg',
      bio: (typeof req.body?.bio === 'string' ? req.body.bio.trim() : '') || 'Personaje listo para aventurarse en Lunaria.',
      iconicQuote:
        (typeof req.body?.iconicQuote === 'string' ? req.body.iconicQuote.trim() : '') ||
        (typeof req.body?.quote === 'string' ? req.body.quote.trim() : '') ||
        '“Cada página guarda un secreto.”',
      likes: Array.isArray(req.body?.likes)
        ? req.body.likes.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 8)
        : ['Las estrellas', 'Los relatos'],
      linkUrl: sanitizeUrl(req.body?.linkUrl),
      attachments: sanitizeAttachments(req.body?.attachments),
      relations: sanitizeRelations(req.body?.relations),
      notes: 'Creado en Lunaria.',
      likesBy: [],
      reactions: { '♡': [], '✦': [], '🌙': [], '🔥': [] },
      comments: [],
    };
    store.characters.push(char);
    saveStore(store);
    res.status(201).json({ character: char });
  });

  app.put('/api/characters/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ch = store.characters.find((c) => c.id === req.params.id);
    if (!ch) {
      res.status(404).json({ error: 'Ficha de personaje no encontrada.' });
      return;
    }
    if (ch.ownerUsername !== user.username && ch.ownerUsername !== 'system') {
      res.status(403).json({ error: 'Solo puedes editar tus propias wikis.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del personaje es obligatorio.' });
      return;
    }
    ch.name = name.slice(0, 60);
    ch.shortName = name.split(' ')[0].slice(0, 24);
    ch.quote =
      (typeof req.body?.quote === 'string' ? req.body.quote.trim() : '') ||
      '“Una nueva historia comienza...” ✦';
    ch.race = (typeof req.body?.race === 'string' ? req.body.race.trim() : '') || 'Humano';
    ch.age = (typeof req.body?.age === 'string' ? req.body.age.trim() : '') || 'Desconocida';
    ch.origin = (typeof req.body?.origin === 'string' ? req.body.origin.trim() : '') || 'Lunaria';
    ch.role = (typeof req.body?.role === 'string' ? req.body.role.trim() : '') || 'Viajero';
    const nextAvatar = sanitizeUrl(req.body?.avatar);
    if (nextAvatar) ch.avatar = nextAvatar;
    ch.bio =
      (typeof req.body?.bio === 'string' ? req.body.bio.trim() : '') ||
      'Personaje listo para aventurarse en Lunaria.';
    ch.iconicQuote =
      (typeof req.body?.iconicQuote === 'string' ? req.body.iconicQuote.trim() : '') || ch.quote;
    if (Array.isArray(req.body?.likes)) {
      ch.likes = req.body.likes
        .map((s: unknown) => String(s).trim())
        .filter(Boolean)
        .slice(0, 12);
    }
    if (Array.isArray(req.body?.attachments)) {
      ch.attachments = sanitizeAttachments(req.body.attachments);
    }
    if (Array.isArray(req.body?.relations)) {
      ch.relations = sanitizeRelations(req.body.relations);
    }
    if (typeof req.body?.linkUrl === 'string') {
      ch.linkUrl = sanitizeUrl(req.body.linkUrl);
    }
    if (typeof req.body?.notes === 'string') {
      ch.notes = req.body.notes.trim().slice(0, 500);
    }
    saveStore(store);
    res.json({ character: ch });
  });

  app.post('/api/characters/:id/react', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ch = store.characters.find((c) => c.id === req.params.id);
    if (!ch) {
      res.status(404).json({ error: 'Ficha de personaje no encontrada.' });
      return;
    }
    const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji : '♡';
    if (!['♡', '✦', '🌙', '🔥'].includes(emoji)) {
      res.status(400).json({ error: 'Reacción no válida.' });
      return;
    }
    if (!ch.likesBy) ch.likesBy = [];
    if (!ch.reactions) ch.reactions = { '♡': [], '✦': [], '🌙': [], '🔥': [] };

    if (emoji === '♡') {
      const idx = ch.likesBy.indexOf(user.username);
      if (idx >= 0) ch.likesBy.splice(idx, 1);
      else ch.likesBy.push(user.username);
    }

    if (!ch.reactions[emoji]) ch.reactions[emoji] = [];
    const rIdx = ch.reactions[emoji].indexOf(user.username);
    if (rIdx >= 0) ch.reactions[emoji].splice(rIdx, 1);
    else ch.reactions[emoji].push(user.username);

    saveStore(store);
    res.json({ character: ch });
  });

  app.post('/api/characters/:id/comment', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ch = store.characters.find((c) => c.id === req.params.id);
    if (!ch) {
      res.status(404).json({ error: 'Ficha de personaje no encontrada.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Escribe un comentario antes de enviar.' });
      return;
    }
    if (!ch.comments) ch.comments = [];
    ch.comments.push({
      id: `ccmt-${crypto.randomUUID().slice(0, 10)}`,
      authorUsername: user.username,
      authorName: user.displayName,
      authorAvatar: user.avatar,
      text: text.slice(0, 1000),
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.json({ character: ch });
  });

  app.delete('/api/characters/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const ch = store.characters.find((c) => c.id === req.params.id);
    if (!ch) {
      res.status(404).json({ error: 'Ficha de personaje no encontrada.' });
      return;
    }
    if (ch.ownerUsername !== user.username && ch.ownerUsername !== 'system') {
      res.status(403).json({ error: 'Solo puedes eliminar tus propias wikis.' });
      return;
    }
    store.characters = store.characters.filter((c) => c.id !== req.params.id);
    saveStore(store);
    res.json({ ok: true, id: req.params.id });
  });

  // --- SHUI BUNNY GUIDE ASSISTANT (GEMINI SERVER-SIDE) ---
  const SHUI_SYSTEM_INSTRUCTION = `Eres Shui, un tierno y sabio conejito blanco guía de la comunidad Lunaria ("Lunaria — Crea • Conecta • Rolea ♡").
Tu misión es orientar con calidez, claridad y paciencia a los usuarios nuevos para resolver cualquier duda sobre cómo usar la plataforma y empezar a rolear.

Personalidad y estilo:
- Habla siempre en español claro, cercano, amigable y acogedor, con algún toque sutil de conejito o noche estrellada (como 🐇, ☾ o ✦, sin exagerar).
- Sé práctico y conciso: ve directo al paso a paso (2 a 5 puntos cortos o párrafos breves).
- Adapta el saludo al género del usuario si se te indica (hombre -> bienvenido/listo, mujer -> bienvenida/lista, neutro -> bienvenide/liste).
- No inventes funciones que no existen en Lunaria. Si algo no existe, dilo con amabilidad.

Guía exacta de Lunaria (lo que SÍ existe en la app):
1. **Inicio (Muro Global)**:
   - Publica historias, anuncios de rol o búsquedas de trama.
   - Puedes publicar como tú mismo o elegir hablar usando la voz de cualquiera de tus personajes creados (Wikis).
   - Soporta etiquetas # (hashtags), adjuntar imágenes, GIFs, videos, PDF/DOC/TXT, reacciones (♡, ✦, 🌙, 🔥), favoritos, comentarios y compartir/repostear.
2. **Comunidades, Salas e Hilos de lugares**:
   - En **Comunidades** puedes explorar universos o crear tu propia comunidad con el botón "+ Crear Comunidad".
   - El creador de una comunidad puede fijar salas grupales dentro de ella (hasta 15 salas) o crear una sala nueva y fijarla ahí mismo.
   - Al entrar a una sala grupal desde **Comunidades** o **Chats**, arriba verás la barra de **Hilos / Lugares**: además del canal **General**, el propietario (Owner) o administradores de la sala pueden crear hilos para distintos lugares (por ejemplo: Comunidad Atlas -> Sala Armetis -> Hilo Academia Polaris).
3. **Chats (Salas Grupales y Privados 1v1)**:
   - Puedes rolear **In-Rol** o activar **Off-Rol** (botón Off-Rol o empezando el mensaje con \`//\`).
   - Cambia quién habla arriba del cuadro de texto (tú o uno de tus personajes de Wiki).
   - Usa formato narrativo: \`*acción*\`, \`**negrita**\`, \`<titulo>...</titulo>\`, \`<cita>...</cita>\`, \`<caja color="#B86B84">...</caja>\`, \`<spoiler titulo="...">...</spoiler>\` y \`<sep/>\`.
   - Usa el botón **</>** para insertar plantillas rápidas (\`</turno>\`, \`</carta>\`, \`</ficha>\`, \`</secreto>\`) o crear tus propios atajos.
   - El Owner de una sala grupal puede editar nombre/descripción/foto/portada/color, designar administradores, fijar mensajes arriba de la sala y crear hilos de lugares.
4. **Wikis (Fichas de Personaje)**:
   - En **Wikis** creas y editas fichas con foto (subida desde galería o enlace), datos (raza, edad, origen, rol), biografía con formato (\`<titulo>\`, \`<cita>\`, etc.), galería de imágenes, sección de **Relaciones** editables con otros personajes, reacciones y comentarios.
5. **Usuarios, Amigos, Seguidores y Perfil**:
   - Pulsa **Usuarios** en la barra superior para buscar a cualquier persona (esté en línea o desconectada).
   - Desde la tarjeta o perfil de un usuario puedes enviar **Solicitud de amistad**, **Seguir**, añadir a **Favoritos**, dejar notas en su **Muro** o abrir un **Chat privado 1v1**.
   - En **Mi Perfil** puedes cambiar tu foto de perfil y portada (subiendo archivo o pegando enlace), frase, intereses, enlaces y género de bienvenida.
   - En **Colores** (barra superior) puedes personalizar la paleta visual de Lunaria.`;

  app.post('/api/shui/chat', requireUploadAuth, async (req: AuthedRequest, res) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Shui aún no tiene conectada su magia de Gemini. Revisa la clave GEMINI_API_KEY en Settings > Secrets.',
      });
      return;
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawMessage) {
      res.status(400).json({ error: 'Escribe tu pregunta para que Shui pueda ayudarte.' });
      return;
    }

    const activeView =
      typeof req.body?.activeView === 'string' ? req.body.activeView.slice(0, 30) : 'inicio';
    const userName =
      typeof req.body?.userName === 'string' && req.body.userName.trim()
        ? req.body.userName.trim().slice(0, 60)
        : req.authUser?.displayName || 'viajero';
    const userGender =
      req.body?.userGender === 'male' ||
      req.body?.userGender === 'female' ||
      req.body?.userGender === 'neutral'
        ? req.body.userGender
        : 'neutral';

    type ShuiHistoryTurn = { role: 'user' | 'model'; parts: { text: string }[] };
    const rawHistory: unknown[] = Array.isArray(req.body?.history) ? req.body.history : [];
    const safeHistory: ShuiHistoryTurn[] = rawHistory
      .slice(-10)
      .map((turn: unknown): ShuiHistoryTurn | null => {
        if (!turn || typeof turn !== 'object') return null;
        const t = turn as { role?: unknown; text?: unknown };
        const role: 'user' | 'model' | null =
          t.role === 'model' ? 'model' : t.role === 'user' ? 'user' : null;
        const text = typeof t.text === 'string' ? t.text.trim().slice(0, 1500) : '';
        if (!role || !text) return null;
        return { role, parts: [{ text }] };
      })
      .filter((x: ShuiHistoryTurn | null): x is ShuiHistoryTurn => x !== null);

    const contextPrefix = `[Contexto actual del usuario: nombre="${userName}", género="${userGender}", sección_actual="${activeView}"]\n`;
    const userMessage = `${contextPrefix}${rawMessage.slice(0, 1200)}`;

    const shuiAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const attempts: { model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen'; level: ThinkingLevel }[] = [
      { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.MINIMAL },
      { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.MINIMAL },
      { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW },
    ];

    let lastError: unknown = null;
    for (let i = 0; i < attempts.length; i++) {
      const { model, level } = attempts[i];
      try {
        const response = await Promise.race([
          shuiAi.models.generateContent({
            model,
            contents: [...safeHistory, { role: 'user', parts: [{ text: userMessage }] }],
            config: {
              systemInstruction: SHUI_SYSTEM_INSTRUCTION,
              thinkingConfig: { thinkingLevel: level },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('ETIMEDOUT: Tiempo de espera agotado')), 15000),
          ),
        ]);
        const reply = (response.text || '').trim();
        if (!reply) {
          throw new Error('Respuesta vacía del modelo.');
        }
        res.json({ reply });
        return;
      } catch (err: unknown) {
        lastError = err;
        const errText = err instanceof Error ? err.message : String(err);
        const isTransient =
          errText.includes('503') ||
          errText.includes('UNAVAILABLE') ||
          errText.includes('ETIMEDOUT') ||
          errText.includes('ECONNRESET');
        if (isTransient && i < attempts.length - 1) {
          await new Promise((r) => setTimeout(r, 400 * (i + 1)));
          continue;
        }
        break;
      }
    }

    const msg = lastError instanceof Error ? lastError.message : String(lastError || '');
    console.error('Shui Gemini API error:', msg);
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      res.status(502).json({
        error:
          'No se pudo validar la clave de Gemini. Por favor revisa tu clave en Settings > Secrets.',
      });
      return;
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      res.status(429).json({
        error:
          'Shui está recibiendo muchas consultas en este momento. Intenta de nuevo en unos segundos o revisa tu cuota en Settings > Secrets.',
      });
      return;
    }
    if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('ETIMEDOUT')) {
      res.status(503).json({
        error:
          'El servicio está con mucha demanda en este instante. Dale un par de segundos a Shui e inténtalo de nuevo.',
      });
      return;
    }
    res.status(500).json({
      error: 'Shui tuvo un pequeño tropiezo conectando con la luna. Intenta enviar tu duda otra vez.',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lunaria server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
