(function () {
    'use strict';

    var consultations = [
        { href: '1.html', icon: '1', label: 'Установка VS Code' },
        { href: '2.html', icon: '2', label: 'Переменные и типы' },
        { href: '3.html', icon: '3', label: 'Операторы и выражения' },
        { href: '4.html', icon: '4', label: 'Условия и ветвление' },
        { href: '5.html', icon: '5', label: 'Циклы' },
        { href: '6.html', icon: '6', label: 'Массивы и коллекции' },
        { href: '7.html', icon: '7', label: 'Методы и параметры' },
        { href: '8.html', icon: '8', label: 'Строки и форматирование' },
        { href: '9.html', icon: '9', label: 'Основы ООП' },
        { href: '10.html', icon: '10', label: 'Случайные числа' }
    ];

    function navItem(href, icon, label) {
        return '<div class="nav-item">'
            + '<a href="' + href + '" aria-label="' + label + '" title="' + label + '">'
            + '<span class="nav-icon">' + icon + '</span>'
            + '<span>' + label + '</span>'
            + '</a>'
            + '</div>';
    }

    var consultationsHTML = consultations.map(function (item) {
        return navItem(item.href, item.icon, item.label);
    }).join('');

    var sidebarHTML = ''
        + '<div class="sidebar" id="sidebar">'
        + '  <div class="sidebar-header">'
        + '    <h3>C#</h3>'
        + '    <p>Коротко о главном</p>'
        + '    <button class="sidebar-toggle" id="sidebar-toggle" type="button" aria-label="Свернуть боковую панель" aria-controls="sidebar" aria-expanded="true" title="Свернуть боковую панель">«</button>'
        + '  </div>'
        + '  <div class="sidebar-nav">'
        + '    <div class="nav-group">'
        + '      <div class="nav-group-title">Основное</div>'
        + navItem('index.html', '🏠', 'Главная')
        + '    </div>'
        + '    <div class="nav-group">'
        + '      <div class="nav-group-title">Консультации</div>'
        + consultationsHTML
        + '    </div>'
        + '  </div>'
        + '</div>'
        + '<button class="mobile-menu-btn" id="mobile-menu-btn" type="button" aria-label="Открыть меню" aria-controls="sidebar" aria-expanded="false">☰ Меню</button>';

    var root = document.getElementById('sidebar-root');
    if (root) {
        root.innerHTML = sidebarHTML;
    } else {
        // Fallback: insert at start of body
        document.body.insertAdjacentHTML('afterbegin', sidebarHTML);
    }

    var sidebar = document.getElementById('sidebar');
    var toggle = document.getElementById('sidebar-toggle');
    var menuBtn = document.getElementById('mobile-menu-btn');

    // ---------- Активный пункт меню ----------
    var currentPath = window.location.pathname;
    var currentFile = currentPath.split('/').pop() || 'index.html';
    if (!currentFile || currentFile.indexOf('.') === -1) {
        currentFile = 'index.html';
    }

    var navLinks = document.querySelectorAll('.sidebar-nav a');
    navLinks.forEach(function (link) {
        var href = link.getAttribute('href');
        var parent = link.parentElement;

        if (href === currentFile) {
            parent.classList.add('active');
            link.setAttribute('aria-current', 'page');
        } else {
            parent.classList.remove('active');
            link.removeAttribute('aria-current');
        }
    });

    // ---------- Сворачивание боковой панели до иконок ----------
    var STORAGE_KEY = 'csharp-sidebar-collapsed';
    var WINDOW_NAME_PREFIX = 'csharp-sidebar-collapsed:';
    var desktopQuery = window.matchMedia('(min-width: 769px)');
    var collapsed = false;

    var storedState = null;
    try {
        storedState = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
        storedState = null;
    }

    if (storedState === '1' || storedState === '0') {
        collapsed = storedState === '1';
    } else if (window.name && window.name.indexOf(WINDOW_NAME_PREFIX) === 0) {
        // localStorage на file:// может не сохраняться между перезагрузками.
        collapsed = window.name.slice(WINDOW_NAME_PREFIX.length) === '1';
    }

    // Дублируем состояние в window.name — это работает и при открытии через file://.
    window.name = WINDOW_NAME_PREFIX + (collapsed ? '1' : '0');

    function saveSidebarState() {
        try {
            window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
        } catch (error) {
            // localStorage может быть недоступен — не критично.
        }

        window.name = WINDOW_NAME_PREFIX + (collapsed ? '1' : '0');
    }

    function applySidebarState() {
        if (!sidebar) return;

        var shouldCollapse = collapsed && desktopQuery.matches;

        sidebar.classList.toggle('collapsed', shouldCollapse);
        document.body.classList.toggle('sidebar-collapsed', shouldCollapse);

        if (toggle) {
            var label = shouldCollapse ? 'Развернуть боковую панель' : 'Свернуть боковую панель';

            toggle.textContent = shouldCollapse ? '»' : '«';
            toggle.setAttribute('aria-expanded', String(!shouldCollapse));
            toggle.setAttribute('aria-label', label);
            toggle.setAttribute('title', label);
        }
    }

    if (toggle) {
        toggle.addEventListener('click', function () {
            collapsed = !collapsed;
            saveSidebarState();
            applySidebarState();
        });
    }

    if (desktopQuery.addEventListener) {
        desktopQuery.addEventListener('change', applySidebarState);
    } else if (desktopQuery.addListener) {
        desktopQuery.addListener(applySidebarState);
    }

    applySidebarState();

    // ---------- Мобильное меню ----------
    function setMobileMenuState(open) {
        if (!sidebar || !menuBtn) return;

        sidebar.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        menuBtn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    }

    if (menuBtn) {
        menuBtn.addEventListener('click', function () {
            var open = !sidebar.classList.contains('open');
            setMobileMenuState(open);
        });
    }

    // Close sidebar on outside click (mobile)
    document.addEventListener('click', function (event) {
        if (window.innerWidth <= 768) {
            if (sidebar && !sidebar.contains(event.target) && menuBtn && !menuBtn.contains(event.target)) {
                setMobileMenuState(false);
            }
        }
    });

    // Сообщаем auth.js, что сайдбар готов (для блока аккаунта/админки).
    document.dispatchEvent(new CustomEvent('sidebar:ready'));
})();
