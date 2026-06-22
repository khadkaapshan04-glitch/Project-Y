import type { UserProfile } from '../utils/api';

export type PageName = 'home' | 'menu' | 'kitchen' | 'admin';

export type RoleRedirect = (
  user: UserProfile | null
) => PageName;

