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
            // сердце: округлые лопасти, мягкий нижний кончик (как на картинке)
            var t = (i / n) * Math.PI * 2;
            var x = 16 * Math.pow(Math.sin(t), 3);
            var y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            return { x: x / 18, y: y / 18 };
        },
        plate: function(i, n) {
            // тарелка с тремя секторами (белки, углеводы, овощи/фрукты)
            var t = (i / n) * Math.PI * 2;
            var seg = Math.floor(t / (Math.PI * 2 / 3)) % 3;
            var angle = t + seg * 0.15; // лёгкий поворот секторов
            var r = 0.75;
            return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
        },
        apple: function(i, n) {
            // яблоко: округлое тело + листик сверху
            var t = (i / n) * Math.PI * 2;
            var body = 0.65 + 0.12 * Math.cos(t * 2);
            var x = body * Math.cos(t);
            var y = body * Math.sin(t) * 0.9;
            // верхняя выемка
            if (Math.sin(t) < -0.7) y += 0.1;
            // листик
            if (i % 7 === 0) {
                return { x: 0.25 + 0.15 * Math.cos(t), y: -0.95 + 0.1 * Math.sin(t) };
            }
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
                // прямоугольное обвивание: точки идут по периметру прямоугольника
                var arr = [];
                var w = r.width + 30, h = r.height + 30;
                var perim = 2 * (w + h);
                for (var i = 0; i < N; i++) {
                    var d = (i / N) * perim;
                    var x, y;
                    if (d < w) { x = cx - w / 2 + d; y = cy - h / 2; }
                    else if (d < w + h) { x = cx + w / 2; y = cy - h / 2 + (d - w); }
                    else if (d < 2 * w + h) { x = cx + w / 2 - (d - w - h); y = cy + h / 2; }
                    else { x = cx - w / 2; y = cy + h / 2 - (d - 2 * w - h); }
                    arr.push({
                        x: x + (Math.random() - 0.5) * 8,
                        y: y + (Math.random() - 0.5) * 8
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
                var cx = W * (0.25 + Math.random() * 0.5);
        var cy = H * (0.3 + Math.random() * 0.4);
                       var scale = Math.min(W, H) * 0.18;
        shapePositions = shapeToScreen(shapes[name], cx, cy, scale);
    }

    // ===== Анимация =====
    var lastTime = performance.now();

    function loop(now) {
        var dt = Math.min(now - lastTime, 50);
        lastTime = now;
        // «Навигационный маяк»: если блок записи близко к центру экрана — сердце рядом с ним
        var bookingEl = document.querySelector('.booking-wrapper');
        if (bookingEl && state === 'wander') {
            var br = bookingEl.getBoundingClientRect();
            var viewMid = window.innerHeight * 0.6;
            if (br.top < viewMid && br.bottom > window.innerHeight * 0.2) {
                // блок записи в зоне видимости — собираем сердце рядом с ним
                var hx = br.left - 60;
                var hy = br.top + br.height / 2;
                var scale = Math.min(W, H) * 0.12;
                shapePositions = shapeToScreen(shapes.heart, hx, hy, scale);
                state = 'holding';
                stateStart = now;
                currentShape = 'heart';
            }
        }

        ctx.clearRect(0, 0, W, H);

        // ===== Смена состояний =====
        var elapsed = now - stateStart;

                                      if (state === 'wander') {
            wanderT += dt * 0.0003;
            // гуляние по периферии: центр экрана свободен, сгусток у краёв
            var edge = (W < H ? W : H) * 0.38;
            wanderCenter.x = W * 0.5 + Math.sin(wanderT) * (W * 0.5 - edge * 0.4);
            wanderCenter.y = H * 0.5 + Math.cos(wanderT * 1.3) * (H * 0.5 - edge * 0.4);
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
                var idle = (now - lastMouseMove) > 15000;
                var rad = idle ? 30 : (80 + Math.sin(wanderT * 2 + i) * 25);
                tx = wanderCenter.x + Math.cos(angle) * rad + (Math.random() - 0.5) * (idle ? 6 : 18);
                ty = wanderCenter.y + Math.sin(angle) * rad + (Math.random() - 0.5) * (idle ? 6 : 18);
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
    // Микро-фидбек: вспышка формы при переключении вкладки
    window.neuronPulse = function(shapeName) {
        if (state === 'button') return; // не мешаем наведению
        var name = shapeName && shapes[shapeName] ? shapeName : 'heart';
        var cx = W * 0.5;
        var cy = H * 0.15;
        var scale = Math.min(W, H) * 0.14;
        shapePositions = shapeToScreen(shapes[name], cx, cy, scale);
        state = 'holding';
        stateStart = performance.now();
        currentShape = name;
    };
            // «Сон» при простое: если мышь не двигается 15 секунд — сжимаем облако
    var lastMouseMove = performance.now();
    document.addEventListener('mousemove', function() {
        lastMouseMove = performance.now();
    });
        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
})();
