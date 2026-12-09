import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { ThemePreferences, UserGender, UserProfile } from '../types/lunaria';
import { signInWithGoogleFirebase } from '../firebase';

interface AuthGateProps {
  onAuthenticated: (payload: {
    token: string;
    user: UserProfile;
    theme: ThemePreferences;
  }) => void;
  onGoogleCloudAuthenticated?: (fbUser: FirebaseUser) => Promise<void>;
}

const AVATAR_PRESETS = [
  { label: 'Sophie', url: '/assets/lunaria-portraits/asset_5.jpg' },
  { label: 'Lewis', url: '/assets/lunaria-portraits/asset_2.jpg' },
  { label: 'Ópalo', url: '/assets/lunaria-portraits/asset_3.jpg' },
  { label: 'Lucien', url: '/assets/lunaria-portraits/asset_4.jpg' },
];

export function AuthGate({ onAuthenticated, onGoogleCloudAuthenticated }: AuthGateProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [gender, setGender] = useState<UserGender>('female');
  const [password, setPassword] = useState('');
  const [quote, setQuote] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_PRESETS[0].url);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  function handleSelectAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|gif|webp)$/i.test(file.name)) {
      setError('Selecciona una imagen válida (JPG, PNG, WEBP o GIF).');
      e.target.value = '';
      return;
    }
    setError('');
    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
    }
    setPendingAvatarFile(file);
    setPendingAvatarPreview(URL.createObjectURL(file));
  }

  function clearPendingAvatarFile() {
    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
    }
    setPendingAvatarFile(null);
    setPendingAvatarPreview(null);
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const rawAvatar = avatar.trim();
      const normalizedAvatar =
        rawAvatar && !/^https?:\/\//i.test(rawAvatar) && !rawAvatar.startsWith('/')
          ? `https://${rawAvatar}`
          : rawAvatar;

      const payload =
        mode === 'login'
          ? { username, password }
          : {
              username,
              displayName,
              gender,
              password,
              quote,
              avatar: pendingAvatarFile ? AVATAR_PRESETS[0].url : normalizedAvatar,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo completar el acceso.');
        return;
      }

      let finalUser = data.user as UserProfile;
      if (mode === 'register' && pendingAvatarFile && data.token) {
        try {
          const formData = new FormData();
          formData.append('files', pendingAvatarFile);
          const upRes = await fetch('/api/uploads', {
            method: 'POST',
            headers: { Authorization: `Bearer ${data.token}` },
            body: formData,
          });
          const upData = await upRes.json();
          const uploadedUrl = upData?.attachments?.[0]?.url as string | undefined;
          if (upRes.ok && uploadedUrl) {
            const profRes = await fetch('/api/profile', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${data.token}`,
              },
              body: JSON.stringify({ avatar: uploadedUrl }),
            });
            const profData = await profRes.json();
            if (profRes.ok && profData?.user) {
              finalUser = profData.user;
            } else {
              finalUser = { ...finalUser, avatar: uploadedUrl };
            }
          }
        } catch {
          // Account is already created; fallback to preset avatar if upload fails
        }
      }

      onAuthenticated({
        token: data.token,
        user: finalUser,
        theme: data.theme,
      });
    } catch {
      setError('Error de conexión con Lunaria.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleCloudLogin() {
    setError('');
    setGoogleLoading(true);
    try {
      const cred = await signInWithGoogleFirebase();
      if (onGoogleCloudAuthenticated) {
        await onGoogleCloudAuthenticated(cred.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo conectar con Google.');
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <div className="min-h-dvh w-full nocturnal-stars flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-4xl flex flex-col lg:grid lg:grid-cols-12 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-[var(--lunaria-surface)]">
        {/* Left Nocturnal Editorial Banner */}
        <div className="w-full lg:col-span-5 relative nocturnal-stars text-[#FFF5F7] p-4 sm:p-8 flex flex-col justify-between lg:min-h-[240px]">
          <img
            src="/src/assets/images/nocturnal_castle_hero_1796756053063.jpg"
            alt="Castillo nocturno de Lunaria"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="relative z-10 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl text-[#F4C6D5]">☾</span>
              <div>
                <div className="font-serif font-bold text-xl sm:text-2xl tracking-wide">Lunaria</div>
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#F4C6D5]">
                  Crea • Conecta • Rolea
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-2 sm:space-y-3 my-3 sm:my-6">
            <h1 className="font-serif font-bold text-xl sm:text-3xl leading-tight">
              Tu santuario literario bajo la luna rosa.
            </h1>
            <p className="hidden sm:block text-xs sm:text-sm text-[#F4D8E1]/90 leading-relaxed">
              Inicia sesión en la nube compartida para guardar tu usuario, amigos, chats 1v1
              y muros de rol aunque salgas o cambies de dispositivo.
            </p>
          </div>

          <div className="hidden lg:block relative z-10 text-[11px] text-[#F4C6D5]/80">
            ✦ Todos los usuarios quedan guardados para buscarlos y chatear incluso si están desconectados.
          </div>
        </div>

        {/* Right Form */}
        <div className="w-full min-w-0 lg:col-span-7 p-4 sm:p-8 bg-[var(--lunaria-surface)] space-y-4">
          {/* Primary Shared Cloud Sign-In */}
          <div className="p-3.5 rounded-2xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-accent)]/40 space-y-2">
            <button
              type="button"
              disabled={googleLoading}
              onClick={handleGoogleCloudLogin}
              className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[var(--lunaria-accent)] to-[var(--lunaria-accent-2)] text-white font-semibold text-xs sm:text-sm shadow-md hover:brightness-95 transition-all inline-flex items-center justify-center gap-2"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                {googleLoading
                  ? 'Conectando con la nube...'
                  : 'Entrar con Google (Nube compartida) ✦'}
              </span>
            </button>
            <p className="text-[11px] text-center text-[var(--lunaria-ink-muted)] leading-snug">
              Recomendado para jugar entre varias personas: tu cuenta, amigos y chats 1v1 se
              guardan permanentemente en la nube.
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] text-[var(--lunaria-ink-muted)]">
            <div className="flex-1 h-px bg-[var(--lunaria-border)]" />
            <span>o acceso local con usuario y contraseña</span>
            <div className="flex-1 h-px bg-[var(--lunaria-border)]" />
          </div>

          <div className="flex rounded-full p-1 bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 rounded-full text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
                mode === 'login'
                  ? 'bg-[var(--lunaria-accent)] text-white shadow-xs'
                  : 'text-[var(--lunaria-ink-muted)]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Iniciar sesión</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 rounded-full text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
                mode === 'register'
                  ? 'bg-[var(--lunaria-accent)] text-white shadow-xs'
                  : 'text-[var(--lunaria-ink-muted)]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Crear cuenta</span>
            </button>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--lunaria-ink)] mb-1">
                Usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--lunaria-accent)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ej. sophie_luna"
                  autoComplete="username"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-sm text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[var(--lunaria-ink)] mb-1">
                    Nombre visible en Lunaria
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="ej. Sophie Laurent ♡ o Lewis Kennedy"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-sm text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--lunaria-ink)] mb-1.5">
                    ¿Eres hombre o mujer? (para tu saludo de bienvenida)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'female', label: 'Mujer', sub: 'Bienvenida' },
                        { id: 'male', label: 'Hombre', sub: 'Bienvenido' },
                        { id: 'neutral', label: 'Neutro', sub: 'Bienvenide' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGender(opt.id)}
                        className={`px-2.5 py-2 rounded-xl border text-center transition-all ${
                          gender === opt.id
                            ? 'bg-[var(--lunaria-accent)] text-white border-[var(--lunaria-accent)] shadow-xs'
                            : 'bg-[var(--lunaria-blush)] text-[var(--lunaria-ink)] border-[var(--lunaria-border)] hover:border-[var(--lunaria-accent)]'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                        <div
                          className={`text-[10px] leading-tight mt-0.5 ${
                            gender === opt.id ? 'text-white/85' : 'text-[var(--lunaria-ink-muted)]'
                          }`}
                        >
                          {opt.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--lunaria-ink)] mb-1">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--lunaria-accent)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 4 caracteres"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-sm text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-ink)]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[var(--lunaria-ink)] mb-1">
                    Frase de presentación (opcional)
                  </label>
                  <input
                    type="text"
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="“Entre páginas viejas encontré mi hogar...” ✦"
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[var(--lunaria-ink)]">
                    Tu foto de perfil inicial (sube una imagen, pega un enlace o elige un retrato)
                  </label>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*,.gif"
                    onChange={handleSelectAvatarFile}
                    className="hidden"
                  />
                  <div className="p-2.5 rounded-2xl bg-[var(--lunaria-blush)]/70 border border-[var(--lunaria-border)] flex flex-col sm:flex-row items-center gap-2.5">
                    <img
                      src={pendingAvatarPreview || avatar || AVATAR_PRESETS[0].url}
                      alt="Vista previa foto de perfil"
                      className="w-12 h-12 rounded-full object-cover border border-[var(--lunaria-border)] shrink-0"
                    />
                    <div className="flex-1 w-full min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--lunaria-accent)] text-white text-[11px] font-semibold hover:brightness-95"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>
                            {pendingAvatarFile ? 'Cambiar foto adjunta' : 'Subir foto de galería'}
                          </span>
                        </button>
                        {pendingAvatarFile && (
                          <span className="text-[10px] text-[var(--lunaria-accent)] font-medium truncate max-w-[160px]">
                            {pendingAvatarFile.name}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={pendingAvatarFile ? '' : avatar}
                        onChange={(e) => {
                          clearPendingAvatarFile();
                          setAvatar(e.target.value);
                        }}
                        placeholder="O pega el enlace (URL) de tu foto..."
                        className="w-full bg-[var(--lunaria-surface)] border border-[var(--lunaria-border)] rounded-xl px-3 py-1.5 text-xs text-[var(--lunaria-ink)] focus:outline-none focus:border-[var(--lunaria-accent)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    {AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          clearPendingAvatarFile();
                          setAvatar(preset.url);
                        }}
                        className={`p-1.5 rounded-2xl border flex flex-col items-center gap-1 transition-all min-w-0 ${
                          !pendingAvatarFile && avatar === preset.url
                            ? 'border-[var(--lunaria-accent)] bg-[var(--lunaria-blush)] ring-1 ring-[var(--lunaria-accent)]'
                            : 'border-[var(--lunaria-border)]'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover"
                        />
                        <span className="text-[10px] font-medium text-[var(--lunaria-ink)] truncate max-w-full">
                          {preset.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-full bg-[var(--lunaria-dark)] text-[#FFF5F7] font-semibold text-xs sm:text-sm shadow-sm hover:opacity-90 transition-all inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[#F4C6D5]" />
              <span>
                {loading
                  ? 'Ingresando...'
                  : mode === 'login'
                    ? 'Entrar con cuenta local'
                    : 'Crear cuenta local y entrar'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
