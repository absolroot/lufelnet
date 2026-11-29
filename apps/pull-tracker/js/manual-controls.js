(() => {
    const editorUrl = document.currentScript.dataset.editorSrc;
    let loading;
    let currentDropdown = null;
    function t(key) {
        return window.PullTrackerI18n?.t('manualEditor.' + key, key) ?? key;
    }

    function prepare() {
        if (!loading) {
            loading = new Promise(resolve => {
                const script = document.createElement('script');
                script.src = editorUrl;
                script.fetchPriority = 'low';
                script.onload = () => resolve(true);
                script.onerror = () => {
                    script.remove();
                    loading = null;
                    resolve(false);
                };
                document.head.appendChild(script);
            });
        }
        return loading;
    }

    function closeDropdown() {
        if (currentDropdown) {
            currentDropdown.remove();
            currentDropdown = null;
        }
    }

    // 클릭 외부 감지로 드롭다운 닫기
    document.addEventListener('click', (e) => {
        if (currentDropdown && !currentDropdown.contains(e.target)) {
            const btn = currentDropdown._triggerBtn;
            if (!btn || !btn.contains(e.target)) {
                closeDropdown();
            }
        }
    });

    function createAddButton(panelKey, onAdd) {
        const btn = document.createElement('button');
        btn.className = 'me-add-btn';
        btn.innerHTML = '+';
        btn.title = t('addRecord');

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeDropdown();

            const dropdown = document.createElement('div');
            dropdown.className = 'me-add-dropdown';
            dropdown._triggerBtn = btn;

            const item5 = document.createElement('div');
            item5.className = 'me-add-dropdown-item five';
            item5.textContent = t('get5Star');
            item5.addEventListener('click', (ev) => {
                ev.stopPropagation();
                closeDropdown();
                if (onAdd) onAdd(5);
            });

            const item4 = document.createElement('div');
            item4.className = 'me-add-dropdown-item four';
            item4.textContent = t('get4Star');
            item4.addEventListener('click', (ev) => {
                ev.stopPropagation();
                closeDropdown();
                if (onAdd) onAdd(4);
            });

            dropdown.appendChild(item5);
            dropdown.appendChild(item4);
            btn.appendChild(dropdown);
            currentDropdown = dropdown;
        });

        return btn;
    }

    function createEditIcon(onClick) {
        const icon = document.createElement('span');
        icon.className = 'me-edit-icon';
        icon.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.5 1.5l3 3-9 9H2.5v-3l9-9z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        icon.style.cssText = 'display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; cursor:pointer; opacity:0.5; transition:opacity 0.15s; margin-left:6px; vertical-align:middle;';
        icon.addEventListener('mouseenter', () => { icon.style.opacity = '1'; });
        icon.addEventListener('mouseleave', () => { icon.style.opacity = '0.5'; });
        icon.addEventListener('click', (e) => {
            e.stopPropagation();
            if (onClick) onClick();
        });
        return icon;
    }

    const controls = { createAddButton, createEditIcon, prepare };
    for (const name of ['openAddModal', 'openEditModal', 'openHistoryPanel', 'openAdjustModal']) {
        controls[name] = async (...args) => {
            if (await prepare()) controls[name](...args);
        };
    }
    window.ManualEditor = controls;
})();
