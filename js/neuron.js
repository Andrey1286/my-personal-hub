(function() {
    'use strict';

    // Отключаем на мобильных и при prefers-reduced-motion
    if (window.matchMedia('(max-width: 768px)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var canvas = document.getElementById('neuronCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');

    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0;

    function resize() {
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = W * DPR;
        canvas.height = H * DPR;
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // Цвет точек — из --text-primary (меняется при смене темы)
    var dotColor = 'rgba(45,55,72,0.9)';
    function updateColor() {
        var c = getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim();
        if (c) dotColor = c;
    }
    updateColor();
    // при смене темы — обновить цвет (наблюдаем за атрибутом data-theme)
    new MutationObserver(updateColor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // ===== Частицы =====
    var N = 400;
    var particles = [];
    for (var i = 0; i < N; i++) {
        particles.push({
            x: Math.random() * W,
            y: Math.random() * H * 0.4 + H * 0.1,
            tx: 0, ty: 0,
            vx: 0, vy: 0,
            r: 0.8 + Math.random() * 1.2
        });
    }

    // ===== Формы (нормализованные координаты -1..1) =====
    // Каждая форма — функция, возвращающая точку по индексу i (0..N-1)
    var shapes = {
        heart: function(i, n) {
            var t = (i / n) * Math.PI * 2;
            // параметрическое сердце
            var x = 16 * Math.pow(Math.sin(t), 3);
            var y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            return { x: x / 18, y: y / 18 };
        },
        thyroid: function(i, n) {
            // «бабочка»: две доли + перешеек
            var t = (i / n) * Math.PI * 2;
            var side = i % 2 === 0 ? 1 : -1;
            var lobe = Math.abs(Math.sin(t));
            var x = side * (0.35 + 0.45 * lobe);
            var y = 0.55 * Math.sin(t * 2) * (0.5 + 0.5 * lobe);
            return { x: x, y: y };
        },
        kidneys: function(i, n) {
            // два «боба»
            var t = (i / n) * Math.PI * 2;
            var side = i % 2 === 0 ? 1 : -1;
            var r = 0.35 + 0.25 * Math.sin(t * 2);
            var x = side * (0.55 + 0.25 * Math.cos(t)) ;
            var y = 0.55 * Math.sin(t) * (0.6 + 0.4 * Math.cos(t));
            return { x: x, y: y };
        },
        liver: function(i, n) {
            // крупная «клякса» с выемкой
            var t = (i / n) * Math.PI * 2;
            var r = 0.75 + 0.15 * Math.cos(t * 3) - 0.1 * Math.cos(t);
            var x = r * Math.cos(t) * 1.1;
            var y = r * Math.sin(t) * 0.7 - 0.1;
            return { x: x, y: y };
        },
        pancreas: function(i, n) {
            // вытянутая изогнутая
            var t = (i / n) * Math.PI * 2;
            var x = 0.9 * Math.cos(t);
            var y = 0.35 * Math.sin(t) + 0.2 * Math.sin(t * 2);
            return { x: x, y: y };
        }
    };
    var shapeNames = Object.keys(shapes);

    // ===== Состояние =====
    var state = 'wander'; // wander | forming | holding | dissolving | button
    var stateStart = performance.now();
    var currentShape = null;
    var shapePositions = null;
    var wanderCenter = { x: W * 0.5, y: H * 0.25 };
    var wanderT = 0;
    var currentTargets = null; // целевые координаты для частиц (в экранных px)
    var buttonTargets = null;  // координаты обвивания кнопки

    var WANDER_DURATION = 10000;  // 10 секунд гуляния
    var FORMING_DURATION = 1200;  // 1.2 сек на превращение
    var HOLD_DURATION = 4500;     // 4.5 сек держим силуэт
    var DISSOLVE_DURATION = 1500; // 1.5 сек рассеивание

    function shapeToScreen(shapeFn, cx, cy, scale) {
        var arr = [];
        for (var i = 0; i < N; i++) {
            var p = shapeFn(i, N);
            arr.push({ x: cx + p.x * scale, y: cy + p.y * scale });
        }
        return arr;
    }

    // ===== Наведение на кнопки =====
    var buttonSelectors = '.card-button, .menu-link, .calc-button';
    function attachButtonListeners() {
        document.querySelectorAll(buttonSelectors).forEach(function(btn) {
            if (btn.__neuronAttached) return;
            btn.__neuronAttached = true;
            btn.addEventListener('mouseenter', function() {
                var r = btn.getBoundingClientRect();
                var cx = r.left + r.width / 2;
                var cy = r.top + r.height / 2;
                // обвивание: точки распределяются по контуру кнопки
                var arr = [];
                var w = r.width + 30, h = r.height + 30;
                for (var i = 0; i < N; i++) {
                    var t = (i / N) * Math.PI * 2;
                    var rad = Math.max(w, h) / 2;
                    arr.push({
                        x: cx + Math.cos(t) * (w / 2) + (Math.random() - 0.5) * 10,
                        y: cy + Math.sin(t) * (h / 2) + (Math.random() - 0.5) * 10
                    });
                }
                buttonTargets = arr;
                state = 'button';
                stateStart = performance.now();
            });
            btn.addEventListener('mouseleave', function() {
                if (state === 'button') {
                    buttonTargets = null;
                    state = 'wander';
                    stateStart = performance.now();
                }
            });
        });
    }
    attachButtonListeners();

    // ===== Случайная форма =====
    function pickRandomShape() {
        var name = shapeNames[Math.floor(Math.random() * shapeNames.length)];
        currentShape = name;
        var cx = wanderCenter.x;
        var cy = wanderCenter.y;
        var scale = Math.min(W, H) * 0.22;
        shapePositions = shapeToScreen(shapes[name], cx, cy, scale);
    }

    // ===== Анимация =====
    var lastTime = performance.now();

    function loop(now) {
        var dt = Math.min(now - lastTime, 50);
        lastTime = now;

        // скрываем при скролле (если шапка ушла)
        var scrollY = window.scrollY || document.documentElement.scrollTop;
        if (scrollY > 200 && state !== 'button') {
            canvas.style.opacity = '0';
        } else {
            canvas.style.opacity = '';
        }

        ctx.clearRect(0, 0, W, H);

        // ===== Смена состояний =====
        var elapsed = now - stateStart;

        if (state === 'wander') {
            wanderT += dt * 0.0005;
            wanderCenter.x = W * 0.5 + Math.sin(wanderT) * W * 0.18;
            wanderCenter.y = H * 0.22 + Math.cos(wanderT * 1.3) * H * 0.08;
            if (elapsed > WANDER_DURATION) {
                pickRandomShape();
                state = 'forming';
                stateStart = now;
            }
        } else if (state === 'forming') {
            if (elapsed > FORMING_DURATION) {
                state = 'holding';
                stateStart = now;
            }
        } else if (state === 'holding') {
            if (elapsed > HOLD_DURATION) {
                state = 'dissolving';
                stateStart = now;
            }
        } else if (state === 'dissolving') {
            if (elapsed > DISSOLVE_DURATION) {
                state = 'wander';
                stateStart = now;
                wanderT = 0;
            }
        }

        // ===== Целевые позиции =====
        var targets = null;
        if (state === 'button' && buttonTargets) {
            targets = buttonTargets;
        } else if ((state === 'forming' || state === 'holding' || state === 'dissolving') && shapePositions) {
            targets = shapePositions;
        }

        // ===== Движение частиц =====
        for (var i = 0; i < N; i++) {
            var p = particles[i];
            var tx, ty;
            if (targets) {
                tx = targets[i].x;
                ty = targets[i].y;
                if (state === 'dissolving') {
                    // при рассеивании — разлёт
                    tx += (Math.random() - 0.5) * 80;
                    ty += (Math.random() - 0.5) * 80;
                }
            } else {
                // гуляние: точки около wanderCenter с шумом
                var angle = (i / N) * Math.PI * 2;
                var rad = 60 + Math.sin(wanderT * 2 + i) * 25;
                tx = wanderCenter.x + Math.cos(angle) * rad + (Math.random() - 0.5) * 20;
                ty = wanderCenter.y + Math.sin(angle) * rad + (Math.random() - 0.5) * 20;
            }
            // плавно к цели
            var ease = state === 'forming' ? 0.06 : 0.04;
            p.x += (tx - p.x) * ease;
            p.y += (ty - p.y) * ease;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = dotColor;
            ctx.fill();
        }

        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
})();
