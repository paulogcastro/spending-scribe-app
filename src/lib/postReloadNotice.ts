export const POST_RELOAD_NOTICE_KEY = 'dindin-post-reload-notice-v1';

export interface PostReloadNotice {
  message: string;
  tab?: 'cycle-expenses' | 'planning' | 'settings';
}

export function setPostReloadNotice(notice: PostReloadNotice): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(POST_RELOAD_NOTICE_KEY, JSON.stringify(notice));
  } catch {
    // Ignora falhas de storage efêmero para nunca bloquear reload após migração/backup.
  }
}

export function consumePostReloadNotice(): PostReloadNotice | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(POST_RELOAD_NOTICE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(POST_RELOAD_NOTICE_KEY);
    const parsed = JSON.parse(raw) as Partial<PostReloadNotice>;
    if (!parsed || typeof parsed.message !== 'string' || !parsed.message) return null;
    return {
      message: parsed.message,
      tab: parsed.tab === 'cycle-expenses' || parsed.tab === 'planning' || parsed.tab === 'settings' ? parsed.tab : undefined,
    };
  } catch {
    return null;
  }
}
