import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useSetting } from '@/app/settings';
import { Tour } from './Tour';
import { IntroContext, type IntroApi } from './useIntro';

const isHiddenOrShow = (v: string): v is 'show' | 'hidden' => v === 'show' || v === 'hidden';
const isLaterOrNow = (v: string): v is 'now' | 'later' => v === 'now' || v === 'later';

/** Hält den Zustand von „Kurz erklärt“ (geführte Tour) und den Hinweisstreifen. */
export function IntroProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useSetting<'show' | 'hidden'>('psng-intro', 'show', isHiddenOrShow);
  const [later, setLater] = useSetting<'now' | 'later'>(
    'psng-intro-later',
    'now',
    isLaterOrNow,
    'session',
  );

  const hideForever = useCallback(() => setHidden('hidden'), [setHidden]);
  const hideForSession = useCallback(() => setLater('later'), [setLater]);
  const openIntro = useCallback(() => setOpen(true), []);

  const api = useMemo<IntroApi>(
    () => ({
      noticeVisible: hidden !== 'hidden' && later !== 'later',
      hideForever,
      hideForSession,
      openIntro,
    }),
    [hidden, later, hideForever, hideForSession, openIntro],
  );

  return (
    <IntroContext.Provider value={api}>
      {children}
      {open && (
        <Tour
          onClose={() => setOpen(false)}
          // Wer die Tour bis zum Ende gemacht hat, braucht den Streifen nicht mehr.
          onFinished={() => {
            hideForever();
            setOpen(false);
          }}
        />
      )}
    </IntroContext.Provider>
  );
}
