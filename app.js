const page = document.body.dataset.page;

const SESSION_KEY = 'lera_love_session';
const MOMENTS_KEY = 'lera_love_moments';
let initialMomentsPromise;

function staticError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getStaticSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (!session || session.expiresAt < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function requireStaticSession() {
  const session = getStaticSession();
  if (!session) throw staticError('Нужно войти заново.', 401);
  return session;
}

async function passwordHash(password) {
  const bytes = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function readStaticMoments() {
  const saved = localStorage.getItem(MOMENTS_KEY);
  if (saved) {
    const moments = JSON.parse(saved);
    if (Array.isArray(moments)) return moments;
  }
  if (!initialMomentsPromise) {
    initialMomentsPromise = fetch('./moments.json').then((response) => response.json());
  }
  return structuredClone(await initialMomentsPromise);
}

function saveStaticMoments(moments) {
  localStorage.setItem(MOMENTS_KEY, JSON.stringify(moments));
}

function sortStaticMoments(moments) {
  return [...moments].sort((a, b) => {
    if (a.id === 'our-beginning-24-october') return -1;
    if (b.id === 'our-beginning-24-october') return 1;
    return String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt));
  });
}

function validateStaticMoment(values) {
  const title = typeof values.title === 'string' ? values.title.trim() : '';
  const description = typeof values.description === 'string' ? values.description.trim() : '';
  const date = typeof values.date === 'string' ? values.date : '';
  if (title.length < 2 || title.length > 80) throw staticError('Название должно содержать от 2 до 80 символов.', 400);
  if (description.length < 2 || description.length > 1200) throw staticError('История должна содержать от 2 до 1200 символов.', 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw staticError('Выберите дату события.', 400);
  return { title, description, date };
}

async function api(path, options = {}) {
  const method = options.method || 'GET';
  if (path === '/api/session') {
    const session = getStaticSession();
    return session
      ? { authenticated: true, user: { username: session.username, displayName: session.displayName } }
      : { authenticated: false };
  }

  if (path === '/api/login' && method === 'POST') {
    const credentials = JSON.parse(options.body);
    const username = String(credentials.username || '').trim().toLowerCase();
    const hash = await passwordHash(String(credentials.password || ''));
    const accounts = [
      { username: 'me', displayName: 'Максим', hash: '0d5119db6ac64172fd6eff49621529c7d3995e03803bcda7208e796326ed48a8' },
      { username: 'lera', displayName: 'Лера', hash: '537abf1435c563f34084ad0041afeae622b358a8f631966382a81683d59108d6' }
    ];
    const account = accounts.find((item) => item.username === username && item.hash === hash);
    if (!account) throw staticError('Не удалось войти. Проверьте логин и пароль.', 401);
    const session = {
      username: account.username,
      displayName: account.displayName,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { authenticated: true, user: { username: account.username, displayName: account.displayName } };
  }

  const session = requireStaticSession();
  if (path === '/api/logout' && method === 'POST') {
    localStorage.removeItem(SESSION_KEY);
    return { ok: true };
  }

  const match = path.match(/^\/api\/moments\/([a-zA-Z0-9-]+)$/);
  if (path === '/api/moments' && method === 'GET') {
    return { moments: sortStaticMoments(await readStaticMoments()) };
  }

  if (path === '/api/moments' && method === 'POST') {
    const values = validateStaticMoment(JSON.parse(options.body));
    const moments = await readStaticMoments();
    const now = new Date().toISOString();
    const moment = {
      id: crypto.randomUUID(),
      ...values,
      author: session.displayName,
      createdAt: now,
      updatedAt: now
    };
    moments.push(moment);
    saveStaticMoments(moments);
    return { moment };
  }

  if (match && (method === 'PUT' || method === 'DELETE')) {
    const moments = await readStaticMoments();
    const index = moments.findIndex((moment) => String(moment.id) === match[1]);
    if (index === -1) throw staticError('Этот момент не найден.', 404);
    if (method === 'DELETE') {
      moments.splice(index, 1);
      saveStaticMoments(moments);
      return { ok: true, id: match[1] };
    }
    const values = validateStaticMoment(JSON.parse(options.body));
    moments[index] = {
      ...moments[index],
      ...values,
      author: session.displayName,
      updatedAt: new Date().toISOString()
    };
    saveStaticMoments(moments);
    return { moment: moments[index] };
  }

  throw staticError('Раздел не найден.', 404);
}

function setupLogin() {
  const form = document.querySelector('#login-form');
  const username = document.querySelector('#username');
  const password = document.querySelector('#password');
  const errorBox = document.querySelector('#login-error');
  const submitButton = form.querySelector('button[type="submit"]');
  const toggle = document.querySelector('#password-toggle');

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
    toggle.classList.toggle('is-active', show);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;

    if (!username.value.trim() || !password.value) {
      errorBox.textContent = 'Введите логин и пароль.';
      errorBox.hidden = false;
      return;
    }

    submitButton.disabled = true;
    submitButton.querySelector('span').textContent = 'Открываем…';

    try {
      await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.value, password: password.value })
      });
      window.location.replace('./story.html');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
      password.select();
      submitButton.disabled = false;
      submitButton.querySelector('span').textContent = 'Открыть нашу историю';
    }
  });
}

function setupStory() {
  const momentsList = document.querySelector('#moments-list');
  const momentsStatus = document.querySelector('#moments-status');
  const emptyState = document.querySelector('#empty-state');
  const momentDialog = document.querySelector('#moment-dialog');
  const deleteDialog = document.querySelector('#delete-dialog');
  const momentForm = document.querySelector('#moment-form');
  const momentId = document.querySelector('#moment-id');
  const momentTitle = document.querySelector('#moment-title');
  const momentDate = document.querySelector('#moment-date');
  const momentDescription = document.querySelector('#moment-description');
  const momentError = document.querySelector('#moment-error');
  const saveButton = document.querySelector('#save-moment');
  const toast = document.querySelector('#toast');
  let momentToDelete = null;
  let toastTimer;
  let previousNote = -1;

  const monthNames = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];

  const loveNotes = [
    '«Ты не обязана быть идеальной. Я люблю тебя настоящую — и этого достаточно. Всегда.»',
    '«Если день был трудным, пусть хотя бы эти слова обнимут тебя: ты очень важна для меня.»',
    '«Мне нравится настоящее, в котором есть ты. И будущее, которое я представляю рядом с тобой.»',
    '«Ты можешь всегда быть собой рядом со мной. Я выбираю тебя — со всеми чувствами, мечтами и особенностями.»',
    '«Пусть у тебя будет больше поводов улыбаться. А я постараюсь быть одним из них.»',
    '«Ты нужна мне не за что-то. Ты нужна мне просто потому, что ты — это ты.»',
    '«Даже в самый обычный день у меня есть что-то особенное — мысль о тебе.»',
    '«Выбираю тебя.»',
    '«Просто быть рядом с тобой — уже счастье.»',
    '«Хочу быть рядом не только в яркие моменты, но и в самые обычные дни.»',
    '«Пусть у нас будет ещё много дней, которые захочется сохранить сюда.»',
    '«С тобой даже тишина становится уютной.»',
    '«Ты — мой самый тёплый человек.»',
    '«Я рядом. В радости, в усталости, в тишине. И всегда на твоей стороне.»'
  ];

  const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      }, { threshold: 0.1 })
    : null;

  function observeReveal(element) {
    if (revealObserver) revealObserver.observe(element);
    else element.classList.add('is-visible');
  }

  document.querySelectorAll('.reveal').forEach(observeReveal);

  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
  }

  function handleAuthError(error) {
    if (error.status === 401) {
      window.location.replace('./index.html');
      return true;
    }
    return false;
  }

  function makeIcon(pathData) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const iconPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    iconPath.setAttribute('d', pathData);
    svg.append(iconPath);
    return svg;
  }

  function dateParts(moment) {
    const value = moment.date || moment.monthDay;
    if (!value) return { day: '♡', month: 'наш день', year: '' };
    const parts = value.split('-');
    const monthIndex = Number(parts[parts.length - 2]) - 1;
    return {
      day: parts[parts.length - 1],
      month: monthNames[monthIndex] || '',
      year: moment.date ? parts[0] : 'наш день'
    };
  }

  function createMomentCard(moment) {
    const card = document.createElement('article');
    card.className = 'moment-card reveal';
    card.dataset.id = moment.id;

    const dateBlock = document.createElement('div');
    dateBlock.className = 'moment-date-block';
    const parts = dateParts(moment);
    const day = document.createElement('span');
    day.className = 'moment-day';
    day.textContent = parts.day;
    const month = document.createElement('span');
    month.className = 'moment-month';
    month.textContent = parts.month;
    const year = document.createElement('span');
    year.className = 'moment-year';
    year.textContent = parts.year;
    dateBlock.append(day, month, year);

    const content = document.createElement('div');
    content.className = 'moment-content';
    const title = document.createElement('h3');
    title.textContent = moment.title;
    const description = document.createElement('p');
    description.className = 'moment-description';
    description.textContent = moment.description;
    const footer = document.createElement('div');
    footer.className = 'moment-footer';
    const heart = document.createElement('span');
    heart.textContent = '♡';
    const author = document.createElement('span');
    author.textContent = `Сохранено: ${moment.author}`;
    footer.append(heart, author);
    content.append(title, description, footer);

    const actions = document.createElement('div');
    actions.className = 'moment-actions';
    const editButton = document.createElement('button');
    editButton.className = 'icon-button';
    editButton.type = 'button';
    editButton.setAttribute('aria-label', `Изменить «${moment.title}»`);
    editButton.title = 'Изменить';
    editButton.append(makeIcon('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z'));
    editButton.addEventListener('click', () => openMomentDialog(moment));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'icon-button';
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', `Удалить «${moment.title}»`);
    deleteButton.title = 'Удалить';
    deleteButton.append(makeIcon('M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6m5 4v7m4-7v7'));
    deleteButton.addEventListener('click', () => {
      momentToDelete = moment;
      deleteDialog.showModal();
      document.body.classList.add('dialog-open');
    });
    actions.append(editButton, deleteButton);

    card.append(dateBlock, content, actions);
    return card;
  }

  async function loadMoments() {
    momentsStatus.hidden = false;
    momentsStatus.textContent = 'Открываем нашу историю…';
    momentsList.replaceChildren();
    emptyState.hidden = true;
    try {
      const data = await api('/api/moments');
      momentsStatus.hidden = true;
      if (!data.moments.length) {
        emptyState.hidden = false;
        return;
      }
      for (const moment of data.moments) {
        const card = createMomentCard(moment);
        momentsList.append(card);
        observeReveal(card);
      }
    } catch (error) {
      if (handleAuthError(error)) return;
      momentsStatus.textContent = error.message;
    }
  }

  function updateCounts() {
    document.querySelector('#title-count').textContent = momentTitle.value.length;
    document.querySelector('#description-count').textContent = momentDescription.value.length;
  }

  function openMomentDialog(moment = null) {
    momentForm.reset();
    momentError.hidden = true;
    momentId.value = moment ? moment.id : '';
    momentTitle.value = moment ? moment.title : '';
    momentDate.value = moment && moment.date ? moment.date : '';
    momentDescription.value = moment ? moment.description : '';
    document.querySelector('#moment-dialog-title').textContent = moment ? 'Изменить момент' : 'Новый момент';
    saveButton.textContent = moment ? 'Сохранить изменения ♡' : 'Сохранить с любовью ♡';
    updateCounts();
    momentDialog.showModal();
    document.body.classList.add('dialog-open');
    momentTitle.focus();
  }

  function closeDialog(dialog) {
    dialog.close();
    document.body.classList.remove('dialog-open');
  }

  document.querySelector('#add-moment-button').addEventListener('click', () => openMomentDialog());
  document.querySelector('#close-moment-dialog').addEventListener('click', () => closeDialog(momentDialog));
  document.querySelector('#cancel-moment').addEventListener('click', () => closeDialog(momentDialog));
  document.querySelector('#cancel-delete').addEventListener('click', () => {
    momentToDelete = null;
    closeDialog(deleteDialog);
  });

  for (const dialog of [momentDialog, deleteDialog]) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });
    dialog.addEventListener('cancel', () => document.body.classList.remove('dialog-open'));
  }

   const relationshipStart = Date.UTC(2026, 9, 24);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const daysTogether = Math.max(1, Math.floor((today - relationshipStart) / 86400000) + 1);
  document.querySelector('#days-together').textContent = `${daysTogether}-й день нашей истории · просто быть рядом`;

  momentTitle.addEventListener('input', updateCounts);
  momentDescription.addEventListener('input', updateCounts);

  momentForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    momentError.hidden = true;
    const values = {
      title: momentTitle.value,
      date: momentDate.value,
      description: momentDescription.value
    };

    if (momentTitle.value.trim().length < 2 || momentDescription.value.trim().length < 2 || !momentDate.value) {
      momentError.textContent = 'Заполните название, дату и пару слов об этом моменте.';
      momentError.hidden = false;
      return;
    }

    saveButton.disabled = true;
    const previousText = saveButton.textContent;
    saveButton.textContent = 'Сохраняем…';
    try {
      const editing = Boolean(momentId.value);
      await api(editing ? `/api/moments/${encodeURIComponent(momentId.value)}` : '/api/moments', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(values)
      });
      closeDialog(momentDialog);
      showToast(editing ? 'Момент обновлён ♡' : 'Ещё один особенный момент сохранён ♡');
      await loadMoments();
    } catch (error) {
      if (handleAuthError(error)) return;
      momentError.textContent = error.message;
      momentError.hidden = false;
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = previousText;
    }
  });

  document.querySelector('#confirm-delete').addEventListener('click', async () => {
    if (!momentToDelete) return;
    const button = document.querySelector('#confirm-delete');
    button.disabled = true;
    try {
      await api(`/api/moments/${encodeURIComponent(momentToDelete.id)}`, { method: 'DELETE' });
      closeDialog(deleteDialog);
      showToast('Момент удалён из вашей истории.');
      momentToDelete = null;
      await loadMoments();
    } catch (error) {
      if (handleAuthError(error)) return;
      closeDialog(deleteDialog);
      showToast(error.message);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector('#logout-button').addEventListener('click', async () => {
    try {
      await api('/api/logout', { method: 'POST' });
    } finally {
      window.location.replace('./index.html');
    }
  });

  const noteButton = document.querySelector('#love-note-button');
  const noteCard = document.querySelector('#love-note-card');
  const noteText = document.querySelector('#love-note');
  noteButton.addEventListener('click', () => {
    let index;
    do {
      index = Math.floor(Math.random() * loveNotes.length);
    } while (index === previousNote);
    previousNote = index;
    noteCard.classList.add('note-changing');
    noteText.style.opacity = '0';
    setTimeout(() => {
      noteText.textContent = loveNotes[index];
      noteText.style.opacity = '1';
      noteCard.classList.remove('note-changing');
    }, 200);
  });

  async function initialize() {
    try {
      const session = await api('/api/session');
      if (!session.authenticated) {
        window.location.replace('./index.html');
        return;
      }
      document.querySelector('#user-name').textContent = session.user.displayName;
      await loadMoments();
    } catch (error) {
      if (handleAuthError(error)) return;
      momentsStatus.textContent = 'Не удалось открыть сайт. Обновите страницу.';
    }
  }

  initialize();
}

if (page === 'login') setupLogin();
if (page === 'story') setupStory();
