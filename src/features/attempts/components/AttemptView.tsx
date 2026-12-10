'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { saveAnswerAction, submitAttemptAction } from '@/features/attempts/actions';
import { AttemptHeader } from '@/features/attempts/components/AttemptHeader';
import { QuestionNavigator } from '@/features/attempts/components/QuestionNavigator';
import { ModalDialog } from '@/features/attempts/components/ModalDialog';
import { QuestionOptions } from '@/features/attempts/components/QuestionOptions';
import { Timer } from '@/features/attempts/components/Timer';
import {
  answeredPositions,
  toggleSelection,
  unansweredNumbers,
} from '@/features/attempts/lib/answer-state';
import {
  cacheAttempt,
  clearAttemptQueue,
  getCurrentQuestionIndex,
  getOrCreateClientId,
  getQueuedAnswers,
  removeQueuedAnswerIfSeq,
  reserveClientSeq,
  saveCurrentQuestionIndex,
  savePendingAnswer,
} from '@/features/attempts/lib/offline-answers';
import { hint, primaryButton, secondaryButton } from '@/features/shared/components/ui';
import type { Attempt, AttemptQuestion } from '@/features/shared/domain/types';

type Props = { attempt: Attempt; questions: AttemptQuestion[]; title: ReactNode };

type FlushOutcome = 'done' | 'terminal' | 'offline' | 'error' | 'not-found';

const shade = 'fixed inset-0 bg-[var(--color-neutral-900)]/50';
const sheet =
  'fixed inset-x-0 bottom-0 z-50 max-h-[75vh] overflow-y-auto rounded-t-2xl border-t border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-4 md:static md:z-auto md:max-h-none md:w-80 md:shrink-0 md:rounded-none md:border-0 md:bg-transparent md:p-0';
const navButton = `${secondaryButton} disabled:opacity-50`;
const card =
  'rounded-2xl border border-[var(--color-neutral-200)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)]';

const SubmitDialog = dynamic(
  () => import('@/features/attempts/components/SubmitDialog').then((module) => module.SubmitDialog),
  { ssr: false, loading: () => null },
);

function subscribeOnline(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function isOnline() {
  return typeof globalThis.navigator === 'undefined' || globalThis.navigator.onLine;
}

/**
 * Còn bản ghi nào cho câu này trong hàng đợi không. Dùng để quyết định có được
 * áp đáp án của máy chủ khi nhận `stale` hay phải giữ lựa chọn mới hơn của máy
 * này (K4). IndexedDB không đọc được thì coi như không còn hàng đợi.
 */
async function hasQueuedAnswer(attemptId: string, questionId: string): Promise<boolean> {
  const queued = await getQueuedAnswers(attemptId).catch(() => null);
  if (queued === null) return false;
  return queued.some((answer) => answer.questionId === questionId);
}

/**
 * So sánh hai lựa chọn theo tập mã đáp án, không phụ thuộc thứ tự (câu chọn nhiều).
 * Dùng để biết một phản hồi của máy chủ còn ứng với lựa chọn đang hiện trên màn hình không.
 */
function sameSelection(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const leftSet = new Set(left);
  return left.length === leftSet.size && right.every((optionId) => leftSet.has(optionId));
}

export function AttemptView({ attempt, questions, title }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(attempt.currentQuestionIndex, 0), Math.max(questions.length - 1, 0)),
  );
  const [answers, setAnswers] = useState<Record<string, string[]>>(attempt.answers);
  const [flagged, setFlagged] = useState<number[]>([]);
  const [savedByQuestion, setSavedByQuestion] = useState<Record<string, boolean>>({});
  const [offlineByFailure, setOfflineByFailure] = useState(false);
  const online = useSyncExternalStore(subscribeOnline, isOnline, () => true);
  const offline = offlineByFailure || !online;
  const [errorMessage, setErrorMessage] = useState('');
  const [terminalMessage, setTerminalMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [serverNow, setServerNow] = useState(attempt.serverNow);

  const indexRef = useRef(index);
  // Lựa chọn đang hiển thị, cập nhật đồng bộ ngay trong sự kiện chọn đáp án.
  // Phản hồi của server chỉ được đổi giao diện khi vẫn khớp lựa chọn này (K4).
  const answersRef = useRef<Record<string, string[]>>(attempt.answers);
  const flushRef = useRef<() => Promise<FlushOutcome>>(async () => 'done');
  const flushingRef = useRef<Promise<FlushOutcome> | null>(null);
  const flushPendingRef = useRef(false);
  const checkClockRef = useRef<() => void>(() => {});
  const clockInFlightRef = useRef(false);
  const navigatingRef = useRef(false);
  const terminalRef = useRef(false);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  const result = `/attempts/${attempt.id}/result`;
  const question = questions[index];
  const answered = answeredPositions(questions, answers);
  const unanswered = unansweredNumbers(questions, answers);
  const answeredPercent = questions.length
    ? Math.round((answered.length / questions.length) * 100)
    : 0;
  const saved = questions.every((item) => savedByQuestion[item.id] !== false);
  const unsavedCount = questions.filter((item) => savedByQuestion[item.id] === false).length;

  useEffect(() => {
    let cancelled = false;

    async function runFlush(): Promise<FlushOutcome> {
      let queued;
      try {
        queued = await getQueuedAnswers(attempt.id);
      } catch {
        return 'error';
      }
      queued.sort((left, right) => left.clientSeq - right.clientSeq);
      for (let position = 0; position < queued.length; position += 1) {
        const item = queued[position];
        try {
          const response = await fetch(`/api/attempts/${attempt.id}/answers`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              questionId: item.questionId,
              optionIds: item.optionIds,
              clientSeq: item.clientSeq,
              clientId: item.clientId,
            }),
          });
          if (response.status === 404) return 'not-found';
          const body = (await response.json().catch(() => null)) as {
            status?: string;
            currentOptionIds?: string[];
          } | null;
          if (!body) {
            if (!cancelled) setErrorMessage('Không lưu được câu trả lời.');
            return 'error';
          }
          if (body.status === 'accepted' || body.status === 'stale') {
            const removed = await removeQueuedAnswerIfSeq(
              attempt.id,
              item.questionId,
              item.clientSeq,
            ).catch(() => false);
            const stillQueued = !removed && (await hasQueuedAnswer(attempt.id, item.questionId));
            if (stillQueued) {
              // Còn lựa chọn mới hơn đang chờ: giữ nguyên lựa chọn của máy này.
              continue;
            }
            // Chỉ đổi giao diện khi phản hồi vẫn ứng với lựa chọn đang hiển thị.
            const isCurrent = sameSelection(
              answersRef.current[item.questionId] ?? [],
              item.optionIds,
            );
            if (!cancelled && isCurrent) {
              if (body.status === 'stale' && body.currentOptionIds !== undefined) {
                answersRef.current = {
                  ...answersRef.current,
                  [item.questionId]: body.currentOptionIds,
                };
                setAnswers(answersRef.current);
                setErrorMessage('Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.');
              }
              setSavedByQuestion((current) => ({ ...current, [item.questionId]: true }));
            }
            continue;
          }
          if (body.status === 'terminal') {
            terminalRef.current = true;
            await clearAttemptQueue(attempt.id).catch(() => undefined);
            if (!cancelled) {
              const unsaved = queued.length - position;
              setTerminalMessage(`${unsaved} câu chưa lưu trước khi hết giờ không được tính.`);
            }
            return 'terminal';
          }
          if (!cancelled) setErrorMessage('Không lưu được câu trả lời.');
          return 'error';
        } catch {
          if (!cancelled) setOfflineByFailure(true);
          return 'offline';
        }
      }
      if (
        !cancelled &&
        queued.length > 0 &&
        (typeof globalThis.navigator === 'undefined' || globalThis.navigator.onLine)
      ) {
        setOfflineByFailure(false);
      }
      return 'done';
    }

    // Chỉ một lần đẩy hàng đợi chạy tại một thời điểm; nếu có yêu cầu mới trong lúc
    // đang chạy thì chạy lại một lần nữa để không bỏ sót đáp án (K4).
    async function flushQueue(): Promise<FlushOutcome> {
      if (flushingRef.current) {
        flushPendingRef.current = true;
        return flushingRef.current;
      }
      const run = runFlush();
      flushingRef.current = run;
      try {
        return await run;
      } finally {
        flushingRef.current = null;
        if (flushPendingRef.current) {
          flushPendingRef.current = false;
          void flushQueue();
        }
      }
    }

    flushRef.current = () => flushQueue();

    async function boot() {
      try {
        await cacheAttempt(attempt, attempt.examTitle, questions);
        const stored = await getCurrentQuestionIndex(attempt.id);
        if (!cancelled && stored !== null && stored >= 0 && stored < questions.length) {
          setIndex(stored);
        }
      } catch {
        // IndexedDB không khả dụng: vẫn làm bài bình thường qua server.
      }
      // Đáp án chờ trong hàng đợi là lựa chọn mới nhất của máy này, hiển thị lại
      // ngay cả khi máy chủ chưa xác nhận (K4: tải lại không mất đáp án).
      try {
        const queued = await getQueuedAnswers(attempt.id);
        if (!cancelled && queued.length) {
          const latest = new Map<string, string[]>();
          for (const item of [...queued].sort((left, right) => left.clientSeq - right.clientSeq)) {
            latest.set(item.questionId, item.optionIds);
          }
          const merged = { ...answersRef.current };
          for (const [questionId, optionIds] of latest) merged[questionId] = optionIds;
          answersRef.current = merged;
          setAnswers(merged);
          setSavedByQuestion((current) => {
            const merged = { ...current };
            for (const questionId of latest.keys()) merged[questionId] = false;
            return merged;
          });
        }
      } catch {
        // Không đọc được hàng đợi: giữ đáp án máy chủ đã trả về.
      }
      await flushQueue();
    }

    void boot();
    const handleOnline = () => {
      setOfflineByFailure(false);
      void flushQueue();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [attempt, attempt.id, questions]);

  useEffect(() => {
    void saveCurrentQuestionIndex(attempt.id, index).catch(() => undefined);
  }, [attempt.id, index]);

  useEffect(() => {
    let cancelled = false;
    let expiryTimer: number | undefined;

    function clearExpiryTimer() {
      if (expiryTimer !== undefined) {
        window.clearTimeout(expiryTimer);
        expiryTimer = undefined;
      }
    }

    // Hẹn đồng bộ đúng sau mốc hết hạn báo bởi server, cộng biên 1,5 giây để
    // server chắc chắn đã qua hạn. Không dựa vào nhịp 30 giây để chuyển trang.
    function scheduleExpiryCheck(expiresAt: string, serverNow: string) {
      clearExpiryTimer();
      const untilExpiry = Date.parse(expiresAt) - Date.parse(serverNow);
      if (!Number.isFinite(untilExpiry)) return;
      expiryTimer = window.setTimeout(() => void resyncClock(), Math.max(untilExpiry, 0) + 1_500);
    }

    async function resyncClock() {
      // Mỗi lần đồng hồ đếm về 0, cả hai Timer có thể gọi kiểm tra cùng lúc.
      // Chỉ một request và một lần điều hướng được chạy để tránh vòng lặp
      // replace() hủy lẫn nhau (K2: điều hướng không quyết định thay server).
      if (cancelled || navigatingRef.current || clockInFlightRef.current) return;
      clockInFlightRef.current = true;
      try {
        const response = await fetch(`/api/attempts/${attempt.id}/clock`, {
          cache: 'no-store',
        });
        if (!response.ok) return;
        const data = (await response.json()) as {
          serverNow?: string;
          expiresAt?: string;
          status?: string;
        };
        if (cancelled || !data.serverNow || !data.expiresAt) return;
        setServerNow(data.serverNow);
        if (
          data.status !== 'IN_PROGRESS' ||
          Date.parse(data.expiresAt) <= Date.parse(data.serverNow)
        ) {
          // Lượt đã hết hạn theo đồng hồ server. Đẩy hết đáp án đang chờ trước khi
          // rời trang: điều hướng sớm sẽ xóa hàng đợi mà không báo cho người học
          // (D-21 thắng K4 về mặt hiển thị, K2 vẫn quyết định hết hạn).
          clearExpiryTimer();
          // Đã có thông báo D-21: để người học tự bấm "Xem kết quả", không
          // điều hướng ngầm làm mất thông báo (K4/D-21).
          if (terminalRef.current) return;
          const outcome = await flushRef.current();
          if (cancelled || outcome !== 'done') return;
          const remaining = await getQueuedAnswers(attempt.id).catch(() => null);
          if (remaining === null || remaining.length > 0) return;
          navigatingRef.current = true;
          router.replace(`/attempts/${attempt.id}/result`);
          return;
        }
        scheduleExpiryCheck(data.expiresAt, data.serverNow);
      } catch {
        // Mất mạng: giữ đồng hồ hiển thị hiện tại, không quyết định gì ở client.
      } finally {
        clockInFlightRef.current = false;
      }
    }

    void resyncClock();
    checkClockRef.current = () => void resyncClock();
    const tick = window.setInterval(() => void resyncClock(), 30_000);
    const onFocus = () => void resyncClock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void resyncClock();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      checkClockRef.current = () => {};
      window.clearInterval(tick);
      clearExpiryTimer();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [attempt.id, router]);

  function toggleFlag() {
    setFlagged((current) =>
      current.includes(index) ? current.filter((value) => value !== index) : [...current, index],
    );
  }

  async function persist(
    questionId: string,
    optionIds: string[],
    clientSeq: number,
    clientId: string,
  ) {
    setSavedByQuestion((current) => ({ ...current, [questionId]: false }));
    setErrorMessage('');
    try {
      await savePendingAnswer(
        {
          attemptId: attempt.id,
          questionId,
          optionIds,
          clientSeq,
          clientId,
          savedAt: new Date().toISOString(),
        },
        indexRef.current,
      );
    } catch {
      // Không ghi được IndexedDB: vẫn thử lưu qua server.
    }
    try {
      const state = await saveAnswerAction({
        attemptId: attempt.id,
        questionId,
        optionIds,
        clientSeq,
        clientId,
      });
      if (state.ok) {
        setOfflineByFailure(false);
        await removeQueuedAnswerIfSeq(attempt.id, questionId, clientSeq).catch(() => undefined);
        // Phản hồi của lần chọn cũ không được báo lưu cho lựa chọn mới hơn.
        if (sameSelection(answersRef.current[questionId] ?? [], optionIds)) {
          setSavedByQuestion((current) => ({ ...current, [questionId]: true }));
        }
        return;
      }
      if (state.stale) {
        setOfflineByFailure(false);
        // Bản ghi ứng với clientSeq này phải rời hàng đợi kể cả khi UI không đổi.
        const removed = await removeQueuedAnswerIfSeq(attempt.id, questionId, clientSeq).catch(
          () => false,
        );
        // Người học đã chọn đáp án khác sau khi gửi: phản hồi này không còn quyền đổi UI.
        if (!sameSelection(answersRef.current[questionId] ?? [], optionIds)) return;
        if (!removed && (await hasQueuedAnswer(attempt.id, questionId))) {
          // Hàng đợi còn bản mới hơn: giữ lựa chọn của máy này và để lượt đẩy sau lưu tiếp.
          setErrorMessage(state.message);
          return;
        }
        if (state.currentOptionIds !== undefined) {
          const currentOptionIds = state.currentOptionIds;
          answersRef.current = { ...answersRef.current, [questionId]: currentOptionIds };
          setAnswers(answersRef.current);
        }
        setSavedByQuestion((current) => ({ ...current, [questionId]: true }));
        setErrorMessage(state.message);
        return;
      }
      if (state.terminal) {
        terminalRef.current = true;
        await clearAttemptQueue(attempt.id).catch(() => undefined);
        setTerminalMessage(state.message || 'Bài làm đã kết thúc.');
        return;
      }
      setErrorMessage(state.message);
    } catch {
      setOfflineByFailure(true);
    }
  }

  async function saveSelection(questionId: string, optionIds: string[]) {
    const clientId = await getOrCreateClientId();
    const clientSeq = await reserveClientSeq(attempt.id, attempt.lastClientSeq);
    await persist(questionId, optionIds, clientSeq, clientId);
  }

  function toggleOption(optionId: string) {
    const next = toggleSelection(answersRef.current[question.id] ?? [], optionId, question.type);
    // Ghi lựa chọn mới vào ref ngay, trước mọi await: phản hồi đến muộn của lần chọn
    // trước chỉ được đổi giao diện khi vẫn khớp lựa chọn đang hiển thị (K4).
    answersRef.current = { ...answersRef.current, [question.id]: next };
    setAnswers(answersRef.current);
    // Hiện "Chưa lưu" ngay, không đợi cấp số và gọi server xong.
    setSavedByQuestion((current) => ({ ...current, [question.id]: false }));
    void saveSelection(question.id, next).catch(() => undefined);
  }

  async function submit() {
    if (offline || (typeof globalThis.navigator !== 'undefined' && !globalThis.navigator.onLine)) {
      setSubmitOpen(false);
      setErrorMessage('Không có kết nối. Kết nối lại để nộp bài.');
      return;
    }
    setSubmitting(true);
    setSubmitOpen(false);
    try {
      const outcome = await flushRef.current();
      if (outcome === 'terminal') return;
      if (outcome !== 'done') {
        setErrorMessage('Chưa lưu hết đáp án. Kiểm tra kết nối và thử lại.');
        return;
      }
      const remaining = await getQueuedAnswers(attempt.id).catch(() => null);
      if (remaining === null || remaining.length > 0) {
        setErrorMessage('Chưa lưu hết đáp án. Kiểm tra kết nối và thử lại.');
        return;
      }
      const state = await submitAttemptAction(attempt.id);
      if (state.ok || state.terminal) {
        router.replace(result);
        return;
      }
      setErrorMessage(state.message);
    } catch {
      setErrorMessage('Không nộp được bài. Kiểm tra kết nối và thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  const questionNavigator = (
    <QuestionNavigator
      questions={questions}
      currentIndex={index}
      flagged={flagged}
      answered={answered}
      onSelect={(value) => {
        setIndex(value);
        setNavOpen(false);
      }}
    />
  );

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <AttemptHeader
        attempt={attempt}
        title={title}
        label={`Câu ${index + 1}/${questions.length}`}
        saved={saved}
        serverNow={serverNow}
        submitDisabled={offline || submitting}
        onToggleNav={() => setNavOpen(true)}
        onSubmit={() => setSubmitOpen(true)}
        onTimeUp={() => checkClockRef.current()}
      />
      {offline && (
        <div className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-warning)] bg-[var(--color-surface)] px-4 py-2 text-sm">
          <div role="alert" className="flex flex-wrap items-center gap-2">
            <span>Không có kết nối. Câu trả lời đang chờ được lưu.</span>
            {unsavedCount > 0 && (
              <span>{unsavedCount} câu chưa lưu trước khi hết giờ sẽ không được tính.</span>
            )}
            <span>Kết nối lại để nộp bài.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (typeof globalThis.navigator === 'undefined' || globalThis.navigator.onLine) {
                setOfflineByFailure(false);
              }
              void flushRef.current();
            }}
            className={secondaryButton}
          >
            Thử lại
          </button>
        </div>
      )}
      {!offline && errorMessage && (
        <p
          role="alert"
          className="mx-auto mt-4 max-w-6xl rounded-2xl border border-[var(--color-error)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-error)]"
        >
          {errorMessage}
        </p>
      )}
      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        <section className="min-w-0 flex-1">
          <QuestionOptions
            question={question}
            selected={answers[question.id] ?? []}
            onToggle={toggleOption}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
              className={navButton}
            >
              Câu trước
            </button>
            <button
              type="button"
              disabled={index === questions.length - 1}
              onClick={() => setIndex(index + 1)}
              className={navButton}
            >
              Câu sau
            </button>
            <button
              type="button"
              aria-pressed={flagged.includes(index)}
              onClick={toggleFlag}
              className={`${secondaryButton} ${flagged.includes(index) ? 'border-[var(--color-warning)] bg-[var(--color-warning)]/10 text-[var(--color-warning)]' : ''}`}
            >
              <span aria-hidden="true">⚑</span>
              {flagged.includes(index) ? 'Đã đánh dấu' : 'Cần xem lại'}
            </button>
          </div>
        </section>
        {navOpen && <div className={`${shade} z-40 md:hidden`} onClick={() => setNavOpen(false)} />}
        <aside className={`${navOpen ? 'block' : 'hidden md:block'} ${sheet}`}>
          <div className="mb-3 flex justify-end md:hidden">
            <button
              type="button"
              onClick={() => setNavOpen(false)}
              aria-label="Đóng danh sách câu"
              className={`${secondaryButton} min-w-[44px]`}
            >
              Đóng
            </button>
          </div>
          <section className={`${card} mb-4`} aria-labelledby="timer-card-title">
            <h2
              id="timer-card-title"
              className="text-xs font-semibold uppercase tracking-wide text-[var(--color-neutral-600)]"
            >
              THỜI GIAN CÒN LẠI
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Timer
                key={serverNow}
                expiresAt={attempt.expiresAt}
                serverNow={serverNow}
                onExpire={() => checkClockRef.current()}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--color-neutral-600)]">
              {answered.length}/{questions.length} đã trả lời
            </p>
            <div
              role="progressbar"
              aria-label="Tiến độ làm bài"
              aria-valuenow={answered.length}
              aria-valuemin={0}
              aria-valuemax={questions.length}
              className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-primary-soft)]"
            >
              <div
                className="h-full rounded-full bg-[var(--color-primary)]"
                style={{ width: `${answeredPercent}%` }}
              />
            </div>
          </section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Danh sách câu</h2>
            <span className="text-xs text-[var(--color-neutral-600)]">
              {answered.length}/{questions.length}
            </span>
          </div>
          <p className={`${hint} mb-3`}>Nhấn số để chuyển nhanh giữa các câu</p>
          {questionNavigator}
          <button
            type="button"
            disabled={offline || submitting}
            onClick={() => setSubmitOpen(true)}
            className={`${primaryButton} mt-4 w-full disabled:opacity-50`}
          >
            Nộp bài
          </button>
        </aside>
      </div>
      {submitOpen && (
        <SubmitDialog
          unansweredCount={unanswered.length}
          unansweredNumbers={unanswered}
          onCancel={() => setSubmitOpen(false)}
          onSubmit={() => void submit()}
        />
      )}
      {submitting && (
        <p role="status" className="sr-only">
          Đang nộp bài...
        </p>
      )}
      {terminalMessage && (
        <ModalDialog
          role="alertdialog"
          labelledBy="expired-title"
          describedBy="expired-description"
          className="w-full max-w-md rounded-2xl bg-[var(--color-surface)] p-5 text-center shadow-lg"
        >
          <h2 id="expired-title" className="text-lg font-semibold">
            Hết giờ làm bài
          </h2>
          <p id="expired-description" className="mt-2 text-sm text-[var(--color-neutral-600)]">
            {terminalMessage}
          </p>
          <button
            type="button"
            onClick={() => router.replace(result)}
            className={`${primaryButton} mt-5`}
          >
            Xem kết quả
          </button>
        </ModalDialog>
      )}
    </main>
  );
}
