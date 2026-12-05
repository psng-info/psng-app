import { describe, expect, it } from 'vitest';
import { nextOpenStep } from './next';
import type { StepState } from './types';

const step = (key: string, status: StepState['status'], due: Date | null): StepState => ({
  def: { key, label: key, phase: 0, role: 'Koordination', offsetDays: 0 },
  status,
  isAuto: false,
  owner: 'Anna',
  ownerFromLog: false,
  due,
  late: false,
  soon: false,
});

describe('nextOpenStep', () => {
  it('nimmt den offenen Schritt mit der frühesten Fälligkeit', () => {
    const steps = [
      step('A', 'done', new Date(2026, 10, 1)),
      step('B', 'open', new Date(2026, 11, 5)),
      step('C', 'open', new Date(2026, 10, 20)),
      step('D', 'open', null),
    ];
    expect(nextOpenStep({ steps, status: 'fix' })?.def.key).toBe('C');
  });

  it('ohne offenen Schritt oder bei abgesagtem Talk: null', () => {
    expect(nextOpenStep({ steps: [step('A', 'done', new Date())], status: 'fix' })).toBeNull();
    expect(nextOpenStep({ steps: [step('A', 'open', new Date())], status: 'abgesagt' })).toBeNull();
  });
});
