import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/auth/useAuth';
import { teamPhoto } from '@/domain/photos';
import { Avatar } from '@/ui/blocks';
import { useCurrentUser } from './CurrentUser';
import { firstName, shouldShowWelcome } from './welcomeLogic';

type Phase = 'hold' | 'exit' | 'done';

const HOLD_MS = 1400;
const FLY_MS = 900;
const REDUCED_HOLD_MS = 1000;
const REDUCED_FADE_MS = 300;

/**
 * Willkommen-Screen nach einer echten Anmeldung. Die App lädt darunter schon.
 * Klick, Enter, Leertaste oder Esc überspringen.
 */
export function Welcome() {
  const { freshLogin, isDemo } = useAuth();
  const [show] = useState(() =>
    shouldShowWelcome({
      freshLogin: freshLogin === true,
      isDemo,
      search: window.location.search,
    }),
  );
  if (!show) return null;
  return <WelcomeOverlay />;
}

function WelcomeOverlay() {
  const user = useCurrentUser();
  const [phase, setPhase] = useState<Phase>('hold');
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const name = firstName(user.name);

  const skip = useCallback(() => setPhase('done'), []);

  useEffect(() => {
    const exitAfter = reduced ? REDUCED_HOLD_MS : HOLD_MS;
    const exitLength = reduced ? REDUCED_FADE_MS : FLY_MS;
    const t1 = window.setTimeout(() => setPhase('exit'), exitAfter);
    const t2 = window.setTimeout(() => setPhase('done'), exitAfter + exitLength);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);

  if (phase === 'done') return null;
  const exiting = phase === 'exit';
  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={exiting ? true : undefined}
      onClick={skip}
      data-phase={phase}
      className="welcome-overlay"
    >
      <div className="welcome-group">
        <Avatar
          name={user.name}
          member
          src={teamPhoto(user.name)}
          size={176}
          className="welcome-photo"
        />
        <p className="font-display text-fg mt-6 text-[32px] leading-tight font-semibold">
          Willkommen, {name}
        </p>
        <p className="text-muted mt-1 text-sm">PSNG Orga</p>
      </div>
    </div>
  );
}
