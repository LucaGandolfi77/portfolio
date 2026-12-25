/* Snake Cozy — avvio, miglioramento 3D progressivo, service worker */
(function () {
    'use strict';

    function enhance3D(ui, game, storage, events) {
        if (!window.WebGLRenderingContext) return;
        let canvas;
        try {
            canvas = document.createElement('canvas');
            canvas.width = 480;
            canvas.height = 480;
            canvas.id = 'board';
            canvas.className = 'board-3d';
            canvas.setAttribute('aria-label', ui.t('boardAria'));
        } catch (e) { return; }
        import('./render3d.js')
            .then(function (mod) {
                return mod.createRenderer({ canvas: canvas, game: game, storage: storage, events: events });
            })
            .then(function (renderer) {
                ui.useRenderer(renderer);
                if (window.__snake) window.__snake.renderer = renderer;
            })
            .catch(function (err) {
                // Il giardino 2D resta: nessun errore visibile al giocatore.
                console.warn('[Snake Cozy] 3D non disponibile, uso il renderer 2D:', err && err.message ? err.message : err);
            });
    }

    function boot() {
        const S = window.SnakeStorage;
        S.load();
        const events = window.SnakeEvents;
        const game = new window.SnakeEngine.SnakeGame({});
        game.events = events;

        const ui = window.SnakeUI.init(game, events);
        game.hooks = ui.hooks();

        // PWA
        if ('serviceWorker' in navigator && location.protocol !== 'file:') {
            window.addEventListener('load', function () {
                navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
            });
        }

        const api = {
            ready: true,
            ui: ui,
            game: game,
            renderer: null,
            get rendererKind() { return ui.renderer ? ui.renderer.kind : null; },
            state: function () { return ui.debugState(); },
            start: function (mode, opts) { ui.start(mode, opts); },
            startDaily: function () { ui.startDaily(); },
            goMenu: function () { ui.goMenu(); },
            retry: function () { ui.retry(); },
            step: function (ms) {
                game.tick(ms);
                ui.renderer.frame(ms / 1000, performance.now());
                ui.updateHud(true);
            },
            burst: function (x, y, color, n) { ui.renderer.burst(x, y, color, n); }
        };
        window.__snake = api;
        document.documentElement.dataset.ready = 'true';

        const params = new URLSearchParams(location.search);
        const daily = params.get('daily') === '1';
        const mode = params.get('mode');
        if (daily) ui.startDaily();
        else if (mode && window.SnakeModes.has(mode)) ui.start(mode);
        else ui.openModal('menu-modal');

        enhance3D(ui, game, S, events);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
