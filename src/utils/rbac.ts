import type { AppRoute, UserRole } from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  pelatih: 'Pelatih',
  atlet: 'Atlet',
  admin: 'Admin Support',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  pelatih: 'Akses Dashboard Pelatih, Rencana Latihan, Risiko Cedera, Tes Performa, Feedback, Pusat Bantuan & Profil',
  atlet: 'Akses Rencana Latihan, Risiko Cedera Pribadi, Tes Performa, Feedback Pelatih, Pusat Bantuan & Profil',
  admin: 'Akses Admin Service Desk (Kanban & Tabel), Detail Tiket, Pusat Bantuan & Profil',
};

export const ROLE_ALLOWED_ROUTES: Record<UserRole, AppRoute[]> = {
  pelatih: ['kesiapan', 'rencana', 'tren', 'tes', 'feedback', 'bantuan', 'buat-tiket', 'detail-tiket', 'profil'],
  atlet: ['rencana', 'tren', 'tes', 'feedback', 'bantuan', 'buat-tiket', 'detail-tiket', 'profil'],
  admin: ['admin-desk', 'bantuan', 'detail-tiket', 'profil'],
};

export const ROLE_DEFAULT_ROUTE: Record<UserRole, AppRoute> = {
  pelatih: 'kesiapan',
  atlet: 'rencana',
  admin: 'admin-desk',
};

export function canAccessRoute(role: UserRole, route: AppRoute): boolean {
  return ROLE_ALLOWED_ROUTES[role].includes(route);
}
