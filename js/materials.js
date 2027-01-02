(function () {
    'use strict';

    var MATERIALS_PER_PAGE = 3;
    var allMaterials = [];
    var searchIndex = {};
    var currentQuery = '';
    var isExpanded = false;

    var container, showMoreBtn, noResults, searchInput, searchClear;

    function normalize(str) {
        return (str || '').toLowerCase()
            .replace(/ё/g, 'е')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
            function isImageIcon(icon) {
        if (!icon) return false;
        return /\.(png|jpe?g|gif|svg|webp)(\?.*)?$/i.test(icon);
    }
    function getFiltered() {
        if (!currentQuery) return allMaterials;
        var q = normalize(currentQuery);
        return allMaterials.filter(function (m) {
            var kw = (searchIndex[m.link] || []).join(' ');
            var haystack = normalize(
                (m.title || '') + ' ' +
                (m.description || '') + ' ' +
                kw + ' ' +
                (m.link || '')
            );
            return haystack.indexOf(q) !== -1;
        });
    }

        function render() {
        if (!container) return;

        var loading = document.getElementById('materials-loading');
        if (loading) loading.style.display = 'none';

        var filtered = getFiltered();

        var toShow;
        if (currentQuery) {
            toShow = filtered;
        } else {
            toShow = isExpanded ? filtered : filtered.slice(0, MATERIALS_PER_PAGE);
        }

        var html = '';
        toShow.forEach(function (item) {
            html += '<div class="card-item">'
                + '<a href="' + escapeHtml(item.link) + '" class="card" target="_blank" rel="noopener">'
                                + '<span class="card-icon">' + (isImageIcon(item.icon) ? '<img src="' + escapeHtml(item.icon) + '" alt="" class="card-icon-img">' : escapeHtml(item.icon)) + '</span>'
                + '<h3>' + escapeHtml(item.title) + '</h3>'
                + '<p>' + escapeHtml(item.description) + '</p>'
                + '</a>'
                + '</div>';
        });
        container.innerHTML = html;

        if (noResults) {
            noResults.hidden = !(currentQuery && filtered.length === 0);
        }

        if (showMoreBtn) {
            if (!currentQuery && allMaterials.length > MATERIALS_PER_PAGE) {
                showMoreBtn.style.display = 'block';
                showMoreBtn.innerHTML = isExpanded
                    ? 'Свернуть ↑'
                    : 'Показать все материалы <span id="materials-count">(' + allMaterials.length + ')</span> ↓';
            } else {
                showMoreBtn.style.display = 'none';
            }
        }
    }

    function onSearchInput() {
        if (!searchInput) return;
        currentQuery = searchInput.value.trim();
        if (searchClear) searchClear.hidden = currentQuery.length === 0;
        render();
    }

    function clearSearch() {
        if (!searchInput) return;
        searchInput.value = '';
        currentQuery = '';
        if (searchClear) searchClear.hidden = true;
        searchInput.focus();
        render();
    }

    function load() {
                var materialsReq = fetch('data/materials.json')
            .then(function (r) {
                if (!r.ok) throw new Error('materials.json: ' + r.status);
                return r.json();
            });

                var keywordsReq = fetch('data/search-keywords.json')
            .then(function (r) { return r.ok ? r.json() : []; })
            .catch(function () { return []; });

        Promise.all([materialsReq, keywordsReq]).then(function (res) {
            allMaterials = Array.isArray(res[0]) ? res[0] : [];
            var kwList = Array.isArray(res[1]) ? res[1] : [];
            kwList.forEach(function (item) {
                if (item && item.link) searchIndex[item.link] = item.keywords || [];
            });
            render();
                }).catch(function (err) {
            console.error('Ошибка загрузки материалов:', err);
            var loading = document.getElementById('materials-loading');
            if (loading) loading.style.display = 'none';
            if (container) {
                container.innerHTML =
                    '<p style="text-align:center;color:var(--text-secondary);">Не удалось загрузить материалы. Пожалуйста, обновите страницу.</p>';
            }
        });
    }

    function init() {
        container = document.getElementById('materials-container');
        showMoreBtn = document.getElementById('show-more-btn');
        noResults = document.getElementById('search-no-results');
        searchInput = document.getElementById('materialsSearch');
        searchClear = document.getElementById('searchClear');

        if (showMoreBtn) {
            showMoreBtn.addEventListener('click', function () {
                isExpanded = !isExpanded;
                render();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', onSearchInput);
        }

        if (searchClear) {
            searchClear.addEventListener('click', clearSearch);
        }

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && document.activeElement === searchInput) {
                clearSearch();
                searchInput.blur();
            }
        });

        load();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
