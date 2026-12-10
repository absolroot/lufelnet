'use strict';

function getPlannerBannerId(release) {
    // Predicted banners keep their explicit IDs when dates, versions or lineups change.
    return release.plannerBannerId || release.placeholderId || 'version-' + release.version;
}

(function () {
    const storageKey = 'pullCalc_scheduleMoves';
    const dayMs = 86400000;

    function isMove(move) {
        return typeof move?.bannerId === 'string' && typeof move.anchorId === 'string'
            && move.bannerId !== move.anchorId && ['before', 'after'].includes(move.position);
    }

    function bannerWithId(banners, id) {
        const matches = banners.filter(banner => banner.bannerId === id);
        return matches.length === 1 ? matches[0] : null;
    }

    function applyMove(banners, move) {
        if (!isMove(move)) return null;
        const banner = bannerWithId(banners, move.bannerId);
        const anchor = bannerWithId(banners, move.anchorId);
        if (banner?.orderGroup == null || anchor?.orderGroup !== banner.orderGroup) return null;

        const result = banners.filter(item => item !== banner);
        const anchorIndex = result.indexOf(anchor);
        result.splice(anchorIndex + (move.position === 'after' ? 1 : 0), 0, banner);
        return result;
    }

    function findLegacyBanner(banners, goal) {
        const matches = banners.filter(banner => banner.characters.includes(goal.name));
        const sameVersion = matches.filter(banner => String(banner.version) === String(goal.version));
        const sameDate = matches.filter(banner => banner.date === goal.date);
        const exact = sameVersion.filter(banner => banner.date === goal.date);
        for (const candidates of [exact, sameVersion, sameDate, matches]) {
            if (candidates.length === 1) return candidates[0];
        }
        return null;
    }

    function resolveGoal(goal, base, effective) {
        let banner;
        if (goal.bannerId) {
            banner = bannerWithId(effective, goal.bannerId);
        } else if (goal.placeholderId) {
            const matches = effective.filter(item => item.placeholderId === goal.placeholderId);
            if (matches.length === 1) banner = matches[0];
        } else {
            const original = findLegacyBanner(base, goal);
            if (original) banner = bannerWithId(effective, original.bannerId);
        }
        if (!banner) return null;

        let name = goal.name;
        if (!banner.characters.includes(name)) {
            if (goal.characterKey) {
                const matches = banner.characters.filter(character => window.characterData?.[character]?.codename === goal.characterKey);
                name = matches.length === 1 ? matches[0] : null;
            } else if (goal.placeholderId && banner.placeholderId === goal.placeholderId && !window.characterData?.[name]) {
                const resolved = banner.characters.filter(character => window.characterData?.[character]);
                name = resolved.includes(banner.plannerPlaceholderResolvedCharacter)
                    ? banner.plannerPlaceholderResolvedCharacter
                    : (resolved.length === 1 ? resolved[0] : null);
            } else {
                return null;
            }
            if (!name) return null;
        }
        const character = window.characterData?.[name];
        const placeholder = !character && banner.plannerPlaceholder;
        if (character?.rarity === 4 || (!character && !placeholder)) return null;
        return {
            ...goal,
            name,
            date: banner.date,
            version: banner.version,
            bannerId: banner.bannerId,
            characterKey: character?.codename || goal.characterKey,
            placeholderId: banner.placeholderId || goal.placeholderId,
            placeholderLabelKey: placeholder ? banner.placeholderLabelKey : undefined,
            placeholderNoteKey: placeholder ? banner.placeholderNoteKey : undefined
        };
    }

    PullSimulator.prototype.loadScheduleMoves = function () {
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey));
            for (const region of ['global', 'sea']) {
                if (Array.isArray(saved?.[region])) this.scheduleMoves[region] = saved[region].filter(isMove);
            }
        } catch (error) {
            console.warn('Failed to load planner order:', error);
        }
    };

    PullSimulator.prototype.setScheduleMoves = function (moves) {
        this.scheduleMoves[this.isSeaServer ? 'sea' : 'global'] = moves;
        try {
            localStorage.setItem(storageKey, JSON.stringify(this.scheduleMoves));
            this.scheduleOrderUnsaved = false;
        } catch (error) {
            this.scheduleOrderUnsaved = true;
            console.warn('Failed to save planner order:', error);
        }
    };

    PullSimulator.prototype.getScheduleMoves = function () {
        return this.scheduleMoves[this.isSeaServer ? 'sea' : 'global'];
    };

    PullSimulator.prototype.getSavedTargets = function () {
        return [...this.targets, ...(this.inactiveTargets || []).map(item => item.goal)];
    };

    PullSimulator.prototype.resolvePlannerGoals = function (base, effective, today) {
        const previous = this.getSavedTargets();
        const before = JSON.stringify(previous);
        this.targets = previous;
        this.reconcileRenamedTargets(false);
        // Prefer an existing named goal over a placeholder that resolves to the same banner.
        const namedGoals = new Set();
        const entries = this.targets.map(goal => {
            const resolved = resolveGoal(goal, base, effective);
            const key = resolved ? JSON.stringify([resolved.bannerId, resolved.name]) : null;
            if (key && resolved.name === goal.name) namedGoals.add(key);
            return { goal, resolved, key };
        });
        const seen = new Set();
        this.targets = [];
        this.inactiveTargets = [];
        for (const { goal, resolved, key } of entries) {
            if (!resolved) {
                this.inactiveTargets.push({ goal, reason: 'plannerGoalUnavailable' });
                continue;
            }
            if (seen.has(key) || (resolved.name !== goal.name && namedGoals.has(key))) continue;
            seen.add(key);
            if (this.parseGameDate(resolved.date) <= today) {
                this.inactiveTargets.push({ goal: resolved, reason: 'plannerGoalReleased' });
            } else {
                this.targets.push(resolved);
            }
        }
        this.targets.sort((a, b) => a.date.localeCompare(b.date));
        if (JSON.stringify(this.getSavedTargets()) !== before) this.saveData();
    };

    PullSimulator.prototype.buildPlannerOrder = function (data, today) {
        const date = this.formatGameDate(today);
        let group = 0;
        const base = this.parseScheduleData(data)
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(release => {
                const locked = release.plannerFixed || release.explicitDate || release.date <= date
                    || !this.getRenderableScheduleCharacters(release).length;
                if (locked) group++;
                return { ...release, orderGroup: locked ? null : group };
            });

        let banners = base;
        const conflicts = [];
        for (const move of this.getScheduleMoves()) {
            const adjusted = applyMove(banners, move);
            if (adjusted) banners = adjusted;
            else conflicts.push(move);
        }

        // Dates, versions and reward rules belong to the slots. Only the banner lineup moves.
        const releases = base.map((slot, index) => {
            const banner = banners[index];
            if (slot === banner) return slot;
            return {
                ...slot,
                bannerId: banner.bannerId,
                characters: banner.characters,
                plannerPlaceholder: banner.plannerPlaceholder,
                placeholderId: banner.placeholderId,
                placeholderLabelKey: banner.placeholderLabelKey,
                placeholderNoteKey: banner.placeholderNoteKey,
                plannerPlaceholderResolvedCharacter: banner.plannerPlaceholderResolvedCharacter
            };
        });
        return { base, releases, conflicts };
    };

    PullSimulator.prototype.refreshPlannerSchedule = function (data, today) {
        const { base, releases, conflicts } = this.buildPlannerOrder(data, today);
        this.scheduleReleases = releases;
        this.incomeScheduleReleases = this.buildPlannerIncomeSchedule(releases);
        this.scheduleConflicts = conflicts;
        this.resolvePlannerGoals(base, releases, today);
        return releases;
    };

    PullSimulator.prototype.movePlannerBanner = function (move) {
        const today = this.getKSTToday();
        const { releases } = this.buildPlannerOrder(window.ReleaseScheduleData, today);
        const adjusted = applyMove(releases, move);
        if (!adjusted || adjusted.every((banner, index) => banner === releases[index])) {
            if (this.plannerScheduleDate && this.plannerScheduleDate !== this.formatGameDate(today)) this.buildSchedule();
            return false;
        }

        this.setScheduleMoves([...this.getScheduleMoves(), move]);
        this.buildSchedule();
        return true;
    };

    function escapeText(value) {
        const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(value).replace(/[&<>"']/g, char => entities[char]);
    }

    function bannerLabel(planner, banner, today) {
        const days = (planner.parseGameDate(banner.date) - today) / dayMs;
        if (planner.shouldHidePlannerSpoiler(days)) return planner.t('plannerOrderHidden');
        return planner.getRenderableScheduleCharacters(banner).map(name => {
            return planner.isPlannerPlaceholderCharacter(name, banner)
                ? planner.getPlannerPlaceholderLabel(banner)
                : planner.getCharacterName(name);
        }).join(' / ') || planner.t('plannerOrderUnavailable');
    }

    PullSimulator.prototype.getTimelineMovement = function (releases) {
        return releases.map((release, index) => {
            const group = release.orderGroup;
            if (group == null) return null;
            const previous = group === releases[index - 1]?.orderGroup;
            const next = group === releases[index + 1]?.orderGroup;
            return previous || next ? { previous, next } : null;
        });
    };

    PullSimulator.prototype.timelineOrderAttributes = function (release, movement) {
        const group = movement ? ' data-order-group="' + release.orderGroup + '"' : '';
        return 'data-order-banner="' + escapeText(release.bannerId) + '"' + group;
    };

    PullSimulator.prototype.renderTimelineOrderButtons = function (release, movement) {
        const label = bannerLabel(this, release, this.getKSTToday());
        const button = (direction, enabled, glyph) => {
            const text = escapeText(this.t(direction).replace('{name}', label));
            return '<button type="button" data-order-step="' + direction + '" aria-label="' + text +
                '" title="' + text + '"' + (enabled ? '' : ' disabled') + '>' + glyph + '</button>';
        };
        return '<div class="planner-order-actions">' +
            button('plannerOrderPrevious', movement.previous, '‹') +
            button('plannerOrderNext', movement.next, '›') + '</div>';
    };

    PullSimulator.prototype.renderTimelineOrderControls = function (movement) {
        const hasMoves = this.getScheduleMoves().length > 0;
        if (!movement.some(Boolean) && !hasMoves) return '';

        const today = this.getKSTToday();
        const conflictLabels = new Set(this.scheduleConflicts.map(move => {
            const banner = bannerWithId(this.scheduleReleases, move.bannerId);
            return banner ? bannerLabel(this, banner, today) : this.t('plannerOrderUnavailable');
        }));
        const help = movement.some(Boolean)
            ? '<span class="planner-order-help">' + escapeText(this.t('plannerOrderHelp')) + '</span>' : '';
        const reset = hasMoves
            ? '<button type="button" data-order-reset>' + escapeText(this.t('plannerOrderReset')) + '</button>' : '';
        const conflicts = conflictLabels.size
            ? '<p class="planner-order-warning">' + escapeText(this.t('plannerOrderConflict')) +
                ' ' + escapeText([...conflictLabels].join(', ')) + '</p>' : '';
        return '<div class="planner-order-toolbar">' + help + reset + conflicts + '</div>';
    };

    PullSimulator.prototype.bindTimelineOrder = function (container) {
        const viewport = container.querySelector('.timeline-viewport');
        const announce = key => {
            const status = document.getElementById('plannerOrderStatus');
            if (status) status.textContent = this.t(this.scheduleOrderUnsaved ? 'plannerOrderSaveError' : key);
        };

        const commit = (source, anchor, position, focusStep) => {
            const bannerId = source.dataset.orderBanner;
            if (!this.movePlannerBanner({ bannerId, anchorId: anchor.dataset.orderBanner, position })) return;
            if (focusStep) {
                const column = [...container.querySelectorAll('[data-order-banner]')]
                    .find(item => item.dataset.orderBanner === bannerId);
                const buttons = [...(column?.querySelectorAll('button:not(:disabled)') || [])];
                const focus = buttons.find(button => button.dataset.orderStep === focusStep) || buttons[0];
                focus?.focus();
            }
            announce('plannerOrderApplied');
        };

        container.querySelector('[data-order-reset]')?.addEventListener('click', () => {
            this.setScheduleMoves([]);
            this.buildSchedule();
            container.querySelector('#inputScheduleScenario')?.focus({ preventScroll: true });
            announce('plannerOrderResetDone');
        });

        let drag = null;
        let suppressClick = false;

        viewport.addEventListener('click', event => {
            if (suppressClick && event.detail > 0) {
                suppressClick = false;
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            const step = event.target.closest('[data-order-step]');
            if (!step) return;
            event.stopPropagation();
            const column = step.closest('[data-order-banner]');
            const previous = step.dataset.orderStep === 'plannerOrderPrevious';
            const anchor = previous ? column.previousElementSibling : column.nextElementSibling;
            if (anchor) commit(column, anchor, previous ? 'before' : 'after', step.dataset.orderStep);
        }, true);

        function clearMarker() {
            drag.anchor?.classList.remove('planner-order-drop-before', 'planner-order-drop-after');
            drag.anchor = null;
        }

        function updateMarker() {
            clearMarker();
            const column = document.elementFromPoint(drag.x, drag.y)?.closest('[data-order-group]');
            if (!column || !viewport.contains(column) || column === drag.source ||
                column.dataset.orderGroup !== drag.source.dataset.orderGroup) return;

            const rect = column.getBoundingClientRect();
            drag.anchor = column;
            drag.position = drag.x < rect.left + rect.width / 2 ? 'before' : 'after';
            column.classList.add('planner-order-drop-' + drag.position);
        }

        function stopDrag() {
            cancelAnimationFrame(drag.frame);
            drag.preview?.remove();
            drag.source.classList.remove('planner-order-dragging');
            clearMarker();
            drag = null;
        }

        function scrollWhileDragging() {
            if (!viewport.isConnected) {
                stopDrag();
                return;
            }
            const rect = viewport.getBoundingClientRect();
            const nearTimeline = drag.y >= rect.top && drag.y <= rect.bottom;
            const edge = 24;
            const offset = drag.x < rect.left + edge ? -6 : drag.x > rect.right - edge ? 6 : 0;
            if (nearTimeline && offset) {
                viewport.scrollLeft += offset;
                updateMarker();
            }
            drag.frame = requestAnimationFrame(scrollWhileDragging);
        }

        function startPreview() {
            const rect = drag.card.getBoundingClientRect();
            drag.preview = drag.card.cloneNode(true);
            drag.preview.inert = true;
            drag.preview.setAttribute('aria-hidden', 'true');
            drag.preview.classList.add('planner-order-preview');
            drag.preview.style.width = rect.width + 'px';
            drag.offsetX = drag.startX - rect.left;
            drag.offsetY = drag.startY - rect.top;
            document.body.append(drag.preview);
        }

        viewport.addEventListener('dragstart', event => {
            if (event.target.closest('.char-card')?.closest('[data-order-group]')) event.preventDefault();
        });

        viewport.addEventListener('pointerdown', event => {
            suppressClick = false;
            const card = event.target.closest('.char-card');
            const source = card?.closest('[data-order-group]');
            if (!source || drag || !event.isPrimary || event.button !== 0 ||
                event.target.closest('button, .tooltip-icon') ||
                (event.pointerType !== 'mouse' && !event.target.closest('.planner-order-portrait'))) return;

            drag = { source, card, id: event.pointerId, startX: event.clientX, startY: event.clientY };
        });

        viewport.addEventListener('pointerleave', () => {
            if (drag && !drag.preview) drag = null;
        });

        viewport.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id) return;
            drag.x = event.clientX;
            drag.y = event.clientY;
            if (!drag.preview) {
                if (Math.abs(drag.x - drag.startX) < 6) return;
                // Touch pointers already have capture on the portrait. Transferring it
                // would emit lostpointercapture before the gesture completes.
                if (event.pointerType === 'mouse') viewport.setPointerCapture(event.pointerId);
                suppressClick = true;
                startPreview();
                drag.source.classList.add('planner-order-dragging');
                drag.frame = requestAnimationFrame(scrollWhileDragging);
            }
            drag.preview.style.translate = (drag.x - drag.offsetX) + 'px ' + (drag.y - drag.offsetY) + 'px';
            updateMarker();
        });

        function finish(event) {
            if (!drag || event.pointerId !== drag.id) return;
            const dropping = event.type === 'pointerup' && drag.preview;
            if (dropping) {
                drag.x = event.clientX;
                drag.y = event.clientY;
                updateMarker();
            }
            const { source, anchor, position } = drag;
            stopDrag();
            if (dropping && anchor) commit(source, anchor, position);
        }
        for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            viewport.addEventListener(event, finish);
        }
    };

    PullSimulator.prototype.renderInactivePlannerGoals = function () {
        const panel = document.getElementById('plannerInactiveGoals');
        if (!panel) return;
        panel.hidden = !this.inactiveTargets.length;
        if (panel.hidden) {
            panel.innerHTML = '';
            return;
        }

        const rows = this.inactiveTargets.map(({ goal, reason }, index) => {
            let label = this.getCharacterName(goal.name);
            if (goal.placeholderId && !window.characterData?.[goal.name]) label = this.getPlannerPlaceholderLabel(goal);
            if (reason === 'plannerGoalUnavailable' && this.shouldHidePlannerSpoiler(1)) label = this.t('plannerOrderHidden');
            return '<li><span>' + escapeText(label) + ' <small>· ' + escapeText(this.t(reason)) +
                '</small></span><button type="button" data-remove-inactive-goal="' + index + '" aria-label="' +
                escapeText(this.t('plannerGoalRemove').replace('{name}', label)) + '">' +
                escapeText(this.t('plannerGoalDelete')) + '</button></li>';
        });
        panel.innerHTML = '<summary>' + escapeText(this.t('plannerGoalInactive')) + ' (' + rows.length + ')</summary>' +
            '<ul class="planner-inactive-goal-list">' + rows.join('') + '</ul>';
        panel.onclick = event => {
            const remove = event.target.closest('[data-remove-inactive-goal]');
            if (!remove) return;
            this.inactiveTargets.splice(Number(remove.dataset.removeInactiveGoal), 1);
            this.saveData();
            this.renderInactivePlannerGoals();
            (panel.querySelector('summary') || document.getElementById('planTitle'))?.focus();
        };
    };
})();
