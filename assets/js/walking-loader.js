(() => {
    function bindWalkingProgress() {
        const progress = document.getElementById('walking-progress');
        if (!progress) return;
        const loader = progress.closest('.walking-loader');
        const bar = loader.querySelector('.tactic-loading-progress-bar');
        const text = loader.querySelector('.tactic-loading-percent');
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let current = 0;
        let frame;
        let expandTimer;
        let visible = false;
        const image = loader.querySelector('img');

        const visibilityObserver = new ResizeObserver(() => {
            const showing = loader.getClientRects().length > 0;
            if (showing === visible) return;
            visible = showing;
            clearTimeout(expandTimer);
            cancelAnimationFrame(frame);
            loader.classList.remove('walking-loader-expanded');
            if (showing) {
                expandTimer = setTimeout(() => {
                    if (!loader.getClientRects().length) return;
                    loader.classList.add('walking-loader-expanded');
                    if (!reducedMotion.matches && !image.hasAttribute('src')) image.src = image.dataset.src;
                    update();
                }, 3000);
            }
        });
        visibilityObserver.observe(loader);

        function update() {
            cancelAnimationFrame(frame);
            const target = Math.round(100 * progress.value / progress.max);
            if (!loader.classList.contains('walking-loader-expanded')) {
                current = target;
                return;
            }
            const start = current;
            const started = performance.now();
            function draw(now) {
                const t = reducedMotion.matches || target <= start ? 1 : Math.min(1, Math.max(0, now - started) / 300);
                current = start + (target - start) * (1 - Math.pow(1 - t, 3));
                const percent = Math.round(current) + '%';
                bar.style.width = percent;
                text.textContent = percent;
                if (t < 1) frame = requestAnimationFrame(draw);
            }
            draw(started);
        }
        new MutationObserver(update).observe(progress, { attributes: true, attributeFilter: ['max', 'value'] });
        update();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindWalkingProgress);
    else bindWalkingProgress();

})();
