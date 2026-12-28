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
  ATTEMPT_UNAVAILABLE_NOTICE,
  storeAttemptAccessNotice,
} from '@/features/attempts/lib/access-notice';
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

type FlushOutcome = 'done' | 'terminal' | 'offline' | 'error' | 'not-found' | 'session-ended';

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

async function hasQueuedAnswer(attemptId: string, questionId: string): Promise<boolean> {
  const queued = await getQueuedAnswers(attemptId).catch(() => null);
  if (queued === null) return false;
  return queued.some((answer) => answer.questionId === questionId);
}

function sameSelection(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const leftSet = new Set(left);
  return left.length === leftSet.size && right.every((optionId) => leftSet.has(optionId));
}

function isPermanentClockFailure(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 425 && status !== 429;
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { message?: unknown; digest?: unknown };
  const markers = [candidate.digest, candidate.message];
  return markers.some(
    (marker) => marker === 'NEXT_NOT_FOUND' || marker === 'NEXT_HTTP_ERROR_FALLBACK;404',
  );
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
  const [sessionEnded, setSessionEnded] = useState(false);
  const [terminalMessage, setTerminalMessage] = useState('');
  const [accessRevoked, setAccessRevoked] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [serverNow, setServerNow] = useState(attempt.serverNow);
  const [clientExpiresAt, setClientExpiresAt] = useState(attempt.expiresAt);

  const indexRef = useRef(index);
  const answersRef = useRef<Record<string, string[]>>(attempt.answers);
  const flushRef = useRef<() => Promise<FlushOutcome>>(async () => 'done');
  const flushingRef = useRef<Promise<FlushOutcome> | null>(null);
  const flushPendingRef = useRef(false);
  const checkClockRef = useRef<() => void>(() => {});
  const loseAccessRef = useRef<() => void>(() => {});
  const clockInFlightRef = useRef(false);
  const clockPendingRef = useRef(false);
  const expiryHandledRef = useRef(false);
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
          if (response.status === 404) {
            // 404 cung mo ho (khong ton tai, cua nguoi khac, sai vai tro) nen
            // khong duoc xoa hang doi: co the la dap an chua gui cua nguoi khac
            // tren may dung chung (K4). Chi luot SUBMITTED/EXPIRED moi xoa.
            if (!cancelled) setErrorMessage('Không lưu được câu trả lời.');
            return 'not-found';
          }
          const body = (await response.json().catch(() => null)) as {
            status?: string;
            currentOptionIds?: string[];
            code?: string;
          } | null;
          if (response.status === 401 && body?.code === 'SESSION_ENDED') {
            if (!cancelled) {
              setSessionEnded(true);
              setOfflineByFailure(false);
              setErrorMessage('Phiên đăng nhập đã kết thúc. Đăng nhập lại để gửi đáp án đã lưu.');
            }
            return 'session-ended';
          }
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
              continue;
            }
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
        // IndexedDB khong kha dung: van lam bai binh thuong qua server.
      }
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
            const mergedSaved = { ...current };
            for (const questionId of latest.keys()) mergedSaved[questionId] = false;
            return mergedSaved;
          });
        }
      } catch {
        // Khong doc duoc hang doi: giu dap an may chu da tra ve.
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
    const clockInterval = window.setInterval(() => void resyncClock(), 30_000);

    function clearExpiryTimer() {
      if (expiryTimer !== undefined) {
        window.clearTimeout(expiryTimer);
        expiryTimer = undefined;
      }
    }

    function loseAccess() {
      if (cancelled || navigatingRef.current) return;
      navigatingRef.current = true;
      clearExpiryTimer();
      window.clearInterval(clockInterval);
      setFinishing(false);
      setSubmitOpen(false);
      setAccessRevoked(true);
      storeAttemptAccessNotice();
      router.replace('/exams');
    }

    loseAccessRef.current = loseAccess;

    function scheduleExpiryCheck(expiresAt: string, serverNow: string) {
      clearExpiryTimer();
      const untilExpiry = Date.parse(expiresAt) - Date.parse(serverNow);
      if (!Number.isFinite(untilExpiry)) return;
      expiryTimer = window.setTimeout(() => void resyncClock(), Math.max(untilExpiry, 0) + 1_500);
    }

    async function resyncClock() {
      if (cancelled || navigatingRef.current) return;
      if (clockInFlightRef.current) {
        clockPendingRef.current = true;
        return;
      }
      clockInFlightRef.current = true;
      clockPendingRef.current = false;
      try {
        const response = await fetch(`/api/attempts/${attempt.id}/clock`, {
          cache: 'no-store',
        });
        if (cancelled) return;
        if (!response.ok) {
          if (isPermanentClockFailure(response.status)) loseAccess();
          return;
        }
        const data = (await response.json()) as {
          serverNow?: string;
          expiresAt?: string;
          status?: string;
        };
        if (cancelled) return;
        if (!data.serverNow || !data.expiresAt) return;
        setServerNow(data.serverNow);
        setClientExpiresAt(data.expiresAt);
        if (
          data.status !== 'IN_PROGRESS' ||
          Date.parse(data.expiresAt) <= Date.parse(data.serverNow)
        ) {
          clearExpiryTimer();
          setSubmitOpen(false);
          if (terminalRef.current) {
            setFinishing(false);
            return;
          }
          setFinishing(true);
          const outcome = await flushRef.current();
          if (cancelled || outcome !== 'done') return;
          const remaining = await getQueuedAnswers(attempt.id).catch(() => null);
          if (cancelled || remaining === null || remaining.length > 0) return;
          navigatingRef.current = true;
          router.replace(`/attempts/${attempt.id}/result`);
          return;
        }
        expiryHandledRef.current = false;
        scheduleExpiryCheck(data.expiresAt, data.serverNow);
      } catch {
        // Mat mang: giu dong ho hien thi hien tai, khong quyet dinh gi o client.
      } finally {
        clockInFlightRef.current = false;
        if (clockPendingRef.current && !cancelled && !navigatingRef.current) {
          clockPendingRef.current = false;
          void resyncClock();
        }
      }
    }

    void resyncClock();
    checkClockRef.current = () => void resyncClock();
    const onFocus = () => void resyncClock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void resyncClock();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clockPendingRef.current = false;
      checkClockRef.current = () => {};
      loseAccessRef.current = () => {};
      window.clearInterval(clockInterval);
      clearExpiryTimer();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [attempt.id, router]);

  useEffect(() => {
    if (!finishing || terminalMessage || accessRevoked) return;
    const retry = window.setInterval(() => checkClockRef.current(), 1_000);
    return () => window.clearInterval(retry);
  }, [finishing, terminalMessage, accessRevoked]);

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
      // Khong ghi duoc IndexedDB: van thu luu qua server.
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
        if (sameSelection(answersRef.current[questionId] ?? [], optionIds)) {
          setSavedByQuestion((current) => ({ ...current, [questionId]: true }));
        }
        return;
      }
      if (state.stale) {
        setOfflineByFailure(false);
        const removed = await removeQueuedAnswerIfSeq(attempt.id, questionId, clientSeq).catch(
          () => false,
        );
        const stillQueued = !removed && (await hasQueuedAnswer(attempt.id, questionId));
        if (
          !stillQueued &&
          state.currentOptionIds !== undefined &&
          sameSelection(answersRef.current[questionId] ?? [], optionIds)
        ) {
          answersRef.current = {
            ...answersRef.current,
            [questionId]: state.currentOptionIds,
          };
          setAnswers(answersRef.current);
          setSavedByQuestion((current) => ({ ...current, [questionId]: true }));
          setErrorMessage(state.message ?? 'Đáp án trên máy chủ đã mới hơn; đã đồng bộ lại.');
        } else {
          setErrorMessage('Đáp án trên máy chủ đã mới hơn.');
        }
        return;
      }
      if (state.terminal) {
        terminalRef.current = true;
        await clearAttemptQueue(attempt.id).catch(() => undefined);
        setTerminalMessage(state.message || 'Bài làm đã kết thúc.');
        return;
      }
      if (state.code === 'SESSION_ENDED') {
        setSessionEnded(true);
        setOfflineByFailure(false);
        setErrorMessage(state.message);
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
    answersRef.current = { ...answersRef.current, [question.id]: next };
    setAnswers(answersRef.current);
    setSavedByQuestion((current) => ({ ...current, [question.id]: false }));
    void saveSelection(question.id, next).catch(() => undefined);
  }

  function handleTimeUp() {
    if (expiryHandledRef.current) return;
    expiryHandledRef.current = true;
    setSubmitOpen(false);
    setFinishing(true);
    checkClockRef.current();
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
    } catch (error) {
      if (isNotFoundError(error)) {
        loseAccessRef.current();
      } else {
        setErrorMessage('Không nộp được bài. Kiểm tra kết nối và thử lại.');
      }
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

  const backgroundInert = finishing || Boolean(terminalMessage);

  if (accessRevoked) {
    return (
      <main className="min-h-screen bg-[var(--color-neutral-50)] px-4 py-10">
        <div
          role="alert"
          className="mx-auto max-w-xl rounded-2xl border border-[var(--color-warning)] bg-[var(--color-surface)] px-4 py-3 text-sm font-medium"
        >
          {ATTEMPT_UNAVAILABLE_NOTICE}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--color-neutral-50)] pb-10">
      <div inert={backgroundInert}>
        <AttemptHeader
          attempt={attempt}
          expiresAt={clientExpiresAt}
          title={title}
          label={`Câu ${index + 1}/${questions.length}`}
          saved={saved}
          serverNow={serverNow}
          submitDisabled={offline || submitting || finishing}
          onToggleNav={() => setNavOpen(true)}
          onSubmit={() => setSubmitOpen(true)}
          onTimeUp={handleTimeUp}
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
          <div
            role="alert"
            className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-error)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-error)]"
          >
            <p>{errorMessage}</p>
            {sessionEnded && (
              <a href="/login" className="font-medium underline">
                Đăng nhập lại
              </a>
            )}
          </div>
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
          {navOpen && (
            <div className={`${shade} z-40 md:hidden`} onClick={() => setNavOpen(false)} />
          )}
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
                <Timer expiresAt={clientExpiresAt} serverNow={serverNow} onExpire={handleTimeUp} />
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
              disabled={offline || submitting || finishing}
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
      </div>
      {finishing && !terminalMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-neutral-900)]/50 p-4">
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-sm rounded-2xl bg-[var(--color-surface)] p-5 text-center shadow-lg"
          >
            <p className="text-base font-semibold">Đang chốt bài...</p>
            <p className="mt-1 text-sm text-[var(--color-neutral-600)]">
              Đang tải kết quả, vui lòng chờ trong giây lát.
            </p>
            <button
              type="button"
              onClick={() => checkClockRef.current()}
              className={`${secondaryButton} mt-4`}
            >
              Thử lại ngay
            </button>
          </div>
        </div>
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
