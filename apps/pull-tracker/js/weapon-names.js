(() => {
    const url = document.currentScript.dataset.index;
    const fields = ['WeaponData', 'enCharacterWeaponData', 'jpCharacterWeaponData', 'cnCharacterWeaponData'];
    let pending;

    async function readIndex() {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Weapon names: HTTP ' + response.status);
        const rows = await response.json();
        const catalogs = fields.map(field => window[field] ||= {});
        for (const [owner, slot, kr, en, jp, cn, id] of rows) {
            [kr, en, jp, cn].forEach((name, index) => {
                if (!name && index !== 0) return;
                const sheet = catalogs[index][owner] ||= {};
                const entry = sheet[slot] ||= { name: name || '' };
                if (index === 0 && id != null) entry.id ??= id;
            });
        }
    }

    window.loadPullTrackerWeaponNames = () => {
        pending ||= readIndex().catch(error => {
            pending = null;
            console.warn('Could not load weapon names.', error);
        });
        return pending;
    };
})();
