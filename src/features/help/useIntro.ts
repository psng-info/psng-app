import { createContext, useContext } from 'react';

export interface IntroApi {
  /** Der Hinweisstreifen soll erscheinen. */
  noticeVisible: boolean;
  /** „Ausblenden“: dauerhaft für dieses Gerät (localStorage). */
  hideForever: () => void;
  /** „Später“: nur für diese Sitzung (sessionStorage), beim nächsten Start wieder da. */
  hideForSession: () => void;
  openIntro: () => void;
}

export const IntroContext = createContext<IntroApi | null>(null);

export function useIntro(): IntroApi {
  const ctx = useContext(IntroContext);
  if (!ctx) throw new Error('useIntro braucht IntroProvider');
  return ctx;
}
