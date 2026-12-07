(function () {
    'use strict';

    // Включаем режим появления карточек как можно раньше — до отрисовки body.
    // Если скрипт не загрузится, карточки останутся видимыми.
    document.documentElement.classList.add('js');

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function onReady(fn) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn);
        } else {
            fn();
        }
    }

    function showAllCards() {
        var cards = document.querySelectorAll('.card');
        for (var i = 0; i < cards.length; i++) {
            cards[i].classList.add('is-visible');
        }
    }

    onReady(function () {
        // ---------- Появление карточек при прокрутке ----------
        try {
            var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));

            if (reduceMotion.matches || !('IntersectionObserver' in window)) {
                showAllCards();
            } else {
                var observer = new IntersectionObserver(function (entries) {
                    var visible = entries.filter(function (entry) {
                        return entry.isIntersecting;
                    });

                    visible.forEach(function (entry, index) {
                        var card = entry.target;
                        var delay = Math.min(index, 6) * 60;

                        card.style.transitionDelay = delay + 'ms';
                        card.classList.add('is-visible');
                        observer.unobserve(card);

                        // Убираем задержку, чтобы она не влияла на hover-эффекты.
                        window.setTimeout(function () {
                            card.style.transitionDelay = '';
                        }, delay + 650);
                    });
                }, {
                    threshold: 0.05,
                    rootMargin: '0px 0px -5% 0px'
                });

                cards.forEach(function (card) {
                    observer.observe(card);
                });
            }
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
