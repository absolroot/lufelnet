function getI18nText(key, fallback = '') {
    if (typeof window.t === 'function') {
        return window.t(key, fallback);
    }
    if (window.I18nService && typeof window.I18nService.t === 'function') {
        return window.I18nService.t(key, fallback);
    }
    return fallback || key;
}

class TacticUploader {
    constructor() {
        this.currentUser = null;
        this.tacticData = null;
        this.tacticVersion = 'legacy'; // 'v3' or 'legacy'
        this.currentLang = this.getCurrentLanguage();
        this.editMode = false;
        this.editPostId = null;
        this.originalEditData = null;
        this.fileTitle = '';
        this.fileReading = false;
        this.publicLink = '';

        this.init();
    }

    getCurrentLanguage() {
        if (window.__LUFEL_SPANISH_PAGE__) return 'es';
        // LanguageRouter를 사용하거나 기본값으로 'kr' 반환
        if (typeof LanguageRouter !== 'undefined') {
            return LanguageRouter.getCurrentLanguage();
        } else if (window.currentLang) {
            return window.currentLang;
        }
        return 'kr';
    }

    getTacticLibraryUrl() {
        return `/${this.getCurrentLanguage()}/tactic/library/`;
    }

    getLoginUrl(redirectUrl) {
        const url = new URL(this.currentLang === 'es' ? '/es/login/' : '/login/', window.location.origin);
        url.searchParams.set('lang', this.getCurrentLanguage());
        if (redirectUrl) {
            url.searchParams.set('redirect', redirectUrl);
        }
        return url.pathname + url.search;
    }

    i18n(key, fallback = '') {
        return getI18nText(key, fallback);
    }

    async init() {
        if (typeof initPageI18n === 'function') {
            await initPageI18n('tactic-upload');
            if (typeof setLang === 'function') {
                await setLang(this.currentLang);
            }
        } else if (window.I18nService && typeof window.I18nService.init === 'function') {
            await window.I18nService.init('tactic-upload', this.currentLang);
        }

        this.initLanguage();
        this.updateLanguageTextsAndSEO();
        this.initEventListeners();
        if (await this.checkAuth()) {
            this.initRegionDropdown();
            await this.checkEditMode();
            if (!this.editMode) this.checkFromMaker();
            this.showUploadForm();
        }
        window.LufelPageEntrance?.finish();
    }

    /**
     * Check if navigated from tactic-maker with data in sessionStorage
     */
    checkFromMaker() {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('fromMaker') !== '1') return;

        try {
            const storedData = sessionStorage.getItem('tacticUploadData');
            if (!storedData) return;

            const tacticData = JSON.parse(storedData);

            this.tacticData = tacticData;
            this.tacticVersion = this.detectTacticVersion(tacticData);

            document.getElementById('jsonFile').required = false;
            document.getElementById('tacticFileGroup').hidden = true;
            document.getElementById('tacticMakerStatus').hidden = false;

            // Show preview
            this.showJsonPreview(tacticData);

            // Set title if available
            const titleInput = document.getElementById('tacticTitle');
            if (titleInput && tacticData.title) {
                titleInput.value = tacticData.title;
            }

            // Clear sessionStorage after loading
            sessionStorage.removeItem('tacticUploadData');

            // Clean URL
            urlParams.delete('fromMaker');
            const query = urlParams.toString();
            window.history.replaceState({}, document.title, window.location.pathname + (query ? '?' + query : '') + window.location.hash);

            console.log('[TacticUploader] Loaded data from tactic-maker');
        } catch (error) {
            console.error('[TacticUploader] Failed to load data from tactic-maker:', error);
        }
    }

    initLanguage() {
        document.querySelectorAll('.tactic-upload-page [data-i18n], .tactic-upload-dialog [data-i18n]').forEach(element => {
            const key = element.getAttribute('data-i18n');
            if (!key) return;
            element.textContent = getI18nText(key, element.textContent || '');
        });

        document.querySelectorAll('.tactic-upload-page [data-i18n-placeholder]').forEach(element => {
            const key = element.getAttribute('data-i18n-placeholder');
            if (!key) return;
            element.placeholder = getI18nText(key, element.placeholder || '');
        });

        this.setFileName();
        document.getElementById('tacticMakerLink').href = this.currentLang === 'es' ? (window.__LUFEL_SPANISH_PAGE__.resolveRoute('/tactic-maker/')) : '/' + this.currentLang + '/tactic-maker/';

        const navHome = document.getElementById('nav-home');
        const navCurrent = document.getElementById('nav-current');
        const pageTitle = document.getElementById('page-title');
        if (navHome) navHome.textContent = getI18nText('nav_home', navHome.textContent || '');
        if (navCurrent) navCurrent.textContent = getI18nText('nav_current', navCurrent.textContent || '');
        if (pageTitle) pageTitle.textContent = getI18nText('page_title', pageTitle.textContent || '');
    }

    updateLanguageTextsAndSEO() {
        if (window.SeoEngine && typeof window.SeoEngine.setContextHint === 'function') {
            window.SeoEngine.setContextHint({
                domain: 'tactic-upload',
                mode: 'list',
                lang: this.currentLang
            }, { rerun: true });
            return;
        }
        if (window.SeoEngine && typeof window.SeoEngine.run === 'function') {
            window.SeoEngine.run();
        }
    }

    initRegionDropdown() {
        const regionSelect = document.getElementById('tacticRegion');
        // 현재 언어에 따라 기본값 설정
        regionSelect.value = window.__LUFEL_SPANISH_PAGE__?.dataLanguage || this.currentLang;
    }

    async checkAuth() {
        try {
            const { data: { session }, error } = await supabase.auth.getSession();
            if (error) throw error;
            if (session?.user) {
                this.currentUser = session.user;
                this.updateUserInfoBar();
                document.getElementById('tacticAuthor').value = document.getElementById('userDisplayName').textContent;
                return true;
            }
        } catch (error) {
            console.error('인증 확인 실패:', error);
        }
        this.showLoginRequired();
        return false;
    }

    showLoginRequired() {
        try {
            window.location.replace(this.getLoginUrl(window.location.href));
        } catch (_) {
            document.getElementById('loginRequired').hidden = false;
        }
    }

    showUploadForm() {
        document.getElementById('loginRequired').hidden = true;
        document.getElementById('uploadForm').hidden = false;
    }

    updateUserInfoBar() {
        const bar = document.getElementById('userInfoBar');
        const nameEl = document.getElementById('userDisplayName');
        if (!bar || !nameEl || !this.currentUser) return;
        const displayName = this.currentUser.user_metadata?.display_name ||
                           this.currentUser.user_metadata?.full_name ||
                           this.currentUser.email || '';
        nameEl.textContent = displayName;
        nameEl.title = displayName;
        bar.hidden = false;
    }

    initEventListeners() {
        // 로그인 버튼
        document.getElementById('loginButton').addEventListener('click', () => {
            const currentUrl = window.location.href;
            window.location.href = this.getLoginUrl(currentUrl);
        });

        // 로그아웃 버튼
        const logoutBtn = document.getElementById('logoutButton');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                try {
                    await supabase.auth.signOut();
                    // 로그아웃 후 리다이렉트
                    window.location.replace(this.getLoginUrl(window.location.pathname + window.location.search));
                } catch (e) {
                    alert(this.i18n('error_logout_failed', '로그아웃에 실패했습니다.'));
                }
            });
        }

        // 파일 업로드
        document.getElementById('jsonFile').addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });

        // 미리보기 버튼
        document.getElementById('previewButton').addEventListener('click', () => {
            this.showPreview();
        });

        // 폼 제출
        document.getElementById('tacticUploadForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSubmit();
        });

        document.getElementById('loadingOverlay').addEventListener('cancel', event => event.preventDefault());
    }

    getUrlParams() {
        try { return new URLSearchParams(window.location.search); } catch (_) { return new URLSearchParams(); }
    }

    async checkEditMode() {
        const params = this.getUrlParams();
        const edit = params.get('edit');
        const id = params.get('id');
        if (edit === '1' && id) {
            await this.loadEditRecord(id);
        }
    }

    async loadEditRecord(id) {
        try {
            const { data, error } = await supabase
                .from('tactics')
                .select('*')
                .eq('id', id)
                .maybeSingle();
            if (error || !data) {
                alert(this.i18n('error_post_not_found', '게시물을 찾을 수 없습니다.'));
                window.location.href = this.getTacticLibraryUrl();
                return;
            }
            if (!this.currentUser || (data.user_id && data.user_id !== this.currentUser.id)) {
                alert(this.i18n('error_no_edit_permission', '이 게시물을 수정할 권한이 없습니다.'));
                window.location.href = this.getTacticLibraryUrl();
                return;
            }
            this.editMode = true;
            this.editPostId = data.id;
            // 필드 채우기
            document.getElementById('tacticTitle').value = data.title || '';
            document.getElementById('tacticAuthor').value = data.author || '';
            document.getElementById('tacticComment').value = data.comment || '';
            if (data.region) document.getElementById('tacticRegion').value = data.region;
            if (data.tactic_type) document.getElementById('tacticType').value = data.tactic_type;
            try {
                this.tacticData = typeof data.query === 'string' ? JSON.parse(data.query) : data.query;
                this.tacticVersion = data.tactic_version || this.detectTacticVersion(this.tacticData);
                this.originalEditData = this.tacticData;
                this.showJsonPreview(this.tacticData);
                document.getElementById('jsonFile').required = false;
                document.querySelector('label[for="jsonFile"]').textContent = this.i18n('replace_file', '택틱 JSON 파일 교체 (선택)');
                this.setFileName();
            } catch (_) {}
            this.enableEditUI();
        } catch (e) {
            alert(this.i18n('error_load_post_failed', '게시물 불러오기에 실패했습니다.'));
            window.location.href = this.getTacticLibraryUrl();
        }
    }

    enableEditUI() {
        const pageTitle = document.getElementById('page-title');
        if (pageTitle) pageTitle.textContent = this.i18n('edit_page_title', '택틱 수정');
        const navCurrent = document.getElementById('nav-current');
        if (navCurrent) navCurrent.textContent = this.i18n('edit_nav_current', '택틱 / 수정');
        const actions = document.querySelector('.tactic-upload-actions');
        if (actions) {
            actions.innerHTML = `
                <button type="button" id="deleteButton" class="tactic-upload-button tactic-upload-button--danger">${this.i18n('edit_delete', '삭제')}</button>
                <button type="button" id="cancelButton" class="tactic-upload-button">${this.i18n('edit_cancel', '취소')}</button>
                <button type="button" id="saveButton" class="tactic-upload-button tactic-upload-button--primary">${this.i18n('edit_save', '저장')}</button>
            `;
            document.getElementById('saveButton').onclick = () => this.saveEdit();
            document.getElementById('deleteButton').onclick = () => this.deleteEdit();
            document.getElementById('cancelButton').onclick = () => { window.location.href = this.getTacticLibraryUrl(); };
        }
    }

    async saveEdit() {
        if (!this.editMode || !this.editPostId || this.fileReading || !document.getElementById('tacticUploadForm').reportValidity()) return;
        const formData = this.getFormData();
        this.showLoading(true, 'save');
        try {
            const { error } = await supabase
                .from('tactics')
                .update({
                    title: formData.title,
                    author: document.getElementById('tacticAuthor').value,
                    comment: formData.comment || null,
                    region: formData.region,
                    tactic_type: formData.type,
                    query: this.tacticData
                })
                .eq('id', this.editPostId)
                .eq('user_id', this.currentUser.id);
            if (error) throw error;
        } catch (e) {
            this.showLoading(false);
            this.showError(this.i18n('alert_save_failed', '저장에 실패했습니다.'));
            return;
        }
        this.showLoading(false);
        alert(this.i18n('alert_saved', '저장되었습니다.'));
        window.location.href = this.getTacticLibraryUrl();
    }

    async deleteEdit() {
        if (!this.editMode || !this.editPostId) return;
        const confirmMsg = this.i18n('confirm_delete_tactic', '이 택틱을 삭제할까요?');
        if (!confirm(confirmMsg)) return;
        this.showLoading(true, 'delete');
        try {
            const { error } = await supabase
                .from('tactics')
                .delete()
                .eq('id', this.editPostId)
                .eq('user_id', this.currentUser.id);
            if (error) throw error;
        } catch (e) {
            this.showLoading(false);
            this.showError(this.i18n('alert_delete_failed', '삭제에 실패했습니다.'));
            return;
        }
        this.showLoading(false);
        alert(this.i18n('alert_deleted', '삭제되었습니다.'));
        window.location.href = this.getTacticLibraryUrl();
    }

    // 제목 자동 접두어 추가 기능 제거

    /**
     * Detect tactic format version
     * Returns 'v3' for new tactic-maker (ver >= 3.0), 'legacy' for old format
     */
    detectTacticVersion(data) {
        const version = data['tactic-maker-ver'];
        if (version) {
            const vNum = parseFloat(version);
            if (vNum >= 3.0) {
                return 'v3';
            }
        }
        // Legacy format has party array and turns array
        if (Array.isArray(data.party) && Array.isArray(data.turns)) {
            return 'legacy';
        }
        // Compressed legacy format
        if (Array.isArray(data.p) && Array.isArray(data.t)) {
            return 'legacy';
        }
        return 'unknown';
    }

    setFileName(name) {
        const label = document.getElementById('tacticFileName');
        label.textContent = name || (this.originalEditData
            ? this.i18n('existing_file', '기존 택틱 파일 사용 중')
            : this.i18n('no_file', '선택한 파일 없음'));
        label.title = name || '';
    }

    updateFileTitle(value = '') {
        const title = document.getElementById('tacticTitle');
        if (title.value.trim() && title.value !== this.fileTitle) return;
        this.fileTitle = typeof value === 'string' ? value : '';
        title.value = this.fileTitle;
    }

    async handleFileUpload(event) {
        const input = event.target;
        const file = input.files[0];
        if (!file) return;

        const errorMessage = document.getElementById('tacticFileError');
        errorMessage.textContent = '';
        input.removeAttribute('aria-invalid');
        this.showError('');
        this.fileReading = true;
        this.setFileName(file.name);

        try {
            const data = JSON.parse(await file.text());
            if (input.files[0] !== file) return;
            const version = data && typeof data === 'object' ? this.detectTacticVersion(data) : 'unknown';
            if (version === 'unknown') throw new Error('Unsupported tactic JSON');

            this.tacticVersion = version;
            this.tacticData = data;
            this.showJsonPreview(data);
            if (!this.editMode) this.updateFileTitle(data.title);
        } catch (error) {
            if (input.files[0] !== file) return;
            this.tacticData = this.originalEditData;
            this.tacticVersion = this.tacticData ? this.detectTacticVersion(this.tacticData) : 'legacy';
            this.showJsonPreview(this.tacticData);
            if (!this.editMode) this.updateFileTitle();
            this.setFileName();
            input.value = '';
            input.setAttribute('aria-invalid', 'true');
            errorMessage.textContent = this.i18n('error_json_read_failed', '택틱 JSON 파일을 읽을 수 없습니다. 파일을 다시 선택해 주세요.');
        } finally {
            if (!input.files.length || input.files[0] === file) this.fileReading = false;
        }
    }

    showJsonPreview(data) {
        const content = document.getElementById('previewContent');
        const preview = this.createTacticPreview(data);
        content.replaceChildren();
        if (preview) content.append(preview);
        document.getElementById('jsonPreview').hidden = !preview;
    }

    createTacticPreview(tacticData) {
        if (!Array.isArray(tacticData?.party)) return null;

        const partyImagesDiv = document.createElement('div');
        partyImagesDiv.className = 'tactic-upload-party';

        // Filter out null/empty members and sort by order
        const orderedParty = tacticData.party
            .filter(pm => pm && pm.name && pm.name !== "")
            .sort((a, b) => {
                if (a.order === "-") return 1;
                if (b.order === "-") return -1;
                return parseInt(a.order, 10) - parseInt(b.order, 10);
            });

        orderedParty.forEach(member => {
            if (member.name === "원더" || member.name === "Wonder" || !Object.hasOwn(characterData, member.name)) return;

            const container = document.createElement('div');
            container.className = 'tactic-upload-character character-tile character-tile--compact';

            const charImg = document.createElement('img');
            charImg.className = 'character-img';
            charImg.src = `${BASE_URL}/assets/img/character-half/${member.name}.webp`;
            const displayName = window.__LUFEL_SPANISH_PAGE__
                ? window.LufelSpanishNames.character(characterData[member.name]?.name_en || member.name)
                : member.name;
            charImg.alt = displayName;
            charImg.title = displayName;
            container.appendChild(charImg);

            const ritualLevel = parseInt(member.ritual);
            if (ritualLevel >= 1 && ritualLevel <= 6) {
                const ritualImg = document.createElement('img');
                ritualImg.className = 'tactic-upload-ritual';
                ritualImg.src = `${BASE_URL}/assets/img/ritual/num${ritualLevel}.png`;
                ritualImg.alt = this.i18n('ritual_alt', `의식 ${ritualLevel}`).replace('{value}', String(ritualLevel));
                container.appendChild(ritualImg);
            }

            partyImagesDiv.appendChild(container);
        });

        return partyImagesDiv.childElementCount ? partyImagesDiv : null;
    }

    showPreview() {
        if (this.fileReading) return;
        this.showError('');
        if (!this.tacticData) {
            const file = document.getElementById('jsonFile');
            const errorMessage = document.getElementById('tacticFileError');
            if (!errorMessage.textContent) {
                errorMessage.textContent = this.i18n('error_upload_json_first', '먼저 JSON 파일을 선택해 주세요.');
            }
            file.focus();
            return;
        }

        if (!Array.isArray(this.tacticData.party) || !this.tacticData.party.some(member => member?.name)) {
            this.showError(this.i18n('error_invalid_tactic_data', '유효하지 않은 택틱 데이터입니다. 캐릭터 정보를 찾을 수 없습니다.'));
            return;
        }

        const { title, author, comment } = this.getFormData();
        const content = document.getElementById('modalPreviewContent');
        content.innerHTML = `
            <h3>${this.escapeHtml(title || this.i18n('title_placeholder', '보스 이름 (점수)'))}</h3>
            <p class="tactic-upload-preview-meta">${this.escapeHtml(author)}</p>
            ${comment ? `<p class="tactic-upload-preview-comment">${this.escapeHtml(comment)}</p>` : ''}
        `;
        const party = this.createTacticPreview(this.tacticData);
        if (party) content.append(party);
        document.getElementById('previewModal').showModal();
    }

    generateRandomCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < 12; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    getFormData() {
        return {
            type: document.getElementById('tacticType').value,
            title: document.getElementById('tacticTitle').value,
            author: document.getElementById('tacticAuthor').value,
            comment: document.getElementById('tacticComment').value,
            region: document.getElementById('tacticRegion').value
        };
    }

    async handleSubmit() {
        if (this.fileReading || !this.currentUser || this.publicLink) return;
        this.showError('');
        if (!this.tacticData) {
            this.showError(this.i18n('error_upload_json_required', 'JSON 파일을 업로드해주세요.'));
            return;
        }

        const formData = this.getFormData();

        // 유효성 검사 (URL은 자동 생성되므로 제외)
        if (!formData.type || !formData.title.trim() || !formData.author.trim() || !formData.region) {
            this.showError(this.i18n('error_required_fields', '필수 항목을 모두 입력해주세요.'));
            return;
        }

        const urlCode = this.generateRandomCode();
        const tacticVersion = this.tacticVersion || 'legacy';
        this.showLoading(true);

        try {
            const { data, error } = await supabase
                .from('tactics')
                .insert([{
                    title: formData.title,
                    author: formData.author,
                    comment: formData.comment || null,
                    url: urlCode,
                    query: this.tacticData,
                    tactic_type: formData.type,
                    region: formData.region,
                    user_id: this.currentUser.id,
                    tactic_version: tacticVersion
                }])
                .select('id')
                .single();

            if (error) {
                throw error;
            }

            const newTacticId = data?.id;
            if (newTacticId) {
                const { error: likeInitError } = await supabase
                    .from('tactic_likes')
                    .insert([{ tactic_id: String(newTacticId), likes: 0, recent_like: null }]);
                if (likeInitError) {
                    console.error('초기 좋아요 행 생성 실패:', likeInitError);
                }
            }

        } catch (error) {
            this.showLoading(false);
            console.error('업로드 실패:', error);
            this.showError(this.i18n('error_upload_failed', '업로드 중 오류가 발생했습니다. 다시 시도해주세요.'));
            return;
        }
        this.showLoading(false);
        const path = tacticVersion === 'v3' ? '/tactic-maker/' : '/tactic/';
        const publicLink = new URL(path, 'https://lufel.net');
        publicLink.searchParams.set('library', urlCode);
        this.publicLink = publicLink.href;

        const submitButton = document.getElementById('submitButton');
        submitButton.type = 'button';
        submitButton.textContent = this.i18n('view_upload_result', '업로드 결과 보기');
        submitButton.onclick = () => this.showSuccess(this.publicLink);
        this.showSuccess(this.publicLink);
    }

    showSuccess(publicLink) {
        const modal = document.getElementById('successModal');
        const link = document.getElementById('publicLinkEl');
        const copyStatus = document.getElementById('tacticCopyStatus');
        link.href = publicLink;
        link.textContent = publicLink;
        copyStatus.textContent = '';
        document.getElementById('copyUrlBtnModal').onclick = async () => {
            try {
                await navigator.clipboard.writeText(publicLink);
                copyStatus.textContent = this.i18n('success_copied', '복사되었습니다!');
            } catch (_) {
                copyStatus.textContent = this.i18n('copy_failed', 'URL을 복사하지 못했습니다. 링크를 직접 복사해 주세요.');
            }
        };
        document.getElementById('goListBtnModal').onclick = () => { window.location.href = this.getTacticLibraryUrl(); };
        modal.showModal();
    }

    showLoading(show, mode = 'upload') {
        const loading = document.getElementById('loadingOverlay');
        if (show) {
            const fallback = this.i18n('uploading', '업로드 중...');
            document.getElementById('tacticLoadingText').textContent = mode === 'upload'
                ? fallback
                : this.i18n(mode === 'save' ? 'saving' : 'deleting', fallback);
            loading.showModal();
        } else {
            loading.close();
        }
    }

    showError(message) {
        document.getElementById('tacticFormError').textContent = message;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', () => {
    Navigation.load('tactic-upload');
    window.tacticUploader = new TacticUploader();
});
