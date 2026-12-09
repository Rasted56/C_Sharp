(function () {
    'use strict';

    var USERS = 'users';
    var COMMENTS = 'comments';
    var SESSION_KEY = 'csharp-site-session';
    var ADMIN_LOGIN = 'admin';
    var ADMIN_PASSWORD = 'admin123';

    var state = {
        db: null,
        user: null,
        configOk: false,
        commentsUnsubscribe: null
    };

    function stopCommentsListener() {
        if (typeof state.commentsUnsubscribe === 'function') {
            state.commentsUnsubscribe();
            state.commentsUnsubscribe = null;
        }
    }

    function onReady(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeLogin(login) {
        return String(login || '').trim().toLowerCase();
    }
    function displayLogin(login) {
        return String(login || '').trim();
    }
    function isAdmin() {
        return !!(state.user && state.user.role === 'admin');
    }
    function currentPageId() {
        var name = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        if (!name || name.indexOf('.') === -1) name = 'index.html';
        return name;
    }
    function pageTitle(page) {
        var map = {
            '1.html': 'Консультация 1 — Установка VS Code',
            '2.html': 'Консультация 2 — Переменные и типы',
            '3.html': 'Консультация 3 — Операторы и выражения',
            '4.html': 'Консультация 4 — Условия и ветвление',
            '5.html': 'Консультация 5 — Циклы',
            '6.html': 'Консультация 6 — Массивы и коллекции',
            '7.html': 'Консультация 7 — Методы и параметры',
            '8.html': 'Консультация 8 — Строки и форматирование',
            '9.html': 'Консультация 9 — Основы ООП',
            '10.html': 'Консультация 10 — Случайные числа'
        };
        return map[page] || page;
    }
    function formatDate(ts) {
        try {
            var d = ts && typeof ts.toDate === 'function' ? ts.toDate() : (ts ? new Date(ts) : null);
            if (!d || isNaN(d.getTime())) return '';
            return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        } catch (e) { return ''; }
    }
    function showMessage(target, text, type) {
        if (!target) return;
        target.className = 'form-message ' + (type || 'info');
        target.textContent = text;
        target.style.display = text ? 'block' : 'none';
    }
    function setSession(login) {
        try {
            if (login) localStorage.setItem(SESSION_KEY, normalizeLogin(login));
            else localStorage.removeItem(SESSION_KEY);
        } catch (e) { }
    }
    function getSession() {
        try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
    }
    function loadScript(src) {
        return new Promise(function (resolve, reject) {
            var existing = document.querySelector('script[data-src="' + src + '"]');
            if (existing) {
                if (existing.dataset.loaded === '1') return resolve();
                existing.addEventListener('load', function () { resolve(); });
                existing.addEventListener('error', function () { reject(new Error('Не удалось загрузить ' + src)); });
                return;
            }
            var s = document.createElement('script');
            s.src = src; s.async = true; s.dataset.src = src;
            s.onload = function () { s.dataset.loaded = '1'; resolve(); };
            s.onerror = function () { reject(new Error('Не удалось загрузить ' + src)); };
            document.head.appendChild(s);
        });
    }
    function getConfig() {
        var cfg = window.FIREBASE_CONFIG || {};
        var ok = cfg.apiKey && cfg.projectId && String(cfg.apiKey).indexOf('PASTE_') === -1 && String(cfg.projectId).indexOf('PASTE_') === -1;
        return { cfg: cfg, ok: ok };
    }
    function ensureFirebase() {
        var info = getConfig();
        state.configOk = info.ok;
        if (!info.ok) return Promise.reject(new Error('Firebase не настроен. Откройте файл firebase-config.js и вставьте настройки проекта (см. инструкцию внутри файла).'));
        if (window.firebase && window.firebase.firestore) {
            if (!firebase.apps.length) firebase.initializeApp(info.cfg);
            state.db = firebase.firestore();
            return Promise.resolve(state.db);
        }
        return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js')
            .then(function () { return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'); })
            .then(function () {
                if (!firebase.apps.length) firebase.initializeApp(info.cfg);
                state.db = firebase.firestore();
                return state.db;
            });
    }
    function userDoc(login) { return state.db.collection(USERS).doc(normalizeLogin(login)); }
    function getUser(login) {
        var id = normalizeLogin(login);
        if (!id) return Promise.resolve(null);
        return userDoc(id).get().then(function (doc) {
            if (!doc.exists) return null;
            var data = doc.data() || {};
            data.login = data.login || id;
            data.role = data.role || 'user';
            data.avatar = data.avatar || '';
            return data;
        });
    }
    function ensureAdmin() {
        return userDoc(ADMIN_LOGIN).get().then(function (doc) {
            if (doc.exists) return;
            return userDoc(ADMIN_LOGIN).set({
                login: ADMIN_LOGIN,
                password: ADMIN_PASSWORD,
                avatar: '',
                role: 'admin',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        });
    }
    function restoreSession() {
        var login = getSession();
        if (!login) return Promise.resolve(null);
        return getUser(login).then(function (user) {
            if (!user) { setSession(''); state.user = null; return null; }
            state.user = user;
            return user;
        }).catch(function () { return null; });
    }
    function register(login, password, avatar) {
        var id = normalizeLogin(login);
        var shown = displayLogin(login);
        if (!id) return Promise.reject(new Error('Введите логин.'));
        if (id.length < 3) return Promise.reject(new Error('Логин должен быть не короче 3 символов.'));
        if (!/^[a-zA-Z0-9а-яА-ЯёЁ_-]+$/.test(shown)) return Promise.reject(new Error('Логин: только буквы, цифры, _ и -.'));
        if (!password || password.length < 4) return Promise.reject(new Error('Пароль должен быть не короче 4 символов.'));
        if (id === ADMIN_LOGIN) return Promise.reject(new Error('Этот логин зарезервирован.'));
        return userDoc(id).get().then(function (doc) {
            if (doc.exists) throw new Error('Такой логин уже занят.');
            var payload = {
                login: shown,
                password: String(password),
                avatar: avatar || '',
                role: 'user',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            return userDoc(id).set(payload).then(function () {
                state.user = payload;
                setSession(id);
                return payload;
            });
        });
    }
    function login(login, password) {
        var id = normalizeLogin(login);
        if (!id || !password) return Promise.reject(new Error('Введите логин и пароль.'));
        return getUser(id).then(function (user) {
            if (!user || String(user.password) !== String(password)) throw new Error('Неверный логин или пароль.');
            state.user = user;
            setSession(id);
            return user;
        });
    }
    function logout() {
        state.user = null;
        setSession('');
        stopCommentsListener();
        renderAuthPanel();
        renderComments();
        renderProfilePage();
        renderAdminPage();
        renderSidebarUser();
        if (document.body) document.body.classList.remove('is-admin');
    }
    function updateCommentsAuthor(oldLogin, user) {
        var oldId = normalizeLogin(oldLogin);
        return state.db.collection(COMMENTS).where('loginKey', '==', oldId).get().then(function (snap) {
            if (snap.empty) return;
            var batch = state.db.batch();
            snap.forEach(function (doc) {
                batch.update(doc.ref, {
                    login: user.login,
                    loginKey: normalizeLogin(user.login),
                    avatar: user.avatar || ''
                });
            });
            return batch.commit();
        }).catch(function () { });
    }
    function updateProfile(newLogin, newPassword, newAvatar) {
        if (!state.user) return Promise.reject(new Error('Сначала войдите в аккаунт.'));
        var oldId = normalizeLogin(state.user.login);
        var nextLogin = displayLogin(newLogin);
        var nextId = normalizeLogin(nextLogin);
        var nextPassword = String(newPassword || '');
        var nextAvatar = typeof newAvatar === 'string' ? newAvatar : (state.user.avatar || '');
        if (!nextId) return Promise.reject(new Error('Логин не может быть пустым.'));
        if (nextId.length < 3) return Promise.reject(new Error('Логин должен быть не короче 3 символов.'));
        if (!/^[a-zA-Z0-9а-яА-ЯёЁ_-]+$/.test(nextLogin)) return Promise.reject(new Error('Логин: только буквы, цифры, _ и -.'));
        if (!nextPassword || nextPassword.length < 4) return Promise.reject(new Error('Пароль должен быть не короче 4 символов.'));
        if (oldId === ADMIN_LOGIN && nextId !== ADMIN_LOGIN) return Promise.reject(new Error('Логин администратора нельзя менять (можно менять пароль).'));
        if (oldId !== ADMIN_LOGIN && nextId === ADMIN_LOGIN) return Promise.reject(new Error('Этот логин зарезервирован.'));

        function saveTo(id, payload) {
            return state.db.collection(USERS).doc(id).set(payload, { merge: true }).then(function () {
                if (oldId !== id) return state.db.collection(USERS).doc(oldId).delete().catch(function () { });
            }).then(function () {
                return updateCommentsAuthor(oldId, payload);
            }).then(function () {
                state.user = Object.assign({}, state.user, payload);
                setSession(id);
                return state.user;
            });
        }

        var payload = {
            login: nextLogin,
            password: nextPassword,
            avatar: nextAvatar,
            role: state.user.role || 'user'
        };
        if (nextId === oldId) return saveTo(oldId, payload);
        return state.db.collection(USERS).doc(nextId).get().then(function (doc) {
            if (doc.exists) throw new Error('Такой логин уже занят.');
            payload.createdAt = state.user.createdAt || firebase.firestore.FieldValue.serverTimestamp();
            return saveTo(nextId, payload);
        });
    }

    function readAvatarFile(file, maxSize) {
        return new Promise(function (resolve, reject) {
            if (!file) return resolve('');
            if (!file.type || file.type.indexOf('image/') !== 0) return reject(new Error('Выберите файл изображения.'));
            if (file.size > 2 * 1024 * 1024) return reject(new Error('Аватар слишком большой (максимум 2 МБ).'));
            var reader = new FileReader();
            reader.onload = function () {
                var img = new Image();
                img.onload = function () {
                    try {
                        var size = maxSize || 128;
                        var canvas = document.createElement('canvas');
                        var ctx = canvas.getContext('2d');
                        var w = img.width, h = img.height;
                        var side = Math.min(w, h);
                        var sx = Math.floor((w - side) / 2);
                        var sy = Math.floor((h - side) / 2);
                        canvas.width = size; canvas.height = size;
                        ctx.fillStyle = '#2f2f3d';
                        ctx.fillRect(0, 0, size, size);
                        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
                        resolve(canvas.toDataURL('image/jpeg', 0.85));
                    } catch (e) { resolve(String(reader.result || '')); }
                };
                img.onerror = function () { reject(new Error('Не удалось прочитать изображение.')); };
                img.src = String(reader.result || '');
            };
            reader.onerror = function () { reject(new Error('Не удалось прочитать файл.')); };
            reader.readAsDataURL(file);
        });
    }

    function avatarHtml(user, extraClass) {
        var cls = 'avatar' + (extraClass ? ' ' + extraClass : '');
        var login = (user && user.login) ? user.login : '?';
        var letter = escapeHtml(login.charAt(0).toUpperCase() || '?');
        if (user && user.avatar) {
            return '<span class="' + cls + '"><img src="' + escapeHtml(user.avatar) + '" alt="Аватар"></span>';
        }
        return '<span class="' + cls + ' avatar-fallback">' + letter + '</span>';
    }

    function renderAuthPanel() {
        var mount = document.getElementById('auth-root');
        if (!mount) return;
        if (!state.configOk) {
            mount.innerHTML =
                '<div class="card auth-card">' +
                '<h2>Аккаунт</h2>' +
                '<p class="auth-note">Firebase не настроен. Откройте <code>firebase-config.js</code> и вставьте настройки проекта, чтобы включить регистрацию и комментарии.</p>' +
                '</div>';
            return;
        }
        if (state.user) {
            mount.innerHTML =
                '<div class="card auth-card">' +
                '<h2>Аккаунт</h2>' +
                '<div class="auth-user-row">' +
                avatarHtml(state.user, 'avatar-lg') +
                '<div class="auth-user-meta">' +
                '<div class="auth-user-name">' + escapeHtml(state.user.login) + (isAdmin() ? ' <span class="role-badge">admin</span>' : '') + '</div>' +
                '<div class="auth-user-sub">Вы вошли в аккаунт. Сессия сохранится на этом устройстве.</div>' +
                '</div>' +
                '</div>' +
                '<div class="auth-actions">' +
                '<a class="wiki-link" href="profile.html">Профиль</a>' +
                (isAdmin() ? '<a class="wiki-link" href="admin.html">Управление аккаунтами</a>' : '') +
                '<button type="button" class="btn-secondary" id="logout-btn">Выйти</button>' +
                '</div>' +
                '</div>';
            var logoutBtn = document.getElementById('logout-btn');
            if (logoutBtn) logoutBtn.addEventListener('click', logout);
            return;
        }

        mount.innerHTML =
            '<div class="card auth-card">' +
            '<h2>Аккаунт</h2>' +
            '<p class="auth-note">Войдите или зарегистрируйтесь, чтобы оставлять комментарии. После входа аккаунт сохранится на этом устройстве.</p>' +
            '<div class="auth-tabs">' +
            '<button type="button" class="auth-tab active" data-auth-tab="login">Вход</button>' +
            '<button type="button" class="auth-tab" data-auth-tab="register">Регистрация</button>' +
            '</div>' +
            '<div id="auth-message" class="form-message" style="display:none;"></div>' +
            '<form id="login-form" class="auth-form">' +
            '<label class="field"><span>Логин</span><input class="text-input" name="login" autocomplete="username" required></label>' +
            '<label class="field"><span>Пароль</span><input class="text-input" name="password" type="password" autocomplete="current-password" required></label>' +
            '<button type="submit" class="btn-primary">Войти</button>' +
            '</form>' +
            '<form id="register-form" class="auth-form" style="display:none;">' +
            '<label class="field"><span>Логин</span><input class="text-input" name="login" autocomplete="username" minlength="3" required></label>' +
            '<label class="field"><span>Пароль</span><input class="text-input" name="password" type="password" autocomplete="new-password" minlength="4" required></label>' +
            '<label class="field"><span>Аватарка (необязательно)</span><input class="text-input" name="avatar" type="file" accept="image/*"></label>' +
            '<div class="auth-avatar-preview" id="register-avatar-preview"></div>' +
            '<button type="submit" class="btn-primary">Создать аккаунт</button>' +
            '</form>' +
            '</div>';

        var tabs = mount.querySelectorAll('[data-auth-tab]');
        var loginForm = document.getElementById('login-form');
        var registerForm = document.getElementById('register-form');
        var msg = document.getElementById('auth-message');
        function switchTab(name) {
            tabs.forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-auth-tab') === name); });
            loginForm.style.display = name === 'login' ? '' : 'none';
            registerForm.style.display = name === 'register' ? '' : 'none';
            showMessage(msg, '', 'info');
        }
        tabs.forEach(function (t) {
            t.addEventListener('click', function () { switchTab(t.getAttribute('data-auth-tab')); });
        });

        var regAvatarInput = registerForm.querySelector('input[name="avatar"]');
        var regAvatarPreview = document.getElementById('register-avatar-preview');
        var regAvatarData = '';
        if (regAvatarInput) {
            regAvatarInput.addEventListener('change', function () {
                var file = regAvatarInput.files && regAvatarInput.files[0];
                if (!file) { regAvatarData = ''; regAvatarPreview.innerHTML = ''; return; }
                readAvatarFile(file, 128).then(function (data) {
                    regAvatarData = data;
                    regAvatarPreview.innerHTML = '<img src="' + data + '" alt="Предпросмотр аватарки" class="avatar-preview-img">';
                }).catch(function (err) {
                    regAvatarData = '';
                    regAvatarPreview.innerHTML = '';
                    showMessage(msg, err.message || String(err), 'error');
                });
            });
        }

        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            showMessage(msg, 'Выполняем вход...', 'info');
            login(loginForm.login.value, loginForm.password.value).then(function () {
                renderAuthPanel();
                renderComments();
                renderSidebarUser();
            }).catch(function (err) {
                showMessage(msg, err.message || String(err), 'error');
            });
        });

        registerForm.addEventListener('submit', function (e) {
            e.preventDefault();
            showMessage(msg, 'Создаём аккаунт...', 'info');
            var doRegister = function (avatar) {
                return register(registerForm.login.value, registerForm.password.value, avatar).then(function () {
                    renderAuthPanel();
                    renderComments();
                    renderSidebarUser();
                });
            };
            var file = regAvatarInput && regAvatarInput.files && regAvatarInput.files[0];
            var p = file ? readAvatarFile(file, 128) : Promise.resolve(regAvatarData || '');
            p.then(doRegister).catch(function (err) {
                showMessage(msg, err.message || String(err), 'error');
            });
        });
    }    // ---------- Комментарии ----------
    function commentMount() { return document.getElementById('comments-root'); }

    function closeReplyForms(exceptId) {
        document.querySelectorAll('.reply-form-wrap').forEach(function (wrap) {
            if (exceptId && wrap.id === 'reply-form-' + exceptId) return;
            wrap.innerHTML = '';
            wrap.style.display = 'none';
        });
    }

    function renderComments() {
        var mount = commentMount();
        if (!mount) return;
        var page = currentPageId();
        if (!state.configOk) {
            mount.innerHTML =
                '<div class="card comments-card">' +
                '<h2>Комментарии</h2>' +
                '<p class="auth-note">Комментарии станут доступны после настройки <code>firebase-config.js</code>.</p>' +
                '</div>';
            return;
        }

        mount.innerHTML =
            '<div class="card comments-card">' +
            '<h2>Комментарии</h2>' +
            '<p class="comments-sub">Обсуждение консультации. Комментарии видны всем пользователям.</p>' +
            '<div id="comment-form-wrap"></div>' +
            '<div id="comments-message" class="form-message" style="display:none;"></div>' +
            '<div id="comments-list" class="comments-list"><div class="comments-empty">Загрузка комментариев...</div></div>' +
            '</div>';

        renderCommentForm();
        loadComments(page);
    }

    function renderCommentForm() {
        var wrap = document.getElementById('comment-form-wrap');
        if (!wrap) return;
        if (!state.user) {
            wrap.innerHTML = '<div class="comment-login-hint">Чтобы написать комментарий, войдите в аккаунт выше.</div>';
            return;
        }
        wrap.innerHTML =
            '<form id="comment-form" class="comment-form">' +
            '<div class="comment-form-head">' + avatarHtml(state.user, 'avatar-sm') +
            '<div class="comment-form-meta"><strong>' + escapeHtml(state.user.login) + '</strong><span>Ваш комментарий</span></div>' +
            '</div>' +
            '<textarea class="text-input comment-textarea" id="comment-text" rows="4" maxlength="2000" placeholder="Напишите комментарий..." required></textarea>' +
            '<div class="comment-form-actions">' +
            '<span class="comment-counter" id="comment-counter">0 / 2000</span>' +
            '<button type="submit" class="btn-primary">Отправить</button>' +
            '</div>' +
            '</form>';

        var form = document.getElementById('comment-form');
        var text = document.getElementById('comment-text');
        var counter = document.getElementById('comment-counter');
        if (text && counter) {
            text.addEventListener('input', function () { counter.textContent = String(text.value.length) + ' / 2000'; });
        }
        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var msg = document.getElementById('comments-message');
                var value = String(text.value || '').trim();
                if (!value) { showMessage(msg, 'Комментарий не может быть пустым.', 'error'); return; }
                showMessage(msg, 'Отправляем...', 'info');
                var payload = {
                    page: currentPageId(),
                    login: state.user.login,
                    loginKey: normalizeLogin(state.user.login),
                    avatar: state.user.avatar || '',
                    text: value,
                    parentId: null,
                    replyToLogin: '',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                state.db.collection(COMMENTS).add(payload).then(function () {
                    text.value = '';
                    counter.textContent = '0 / 2000';
                    showMessage(msg, 'Комментарий добавлен.', 'success');
                    // Список обновится автоматически через onSnapshot.
                }).catch(function (err) {
                    showMessage(msg, 'Ошибка: ' + (err.message || String(err)), 'error');
                });
            });
        }
    }

    function loadComments(page) {
        var list = document.getElementById('comments-list');
        var msg = document.getElementById('comments-message');
        if (!list || !state.db) return;

        stopCommentsListener();
        list.innerHTML = '<div class="comments-empty">Загрузка комментариев...</div>';

        state.commentsUnsubscribe = state.db.collection(COMMENTS)
            .where('page', '==', page)
            .onSnapshot(function (snap) {
                var items = [];
                snap.forEach(function (doc) {
                    var data = doc.data() || {};
                    data.id = doc.id;
                    items.push(data);
                });
                items.sort(function (a, b) {
                    var ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
                    var tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
                    return ta - tb;
                });
                renderCommentsList(items);
            }, function (err) {
                list.innerHTML = '';
                showMessage(msg, 'Не удалось загрузить комментарии: ' + (err.message || String(err)) + '. Проверьте настройки Firebase и правила Firestore.', 'error');
            });
    }

    function renderCommentsList(items) {
        var list = document.getElementById('comments-list');
        if (!list) return;
        if (!items.length) {
            list.innerHTML = '<div class="comments-empty">Пока нет комментариев. Будьте первым.</div>';
            return;
        }

        var byId = {};
        var children = {};
        var roots = [];
        items.forEach(function (item) {
            byId[item.id] = item;
            children[item.id] = [];
        });
        items.forEach(function (item) {
            var parentId = item.parentId || null;
            if (parentId && byId[parentId]) {
                children[parentId].push(item);
            } else {
                roots.push(item);
            }
        });

        function renderComment(item, depth) {
            depth = depth || 0;
            var owner = state.user && normalizeLogin(state.user.login) === normalizeLogin(item.loginKey || item.login);
            var canEdit = !!(owner || isAdmin());
            var canDelete = !!(owner || isAdmin());
            var canReply = !!state.user;
            var date = formatDate(item.createdAt);
            var meta = escapeHtml(item.login || 'Пользователь') + (normalizeLogin(item.loginKey || item.login) === ADMIN_LOGIN ? ' <span class="role-badge">admin</span>' : '');
            var actions = '';
            if (canReply || canEdit || canDelete) {
                actions = '<div class="comment-actions">' +
                    (canReply ? '<button type="button" class="btn-ghost" data-comment-reply="' + escapeHtml(item.id) + '">Ответить</button>' : '') +
                    (canEdit ? '<button type="button" class="btn-ghost" data-comment-edit="' + escapeHtml(item.id) + '">Редактировать</button>' : '') +
                    (canDelete ? '<button type="button" class="btn-ghost danger" data-comment-delete="' + escapeHtml(item.id) + '">Удалить</button>' : '') +
                '</div>';
            }

            var replyTo = '';
            if (item.parentId) {
                var parent = byId[item.parentId];
                if (parent && parent.login) {
                    replyTo = '<div class="comment-reply-to">Ответ для <span>@' + escapeHtml(parent.login) + '</span></div>';
                } else {
                    var deletedName = item.replyToLogin ? ('@' + escapeHtml(item.replyToLogin)) : 'сообщение';
                    replyTo = '<div class="comment-reply-to">Ответ на <span>' + deletedName + '</span> · <em>Сообщение удалено</em></div>';
                }
            }

            var replies = (children[item.id] || []).map(function (child) { return renderComment(child, depth + 1); }).join('');

            return (
                '<article class="comment' + (depth > 0 ? ' is-reply' : '') + '" data-comment-id="' + escapeHtml(item.id) + '">' +
                    '<div class="comment-avatar">' + avatarHtml({ login: item.login, avatar: item.avatar }, 'avatar-sm') + '</div>' +
                    '<div class="comment-body">' +
                        '<div class="comment-head">' +
                            '<div class="comment-meta">' + meta + (date ? ' <span class="comment-date">' + escapeHtml(date) + '</span>' : '') + '</div>' +
                            actions +
                        '</div>' +
                        replyTo +
                        '<div class="comment-text" id="comment-text-' + escapeHtml(item.id) + '">' + escapeHtml(item.text || '').replace(/\n/g, '<br>') + '</div>' +
                        '<div class="comment-edit-wrap" id="comment-edit-' + escapeHtml(item.id) + '" style="display:none;"></div>' +
                        '<div class="reply-form-wrap" id="reply-form-' + escapeHtml(item.id) + '" style="display:none;"></div>' +
                        (replies ? '<div class="comment-replies">' + replies + '</div>' : '') +
                    '</div>' +
                '</article>'
            );
        }

        list.innerHTML = roots.map(function (item) { return renderComment(item, 0); }).join('');

        list.querySelectorAll('[data-comment-delete]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-comment-delete');
                if (!id) return;
                if (!confirm('Удалить комментарий?')) return;
                state.db.collection(COMMENTS).doc(id).delete().then(function () {
                    // Список обновится автоматически через onSnapshot.
                }).catch(function (err) {
                    showMessage(document.getElementById('comments-message'), 'Не удалось удалить: ' + (err.message || String(err)), 'error');
                });
            });
        });

        list.querySelectorAll('[data-comment-edit]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-comment-edit');
                var item = byId[id];
                if (!item) return;
                openCommentEditor(item);
            });
        });

        list.querySelectorAll('[data-comment-reply]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-comment-reply');
                var item = byId[id];
                if (!item) return;
                openReplyForm(item);
            });
        });
    }

    function openCommentEditor(item) {
        var wrap = document.getElementById('comment-edit-' + item.id);
        var textEl = document.getElementById('comment-text-' + item.id);
        if (!wrap || !textEl) return;
        if (wrap.style.display !== 'none') { wrap.style.display = 'none'; wrap.innerHTML = ''; textEl.style.display = ''; return; }
        closeReplyForms();
        textEl.style.display = 'none';
        wrap.style.display = 'block';
        wrap.innerHTML =
            '<textarea class="text-input comment-textarea" id="comment-edit-area-' + escapeHtml(item.id) + '" rows="4" maxlength="2000">' + escapeHtml(item.text || '') + '</textarea>' +
            '<div class="comment-form-actions">' +
                '<span></span>' +
                '<div style="display:flex; gap:8px; flex-wrap:wrap;">' +
                    '<button type="button" class="btn-secondary" data-edit-cancel="' + escapeHtml(item.id) + '">Отмена</button>' +
                    '<button type="button" class="btn-primary" data-edit-save="' + escapeHtml(item.id) + '">Сохранить</button>' +
                '</div>' +
            '</div>';
        wrap.querySelector('[data-edit-cancel]').addEventListener('click', function () {
            wrap.style.display = 'none'; wrap.innerHTML = ''; textEl.style.display = '';
        });
        wrap.querySelector('[data-edit-save]').addEventListener('click', function () {
            var area = document.getElementById('comment-edit-area-' + item.id);
            var value = String(area.value || '').trim();
            if (!value) { showMessage(document.getElementById('comments-message'), 'Комментарий не может быть пустым.', 'error'); return; }
            state.db.collection(COMMENTS).doc(item.id).update({
                text: value,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).then(function () {
                // Список обновится автоматически через onSnapshot.
            }).catch(function (err) {
                showMessage(document.getElementById('comments-message'), 'Не удалось сохранить: ' + (err.message || String(err)), 'error');
            });
        });
    }

    function openReplyForm(item) {
        if (!state.user) {
            showMessage(document.getElementById('comments-message'), 'Войдите в аккаунт, чтобы ответить.', 'error');
            return;
        }
        var wrap = document.getElementById('reply-form-' + item.id);
        if (!wrap) return;
        if (wrap.style.display !== 'none' && wrap.innerHTML) {
            wrap.style.display = 'none';
            wrap.innerHTML = '';
            return;
        }
        closeReplyForms(item.id);
        wrap.style.display = 'block';
        wrap.innerHTML =
            '<form class="reply-form" data-reply-form="' + escapeHtml(item.id) + '">' +
                '<div class="reply-form-title">Ответ для <strong>@' + escapeHtml(item.login || 'пользователь') + '</strong></div>' +
                '<textarea class="text-input comment-textarea" rows="3" maxlength="2000" placeholder="Напишите ответ..." required></textarea>' +
                '<div class="comment-form-actions">' +
                    '<span class="comment-counter" data-reply-counter="' + escapeHtml(item.id) + '">0 / 2000</span>' +
                    '<div style="display:flex; gap:8px; flex-wrap:wrap;">' +
                        '<button type="button" class="btn-secondary" data-reply-cancel="' + escapeHtml(item.id) + '">Отмена</button>' +
                        '<button type="submit" class="btn-primary">Ответить</button>' +
                    '</div>' +
                '</div>' +
            '</form>';

        var form = wrap.querySelector('form');
        var textarea = wrap.querySelector('textarea');
        var counter = wrap.querySelector('[data-reply-counter]');
        var cancel = wrap.querySelector('[data-reply-cancel]');
        if (textarea && counter) {
            textarea.addEventListener('input', function () { counter.textContent = String(textarea.value.length) + ' / 2000'; });
        }
        if (cancel) {
            cancel.addEventListener('click', function () { wrap.style.display = 'none'; wrap.innerHTML = ''; });
        }
        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var msg = document.getElementById('comments-message');
                var value = String(textarea.value || '').trim();
                if (!value) { showMessage(msg, 'Ответ не может быть пустым.', 'error'); return; }
                showMessage(msg, 'Отправляем ответ...', 'info');
                var payload = {
                    page: currentPageId(),
                    login: state.user.login,
                    loginKey: normalizeLogin(state.user.login),
                    avatar: state.user.avatar || '',
                    text: value,
                    parentId: item.id,
                    replyToLogin: item.login || '',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                state.db.collection(COMMENTS).add(payload).then(function () {
                    wrap.style.display = 'none';
                    wrap.innerHTML = '';
                    showMessage(msg, 'Ответ добавлен.', 'success');
                    // Список обновится автоматически через onSnapshot.
                }).catch(function (err) {
                    showMessage(msg, 'Ошибка: ' + (err.message || String(err)), 'error');
                });
            });
        }
    }

    // ---------- Профиль ----------
    function renderProfilePage() {
        var mount = document.getElementById('profile-root');
        if (!mount) return;
        if (!state.configOk) {
            mount.innerHTML = '<div class="card"><h2>Профиль</h2><p class="auth-note">Firebase не настроен. Откройте <code>firebase-config.js</code>.</p></div>';
            return;
        }
        if (!state.user) {
            mount.innerHTML =
                '<div class="card">' +
                '<h2>Профиль</h2>' +
                '<p class="auth-note">Вы не вошли в аккаунт. Войдите или зарегистрируйтесь на любой странице консультации.</p>' +
                '<div style="margin-top:1rem;"><a class="wiki-link" href="index.html">← На главную</a></div>' +
                '</div>';
            return;
        }

        mount.innerHTML =
            '<div class="card profile-card">' +
            '<h2>Профиль</h2>' +
            '<div class="profile-head">' +
            '<div id="profile-avatar-preview">' + avatarHtml(state.user, 'avatar-xl') + '</div>' +
            '<div class="profile-head-meta">' +
            '<div class="profile-name">' + escapeHtml(state.user.login) + (isAdmin() ? ' <span class="role-badge">admin</span>' : '') + '</div>' +
            '<p class="auth-note">Здесь можно изменить логин, пароль и аватарку. После сохранения данные обновятся в комментариях.</p>' +
            '</div>' +
            '</div>' +
            '<div id="profile-message" class="form-message" style="display:none;"></div>' +
            '<form id="profile-form" class="auth-form profile-form">' +
            '<label class="field"><span>Логин</span><input class="text-input" name="login" value="' + escapeHtml(state.user.login) + '" minlength="3" required></label>' +
            '<label class="field"><span>Новый пароль</span><input class="text-input" name="password" type="password" value="' + escapeHtml(state.user.password || '') + '" minlength="4" required></label>' +
            '<label class="field"><span>Новая аватарка (необязательно)</span><input class="text-input" name="avatar" type="file" accept="image/*"></label>' +
            '<div class="profile-form-actions">' +
            '<button type="submit" class="btn-primary">Сохранить изменения</button>' +
            '<button type="button" class="btn-secondary" id="profile-logout">Выйти из аккаунта</button>' +
            '</div>' +
            '</form>' +
            '</div>';

        var form = document.getElementById('profile-form');
        var msg = document.getElementById('profile-message');
        var avatarInput = form.querySelector('input[name="avatar"]');
        var avatarPreview = document.getElementById('profile-avatar-preview');
        var newAvatarData = state.user.avatar || '';

        avatarInput.addEventListener('change', function () {
            var file = avatarInput.files && avatarInput.files[0];
            if (!file) return;
            readAvatarFile(file, 128).then(function (data) {
                newAvatarData = data;
                avatarPreview.innerHTML = '<span class="avatar avatar-xl"><img src="' + data + '" alt="Аватар"></span>';
            }).catch(function (err) {
                showMessage(msg, err.message || String(err), 'error');
            });
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            showMessage(msg, 'Сохраняем...', 'info');
            var file = avatarInput.files && avatarInput.files[0];
            var prep = file ? readAvatarFile(file, 128) : Promise.resolve(newAvatarData);
            prep.then(function (avatarData) {
                newAvatarData = avatarData || '';
                return updateProfile(form.login.value, form.password.value, newAvatarData);
            }).then(function () {
                showMessage(msg, 'Профиль сохранён.', 'success');
                renderProfilePage();
                renderSidebarUser();
            }).catch(function (err) {
                showMessage(msg, err.message || String(err), 'error');
            });
        });

        document.getElementById('profile-logout').addEventListener('click', function () {
            logout();
            renderProfilePage();
            renderSidebarUser();
        });
    }

    // ---------- Админ-панель ----------
    function renderAdminPage() {
        var mount = document.getElementById('admin-root');
        if (!mount) return;
        if (!state.configOk) {
            mount.innerHTML = '<div class="card"><h2>Управление аккаунтами</h2><p class="auth-note">Firebase не настроен. Откройте <code>firebase-config.js</code>.</p></div>';
            return;
        }
        if (!state.user || !isAdmin()) {
            mount.innerHTML =
                '<div class="card">' +
                '<h2>Доступ ограничен</h2>' +
                '<p class="auth-note">Эта страница доступна только администратору. Войдите под аккаунтом <code>admin</code>.</p>' +
                '<div style="margin-top:1rem; display:flex; gap:0.8rem; flex-wrap:wrap;">' +
                '<a class="wiki-link" href="index.html">← На главную</a>' +
                '<a class="wiki-link" href="profile.html">Профиль</a>' +
                '</div>' +
                '</div>';
            return;
        }

        mount.innerHTML =
            '<div class="card">' +
            '<h2>Управление аккаунтами</h2>' +
            '<p class="auth-note">Администратор может просматривать аккаунты, менять логин/пароль, сбрасывать аватар и удалять пользователей. Пароли отображаются, потому что это простой учебный вариант.</p>' +
            '<div id="admin-message" class="form-message" style="display:none;"></div>' +
            '<div id="admin-users" class="admin-users"><div class="comments-empty">Загрузка аккаунтов...</div></div>' +
            '</div>' +
            '<div class="card">' +
            '<h2>Все комментарии</h2>' +
            '<p class="auth-note">Список комментариев со всех консультаций. Можно открыть консультацию или удалить комментарий.</p>' +
            '<div id="admin-comments-message" class="form-message" style="display:none;"></div>' +
            '<div id="admin-comments" class="admin-comments"><div class="comments-empty">Загрузка комментариев...</div></div>' +
            '</div>';

        loadAdminUsers();
        loadAdminComments();
    }

    function loadAdminUsers() {
        var wrap = document.getElementById('admin-users');
        var msg = document.getElementById('admin-message');
        if (!wrap) return;
        state.db.collection(USERS).get().then(function (snap) {
            var users = [];
            snap.forEach(function (doc) {
                var d = doc.data() || {};
                d.id = doc.id;
                d.login = d.login || doc.id;
                d.role = d.role || (normalizeLogin(d.login) === ADMIN_LOGIN ? 'admin' : 'user');
                users.push(d);
            });
            users.sort(function (a, b) {
                if (normalizeLogin(a.login) === ADMIN_LOGIN) return -1;
                if (normalizeLogin(b.login) === ADMIN_LOGIN) return 1;
                return String(a.login || '').localeCompare(String(b.login || ''), 'ru');
            });
            renderAdminUsers(users);
        }).catch(function (err) {
            wrap.innerHTML = '';
            showMessage(msg, 'Не удалось загрузить аккаунты: ' + (err.message || String(err)), 'error');
        });
    }

    function renderAdminUsers(users) {
        var wrap = document.getElementById('admin-users');
        if (!wrap) return;
        if (!users.length) { wrap.innerHTML = '<div class="comments-empty">Аккаунтов пока нет.</div>'; return; }
        wrap.innerHTML = users.map(function (u) {
            var id = u.id || normalizeLogin(u.login);
            var isMainAdmin = normalizeLogin(u.login) === ADMIN_LOGIN;
            return (
                '<div class="admin-user-row" data-user-id="' + escapeHtml(id) + '">' +
                '<div class="admin-user-main">' +
                avatarHtml(u, 'avatar-md') +
                '<div class="admin-user-meta">' +
                '<div class="admin-user-name">' + escapeHtml(u.login) + (isMainAdmin ? ' <span class="role-badge">admin</span>' : '') + '</div>' +
                '<div class="admin-user-sub">ID: ' + escapeHtml(id) + '</div>' +
                '</div>' +
                '</div>' +
                '<div class="admin-user-fields">' +
                '<label class="field"><span>Логин</span><input class="text-input" data-admin-login="' + escapeHtml(id) + '" value="' + escapeHtml(u.login) + '" ' + (isMainAdmin ? 'disabled' : '') + '></label>' +
                '<label class="field"><span>Пароль</span><input class="text-input" data-admin-pass="' + escapeHtml(id) + '" value="' + escapeHtml(u.password || '') + '"></label>' +
                '</div>' +
                '<div class="admin-user-actions">' +
                '<button type="button" class="btn-secondary" data-admin-save="' + escapeHtml(id) + '">Сохранить</button>' +
                (!isMainAdmin ? '<button type="button" class="btn-ghost" data-admin-avatar="' + escapeHtml(id) + '">Сбросить аватар</button>' : '') +
                (!isMainAdmin ? '<button type="button" class="btn-ghost danger" data-admin-delete="' + escapeHtml(id) + '">Удалить</button>' : '') +
                '</div>' +
                '</div>'
            );
        }).join('');

        wrap.querySelectorAll('[data-admin-save]').forEach(function (btn) {
            btn.addEventListener('click', function () { adminSaveUser(btn.getAttribute('data-admin-save')); });
        });
        wrap.querySelectorAll('[data-admin-avatar]').forEach(function (btn) {
            btn.addEventListener('click', function () { adminResetAvatar(btn.getAttribute('data-admin-avatar')); });
        });
        wrap.querySelectorAll('[data-admin-delete]').forEach(function (btn) {
            btn.addEventListener('click', function () { adminDeleteUser(btn.getAttribute('data-admin-delete')); });
        });
    }

    function adminSaveUser(id) {
        var msg = document.getElementById('admin-message');
        var loginInput = document.querySelector('[data-admin-login="' + cssEscape(id) + '"]');
        var passInput = document.querySelector('[data-admin-pass="' + cssEscape(id) + '"]');
        if (!passInput) return;
        var newPassword = String(passInput.value || '');
        if (newPassword.length < 4) { showMessage(msg, 'Пароль должен быть не короче 4 символов.', 'error'); return; }

        if (id === ADMIN_LOGIN) {
            showMessage(msg, 'Сохраняем...', 'info');
            state.db.collection(USERS).doc(ADMIN_LOGIN).set({ password: newPassword }, { merge: true }).then(function () {
                if (state.user && normalizeLogin(state.user.login) === ADMIN_LOGIN) state.user.password = newPassword;
                showMessage(msg, 'Пароль администратора сохранён.', 'success');
            }).catch(function (err) { showMessage(msg, err.message || String(err), 'error'); });
            return;
        }

        var newLogin = displayLogin(loginInput ? loginInput.value : id);
        var newId = normalizeLogin(newLogin);
        if (!newId || newId.length < 3) { showMessage(msg, 'Логин должен быть не короче 3 символов.', 'error'); return; }
        if (!/^[a-zA-Z0-9а-яА-ЯёЁ_-]+$/.test(newLogin)) { showMessage(msg, 'Логин: только буквы, цифры, _ и -.', 'error'); return; }
        if (newId === ADMIN_LOGIN) { showMessage(msg, 'Логин admin зарезервирован.', 'error'); return; }

        showMessage(msg, 'Сохраняем...', 'info');
        state.db.collection(USERS).doc(id).get().then(function (doc) {
            if (!doc.exists) throw new Error('Аккаунт не найден.');
            var data = doc.data() || {};
            data.login = newLogin;
            data.password = newPassword;
            data.role = data.role || 'user';
            data.avatar = data.avatar || '';
            if (newId === id) {
                return state.db.collection(USERS).doc(id).set({ login: newLogin, password: newPassword }, { merge: true })
                    .then(function () { return updateCommentsAuthor(id, data); });
            }
            return state.db.collection(USERS).doc(newId).get().then(function (existing) {
                if (existing.exists) throw new Error('Такой логин уже занят.');
                data.createdAt = data.createdAt || firebase.firestore.FieldValue.serverTimestamp();
                return state.db.collection(USERS).doc(newId).set(data).then(function () {
                    return state.db.collection(USERS).doc(id).delete();
                }).then(function () { return updateCommentsAuthor(id, data); });
            });
        }).then(function () {
            showMessage(msg, 'Аккаунт сохранён.', 'success');
            loadAdminUsers();
        }).catch(function (err) { showMessage(msg, err.message || String(err), 'error'); });
    }

    function adminResetAvatar(id) {
        var msg = document.getElementById('admin-message');
        if (id === ADMIN_LOGIN) return;
        state.db.collection(USERS).doc(id).get().then(function (doc) {
            var data = doc.exists ? (doc.data() || {}) : {};
            var login = data.login || id;
            return state.db.collection(USERS).doc(id).set({ avatar: '' }, { merge: true }).then(function () {
                return updateCommentsAuthor(id, { login: login, avatar: '' });
            });
        }).then(function () {
            showMessage(msg, 'Аватар сброшен.', 'success');
            loadAdminUsers();
        }).catch(function (err) { showMessage(msg, err.message || String(err), 'error'); });
    }

    function adminDeleteUser(id) {
        var msg = document.getElementById('admin-message');
        if (id === ADMIN_LOGIN) { showMessage(msg, 'Аккаунт admin нельзя удалить.', 'error'); return; }
        if (!confirm('Удалить аккаунт "' + id + '"? Комментарии останутся, но аккаунт войти больше не сможет.')) return;
        state.db.collection(USERS).doc(id).delete().then(function () {
            showMessage(msg, 'Аккаунт удалён.', 'success');
            loadAdminUsers();
        }).catch(function (err) { showMessage(msg, err.message || String(err), 'error'); });
    }

    function loadAdminComments() {
        var wrap = document.getElementById('admin-comments');
        var msg = document.getElementById('admin-comments-message');
        if (!wrap) return;
        state.db.collection(COMMENTS).get().then(function (snap) {
            var items = [];
            snap.forEach(function (doc) {
                var d = doc.data() || {};
                d.id = doc.id;
                items.push(d);
            });
            items.sort(function (a, b) {
                var ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
                var tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
                return tb - ta;
            });
            renderAdminComments(items);
        }).catch(function (err) {
            wrap.innerHTML = '';
            showMessage(msg, 'Не удалось загрузить комментарии: ' + (err.message || String(err)), 'error');
        });
    }

    function renderAdminComments(items) {
        var wrap = document.getElementById('admin-comments');
        if (!wrap) return;
        if (!items.length) { wrap.innerHTML = '<div class="comments-empty">Комментариев пока нет.</div>'; return; }
        wrap.innerHTML = items.map(function (item) {
            return (
                '<div class="admin-comment-row">' +
                '<div class="admin-comment-main">' +
                '<div class="admin-comment-meta">' +
                '<strong>' + escapeHtml(item.login || 'Пользователь') + '</strong>' +
                '<span class="comment-date">' + escapeHtml(pageTitle(item.page)) + '</span>' +
                (item.createdAt ? '<span class="comment-date">' + escapeHtml(formatDate(item.createdAt)) + '</span>' : '') +
                '</div>' +
                '<div class="admin-comment-text">' + escapeHtml(item.text || '').replace(/\n/g, '<br>') + '</div>' +
                '</div>' +
                '<div class="admin-comment-actions">' +
                '<a class="btn-secondary" href="' + escapeHtml(item.page || 'index.html') + '#comments-root">Открыть</a>' +
                '<button type="button" class="btn-ghost danger" data-admin-del-comment="' + escapeHtml(item.id) + '">Удалить</button>' +
                '</div>' +
                '</div>'
            );
        }).join('');

        wrap.querySelectorAll('[data-admin-del-comment]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var id = btn.getAttribute('data-admin-del-comment');
                if (!confirm('Удалить комментарий?')) return;
                state.db.collection(COMMENTS).doc(id).delete().then(function () {
                    loadAdminComments();
                }).catch(function (err) {
                    showMessage(document.getElementById('admin-comments-message'), err.message || String(err), 'error');
                });
            });
        });
    }

    // ---------- Sidebar user block ----------
    function renderSidebarUser() {
        var nav = document.querySelector('.sidebar-nav');
        if (!nav) return;

        var accountGroup = document.getElementById('nav-account-group');
        if (!accountGroup) {
            accountGroup = document.createElement('div');
            accountGroup.className = 'nav-group';
            accountGroup.id = 'nav-account-group';
            accountGroup.innerHTML = '<div class="nav-group-title">Аккаунт</div><div id="nav-account-links"></div>';
            nav.appendChild(accountGroup);
        }
        var links = document.getElementById('nav-account-links');
        if (links) {
            if (state.user) {
                var html = navLinkHtml('profile.html', avatarHtml(state.user, 'avatar-xs'), escapeHtml(state.user.login), state.user.login);
                html += '<div class="nav-item nav-item-button"><button type="button" id="sidebar-logout-btn" class="nav-linklike"><span class="nav-icon">↪</span><span>Выйти</span></button></div>';
                links.innerHTML = html;
                var btn = document.getElementById('sidebar-logout-btn');
                if (btn) btn.addEventListener('click', function () { logout(); renderSidebarUser(); renderProfilePage(); renderAdminPage(); });
            } else {
                links.innerHTML = navLinkHtml('profile.html', '<span class="nav-icon">👤</span>', 'Войти / Профиль', 'Войти / Профиль');
            }
        }

        var adminGroup = document.getElementById('nav-admin-group');
        if (isAdmin()) {
            if (!adminGroup) {
                adminGroup = document.createElement('div');
                adminGroup.className = 'nav-group';
                adminGroup.id = 'nav-admin-group';
                nav.appendChild(adminGroup);
            }
            adminGroup.innerHTML = '<div class="nav-group-title">Администрирование</div>' +
                navLinkHtml('admin.html', '<span class="nav-icon">⚙</span>', 'Управление аккаунтами', 'Управление аккаунтами');
            adminGroup.style.display = '';
        } else if (adminGroup) {
            adminGroup.style.display = 'none';
        }

        markActiveSidebarLinks();
    }

    function navLinkHtml(href, iconHtml, labelHtml, ariaLabel) {
        var aria = ariaLabel || String(labelHtml).replace(/<[^>]*>/g, '');
        return '<div class="nav-item">' +
            '<a href="' + href + '" aria-label="' + escapeHtml(aria) + '" title="' + escapeHtml(aria) + '">' +
            iconHtml +
            '<span>' + labelHtml + '</span>' +
            '</a>' +
            '</div>';
    }

    function markActiveSidebarLinks() {
        var currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        if (!currentFile || currentFile.indexOf('.') === -1) currentFile = 'index.html';
        document.querySelectorAll('.sidebar-nav a[href]').forEach(function (link) {
            var href = (link.getAttribute('href') || '').toLowerCase();
            var parent = link.parentElement;
            if (!parent) return;
            if (href === currentFile) { parent.classList.add('active'); link.setAttribute('aria-current', 'page'); }
            else { parent.classList.remove('active'); link.removeAttribute('aria-current'); }
        });
    }

    function mountScaffolding() {
        var main = document.querySelector('.main-content');
        if (!main) return;

        // Auth panel on all pages that have main content
        if (!document.getElementById('auth-root')) {
            var authRoot = document.createElement('div');
            authRoot.id = 'auth-root';
            var commentsRoot = document.getElementById('comments-root');
            if (commentsRoot) {
                commentsRoot.parentNode.insertBefore(authRoot, commentsRoot);
            } else {
                var footer = main.querySelector('.footer');
                if (footer) main.insertBefore(authRoot, footer);
                else main.appendChild(authRoot);
            }
        }

        // Comments only on consultation pages
        var page = currentPageId();
        var isConsultation = /^([1-9]|10)\.html$/.test(page);
        if (isConsultation && !document.getElementById('comments-root')) {
            var cRoot = document.createElement('div');
            cRoot.id = 'comments-root';
            var footer2 = main.querySelector('.footer');
            if (footer2) main.insertBefore(cRoot, footer2);
            else main.appendChild(cRoot);
        }
    }

    function init() {
        mountScaffolding();
        ensureFirebase().then(function () {
            return ensureAdmin().then(function () { return restoreSession(); });
        }).then(function () {
            if (document.body) document.body.classList.toggle('is-admin', isAdmin());
            renderSidebarUser();
            renderAuthPanel();
            renderComments();
            renderProfilePage();
            renderAdminPage();
        }).catch(function (err) {
            // Firebase not configured or failed to load: still render friendly UI.
            renderSidebarUser();
            renderAuthPanel();
            renderComments();
            renderProfilePage();
            renderAdminPage();
            var msg = document.getElementById('auth-message');
            showMessage(msg, err.message || String(err), 'error');
            // Also show on profile/admin mounts
            var p = document.getElementById('profile-root');
            var a = document.getElementById('admin-root');
            if (p && !state.configOk) renderProfilePage();
            if (a && !state.configOk) renderAdminPage();
        });
    }

    // ---------- Утилиты / интеграция с сайдбаром ----------
    function cssEscape(value) {
        if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
        return String(value).replace(/[^a-zA-Z0-9_\-]/g, function (ch) { return '\\' + ch; });
    }

    // Перерисовываем блок аккаунта, когда sidebar.js закончил рендер.
    document.addEventListener('sidebar:ready', function () {
        renderSidebarUser();
        markActiveSidebarLinks();
    });

    window.CSharpSiteAuth = {
        renderSidebarUser: renderSidebarUser,
        logout: logout,
        getUser: function () { return state.user; }
    };

    onReady(init);
})();
