// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Timer } from './Timer';

describe('Timer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('đếm ngược mỗi giây và dừng ở 0', () => {
    render(
      <Timer expiresAt="2026-11-27T08:00:02.000Z" serverNow="2026-11-27T08:00:00.000Z" />,
    );
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:02');
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
  });

  it('công bố mốc 5 phút và 1 phút qua role status', () => {
    render(
      <Timer expiresAt="2026-11-27T08:05:00.000Z" serverNow="2026-11-27T08:00:00.000Z" />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Còn 5 phút');
  });

  it('state near bắt đầu ở 5 phút', () => {
    render(
      <Timer
        expiresAt="2026-11-27T08:42:13.000Z"
        serverNow="2026-11-27T08:00:00.000Z"
        state="near"
      />,
    );
    expect(screen.getByRole('timer')).toHaveTextContent('00:05:00');
  });
});
