function setupPersonalFeatures() {
  if (document.body.dataset.page !== 'story') return;

  const DREAMS_KEY = 'lera_love_dreams_v1';
  const LETTER_KEY = 'lera_love_letter_v1';
  const POSTCARDS_KEY = 'lera_custom_postcards_v1';
  const defaultLetter = `Спасибо, что ты появилась в моей жизни. С тобой у обычных дней появилось больше смысла, а у планов на будущее — самый желанный человек рядом.

Мне важно не только говорить о любви, но и сохранять всё хорошее, что происходит между нами. Пусть этот сайт станет нашей маленькой книгой: с датами, улыбками, открытиями и моментами, которые мы никогда не забудем.

Я люблю тебя. За большое и маленькое, за настоящее и за то, что нам ещё только предстоит пережить вместе.`;

  const postcards = {
    miss: {
      title: 'Когда ты скучаешь',
      text: 'Если между нами расстояние, пусть это сообщение обнимет тебя. Я тоже скучаю. Представь, что я рядом, держу твою руку и никуда не спешу. Мы снова увидимся, а пока моя нежность остаётся с тобой.'
    },
    sad: {
      title: 'Когда тебе грустно',
      text: 'Не нужно делать вид, что всё хорошо. Я люблю тебя и в печали. Можно выдохнуть, можно помолчать, можно просто побыть рядом без слов. Я останусь — и с радостью, и с трудными чувствами.'
    },
    doubt: {
      title: 'Когда ты сомневаешься в себе',
      text: 'Ты не обязана быть идеальной. Для меня ты достаточно хорошая, умная, красивая и любимая. Я вижу твои старания, твою доброту и твоё настоящее сердце. Не сомневайся в себе — я выбираю именно тебя.'
    },
    hard: {
      title: 'Когда день был трудным',
      text: 'Сегодня можно меньше. Можно отдохнуть, ничего не доказывать и не собирать себя по частям. Ты не список дел и не результат. Ты человек, которого я люблю. Пусть этот вечер будет мягче к тебе.'
    },
    sleep: {
      title: 'Когда не получается уснуть',
      text: 'Пусть мысли станут немного тише. День закончился, и ты сделала достаточно. Ты в безопасности, ты любима, тебе не нужно решать всё прямо сейчас. Спокойной ночи, моя хорошая.'
    },
    hug: {
      title: 'Когда нужны объятия',
      text: 'Закрой глаза на секунду. Это я обнимаю тебя крепко, бережно и не отпускаю, пока тебе не станет теплее. Ты не одна. Моя любовь умеет быть рядом даже через этот маленький экран.'
    }
  };

  const defaultDreams = [
    { id: 'mountains', text: 'Посмотреть закат в горах вместе', done: false },
    { id: 'slow-day', text: 'Провести целый день без спешки', done: false },
    { id: 'flowers', text: 'Выбрать для тебя цветы просто так', done: false },
    { id: 'memory-box', text: 'Собрать нашу коробку маленьких воспоминаний', done: false },
    { id: 'tradition', text: 'Придумать нашу собственную традицию', done: false },
    { id: 'anniversary', text: 'Отметить годовщину в особенном месте', done: false }
  ];

  const postcardDialog = document.querySelector('#postcard-dialog');
  const customPostcardDialog = document.querySelector('#custom-postcard-dialog');
  const letterDialog = document.querySelector('#letter-dialog');
  const toast = document.querySelector('#toast');
  let toastTimer;
  let canEditPostcards = false;
  let activePostcardId = null;
  let customPostcards = [];

  try {
    const saved = JSON.parse(localStorage.getItem(POSTCARDS_KEY));
    if (Array.isArray(saved)) customPostcards = saved;
  } catch {}

  function showFeatureToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
  }

  function closeFeatureDialog(dialog) {
    dialog.close();
    document.body.classList.remove('dialog-open');
  }

  for (const dialog of [postcardDialog, customPostcardDialog, letterDialog]) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeFeatureDialog(dialog);
    });
    dialog.addEventListener('cancel', () => document.body.classList.remove('dialog-open'));
  }

  function getPostcard(id) {
    return postcards[id] || customPostcards.find((postcard) => postcard.id === id);
  }

  function openPostcard(id) {
    const postcard = getPostcard(id);
    if (!postcard) return;
    activePostcardId = id;
    document.querySelector('#postcard-title').textContent = postcard.title;
    document.querySelector('#postcard-text').textContent = postcard.text;
    document.querySelector('#delete-custom-postcard').hidden = !canEditPostcards || !id.startsWith('custom-');
    postcardDialog.showModal();
    document.body.classList.add('dialog-open');
  }

  for (const button of document.querySelectorAll('[data-postcard]')) {
    button.addEventListener('click', () => openPostcard(button.dataset.postcard));
  }

  function renderCustomPostcards() {
    for (const card of document.querySelectorAll('.postcard-custom')) card.remove();
    const grid = document.querySelector('.postcards-grid');
    for (const postcard of customPostcards) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'postcard postcard-custom is-visible';
      button.dataset.postcard = postcard.id;
      const number = document.createElement('span');
      number.className = 'postcard-number';
      number.textContent = 'открытка от Максима';
      const title = document.createElement('h3');
      title.textContent = postcard.title;
      const summary = document.createElement('p');
      summary.textContent = postcard.summary;
      const open = document.createElement('span');
      open.className = 'postcard-open';
      open.textContent = 'Открыть письмо →';
      button.append(number, title, summary, open);
      button.addEventListener('click', () => openPostcard(postcard.id));
      grid.append(button);
    }
  }

  document.querySelector('#add-postcard-button').addEventListener('click', () => {
    if (!canEditPostcards) return;
    document.querySelector('#custom-postcard-form').reset();
    document.querySelector('#custom-postcard-error').hidden = true;
    customPostcardDialog.showModal();
    document.body.classList.add('dialog-open');
    document.querySelector('#custom-postcard-title').focus();
  });

  document.querySelector('#close-custom-postcard-dialog').addEventListener('click', () => closeFeatureDialog(customPostcardDialog));
  document.querySelector('#cancel-custom-postcard').addEventListener('click', () => closeFeatureDialog(customPostcardDialog));

  document.querySelector('#custom-postcard-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!canEditPostcards) return;
    const title = document.querySelector('#custom-postcard-title').value.trim();
    const summary = document.querySelector('#custom-postcard-summary').value.trim();
    const text = document.querySelector('#custom-postcard-text').value.trim();
    if (title.length < 3 || summary.length < 3 || text.length < 20) {
      const error = document.querySelector('#custom-postcard-error');
      error.textContent = 'Заполни название и подпись, а в письме оставь хотя бы 20 символов.';
      error.hidden = false;
      return;
    }
    customPostcards.push({ id: `custom-${crypto.randomUUID()}`, title, summary, text });
    localStorage.setItem(POSTCARDS_KEY, JSON.stringify(customPostcards));
    renderCustomPostcards();
    closeFeatureDialog(customPostcardDialog);
    showFeatureToast('Твоя открытка сохранена на этом устройстве ♡');
  });

  document.querySelector('#delete-custom-postcard').addEventListener('click', () => {
    if (!canEditPostcards || !activePostcardId.startsWith('custom-')) return;
    customPostcards = customPostcards.filter((postcard) => postcard.id !== activePostcardId);
    localStorage.setItem(POSTCARDS_KEY, JSON.stringify(customPostcards));
    renderCustomPostcards();
    closeFeatureDialog(postcardDialog);
    showFeatureToast('Открытка удалена.');
  });

  renderCustomPostcards();

  api('/api/session').then((session) => {
    canEditPostcards = session.authenticated && session.user.username === 'me';
    document.querySelector('#add-postcard-button').hidden = !canEditPostcards;
  }).catch(() => {
    canEditPostcards = false;
    document.querySelector('#add-postcard-button').hidden = true;
  });

  document.querySelector('#close-postcard-dialog').addEventListener('click', () => closeFeatureDialog(postcardDialog));

  function readDreams() {
    try {
      const saved = JSON.parse(localStorage.getItem(DREAMS_KEY));
      if (Array.isArray(saved)) {
        return saved.filter((dream) => dream && typeof dream.text === 'string').map((dream) => ({
          id: String(dream.id),
          text: dream.text.slice(0, 140),
          done: Boolean(dream.done)
        }));
      }
    } catch {}
    return structuredClone(defaultDreams);
  }

  let dreams = readDreams();

  function saveDreams() {
    localStorage.setItem(DREAMS_KEY, JSON.stringify(dreams));
  }

  function renderDreams() {
    const list = document.querySelector('#dreams-list');
    list.replaceChildren();
    const completed = dreams.filter((dream) => dream.done).length;
    document.querySelector('#dreams-progress-label').textContent = `${completed} из ${dreams.length} исполнено`;
    document.querySelector('#dreams-progress-value').style.width = dreams.length ? `${completed / dreams.length * 100}%` : '0%';

    for (const dream of dreams) {
      const item = document.createElement('li');
      item.className = `dream-item${dream.done ? ' is-done' : ''}`;
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = dream.done;
      checkbox.setAttribute('aria-label', `Отметить «${dream.text}»`);
      const text = document.createElement('span');
      text.textContent = dream.text;
      label.append(checkbox, text);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'dream-remove';
      remove.setAttribute('aria-label', `Удалить «${dream.text}»`);
      remove.textContent = '×';
      checkbox.addEventListener('change', () => {
        dream.done = checkbox.checked;
        saveDreams();
        renderDreams();
      });
      remove.addEventListener('click', () => {
        dreams = dreams.filter((item) => item.id !== dream.id);
        saveDreams();
        renderDreams();
      });
      item.append(label, remove);
      list.append(item);
    }
  }

  document.querySelector('#dream-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.querySelector('#dream-input');
    const text = input.value.trim();
    if (text.length < 3) {
      input.focus();
      return;
    }
    dreams.unshift({ id: crypto.randomUUID(), text, done: false });
    input.value = '';
    saveDreams();
    renderDreams();
    showFeatureToast('Новая мечта добавлена в ваше будущее ♡');
  });

  renderDreams();

  function renderLetter() {
    const saved = localStorage.getItem(LETTER_KEY) || defaultLetter;
    const body = document.querySelector('#letter-body');
    body.replaceChildren();
    for (const paragraph of saved.split(/\n\s*\n/).filter((part) => part.trim())) {
      const element = document.createElement('p');
      element.textContent = paragraph.trim();
      body.append(element);
    }
  }

  document.querySelector('#edit-letter-button').addEventListener('click', () => {
    document.querySelector('#letter-editor').value = localStorage.getItem(LETTER_KEY) || defaultLetter;
    document.querySelector('#letter-error').hidden = true;
    letterDialog.showModal();
    document.body.classList.add('dialog-open');
    document.querySelector('#letter-editor').focus();
  });

  document.querySelector('#restore-letter').addEventListener('click', () => {
    document.querySelector('#letter-editor').value = defaultLetter;
  });

  document.querySelector('#close-letter-dialog').addEventListener('click', () => closeFeatureDialog(letterDialog));
  document.querySelector('#cancel-letter').addEventListener('click', () => closeFeatureDialog(letterDialog));

  document.querySelector('#letter-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const editor = document.querySelector('#letter-editor');
    const value = editor.value.trim();
    if (value.length < 20 || value.length > 5000) {
      const error = document.querySelector('#letter-error');
      error.textContent = 'Письмо должно содержать от 20 до 5000 символов.';
      error.hidden = false;
      return;
    }
    localStorage.setItem(LETTER_KEY, value);
    renderLetter();
    closeFeatureDialog(letterDialog);
    showFeatureToast('Письмо сохранено на этом устройстве ♡');
  });

  renderLetter();
}

setupPersonalFeatures();
