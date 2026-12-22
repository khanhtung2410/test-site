// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Timer } from './Timer';

describe('Timer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('đếm ngược mỗi giây và dừng ở 0', () => {
    render(<Timer expiresAt="2026-11-27T08:00:02.000Z" serverNow="2026-11-27T08:00:00.000Z" />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:02');
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
  });

  it('không hiện 00:00:00 khi vẫn còn dưới một giây', () => {
    render(<Timer expiresAt="2026-11-27T08:00:00.400Z" serverNow="2026-11-27T08:00:00.000Z" />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:01');
    act(() => vi.advanceTimersByTime(600));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:01');
    act(() => vi.advanceTimersByTime(400));
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00');
  });

  it('cập nhật số còn lại khi serverNow đổi mà không cần remount', () => {
    const { rerender } = render(
      <Timer expiresAt="2026-11-27T08:00:10.000Z" serverNow="2026-11-27T08:00:00.000Z" />,
    );
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:10');
    rerender(<Timer expiresAt="2026-11-27T08:00:10.000Z" serverNow="2026-11-27T08:00:05.000Z" />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:05');
  });

  it('công bố mốc 5 phút và 1 phút qua role status', () => {
    render(<Timer expiresAt="2026-11-27T08:05:00.000Z" serverNow="2026-11-27T08:00:00.000Z" />);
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

  it('calls onNear once when the remaining time reaches 300 seconds', () => {
    const onNear = vi.fn();
    render(
      <Timer
        expiresAt="2026-11-27T08:05:01.000Z"
        serverNow="2026-11-27T08:00:00.000Z"
        onNear={onNear}
      />,
    );
    act(() => vi.advanceTimersByTime(2000));
    expect(onNear).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(onNear).toHaveBeenCalledTimes(1);
  });

  it('bắn lại onExpire khi server cấp thêm thời gian sau khi đã chạm 0', () => {
    const onExpire = vi.fn();
    const { rerender } = render(
      <Timer
        expiresAt="2026-11-27T08:00:02.000Z"
        serverNow="2026-11-27T08:00:00.000Z"
        onExpire={onExpire}
      />,
    );
    act(() => vi.advanceTimersByTime(3000));
    expect(onExpire).toHaveBeenCalledTimes(1);

    rerender(
      <Timer
        expiresAt="2026-11-27T08:00:02.000Z"
        serverNow="2026-11-27T08:00:01.000Z"
        onExpire={onExpire}
      />,
    );
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:01');
    act(() => vi.advanceTimersByTime(2000));
    expect(onExpire).toHaveBeenCalledTimes(2);
  });

  it('calls onExpire once when the remaining time reaches zero', () => {
    const onExpire = vi.fn();
    render(
      <Timer
        expiresAt="2026-11-27T08:00:02.000Z"
        serverNow="2026-11-27T08:00:00.000Z"
        onExpire={onExpire}
      />,
    );
    act(() => vi.advanceTimersByTime(3000));
    expect(onExpire).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
