import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { moodOf } from '@/domain/mood';
import { MoodGauge } from './MoodGauge';

describe('MoodGauge', () => {
  it('beschreibt Wert und Label für Screenreader', () => {
    render(<MoodGauge mood={moodOf([{ text: 'Rückstand', value: -30 }])} />);
    expect(screen.getByRole('img', { name: 'Stimmung: Solide, 70 von 100' })).toBeInTheDocument();
  });
});
