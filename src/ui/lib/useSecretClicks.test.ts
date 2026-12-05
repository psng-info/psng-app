import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSecretClicks } from './useSecretClicks';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useSecretClicks', () => {
  it('löst nach 7 Klicks im Zeitfenster aus', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useSecretClicks(fn));
    for (let i = 0; i < 6; i++) result.current();
    expect(fn).not.toHaveBeenCalled();
    result.current();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('zählt nach Ablauf des Zeitfensters neu', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useSecretClicks(fn));
    for (let i = 0; i < 6; i++) result.current();
    vi.advanceTimersByTime(3500);
    result.current();
    expect(fn).not.toHaveBeenCalled();
    for (let i = 0; i < 6; i++) result.current();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('beginnt nach dem Auslösen wieder bei null', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useSecretClicks(fn));
    for (let i = 0; i < 8; i++) result.current();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
