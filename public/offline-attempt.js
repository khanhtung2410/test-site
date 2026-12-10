(() => {
  const databaseName = 'exam-offline-answers';
  const databaseVersion = 5;
  const attemptId = decodeURIComponent(location.pathname.split('/')[2] || '');
  const root = document.getElementById('attempt');
  let attempt;
  let questionIndex = 0;
  let answers = {};
  let lastClientSeq = 0;

  function nextClientSeq(floor) {
    lastClientSeq = Math.max(Number(floor) || 0, lastClientSeq + 1);
    return lastClientSeq;
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, databaseVersion);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Không đọc được dữ liệu trên thiết bị.'));
    });
  }

  function readAttempt(database) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(
        ['attempt-cache', 'attempt-state', 'answers'],
        'readonly',
      );
      const snapshotRequest = transaction.objectStore('attempt-cache').get(attemptId);
      const stateRequest = transaction.objectStore('attempt-state').get(attemptId);
      const answersRequest = transaction.objectStore('answers').getAll();
      transaction.oncomplete = () => {
        const snapshot = snapshotRequest.result;
        if (!snapshot) {
          reject(new Error('Không tìm thấy bản làm bài đã lưu trên thiết bị.'));
          return;
        }
        resolve({
          snapshot,
          state: stateRequest.result,
          queued: answersRequest.result.filter((answer) => answer.attemptId === attemptId),
        });
      };
      transaction.onerror = () => reject(transaction.error || new Error('Không đọc được dữ liệu trên thiết bị.'));
    });
  }

  function persistAnswer(questionId, optionIds, clientSeq) {
    return openDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(['answers', 'attempt-cache', 'attempt-state'], 'readwrite');
      const snapshotStore = transaction.objectStore('attempt-cache');
      const snapshotRequest = snapshotStore.get(attemptId);
      snapshotRequest.onsuccess = () => {
        const snapshot = snapshotRequest.result;
        if (snapshot) {
          snapshot.attempt.answers[questionId] = optionIds;
          snapshot.attempt.currentQuestionIndex = questionIndex;
          snapshot.attempt.lastClientSeq = clientSeq;
          snapshotStore.put(snapshot);
        }
        transaction.objectStore('answers').put({
          attemptId,
          questionId,
          optionIds,
          clientSeq,
          savedAt: new Date().toISOString(),
        });
        transaction.objectStore('attempt-state').put({ attemptId, currentQuestionIndex: questionIndex });
      };
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error || new Error('Không lưu được lựa chọn ngoại tuyến.'));
      };
      transaction.onabort = () => {
        database.close();
        reject(transaction.error || new Error('Không lưu được lựa chọn ngoại tuyến.'));
      };
    }));
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function render() {
    const question = attempt.snapshot.questions[questionIndex];
    root.replaceChildren();
    if (!question) {
      root.append(element('p', 'Không có câu hỏi trong bản làm bài đã lưu.'));
      return;
    }

    const title = element('h2', `Câu ${questionIndex + 1}/${attempt.snapshot.questions.length}`);
    const fieldset = element('fieldset');
    const legend = element('legend', question.prompt);
    fieldset.append(legend);
    const selected = answers[question.id] || [];

    for (const option of question.options) {
      const label = element('label');
      const input = element('input');
      input.type = question.type === 'single' ? 'radio' : 'checkbox';
      input.name = question.id;
      input.value = option.id;
      input.checked = selected.includes(option.id);
      input.addEventListener('change', () => {
        const next = question.type === 'single'
          ? [option.id]
          : input.checked
            ? [...(answers[question.id] || []), option.id]
            : (answers[question.id] || []).filter((id) => id !== option.id);
        answers[question.id] = next;
        void persistAnswer(question.id, next, nextClientSeq(attempt.snapshot.attempt.lastClientSeq)).then(() => {
          document.querySelector('[role="alert"]')?.remove();
          const state = document.getElementById('offline-save-state');
          if (state) state.textContent = 'Đã giữ lựa chọn trên thiết bị; máy chủ chưa xác nhận.';
        }).catch((error) => {
          const alert = element('p', error.message);
          alert.setAttribute('role', 'alert');
          root.prepend(alert);
        });
      });
      const text = element('span', option.label);
      label.append(input, text);
      fieldset.append(label);
    }

    const navigation = element('div');
    navigation.className = 'controls';
    const previous = element('button', 'Câu trước');
    previous.type = 'button';
    previous.disabled = questionIndex === 0;
    previous.addEventListener('click', () => moveTo(questionIndex - 1));
    const next = element('button', 'Câu sau');
    next.type = 'button';
    next.disabled = questionIndex === attempt.snapshot.questions.length - 1;
    next.addEventListener('click', () => moveTo(questionIndex + 1));
    const reconnect = element('button', 'Kết nối lại');
    reconnect.type = 'button';
    reconnect.addEventListener('click', () => location.reload());
    navigation.append(previous, next, reconnect);

    root.append(title, fieldset, navigation);
  }

  function moveTo(nextIndex) {
    if (nextIndex < 0 || nextIndex >= attempt.snapshot.questions.length) return;
    questionIndex = nextIndex;
    void openDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction('attempt-state', 'readwrite');
      transaction.objectStore('attempt-state').put({ attemptId, currentQuestionIndex: questionIndex });
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error || new Error('Không lưu được vị trí câu hỏi.'));
      };
    })).catch((error) => {
      const alert = element('p', error.message);
      alert.setAttribute('role', 'alert');
      root.prepend(alert);
    });
    render();
  }

  if (!attemptId || !root) return;
  openDatabase()
    .then(readAttempt)
    .then((data) => {
      attempt = data;
      answers = { ...data.snapshot.attempt.answers };
      for (const answer of data.queued) answers[answer.questionId] = answer.optionIds;
      questionIndex = data.state?.currentQuestionIndex ?? data.snapshot.attempt.currentQuestionIndex;
      const clock = document.getElementById('offline-clock');
      const renderClock = () => {
        const remaining = Math.max(
          0,
          Date.parse(data.snapshot.attempt.expiresAt) -
            Date.parse(data.snapshot.attempt.serverNow) -
            (Date.now() - data.snapshot.cachedAtClient),
        );
        if (clock) {
          clock.textContent = `Thời gian còn lại ước tính: ${Math.floor(remaining / 60000)} phút`;
        }
      };
      renderClock();
      window.setInterval(renderClock, 1000);
      render();
      window.addEventListener('online', () => location.reload(), { once: true });
    })
    .catch((error) => {
      const alert = element('p', error.message);
      alert.setAttribute('role', 'alert');
      root.append(alert);
    });
})();
