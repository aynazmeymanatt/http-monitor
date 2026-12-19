import * as api from './api.js';

const $ = (selector) => document.querySelector(selector);
const STATUS = { up: 'در دسترس (up)', down: 'قطع (down)', pending: 'در انتظار (pending)' };
let selectedId = null;

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function showMessage(text, isError = false) {
  const box = $('#message');
  box.textContent = text;
  box.className = isError ? 'error' : '';
  box.hidden = !text;
}

function showView() {
  const loggedIn = Boolean(api.getToken());
  $('#auth').hidden = loggedIn;
  $('#dashboard').hidden = !loggedIn;
  $('#logout').hidden = !loggedIn;
}

function logout(text = '', isError = false) {
  api.clearToken();
  selectedId = null;
  $('#urls').replaceChildren();
  $('#details').hidden = true;
  showView();
  showMessage(text, isError);
}

// Runs a server action with loading state and shared error handling.
async function run(button, action, errors = {}) {
  if (button) button.disabled = true;
  showMessage('در حال بارگذاری…');
  const token = api.getToken();
  try {
    const result = await action();
    if (token === api.getToken() || !token) showMessage(result || '');
  } catch (error) {
    if (token !== api.getToken()) return; // the session changed meanwhile
    const text = errors[error.status] || error.message;
    if (error.status === 401 && token) logout(text, true);
    else showMessage(text, true);
  } finally {
    if (button) button.disabled = false;
  }
}

function validateCredentials(username, password) {
  if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) return 'نام کاربری: ۳ تا ۳۲ حرف انگلیسی، رقم یا _';
  if (password.length < 8 || password.length > 64) return 'گذرواژه باید ۸ تا ۶۴ نویسه باشد.';
  return '';
}

function readSettings(form) {
  const interval = form.elements.interval_seconds.value;
  const threshold = form.elements.failure_threshold.value;
  const inRange = (value, min, max) =>
    value !== '' && Number.isInteger(Number(value)) && value >= min && value <= max;
  if (!inRange(interval, 30, 300)) throw new Error('بازهٔ پایش باید عدد صحیح بین ۳۰ و ۳۰۰ باشد.');
  if (!inRange(threshold, 0, 100)) throw new Error('آستانهٔ خطا باید عدد صحیح بین ۰ و ۱۰۰ باشد.');
  return { interval_seconds: Number(interval), failure_threshold: Number(threshold) };
}

const formatTime = (iso) => new Date(iso).toLocaleString('fa-IR');

function describe(url) {
  const checked = url.last_checked_at
    ? `آخرین بررسی: ${formatTime(url.last_checked_at)}، کد وضعیت: ${url.last_status_code ?? 'بدون پاسخ'}`
    : 'هنوز بررسی‌ای انجام نشده است.';
  return `بازه: ${url.interval_seconds} ثانیه، آستانه: ${url.failure_threshold}، خطاهای متوالی: ${url.consecutive_failures}. ${checked}`;
}

function numberField(name, label, value) {
  const wrapper = element('label', label);
  const input = element('input');
  Object.assign(input, { name, type: 'number', value });
  wrapper.append(input);
  return wrapper;
}

function urlItem(url) {
  const item = element('li', '', url.status);
  const address = element('div', url.url);
  address.dir = 'ltr';

  const form = element('form');
  form.noValidate = true;
  const save = element('button', 'ذخیرهٔ تغییرات');
  const open = element('button', 'آمار و هشدارها', 'secondary');
  open.type = 'button';
  open.onclick = () => openDetails(url, open);
  form.append(
    numberField('interval_seconds', 'بازه (ثانیه)', url.interval_seconds),
    numberField('failure_threshold', 'آستانهٔ خطا', url.failure_threshold),
    save, open,
  );
  form.onsubmit = (event) => {
    event.preventDefault();
    run(save, async () => {
      const updated = await api.request(`/urls/${url.id}`, { method: 'PATCH', body: readSettings(form) });
      item.replaceWith(urlItem(updated));
      return `ذخیره شد. ${updated.url}: ${describe(updated)}`;
    });
  };

  item.append(address, element('strong', STATUS[url.status]), element('p', describe(url)), form);
  return item;
}

async function loadUrls() {
  const token = api.getToken();
  const urls = await api.request('/urls');
  if (token !== api.getToken()) return;
  $('#urls').replaceChildren(...urls.map(urlItem));
  if (!urls.length) $('#urls').append(element('li', 'هنوز آدرسی ثبت نکرده‌اید.'));
}

function openDetails(url, button) {
  selectedId = url.id;
  $('#details').hidden = false;
  $('#details-title').textContent = url.url;
  $('#stats').replaceChildren();
  $('#alerts').replaceChildren();
  $('#details').scrollIntoView();
  run(button, async () => {
    const alerts = await api.request(`/urls/${url.id}/alerts`);
    if (selectedId !== url.id) return;
    const items = alerts.map((alert) => element('li',
      `${formatTime(alert.created_at)}: ${alert.failure_count} خطا (آستانه: ${alert.failure_threshold})`, 'down'));
    $('#alerts').replaceChildren(...(items.length ? items : [element('li', 'هشداری وجود ندارد.')]));
  });
}

function renderStats(stats) {
  const box = $('#stats');
  box.replaceChildren(element('p', `تاریخ: \u2066${stats.date}\u2069، کل بررسی‌ها: ${stats.total_checks}`));
  if (stats.total_checks === 0) {
    box.append(element('p', 'در این روز داده‌ای ثبت نشده است.'));
    return;
  }
  for (const [label, count, className] of [
    ['موفق', stats.successful_checks, 'bar'],
    ['ناموفق', stats.failed_checks, 'bar failed'],
  ]) {
    const bar = element('div', '', className);
    bar.style.width = `${(count / stats.total_checks) * 100}%`;
    box.append(element('div', `${label}: ${count}`), bar);
  }
}

$('#login-form').onsubmit = (event) => {
  event.preventDefault();
  const { username, password } = event.target.elements;
  const body = { username: username.value, password: password.value };
  const problem = validateCredentials(body.username, body.password);
  if (problem) return showMessage(problem, true);
  const button = event.submitter || event.target.querySelector('button');

  if (button.value === 'register') {
    run(button, async () => {
      const user = await api.request('/users', { method: 'POST', body, auth: false });
      return `کاربر «${user.username}» ثبت شد. اکنون وارد شوید.`;
    }, { 409: 'این نام کاربری قبلاً ثبت شده است.' });
  } else {
    run(button, async () => {
      const data = await api.request('/login', { method: 'POST', body, auth: false });
      api.setToken(data.access_token);
      event.target.reset();
      showView();
    }, { 401: 'نام کاربری یا گذرواژه نادرست است.' }).then(() => api.getToken() && run(null, loadUrls));
  }
};

$('#server-form').onsubmit = (event) => {
  event.preventDefault();
  const value = event.target.elements.base.value.trim();
  if (!/^https?:\/\/\S+$/.test(value)) return showMessage('آدرس سرور معتبر نیست.', true);
  api.setBaseUrl(value);
  showMessage('آدرس سرور ذخیره شد.');
};

$('#add-form').onsubmit = (event) => {
  event.preventDefault();
  const form = event.target;
  run(event.submitter, async () => {
    const url = form.elements.url.value.trim();
    if (!/^https?:\/\/\S+$/.test(url) || !URL.canParse(url) || url.length > 2048) {
      throw new Error('آدرس باید معتبر باشد و با http:// یا https:// آغاز شود.');
    }
    const created = await api.request('/urls', { method: 'POST', body: { url, ...readSettings(form) } });
    form.reset();
    // The mock does not persist data, so the server's reply is added directly.
    if (!$('#urls .up, #urls .down, #urls .pending')) $('#urls').replaceChildren();
    $('#urls').append(urlItem(created));
    return `ثبت شد. ${created.url}: ${describe(created)}`;
  }, { 409: 'به سقف ۲۰ آدرس رسیده‌اید.' });
};

$('#stats-form').onsubmit = (event) => {
  event.preventDefault();
  const date = event.target.elements.date.value; // already YYYY-MM-DD
  if (!date) return showMessage('یک تاریخ انتخاب کنید.', true);
  const id = selectedId;
  run(event.submitter, async () => {
    const stats = await api.request(`/urls/${id}/statistics?date=${date}`);
    if (selectedId === id) renderStats(stats);
  });
};

$('#refresh').onclick = (event) => run(event.target, loadUrls);
$('#logout').onclick = () => logout('از حساب خارج شدید.');

$('#server-form').elements.base.value = api.getBaseUrl();
$('#stats-form').elements.date.value = new Date().toISOString().slice(0, 10);
showView();
if (api.getToken()) run(null, loadUrls);
