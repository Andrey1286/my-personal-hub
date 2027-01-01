import io, json

h = open('index.html').read()

# 1. Блок внизу главной: перед </main>, всегда видимый
main_anchor = '</div>\n\n    </main>\n\n    <footer>'
assert main_anchor in h, 'main anchor'
footer_block = '''</div>

            <div class="app-footer-cta" id="appFooter">
                <a id="appFooterDownload" class="app-cta-link" href="/app/pystogov-doc.apk" download>\U0001F4F2 Скачать приложение для Android</a>
                <span id="appFooterAlt" class="app-cta-alt" style="display:none;">На iPhone: кнопка «Поделиться» → «На экран „Домой“»</span>
            </div>

    </main>

    <footer>'''
h = h.replace(main_anchor, footer_block, 1)

# 2. Бейдж «новое» в заголовке материалов
old_h2 = '<section class="materials fade-in" id="materials-section">\n<h2>Полезные материалы</h2>'
assert old_h2 in h, 'h2 anchor'
h = h.replace(old_h2, '<section class="materials fade-in" id="materials-section">\n<h2>Полезные материалы <span id="materials-new" class="new-badge" style="display:none;">новое</span></h2>', 1)

# 3. Стили
style_block = '''    .app-footer-cta { text-align: center; padding: 18px 16px 26px; }
    .app-cta-link { color: #2C7AA8; text-decoration: none; font-size: 0.98rem; }
    .app-cta-alt { display: block; margin-top: 6px; color: var(--text-secondary, #718096); font-size: 0.8rem; }
    .new-badge { display: inline-block; vertical-align: middle; margin-left: 8px; padding: 2px 10px; border-radius: 999px; background: #3182CE; color: #fff; font-size: 0.6rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
    [data-theme="dark"] .app-cta-link { color: #63B3ED; }
    [data-theme="dark"] .new-badge { background: #63B3ED; color: #1A202C; }'''
assert '<style>\n\n    </style>' in h, 'style anchor'
h = h.replace('<style>\n\n    </style>', '<style>\n' + style_block + '\n    </style>', 1)

# 4. JS: подсказка для не-Android + бейдж «новое» + регистрация SW
sw_js = '''    <script>
    (function(){
        try {
            var ua = navigator.userAgent || '';
            var isAndroid = /android/i.test(ua);
            var isWv = /;\\s*wv\\)/i.test(ua) || /\\bwv\\b/i.test(ua);
            if (!isAndroid) {
                var alt = document.getElementById('appFooterAlt');
                if (alt) alt.style.display = 'block';
                var dl = document.getElementById('appFooterDownload');
                if (dl) dl.style.display = 'none';
            }
        } catch(e) {}
    })();
    (function(){
        try {
            var seen = [];
            try { seen = JSON.parse(localStorage.getItem('materialsSeen') || '[]'); } catch(e) { seen = []; }
            var fresh = [];
            fetch('data/materials.json').then(function(r){ return r.json(); }).then(function(list){
                fresh = (list || []).map(function(x){ return x.link; }).filter(function(l){ return seen.indexOf(l) < 0; });
                if (!fresh.length) return;
                var badge = document.getElementById('materials-new');
                if (badge) badge.style.display = 'inline-block';
                var cont = document.getElementById('materials-container');
                if (cont) cont.classList.add('has-new');
            }).catch(function(){});
            function markSeen(){
                try { localStorage.setItem('materialsSeen', JSON.stringify(fresh)); } catch(e) {}
            }
            document.addEventListener('click', function(ev){
                var card = ev.target && ev.target.closest && ev.target.closest('#materials-container a.card');
                if (card) markSeen();
            }, true);
            var sec = document.getElementById('materials-section');
            if (sec && 'IntersectionObserver' in window) {
                var io = new IntersectionObserver(function(entries){
                    entries.forEach(function(en){
                        if (en.isIntersecting) {
                            setTimeout(function(){ if (en.isIntersecting) markSeen(); }, 4000);
                        }
                    });
                }, { threshold: 0.4 });
                io.observe(sec);
            }
        } catch(e) {}
    })();
    (function(){
        try {
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.register('sw.js').catch(function(){});
            }
        } catch(e) {}
    })();
    </script>
</body>'''
assert h.count('</body>') == 1
h = h.replace('</body>', sw_js, 1)

open('index.html','w').write(h)
print('patched index.html:', len(h), 'bytes')

mani = {
    "name": "Пыстогов Андрей Сергеевич — эндокринолог",
    "short_name": "Эндокринолог",
    "icons": [
        {"src": "apple-touch-icon.png", "sizes": "180x180", "type": "image/png"},
        {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
        {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}
    ],
    "theme_color": "#3182CE",
    "background_color": "#F7FAFC",
    "display": "standalone",
    "start_url": "/"
}
open('manifest.json','w').write(json.dumps(mani, ensure_ascii=False, indent=2))
print('manifest.json written')
