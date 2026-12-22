import { useBpsaEnabled } from '@/app/settings';
import { useHasRole } from '@/features/access/CurrentUser';

/** BPSA-Inhalte zeigen und laden? Nur mit Rolle bpsa und nur, wenn sie in den Einstellungen nicht ausgeblendet sind. */
export function useShowBpsa(): boolean {
  const allowed = useHasRole('bpsa');
  const [on] = useBpsaEnabled();
  return allowed && on;
}
