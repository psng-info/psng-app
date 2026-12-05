import { LogOut } from 'lucide-react';
import { teamPhoto } from '@/domain/photos';
import { Avatar } from '@/ui/blocks';
import { useAuth } from '@/auth/useAuth';
import { useCurrentUser } from './CurrentUser';

/** Name und „Abmelden“ in der Kopfzeile. Im Demo-Modus nur der Hinweis. */
export function UserMenu() {
  const { name } = useCurrentUser();
  const { isDemo, signOut } = useAuth();
  return (
    <div className="flex items-center gap-1">
      {!isDemo && name && <Avatar name={name} member size={28} src={teamPhoto(name)} />}
      <span className="text-muted hidden max-w-32 truncate text-sm sm:inline" title={name}>
        {isDemo ? 'Demo-Modus' : name}
      </span>
      {!isDemo && (
        <button
          type="button"
          onClick={() => void signOut()}
          aria-label={`Abmelden (${name})`}
          title="Abmelden"
          className="hover:bg-accent-soft inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium"
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Abmelden</span>
        </button>
      )}
    </div>
  );
}

/** Konto im „Mehr“-Sheet: Name und Abmelden, immer mit Beschriftung. Im Demo-Modus nur der Hinweis. */
export function AccountRow() {
  const { name } = useCurrentUser();
  const { isDemo, signOut } = useAuth();
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 px-3">
      <span className="text-muted flex min-w-0 items-center gap-2" title={name}>
        {!isDemo && name && <Avatar name={name} member size={28} src={teamPhoto(name)} />}
        <span className="truncate">{isDemo ? 'Demo-Modus' : name}</span>
      </span>
      {!isDemo && (
        <button
          type="button"
          onClick={() => void signOut()}
          className="hover:bg-accent-soft inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Abmelden
        </button>
      )}
    </div>
  );
}
