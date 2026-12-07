(function () {
    var sidebarHTML = ''
        + '<div class="sidebar" id="sidebar">'
        + '  <div class="sidebar-header">'
        + '    <h3>C#</h3>'
        + '    <p>Коротко о главном</p>'
        + '  </div>'
        + '  <div class="sidebar-nav">'
        + '    <div class="nav-group">'
        + '      <div class="nav-group-title">Основное</div>'
        + '      <div class="nav-item">'
        + '        <a href="index.html">'
        + '          <span class="nav-icon">🏠</span>'
        + '          <span>Главная</span>'
        + '        </a>'
        + '      </div>'
        + '    </div>'
        + '    <div class="nav-group">'
        + '      <div class="nav-group-title">Консультации</div>'
        + '      <div class="nav-item">'
        + '        <a href="1.html"><span class="nav-icon">1</span><span>Установка VS Code</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="2.html"><span class="nav-icon">2</span><span>Переменные и типы</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="3.html"><span class="nav-icon">3</span><span>Операторы и выражения</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="4.html"><span class="nav-icon">4</span><span>Условия и ветвление</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="5.html"><span class="nav-icon">5</span><span>Циклы</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="6.html"><span class="nav-icon">6</span><span>Массивы и коллекции</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="7.html"><span class="nav-icon">7</span><span>Методы и параметры</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="8.html"><span class="nav-icon">8</span><span>Строки и форматирование</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="9.html"><span class="nav-icon">9</span><span>Основы ООП</span></a>'
        + '      </div>'
        + '      <div class="nav-item">'
        + '        <a href="10.html"><span class="nav-icon">10</span><span>Случайные числа</span></a>'
        + '      </div>'
        + '    </div>'
        + '  </div>'
        + '</div>'
        + '<div class="mobile-menu-btn" onclick="document.getElementById(\'sidebar\').classList.toggle(\'open\')">'
        + '  ☰ Меню'
        + '</div>';

    var root = document.getElementById('sidebar-root');
    if (root) {
        root.innerHTML = sidebarHTML;
    } else {
        // Fallback: insert at start of body
        document.body.insertAdjacentHTML('afterbegin', sidebarHTML);
    }

    // Set active nav item
    var currentPath = window.location.pathname;
    var currentFile = currentPath.split('/').pop() || 'index.html';
    // Handle case when opened as file or with trailing slash
    if (!currentFile || currentFile.indexOf('.') === -1) {
        currentFile = 'index.html';
    }
    var navLinks = document.querySelectorAll('.sidebar-nav a');
    navLinks.forEach(function (link) {
        var href = link.getAttribute('href');
        var parent = link.parentElement;
        if (href === currentFile) {
            parent.classList.add('active');
        } else {
            parent.classList.remove('active');
        }
    });

    // Close sidebar on outside click (mobile)
    document.addEventListener('click', function (event) {
        if (window.innerWidth <= 768) {
            var sidebar = document.getElementById('sidebar');
            var menuBtn = document.querySelector('.mobile-menu-btn');
            if (sidebar && !sidebar.contains(event.target) && menuBtn && !menuBtn.contains(event.target)) {
                sidebar.classList.remove('open');
            }
        }
    });
})();
