import { UserGender } from '../types/lunaria';

export function getWelcomeWord(gender?: UserGender): string {
  if (gender === 'male') return 'Bienvenido';
  if (gender === 'neutral') return 'Bienvenide';
  return 'Bienvenida';
}

export function getConnectedWord(gender?: UserGender): string {
  if (gender === 'male') return 'Conectado';
  if (gender === 'neutral') return 'Conectade';
  return 'Conectada';
}

export function getDefaultBioQuote(gender?: UserGender): string {
  if (gender === 'male') return '“Listo para escribir nuevas historias bajo la luna.” ♡';
  if (gender === 'neutral') return '“List@ para escribir nuevas historias bajo la luna.” ♡';
  return '“Lista para escribir nuevas historias bajo la luna.” ♡';
}
