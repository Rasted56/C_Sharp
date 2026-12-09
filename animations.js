(function () {
    'use strict';

    // Включаем режим появления карточек как можно раньше — до отрисовки body.
    // Если скрипт не загрузится, карточки останутся видимыми (без класса .js).
    document.documentElement.classList.add('js');

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function onReady(fn) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn);
        } else {
            fn();
        }
    }

    function revealCard(card, delay) {
        if (!card || card.classList.contains('is-visible')) return;
        card.style.transitionDelay = (delay || 0) + 'ms';
        card.classList.add('is-visible');
        window.setTimeout(function () {
            card.style.transitionDelay = '';
        }, (delay || 0) + 650);
    }

    function showAllCards() {
        var cards = document.querySelectorAll('.card');
        for (var i = 0; i < cards.length; i++) {
            cards[i].classList.add('is-visible');
        }
    }

    onReady(function () {
        // ---------- Появление карточек при прокрутке ----------
        var observer = null;
        var useObserver = !reduceMotion.matches && ('IntersectionObserver' in window);

        function observeCard(card) {
            if (!card || card.nodeType !== 1 || !card.classList) return;
            if (!card.classList.contains('card')) return;
            if (card.classList.contains('is-visible')) return;

            if (!useObserver) {
                card.classList.add('is-visible');
                return;
            }
            observer.observe(card);
        }

        function scanForCards(root) {
            if (!root) return;
            if (root.nodeType === 1) {
                if (root.classList && root.classList.contains('card')) observeCard(root);
                var nested = root.querySelectorAll ? root.querySelectorAll('.card') : [];
                for (var i = 0; i < nested.length; i++) observeCard(nested[i]);
            } else if (root.nodeType === 11) { // DocumentFragment
                var children = root.children || [];
                for (var j = 0; j < children.length; j++) scanForCards(children[j]);
            }
        }

        try {
            if (useObserver) {
                observer = new IntersectionObserver(function (entries) {
                    var visible = [];
                    for (var i = 0; i < entries.length; i++) {
                        if (entries[i].isIntersecting) visible.push(entries[i]);
                    }

                    for (var j = 0; j < visible.length; j++) {
                        var card = visible[j].target;
                        var delay = Math.min(j, 6) * 60;
                        revealCard(card, delay);
                        observer.unobserve(card);
                    }
                }, {
                    threshold: 0.05,
                    rootMargin: '0px 0px -5% 0px'
                });
            }

            // Показываем/наблюдаем уже существующие карточки.
            scanForCards(document.body);

            // Карточки аккаунта/комментариев/профиля/админки создаются динамически (auth.js).
            // Наблюдаем DOM, чтобы они не оставались скрытыми и некликабельными.
            if ('MutationObserver' in window && document.body) {
                var mo = new MutationObserver(function (mutations) {
                    for (var m = 0; m < mutations.length; m++) {
                        var added = mutations[m].addedNodes;
                        for (var i = 0; i < added.length; i++) {
                            scanForCards(added[i]);
                        }
                    }
                });
                mo.observe(document.body, { childList: true, subtree: true });
            } else {
                // Старые браузеры: просто показываем всё (включая динамические карточки) с задержкой.
                setTimeout(showAllCards, 0);
                setTimeout(showAllCards, 400);
                setTimeout(showAllCards, 1500);
            }

            // Подстраховка на случай, если карточки были вставлены до старта observer.
            setTimeout(function () { scanForCards(document.body); }, 250);
            setTimeout(function () { scanForCards(document.body); }, 1200);
            window.addEventListener('load', function () { scanForCards(document.body); });

        } catch (error) {
            // Любая ошибка не должна оставлять контент скрытым.
            showAllCards();
        }

        // ---------- Плавный переход между страницами ----------
        var fade = document.createElement('div');
        fade.className = 'page-fade';
        fade.setAttribute('aria-hidden', 'true');
        document.body.appendChild(fade);

        var navigating = false;

        function isTransitionableLink(link, event) {
            if (!link || !link.href) return false;
            if (event.defaultPrevented) return false;
            if (event.button !== 0) return false;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
            if (link.target && link.target !== '_self') return false;
            if (link.hasAttribute('download')) return false;

            var url;
            try {
                url = new URL(link.href, window.location.href);
            } catch (error) {
                return false;
            }

            if (url.protocol !== window.location.protocol) return false;
            if (url.host !== window.location.host) return false;

            // Не перехватываем переходы на эту же страницу и якоря.
            if (url.pathname === window.location.pathname && url.search === window.location.search) {
                return false;
            }

            // Анимируем только HTML-страницы.
            if (!/\.html?$/i.test(url.pathname) && url.pathname !== '/' && !/\/$/.test(url.pathname)) {
                return false;
            }

            return true;
        }

        document.addEventListener('click', function (event) {
            var target = event.target;
            var link = target && target.closest ? target.closest('a[href]') : null;

            if (!isTransitionableLink(link, event)) return;

            event.preventDefault();

            if (navigating) return;
            navigating = true;

            var href = link.href;
            fade.classList.add('is-visible');

            window.setTimeout(function () {
                window.location.href = href;
            }, reduceMotion.matches ? 0 : 220);
        });

        // При возврате через кнопку «Назад» страница может восстановиться из кэша.
        window.addEventListener('pageshow', function () {
            navigating = false;
            fade.classList.remove('is-visible');
        });
    });
})();
