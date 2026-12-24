/**
 * P5X Release Schedule Renderer
 * Renders the character release timeline
 * 
 * - manualReleases + autoGenerateCharacters 이후,
 * - characterList에 노출된 characterData의 release_order 기반으로 나머지 캐릭터 자동 추가
 */

(function () {
    'use strict';

    const BASE_URL = window.BASE_URL || '';
    const data = window.ReleaseScheduleData;

    function isKrLikeLang(lang) {
        try {
            if (typeof window.isKrLikeLanguage === 'function') {
                return !!window.isKrLikeLanguage(lang);
            }
        } catch (_) { }
        return lang === 'kr' || lang === 'cn';
    }

    /**
     * Helper function: Add days to a date string (YYYY-MM-DD format)
     * @param {string} dateStr - Date string in YYYY-MM-DD format
     * @param {number} days - Number of days to add
     * @returns {string} New date string in YYYY-MM-DD format
     */
    function addDaysToDateString(dateStr, days) {
        if (!dateStr) return dateStr;
        const parts = dateStr.split('-');
        const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        date.setDate(date.getDate() + days);
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    /**
     * Apply or remove SEA server delay to ReleaseScheduleData
     * @param {boolean} isSea - If true, apply the six-day SEA offset; if false, restore original
     */
    function applyServerDelayToData(isSea) {
        if (!window.ReleaseScheduleData) return;

        // Backup original data on first run
        if (!window.ReleaseScheduleData_Original) {
            window.ReleaseScheduleData_Original = JSON.parse(JSON.stringify(window.ReleaseScheduleData));
        }

        // Always restore from original first
        window.ReleaseScheduleData = JSON.parse(JSON.stringify(window.ReleaseScheduleData_Original));

        // Regional releases follow EN/JP by six days.
        if (isSea) {
            const shiftDays = 6;

            // Shift manualReleases dates
            if (window.ReleaseScheduleData.manualReleases) {
                window.ReleaseScheduleData.manualReleases.forEach(release => {
                    if (release.date && release.dateSeaShift !== false) {
                        release.date = addDaysToDateString(release.date, shiftDays);
                    }
                });
            }

            // Shift anniversaryEvents dates
            if (window.ReleaseScheduleData.anniversaryEvents) {
                window.ReleaseScheduleData.anniversaryEvents.forEach(event => {
                    if (event.date && event.server === 'global' && event.dateSeaShift !== false) {
                        event.date = addDaysToDateString(event.date, shiftDays);
                    }
                });
            }

            // Shift explicitly dated auto-generated releases such as anniversary planning slots
            if (window.ReleaseScheduleData.autoGenerateCharacters) {
                window.ReleaseScheduleData.autoGenerateCharacters.forEach(release => {
                    const shouldShiftDate = (release.dateSeaShift ?? release.fixedDateSeaShift) !== false;
                    if (release.date && shouldShiftDate) {
                        release.date = addDaysToDateString(release.date, shiftDays);
                    }
                    if (release.fixedDate && shouldShiftDate) {
                        release.fixedDate = addDaysToDateString(release.fixedDate, shiftDays);
                    }
                });
            }
        }
    }

    //const BASE_URL = window.BASE_URL || '';
    // const data = window.ReleaseScheduleData;

    // Wait for character data to load
    function waitForCharacterData() {
        return new Promise((resolve) => {
            const check = () => {
                if (window.characterData && Object.keys(window.characterData).length > 0) {
                    resolve();
                } else {
                    setTimeout(check, 100);
                }
            };
            check();
        });
    }

    // Use global getCurrentLang() and t() functions from i18n service

    function getScheduleLang() {
        if (window.__LUFEL_SPANISH_PAGE__) return 'en';
        const pathMatch = String(window.location.pathname || '').match(/^\/(kr|en|jp|cn)(\/|$)/i);
        if (pathMatch) return String(pathMatch[1]).toLowerCase();

        const queryLang = String(new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
        if (['kr', 'en', 'jp', 'cn'].includes(queryLang)) return queryLang;

        if (typeof LanguageRouter !== 'undefined'
            && LanguageRouter
            && typeof LanguageRouter.getCurrentLanguage === 'function') {
            return LanguageRouter.getCurrentLanguage();
        }

        if (typeof getCurrentLang === 'function') {
            const helperLang = String(getCurrentLang() || '').toLowerCase();
            if (['kr', 'en', 'jp', 'cn'].includes(helperLang)) return helperLang;
        }

        return 'kr';
    }

    function scheduleGameText(value) {
        return window.SCHEDULE_ES_TEXT?.[value] || value;
    }

    function getP3PCollaborationLabels() {
        const fallbacks = {
            kr: { title: 'P3P 콜라보 출시', description: 'P3P 콜라보' },
            en: { title: 'P3P Collaboration Release', description: 'P3P Collaboration' },
            jp: { title: 'P3P コラボレーション配信', description: 'P3P コラボレーション' },
            cn: { title: 'P3P联动上线', description: 'P3P联动' }
        };
        const fallback = fallbacks[getScheduleLang()] || fallbacks.kr;

        return {
            title: t('collaboP3pTitle', fallback.title),
            description: t('collaboP3pDesc', fallback.description)
        };
    }

    async function ensureScheduleCharacterData() {
        const lang = getScheduleLang();
        if (lang === 'kr') {
            await waitForCharacterData();
            return;
        }

        try {
            if (window.CharacterDataUtils && typeof window.CharacterDataUtils.prepareCharacterData === 'function') {
                const prepared = await window.CharacterDataUtils.prepareCharacterData({
                    lang,
                    spoilerEnabled: false,
                    version: window.APP_VERSION
                });

                if (prepared && prepared.characterData) {
                    window.characterData = prepared.characterData;
                    window.characterList = prepared.characterList || window.characterList;
                }
            }
        } catch (error) {
            console.error('Failed to prepare schedule character data:', error);
        }

        await waitForCharacterData();
    }

    function buildCharacterDetailUrl(charName) {
        const safeName = String(charName || '').trim();
        if (!safeName) return '#';

        const lang = getScheduleLang();
        if (typeof LanguageRouter !== 'undefined'
            && LanguageRouter
            && typeof LanguageRouter.buildCharacterDetailUrl === 'function') {
            const url = LanguageRouter.buildCharacterDetailUrl(safeName, lang);
            return window.__LUFEL_SPANISH_PAGE__?.resolveRoute?.(url) || url;
        }

        return `${BASE_URL}/character.html?name=${encodeURIComponent(safeName)}&lang=${lang}`;
    }

    function characterDetailAttributes(charName) {
        return `href="${escapeAttribute(buildCharacterDetailUrl(charName))}" data-character-prefetch="${escapeAttribute(charName)}"`;
    }

    function buildWonderWeaponUrl(weaponName) {
        const lang = getScheduleLang();
        const safeWeaponName = String(weaponName || '').trim();
        const original = `${BASE_URL}/${lang}/wonder-weapon/`;
        const page = window.__LUFEL_SPANISH_PAGE__?.resolveRoute?.(original) || original;
        return safeWeaponName ? page + '?weapon=' + encodeURIComponent(safeWeaponName) : page;
    }

    function buildPersonaUrl(personaName) {
        const lang = getScheduleLang();
        const safePersonaName = String(personaName || '').trim();
        if (!safePersonaName) return `${BASE_URL}/${lang}/persona/`;
        return `${BASE_URL}/persona/?name=${encodeURIComponent(safePersonaName)}&lang=${lang}`;
    }

    // Persona CSV translation cache
    let personaCsvMap = null;
    let personaCsvLoading = null;

    // Weapons data cache
    let weaponsData = null;
    let weaponsLoading = null;

    // Revelation data cache
    let revelationDataCache = null;
    let revelationDataLoading = null;

    // Load revelation data for translation
    // Always load Korean data first for mapping, then current language data
    async function loadRevelationData() {
        if (window.esRevelationText) return window.esRevelationText.catalog;
        if (revelationDataCache) return revelationDataCache;
        if (revelationDataLoading) return revelationDataLoading;

        revelationDataLoading = new Promise((resolve) => {
            // Detect language from path first (SEO URLs), then query, then i18n helper.
            const pathMatch = window.location.pathname.match(/^\/(kr|en|jp|cn)(\/|$)/i);
            const pathLang = pathMatch ? pathMatch[1].toLowerCase() : '';
            const urlParams = new URLSearchParams(window.location.search);
            const queryLang = String(urlParams.get('lang') || '').toLowerCase();
            const helperLang = typeof getCurrentLang === 'function'
                ? String(getCurrentLang() || '').toLowerCase()
                : '';
            const lang = ['kr', 'en', 'jp', 'cn'].includes(pathLang)
                ? pathLang
                : (['kr', 'en', 'jp', 'cn'].includes(queryLang)
                    ? queryLang
                    : (['kr', 'en', 'jp', 'cn'].includes(helperLang) ? helperLang : 'en'));

            // Always load Korean data first for mapping
            let krDataLoaded = false;
            let currentLangDataLoaded = false;
            const loadedData = {};

            const loadScript = (src, isKorean) => {
                return new Promise((res) => {
                    // Check if already loaded
                    if (isKorean && typeof revelationData !== 'undefined' && revelationData) {
                        loadedData.kr = revelationData;
                        krDataLoaded = true;
                        res();
                        return;
                    } else if (!isKorean && lang === 'en' && typeof enRevelationData !== 'undefined' && enRevelationData) {
                        loadedData.current = enRevelationData;
                        // Set window.enRevelationData for tooltip access
                        window.enRevelationData = enRevelationData;
                        currentLangDataLoaded = true;
                        res();
                        return;
                    } else if (!isKorean && lang === 'jp' && typeof jpRevelationData !== 'undefined' && jpRevelationData) {
                        loadedData.current = jpRevelationData;
                        // Set window.jpRevelationData for tooltip access
                        window.jpRevelationData = jpRevelationData;
                        currentLangDataLoaded = true;
                        res();
                        return;
                    } else if (!isKorean && lang === 'cn' && typeof cnRevelationData !== 'undefined' && cnRevelationData) {
                        loadedData.current = cnRevelationData;
                        window.cnRevelationData = cnRevelationData;
                        currentLangDataLoaded = true;
                        res();
                        return;
                    } else if (!isKorean && lang === 'kr') {
                        // Korean is already loaded
                        currentLangDataLoaded = true;
                        res();
                        return;
                    }

                    const script = document.createElement('script');
                    script.src = `${BASE_URL}${src}`;
                    script.onload = () => {
                        setTimeout(() => {
                            if (isKorean && typeof revelationData !== 'undefined') {
                                loadedData.kr = revelationData;
                            } else if (!isKorean && lang === 'en' && typeof enRevelationData !== 'undefined') {
                                loadedData.current = enRevelationData;
                                // Set window.enRevelationData for tooltip access
                                window.enRevelationData = enRevelationData;
                            } else if (!isKorean && lang === 'jp' && typeof jpRevelationData !== 'undefined') {
                                loadedData.current = jpRevelationData;
                                // Set window.jpRevelationData for tooltip access
                                window.jpRevelationData = jpRevelationData;
                            } else if (!isKorean && lang === 'cn' && typeof cnRevelationData !== 'undefined') {
                                loadedData.current = cnRevelationData;
                                window.cnRevelationData = cnRevelationData;
                            }
                            res();
                        }, 100);
                    };
                    script.onerror = () => res();
                    document.head.appendChild(script);
                });
            };

            // Load Korean data first (for mapping)
            loadScript('/data/kr/revelations/revelations.js', true).then(() => {
                // Then load current language data if not Korean
                if (lang === 'kr') {
                    revelationDataCache = loadedData.kr || {};
                    resolve(revelationDataCache);
                } else {
                    loadScript(`/data/${lang}/revelations/revelations.js`, false).then(() => {
                        // Use current language data for translation
                        // Current language data has mainTranslated and subTranslated
                        revelationDataCache = loadedData.current || {};

                        // Also set window.enRevelationData or window.jpRevelationData for tooltip access
                        if (lang === 'en' && loadedData.current) {
                            window.enRevelationData = loadedData.current;
                        } else if (lang === 'jp' && loadedData.current) {
                            window.jpRevelationData = loadedData.current;
                        } else if (lang === 'cn' && loadedData.current) {
                            window.cnRevelationData = loadedData.current;
                        }

                        resolve(revelationDataCache);
                    });
                }
            });
        });

        return revelationDataLoading;
    }

    // Get localized revelation name
    // revelationName is always in Korean (from data.js)
    function getLocalizedRevelationName(revelationName) {
        if (window.esRevelationText?.names[revelationName]) return window.esRevelationText.names[revelationName];
        const lang = getScheduleLang();

        // If Korean, return as is
        if (lang === 'kr') {
            return revelationName;
        }

        // Get translated data from cache
        if (!revelationDataCache) {
            return revelationName;
        }

        // Try to find in mainTranslated or subTranslated
        if (lang === 'en') {
            if (revelationDataCache.mainTranslated && revelationDataCache.mainTranslated[revelationName]) {
                return revelationDataCache.mainTranslated[revelationName];
            }
            if (revelationDataCache.subTranslated && revelationDataCache.subTranslated[revelationName]) {
                return revelationDataCache.subTranslated[revelationName];
            }
            // Fallback to mapping_en
            if (revelationDataCache.mapping_en && revelationDataCache.mapping_en[revelationName]) {
                return revelationDataCache.mapping_en[revelationName];
            }
        } else if (lang === 'jp') {
            if (revelationDataCache.mainTranslated && revelationDataCache.mainTranslated[revelationName]) {
                return revelationDataCache.mainTranslated[revelationName];
            }
            if (revelationDataCache.subTranslated && revelationDataCache.subTranslated[revelationName]) {
                return revelationDataCache.subTranslated[revelationName];
            }
            // Fallback to mapping_jp
            if (revelationDataCache.mapping_jp && revelationDataCache.mapping_jp[revelationName]) {
                return revelationDataCache.mapping_jp[revelationName];
            }
        } else if (lang === 'cn') {
            if (revelationDataCache.mainTranslated && revelationDataCache.mainTranslated[revelationName]) {
                return revelationDataCache.mainTranslated[revelationName];
            }
            if (revelationDataCache.subTranslated && revelationDataCache.subTranslated[revelationName]) {
                return revelationDataCache.subTranslated[revelationName];
            }
            if (revelationDataCache.mapping_cn && revelationDataCache.mapping_cn[revelationName]) {
                return revelationDataCache.mapping_cn[revelationName];
            }
            if (window.I18nService && typeof window.I18nService.translateTerm === 'function') {
                return window.I18nService.translateTerm(revelationName);
            }
        }

        // If not found, return as is
        return revelationName;
    }

    // Get Korean revelation name for image path
    // revelationName is always in Korean (from data.js), so just return it
    function getKoreanRevelationName(revelationName) {
        // data.js의 revelation은 항상 한국어 이름이므로 그대로 반환
        return revelationName;
    }

    // Get revelation tooltip data
    function getRevelationTooltipData(revelationName) {
        const lang = getScheduleLang();
        const koreanName = getKoreanRevelationName(revelationName);
        const es = window.__LUFEL_SPANISH_PAGE__ && window.esRevelationText;
        if (es) {
            const key = koreanName;
            const name = es.names[key] || key;
            const combo = es.setEffects[key];
            const pieces = es.subEffects[key];
            const globalRecord = es.catalog.sub_effects[key] || es.catalog.set_effects[key];
            const releaseNotice = globalRecord?.type?.includes('미출시') ? '\n\n' + t('revelationNotReleased') : '';
            if (combo) return escapeAttribute(Object.entries(combo).map(([other, effect]) =>
                `[${name} · ${es.names[other] || other}]\n${effect}`).join('\n\n') + releaseNotice);
            if (pieces) return escapeAttribute(`[${name}]\n${t('revelationSet2')}: ${pieces.set2}\n${t('revelationSet4')}: ${pieces.set4}${releaseNotice}`);
        }

        // Check if it's main or sub revelation
        let krData = null;
        if (revelationDataCache) {
            if (typeof revelationData !== 'undefined' && revelationData) {
                krData = revelationData;
            } else if (revelationDataCache.main || revelationDataCache.sub) {
                krData = revelationDataCache;
            }
        }

        const isMain = krData && krData.main && krData.main.hasOwnProperty(koreanName);
        const isSub = krData && krData.sub && krData.sub.hasOwnProperty(koreanName);

        if (isSub) {
            // Sub revelation: show set2 and set4 effects
            const currentLang = lang;
            let effectData, set2Text, set4Text, setTypes;

            let translationData = null;
            if (currentLang === 'en' && window.enRevelationData) {
                translationData = window.enRevelationData;
            } else if (currentLang === 'jp' && window.jpRevelationData) {
                translationData = window.jpRevelationData;
            } else if (currentLang === 'cn' && window.cnRevelationData) {
                translationData = window.cnRevelationData;
            }

            if (currentLang === 'en' && translationData && translationData.sub_effects) {
                const englishKey = getLocalizedRevelationName(koreanName);
                if (translationData.sub_effects[englishKey]) {
                    effectData = translationData.sub_effects[englishKey];
                    set2Text = effectData.set2;
                    set4Text = effectData.set4;
                    setTypes = effectData.type;
                }
            } else if (currentLang === 'jp' && translationData && translationData.sub_effects) {
                const japaneseKey = getLocalizedRevelationName(koreanName);
                if (translationData.sub_effects[japaneseKey]) {
                    effectData = translationData.sub_effects[japaneseKey];
                    set2Text = effectData.set2;
                    set4Text = effectData.set4;
                    setTypes = effectData.type;
                }
            } else if (currentLang === 'cn' && translationData && translationData.sub_effects) {
                effectData = translationData.sub_effects[getLocalizedRevelationName(koreanName)];
                if (effectData) {
                    set2Text = effectData.set2.replace(/<[^>]*>/g, '');
                    set4Text = effectData.set4.replace(/<[^>]*>/g, '');
                    setTypes = effectData.type;
                }
            } else if (isKrLikeLang(currentLang) && typeof revelationData !== 'undefined' && revelationData.sub_effects && revelationData.sub_effects[koreanName]) {
                effectData = revelationData.sub_effects[koreanName];
                set2Text = effectData.set2;
                set4Text = effectData.set4;
                setTypes = effectData.type;
            }

            if (effectData) {
                const translatedTitle = getLocalizedRevelationName(koreanName);
                const set2Label = t('revelationSet2');
                const set4Label = t('revelationSet4');
                let tooltipText = `[${translatedTitle}]\n${set2Label}: ${set2Text}\n${set4Label}: ${set4Text}`;

                if (setTypes && setTypes.includes('미출시')) {
                    const notReleasedText = t('revelationNotReleased');
                    if (notReleasedText) {
                        tooltipText += `\n\n${notReleasedText}`;
                    }
                }

                return tooltipText.replace(/"/g, '&quot;');
            }
        } else if (isMain) {
            // Main revelation: show set effects (simplified - show all combinations)
            const currentLang = lang;
            let setEffectsData;

            let translationData = null;
            if (currentLang === 'en' && window.enRevelationData) {
                translationData = window.enRevelationData;
            } else if (currentLang === 'jp' && window.jpRevelationData) {
                translationData = window.jpRevelationData;
            } else if (currentLang === 'cn' && window.cnRevelationData) {
                translationData = window.cnRevelationData;
            }

            if (currentLang === 'en' && translationData && translationData.set_effects) {
                const englishMainKey = getLocalizedRevelationName(koreanName);
                if (translationData.set_effects[englishMainKey]) {
                    setEffectsData = translationData.set_effects[englishMainKey];
                }
            } else if (currentLang === 'jp' && translationData && translationData.set_effects) {
                const japaneseMainKey = getLocalizedRevelationName(koreanName);
                if (translationData.set_effects[japaneseMainKey]) {
                    setEffectsData = translationData.set_effects[japaneseMainKey];
                }
            } else if (currentLang === 'cn' && translationData && translationData.set_effects) {
                setEffectsData = translationData.set_effects[getLocalizedRevelationName(koreanName)];
            } else if (isKrLikeLang(currentLang) && typeof revelationData !== 'undefined' && revelationData.set_effects && revelationData.set_effects[koreanName]) {
                setEffectsData = revelationData.set_effects[koreanName];
            }

            if (setEffectsData) {
                const mainTitle = getLocalizedRevelationName(koreanName);
                const allEffectsText = Object.entries(setEffectsData)
                    .filter(([key]) => key !== 'type')
                    .map(([subRevKey, effect]) => {
                        let subTitle;
                        if (currentLang === 'en' && translationData) {
                            subTitle = subRevKey;
                        } else if ((currentLang === 'jp' || currentLang === 'cn') && translationData) {
                            subTitle = subRevKey;
                        } else {
                            subTitle = getLocalizedRevelationName(subRevKey);
                        }
                        if (subTitle === 'type') {
                            return t('revelationNotReleased');
                        }
                        return `[${mainTitle} - ${subTitle}]\n${currentLang === 'cn' ? effect.replace(/<[^>]*>/g, '') : effect}`;
                    })
                    .join('\n\n');

                if (allEffectsText) {
                    return allEffectsText.replace(/"/g, '&quot;');
                }
            }
        }

        return null;
    }

    // Weapon Effect Modal Functions
    function showWeaponEffect(weaponId, imageUrl, weaponName, hasStamp = false) {
        const modal = document.getElementById('weapon-effect-modal');
        if (!modal) return;

        const modalImage = document.getElementById('weapon-effect-image');
        const modalTitle = document.getElementById('weapon-effect-title');
        const modalDescription = document.getElementById('weapon-effect-description');

        // Set the weapon image and name
        if (modalImage) modalImage.src = imageUrl;
        if (modalTitle) {
            modalTitle.textContent = weaponName;
        }

        // Get the effect text based on current language
        let effectText = t('weaponEffectNoInfo');
        const lang = getScheduleLang();

        if (weaponsData && weaponsData[weaponId]) {
            const weapon = weaponsData[weaponId];
            if (lang === 'en' && weapon.effect_en) {
                effectText = weapon.effect_en;
            } else if (lang === 'jp' && weapon.effect_jp) {
                effectText = weapon.effect_jp;
            } else if (weapon.effect) {
                effectText = weapon.effect; // Default to Korean
            }
        }

        // Check for lightning_stamp data
        if (weaponsData && weaponsData[weaponId] && weaponsData[weaponId].lightning_stamp && Array.isArray(weaponsData[weaponId].lightning_stamp) && weaponsData[weaponId].lightning_stamp.length > 0) {
            const stampData = weaponsData[weaponId].lightning_stamp[0]; // Use first stamp
            let stampEffectText = '';

            if (lang === 'en' && stampData.effect_en) {
                stampEffectText = stampData.effect_en;
            } else if (lang === 'jp' && stampData.effect_jp) {
                stampEffectText = stampData.effect_jp;
            } else if (lang === 'cn' && stampData.effect_cn) {
                stampEffectText = stampData.effect_cn;
            } else if (stampData.effect) {
                stampEffectText = stampData.effect;
            }

            if (stampEffectText) {
                const stampName = lang === 'en' ? stampData.name_en : (lang === 'jp' ? stampData.name_jp : (lang === 'cn' ? stampData.name_cn : stampData.name));
                const stampLabel = t('labelLightningStamp');
                const stampIcon = hasStamp ? ` <img class="weapon-modal-stamp-icon" src="${BASE_URL}/assets/img/wonder-weapon/lightning_stamp.png" alt="${stampLabel}" title="${stampLabel}" style="width: 16px; vertical-align: middle; margin-left: 4px;">` : '';
                effectText += `\n\n-\n[${stampName}]${stampIcon}\n${stampEffectText}`;
            }
        }

        // Set the effect text with proper line breaks
        if (modalDescription) {
            modalDescription.innerHTML = effectText.replace(/\n/g, '<br>');

            // Add Detail link
            const br = document.createElement('br');
            modalDescription.appendChild(br);

            const detailLink = document.createElement('a');
            detailLink.href = window.__LUFEL_SPANISH_PAGE__ ? buildWonderWeaponUrl(weaponId) : `${BASE_URL}/wonder-weapon/`;
            detailLink.textContent = window.__LUFEL_SPANISH_PAGE__ ? 'Ver detalles →' : 'Detail →';
            detailLink.target = '_blank';
            modalDescription.appendChild(detailLink);
        }

        // Show the modal
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    function closeWeaponEffectModal() {
        const modal = document.getElementById('weapon-effect-modal');
        if (modal) {
            modal.classList.remove('show');
            document.body.style.overflow = '';
        }
    }

    // Load weapons.js for translation
    async function loadWeaponsData() {
        if (weaponsData) return weaponsData;
        if (weaponsLoading) return weaponsLoading;

        weaponsLoading = new Promise((resolve) => {
            // Check if matchWeapons is already loaded
            if (typeof matchWeapons !== 'undefined' && matchWeapons) {
                weaponsData = matchWeapons;
                resolve(matchWeapons);
                return;
            }

            // Load weapons.js script
            const script = document.createElement('script');
            script.src = `${BASE_URL}/data/kr/wonder/weapons.js`;
            script.onload = () => {
                if (typeof matchWeapons !== 'undefined' && matchWeapons) {
                    weaponsData = matchWeapons;
                } else {
                    weaponsData = {};
                }
                resolve(weaponsData);
            };
            script.onerror = () => {
                weaponsData = {};
                resolve(weaponsData);
            };
            document.head.appendChild(script);
        });

        return weaponsLoading;
    }

    // Get localized weapon name
    function getLocalizedWeaponName(weaponName) {
        const lang = getScheduleLang();
        if (!weaponsData || !weaponsData[weaponName]) {
            return weaponName;
        }

        const weapon = weaponsData[weaponName];
        if (lang === 'en' && weapon.name_en) return scheduleGameText(weapon.name_en);
        if (lang === 'jp' && weapon.name_jp) return weapon.name_jp;
        if (lang === 'cn' && weapon.name_cn) return weapon.name_cn;
        return weaponName;
    }

    // Load persona CSV for translation
    async function loadPersonaCsv() {
        if (personaCsvMap) return personaCsvMap;
        if (personaCsvLoading) return personaCsvLoading;

        const ver = (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1');
        const url = `${BASE_URL}/data/kr/wonder/persona_skill_from.csv?v=${ver}`;

        personaCsvLoading = fetch(url)
            .then(res => res.ok ? res.text() : '')
            .then(text => {
                if (!text) return {};
                const lines = text.split(/\r?\n/).filter(l => l.trim().length);
                if (lines.length < 2) return {};

                const map = {};
                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(',').map(s => s.trim());
                    if (cols.length < 3) continue;
                    const kr = cols[0] || '';
                    const en = cols[1] || '';
                    const jp = cols[2] || '';
                    const rank = cols[3] || '';
                    if (!kr) continue;

                    // combination1, combination2, combination3 (인덱스 8, 9, 10)
                    const combination1 = cols[8] || '';
                    const combination2 = cols[9] || '';
                    const combination3 = cols[10] || '';

                    map[kr] = {
                        kr,
                        en,
                        jp,
                        rank,
                        combination1,
                        combination2,
                        combination3
                    };
                }
                personaCsvMap = map;
                return map;
            })
            .catch(() => {
                personaCsvMap = {};
                return {};
            });

        return personaCsvLoading;
    }

    // Get localized persona name from CSV
    function getLocalizedPersonaName(personaName) {
        const lang = getScheduleLang();

        // Try CSV first
        if (personaCsvMap && personaCsvMap[personaName]) {
            const names = personaCsvMap[personaName];
            if (lang === 'en' && names.en) return scheduleGameText(names.en);
            if (lang === 'jp' && names.jp) return names.jp;
            return names.kr || personaName;
        }

        // Fallback to personaFiles/personaData
        const store = (typeof window !== 'undefined' && window.personaFiles && Object.keys(window.personaFiles).length)
            ? window.personaFiles
            : (typeof personaData !== 'undefined' ? personaData : (window.persona && window.persona.personaData) || {});
        if (!store || !store[personaName]) {
            return personaName;
        }

        const p = store[personaName];
        if (lang === 'en' && p.name_en) {
            return scheduleGameText(p.name_en);
        } else if (lang === 'jp' && p.name_jp) {
            return p.name_jp;
        }
        return personaName;
    }

    // Parse date string to Date object
    function parseDate(dateStr) {
        if (!dateStr) return null;
        const [year, month, day] = dateStr.split('-').map(Number);
        return new Date(year, month - 1, day);
    }

    function isSchedulePending(item) {
        return !!(item && (item.schedulePending === true || item.version === '???' || !item.date));
    }

    // Format date for display
    function formatDate(dateStr) {
        const date = parseDate(dateStr);
        if (!date) return '';
        const lang = getCurrentLang();
        const options = { year: 'numeric', month: 'short', day: 'numeric' };

        if (lang === 'es') {
            return date.toLocaleDateString('es', options);
        } else if (lang === 'jp') {
            return date.toLocaleDateString('ja-JP', options);
        } else if (lang === 'cn') {
            return date.toLocaleDateString('zh-CN', options);
        } else if (lang === 'kr') {
            return date.toLocaleDateString('ko-KR', options);
        }
        return date.toLocaleDateString('en-US', options);
    }

    // Format Date object to string (YYYY-MM-DD)
    function formatDateStr(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // Get release status based on date
    function getStatus(dateStr) {
        const releaseDate = parseDate(dateStr);
        if (!releaseDate) return 'future';
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const diffTime = releaseDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < -14) return 'released';
        if (diffDays <= 0) return 'current';
        if (diffDays <= 21) return 'upcoming';
        return 'future';
    }

    // Get days difference text
    function getDaysText(dateStr) {
        const releaseDate = parseDate(dateStr);
        if (!releaseDate) return '';
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const diffTime = releaseDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return t('today');
        if (window.__LUFEL_SPANISH_PAGE__) return new Intl.RelativeTimeFormat('es').format(diffDays, 'day');
        if (diffDays > 0) return `${diffDays} ${t('daysLeft')}`;
        return `${Math.abs(diffDays)} ${t('daysAgo')}`;
    }

    function compareScheduleItems(a, b) {
        const aPending = isSchedulePending(a);
        const bPending = isSchedulePending(b);
        if (aPending && bPending) return 0;
        if (aPending) return 1;
        if (bPending) return -1;
        return new Date(a.date) - new Date(b.date);
    }

    function getScheduleYearLabel(item) {
        if (isSchedulePending(item)) return t('schedulePendingGroup', '예정');
        return item.date.split('-')[0];
    }

    // Character data may contain local/unreleased entries. Only auto-schedule
    // characters that are intentionally exposed through characterList.
    function getScheduleVisibleCharacterNames() {
        const characterList = window.characterList || {};
        return new Set([
            ...(Array.isArray(characterList.mainParty) ? characterList.mainParty : []),
            ...(Array.isArray(characterList.supportParty) ? characterList.supportParty : [])
        ]);
    }

    // Get remaining characters by release_order (only characters after the last autoGenerate character)
    function getRemainingCharactersByOrder(alreadyScheduled, minReleaseOrder) {
        const charData = window.characterData || {};
        const excludeList = new Set([...alreadyScheduled, "원더", "J&C"]); // 원더, J&C 제외
        const visibleCharacters = getScheduleVisibleCharacterNames();

        // Get characters with release_order > minReleaseOrder (after the last scheduled one)
        const chars = Object.entries(charData)
            .filter(([name, info]) => {
                return visibleCharacters.has(name)
                    && info.release_order > minReleaseOrder
                    && !excludeList.has(name);
            })
            .sort((a, b) => a[1].release_order - b[1].release_order)
            .map(([name]) => name);

        return chars;
    }

    // Generate full release schedule
    function generateFullSchedule(isSea = false) {
        const releases = [...window.ReleaseScheduleData.manualReleases];
        const charData = window.characterData || {};

        // Collect already scheduled characters
        const alreadyScheduled = new Set();
        releases.forEach(r => r.characters.forEach(c => alreadyScheduled.add(c)));

        // Get last release for date calculation
        let lastRelease = releases[releases.length - 1];

        // Calculate next update date
        let lastDate = parseDate(lastRelease.date);
        let interval = lastRelease.days ?? data.intervalRules.beforeV4
        lastDate = new Date(lastDate.getTime() + interval * 24 * 60 * 60 * 1000);

        // Track the maximum release_order from autoGenerateCharacters
        let maxReleaseOrder = 0;

        // 1. First add autoGenerateCharacters (user-defined order)
        if (window.ReleaseScheduleData.autoGenerateCharacters && window.ReleaseScheduleData.autoGenerateCharacters.length > 0) {
            window.ReleaseScheduleData.autoGenerateCharacters.forEach((item) => {
                const explicitDate = item.date || item.fixedDate;
                const pendingDate = item.schedulePending === true || item.version === '???';
                const releaseDate = pendingDate ? null : (explicitDate ? parseDate(explicitDate) : lastDate);
                // A confirmed regional date does not re-anchor unrelated projections.
                const displayDate = !pendingDate && isSea ? item.seaDate : null;
                releases.push({
                    version: item.version,
                    date: displayDate || (releaseDate ? formatDateStr(releaseDate) : null),
                    characters: item.characters,
                    collaboration: item.collaboration,
                    note: item.note,
                    noteKey: item.noteKey,
                    'main-story': item['main-story'],
                    mainStoryNames: item.mainStoryNames,
                    schedulePending: pendingDate,
                    summer: item.summer,
                    persona: item.persona,
                    weapon: item.weapon,
                    weapon_stamp: item.weapon_stamp,
                    goldTicketUnlocks: item.goldTicketUnlocks,
                    revelation: item.revelation,
                    rev_set: item.rev_set,
                    revelation_rework: item.revelation_rework,
                    mindscape_core: item.mindscape_core,
                    mindscape_sync: item.mindscape_sync,
                    mindscape_nature: item.mindscape_nature,
                    limitTransitions: item.limitTransitions,
                    click_disable: item.click_disable === true,
                    autoGenerated: true
                });

                // Calculate next date after pushing. Undated placeholder entries should
                // not consume the release cadence.
                if (releaseDate) {
                    interval = item.days ?? data.intervalRules.beforeV4;
                    lastDate = new Date(releaseDate.getTime() + interval * 24 * 60 * 60 * 1000);
                }

                // Add to already scheduled and track max release_order
                item.characters.forEach(c => {
                    alreadyScheduled.add(c);
                    const charInfo = charData[c];
                    if (charInfo && charInfo.release_order > maxReleaseOrder) {
                        maxReleaseOrder = charInfo.release_order;
                    }
                });
            });
        }

        // 2. Then auto-add remaining characters by release_order (only those AFTER autoGenerateCharacters)
        const remainingChars = getRemainingCharactersByOrder(alreadyScheduled, maxReleaseOrder);

        if (remainingChars.length > 0) {
            // After autoGenerateCharacters, we're in 3-week interval mode
            interval = data.intervalRules.afterV4;

            remainingChars.forEach((charName) => {
                // Calculate next date
                lastDate = new Date(lastDate.getTime() + interval * 24 * 60 * 60 * 1000);

                releases.push({
                    // 버전 정보 없이 날짜만 자동 생성
                    version: '?',
                    date: formatDateStr(lastDate),
                    characters: [charName],
                    autoGenerated: true
                });
            });
        }

        // 3. Auto-add Gold Ticket Unlocks for 5-star non-limited characters
        // 5성 limit: false 캐릭터는 출시 6개월 후 Gold Ticket Unlock
        // 단, release_order 0 또는 1인 캐릭터는 예외
        const GOLD_TICKET_DELAY_DAYS = 180; // 6개월 (약 180일)

        // 이미 메뉴얼로 작성된 goldTicketUnlocks가 있는 release와 codename 추적
        const manualGoldTicketReleases = new Set();
        const manualGoldTicketCodenames = new Set();
        releases.forEach((r) => {
            if (r.goldTicketUnlocks && Array.isArray(r.goldTicketUnlocks) && r.goldTicketUnlocks.length > 0) {
                // 메뉴얼로 작성된 것으로 간주 (data.js에서 직접 추가된 경우)
                manualGoldTicketReleases.add(r);
                // 메뉴얼로 작성된 codename들도 추적
                r.goldTicketUnlocks.forEach(codename => {
                    manualGoldTicketCodenames.add(codename);
                });
            }
        });

        // 각 release의 characters를 순회하며 5성 limit: false 캐릭터 찾기
        releases.forEach((release) => {
            release.characters.forEach((charName) => {
                const charInfo = charData[charName];
                if (!charInfo) return;

                // 5성이고 limit: false이고 release_order가 0 또는 1이 아닌 경우만
                if (charInfo.rarity === 5 && charInfo.limit === false && charInfo.release_order !== 1 && charInfo.release_order !== 0) {
                    if (!release.date) return;
                    const codename = charInfo.codename || charName;

                    // 이미 메뉴얼로 작성된 codename은 건너뛰기
                    if (manualGoldTicketCodenames.has(codename)) return;

                    const releaseDate = parseDate(release.date);
                    const unlockDate = new Date(releaseDate);
                    unlockDate.setDate(unlockDate.getDate() + GOLD_TICKET_DELAY_DAYS);

                    // unlockDate에 가장 가까운 release 찾기
                    let closestRelease = null;
                    let minDiff = Infinity;

                    releases.forEach((r) => {
                        // 메뉴얼로 작성된 release는 건너뛰기
                        if (manualGoldTicketReleases.has(r)) return;
                        if (!r.date) return;

                        const rDate = parseDate(r.date);
                        const diff = Math.abs(rDate.getTime() - unlockDate.getTime());
                        if (diff < minDiff && rDate >= releaseDate) {
                            minDiff = diff;
                            closestRelease = r;
                        }
                    });

                    if (closestRelease && closestRelease !== release) {
                        // goldTicketUnlocks 배열 초기화
                        if (!closestRelease.goldTicketUnlocks) {
                            closestRelease.goldTicketUnlocks = [];
                        }

                        // 중복 체크 및 메뉴얼 작성 여부 재확인
                        if (!closestRelease.goldTicketUnlocks.includes(codename) && !manualGoldTicketCodenames.has(codename)) {
                            closestRelease.goldTicketUnlocks.push(codename);
                            // 자동 추가된 것임을 표시
                            if (!closestRelease.goldTicketUnlocksAuto) {
                                closestRelease.goldTicketUnlocksAuto = [];
                            }
                            closestRelease.goldTicketUnlocksAuto.push(codename);
                        }
                    }
                }
            });
        });

        return releases;
    }

    // Get character display name based on language
    function getCharacterName(charName) {
        const charData = window.characterData?.[charName];
        if (!charData) return charName;

        const lang = getScheduleLang();
        if (lang === 'en' && charData.name_en) return window.LufelSpanishNames?.character(charData.name_en) ?? charData.name_en;
        if (lang === 'jp' && charData.name_jp) return charData.name_jp;
        return charData.name || charName;
    }

    function getLocalizedCharacterTerm(term, displayTerm) {
        if (displayTerm && !window.__LUFEL_SPANISH_PAGE__) return displayTerm;
        if (!term) return term;

        try {
            if (window.I18nService && typeof window.I18nService.translateTerm === 'function') {
                return window.I18nService.translateTerm(term) || term;
            }
        } catch (_) { }

        return term;
    }

    function escapeAttribute(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    // Get position icon path
    function getPositionIcon(position) {
        return `${BASE_URL}/assets/img/character-cards/직업_${position}.png`;
    }

    // Get element icon path
    function getElementIcon(element) {
        return `${BASE_URL}/assets/img/character-cards/속성_${element}.png`;
    }

    function getLimitIconPath(isLimit) {
        return `${BASE_URL}/assets/img/character-detail/${isLimit ? 'limit.png' : 'limit_non.png'}`;
    }

    function renderLimitTransitionBadge(transitions) {
        if (!Array.isArray(transitions) || transitions.length === 0) {
            return '';
        }

        return transitions.map((transition) => {
            if (!transition || !Array.isArray(transition.characters) || transition.characters.length === 0) {
                return '';
            }

            const fromLabel = transition.from ? t('limitStateLimited') : t('limitStateStandard');
            const toLabel = transition.to ? t('limitStateLimited') : t('limitStateStandard');
            const labelText = transition.from === true && transition.to === false
                ? t('limitTransitionLimitedToStandard')
                : `${fromLabel} → ${toLabel}`;

            const characterIconsHtml = transition.characters.map((charName) => {
                const displayName = getCharacterName(charName);
                return `
                    <a ${characterDetailAttributes(charName)} class="limit-transition-character-link" onclick="event.stopPropagation();" title="${displayName}">
                        <img
                            class="limit-transition-character-icon"
                            ${TierImages.attributes(`${BASE_URL}/assets/img/tier/${charName}.webp`, '20px')}
                            alt="${displayName}"
                            title="${displayName}"
                            onerror="this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/character-cards/card_skeleton.webp'"
                        />
                    </a>
                `;
            }).join('');

            return `
                <div class="content-badge limit-transition-badge" title="${t('limitTransitionTitle')}: ${labelText}">
                    <img class="limit-transition-state-icon" src="${getLimitIconPath(transition.from)}" alt="${fromLabel}" title="${fromLabel}">
                    <span class="limit-transition-arrow" aria-hidden="true">
                        <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M4 10H15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                            <path d="M10.5 5L16 10L10.5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </span>
                    <img class="limit-transition-state-icon" src="${getLimitIconPath(transition.to)}" alt="${toLabel}" title="${toLabel}">
                    <div class="limit-transition-characters">
                        ${characterIconsHtml}
                    </div>
                </div>
            `;
        }).join('');
    }

    // Render character item with click to navigate
    function renderCharacter(charName, clickDisabled = false) {
        const charData = window.characterData?.[charName];
        if (!charData) {
            return `<div class="character-item"><span class="character-name">${charName}</span></div>`;
        }

        const displayName = getCharacterName(charName);
        const sourceCodename = (window.CharacterDataUtils && typeof window.CharacterDataUtils.getDisplayCodename === 'function')
            ? window.CharacterDataUtils.getDisplayCodename(charData, getScheduleLang())
            : ((getScheduleLang() === 'en' && charData.codename_en) ? charData.codename_en : (charData.codename || ''));
        const codename = window.LufelSpanishNames?.codename(sourceCodename) ?? sourceCodename;
        const rarity = charData.rarity || 5;
        const isLimit = charData.limit || false;
        const position = charData.position;
        const element = charData.element;
        const positionLabel = getLocalizedCharacterTerm(position, charData.position_display);
        const elementLabel = getLocalizedCharacterTerm(element, charData.element_display);
        const positionLabelAttr = escapeAttribute(positionLabel);
        const elementLabelAttr = escapeAttribute(elementLabel);

        // Build rarity stars HTML
        const starHtml = rarity == 5 && isLimit
            ? '<span class="rarity-star star5-limit">★★★★★</span>'
            : `<span class="rarity-star">${'★'.repeat(rarity)}</span>`;

        // Codename HTML (작고 흐리게)
        const codenameHtml = codename
            ? `<span class="character-codename">${codename}</span>`
            : '';
        const disabledClass = clickDisabled ? ' click-disabled' : '';
        const tag = clickDisabled ? 'div' : 'a';
        const linkAttrs = clickDisabled ? '' : ` ${characterDetailAttributes(charName)}`;

        return `
            <${tag} class="character-item${disabledClass}"${linkAttrs} title="${displayName}">
                <img 
                    class="character-avatar" 
                    ${TierImages.attributes(`${BASE_URL}/assets/img/tier/${charName}.webp`, '48px')}
                    alt="${displayName}"
                    onerror="this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/character-cards/card_skeleton.webp'"
                />
                <div class="character-info">
                    <span class="character-name">${displayName}</span>
                    ${codenameHtml}
                    <div class="character-meta">
                        ${position ? `<img class="position-icon" ${ResponsiveImages.attributes(getPositionIcon(position), '14px')} alt="${positionLabelAttr}" title="${positionLabelAttr}">` : ''}
                        ${element ? `<img class="element-icon" ${ResponsiveImages.attributes(getElementIcon(element), '14px')} alt="${elementLabelAttr}" title="${elementLabelAttr}">` : ''}
                        ${starHtml}
                    </div>
                </div>
            </${tag}>
        `;
    }

    function renderRevelationItem(revelationName, extraClass = '') {
        const koreanName = getKoreanRevelationName(revelationName);
        const sourceName = getLocalizedRevelationName(revelationName);
        const localizedName = window.esRevelationText?.names[koreanName] || sourceName;
        const tooltipData = getRevelationTooltipData(revelationName);
        const tooltipAttr = tooltipData ? `data-tooltip="${tooltipData}"` : '';
        const tooltipClass = tooltipData ? 'tooltip-text' : '';

        return `
            <div class="revelation-item ${extraClass} ${tooltipClass}" ${tooltipAttr}>
                <img class="revelation-icon" ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/revelation/${koreanName}.webp`, extraClass === 'rev-set-item' ? '20px' : '24px')} alt="${localizedName}" title="${localizedName}" onerror="this.onerror=null; this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/placeholder.png';">
                <span class="revelation-name">${localizedName}</span>
            </div>
        `;
    }

    // Render release card
    function renderReleaseCard(release) {
        const status = getStatus(release.date);
        const statusLabel = t(status);
        const daysText = getDaysText(release.date);
        const pendingDate = isSchedulePending(release);
        const dateHtml = pendingDate
            ? `<span class="release-date">${t('schedulePendingDate', '[예정]')}</span>`
            : `<span class="release-date">${formatDate(release.date)} · ${daysText}</span>`;

        const charactersHtml = release.characters
            .map(char => renderCharacter(char, release.click_disable === true))
            .join('');

        const spanishNote = window.__LUFEL_SPANISH_PAGE__ && window.SCHEDULE_ES_TEXT?.[release.note];
        const noteText = release.noteKey ? t(release.noteKey) : spanishNote || release.note;
        const noteHtml = noteText
            ? `<div class="release-note">${noteText}</div>`
            : '';

        // 버전이 '?'이거나 없으면 버전 배지 숨김
        const versionBadgeHtml = release.version && release.version !== '?'
            ? `<span class="version-badge">v${release.version}</span>`
            : '';

        return `
            <div class="release-card status-${status}" data-status="${status}">
                <div class="timeline-node"></div>
                <div class="card-content section-card-cut">
                    <div class="card-header">
                        <div class="version-info">
                            ${versionBadgeHtml}
                            ${dateHtml}
                        </div>
                        <span class="status-badge ${status}">${statusLabel}</span>
                    </div>
                    <div class="character-list-wrapper">
                        <div class="character-list">
                            ${charactersHtml}
                        </div>
                        ${renderReleaseDetails(release, status)}
                    </div>
                    ${noteHtml}
                </div>
            </div>
        `;
    }

    let pendingDetails = [];
    const readyDetails = new Set();

    function detailSlot(release, kind, render) {
        if (readyDetails.has(kind)) return render(release);
        const index = pendingDetails.push(release) - 1;
        return `<template data-schedule-details="${kind}" data-release-index="${index}"></template>`;
    }

    async function prepareDetails(kind, load, render) {
        try {
            await load();
        } catch (error) {
            console.warn('Schedule detail data unavailable:', kind, error);
        }
        // Render from the current filter/server; loaders provide the existing fallbacks when offline.
        readyDetails.add(kind);
        const visible = [], remaining = [];
        for (const marker of document.querySelectorAll(`template[data-schedule-details="${kind}"]`)) {
            const rect = marker.closest('.release-card').getBoundingClientRect();
            const near = !marker.closest('[inert]') && rect.bottom >= -200 && rect.top <= window.innerHeight + 200;
            (near ? visible : remaining).push([marker, pendingDetails[Number(marker.dataset.releaseIndex)]]);
        }
        if (readyDetails.size === 3) pendingDetails = [];
        function populate(entries) {
            for (const [marker, release] of entries) {
                if (!marker.isConnected) continue;
                marker.insertAdjacentHTML('beforebegin', render(release));
                marker.remove();
            }
            if (kind === 'revelation' && entries.length) bindScheduleTooltips();
        }
        populate(visible);
        if (remaining.length) requestAnimationFrame(() => populate(remaining));
    }

    function renderReleaseDetails(release, status) {
        // 콜라보 이벤트 아이콘 (v0.0 제외)
        let collaboIconHtml = '';
        if (release.version !== '0.0' && release.schedulePending !== true) {
            const charData = window.characterData || {};
            let hasP5 = false;
            let hasP5R = false;
            let hasP3 = false;
            const hasP3P = release.collaboration === 'p3p';
            const p3pLabels = hasP3P ? getP3PCollaborationLabels() : null;

            release.characters.forEach(charName => {
                const char = charData[charName];
                if (char) {
                    if (char.persona5) {
                        if (charName === '카스미' || charName === '아케치') {
                            hasP5R = true;
                        } else {
                            hasP5 = true;
                        }
                    }
                    if (char.persona3) {
                        hasP3 = true;
                    }
                }
            });

            // 언어별 콜라보 설명 (출시 콘텐츠 명시)
            if (hasP3P) {
                collaboIconHtml = `
                    <div class="content-badge collabo-badge">
                        <img class="content-icon p3p-icon" src="${BASE_URL}/apps/schedule/p3p.png" alt="P3P" title="${p3pLabels.title}">
                        <span class="content-label">${p3pLabels.description}</span>
                    </div>
                `;
            } else if (hasP5R) {
                collaboIconHtml = `
                    <div class="content-badge collabo-badge">
                        <img class="content-icon" src="${BASE_URL}/apps/schedule/p5r.png" alt="P5R" title="${t('collaboP5rTitle')}">
                        <span class="content-label">${t('collaboP5rDesc')}</span>
                    </div>
                `;
            } else if (hasP5) {
                collaboIconHtml = `
                    <div class="content-badge collabo-badge">
                        <img class="content-icon" src="${BASE_URL}/apps/schedule/p5.png" alt="P5" title="${t('collaboP5Title')}">
                        <span class="content-label">${t('collaboP5Desc')}</span>
                    </div>
                `;
            } else if (hasP3) {
                collaboIconHtml = `
                    <div class="content-badge collabo-badge">
                        <img class="content-icon" src="${BASE_URL}/apps/schedule/p3r.png" alt="P3R" title="${t('collaboP3rTitle')}">
                        <span class="content-label">${t('collaboP3rDesc')}</span>
                    </div>
                `;
            }
        }

        // 메인 스토리 표시 (main-story 필드 사용)
        let mainStoryHtml = '';
        const mainStoryValue = release['main-story'] || release.main_story;
        if (mainStoryValue) {
            const mainStoryName = release.mainStoryNames?.[getScheduleLang()];
            const mainStoryLabel = `${t('mainStoryPrefix')} ${mainStoryValue}`;
            mainStoryHtml = `
                <div class="content-badge main-story-badge">
                    <img class="content-icon" src="${BASE_URL}/apps/schedule/palace.png" alt="${t('mainStoryPrefix')}" title="${t('mainStoryTitle')}">
                    <span class="content-label">${mainStoryName ? `${mainStoryLabel} · ${mainStoryName}` : mainStoryLabel}</span>
                </div>
            `;
        }

        // Summer Event 표시 (summer 필드 사용)
        let summerHtml = '';
        if (release.summer === true) {
            summerHtml = `
                <div class="content-badge summer-badge">
                    <img class="content-icon" src="${BASE_URL}/apps/schedule/summer.png" alt="${t('summerEventDesc')}" title="${t('summerEventTitle')}">
                    <span class="content-label">${t('summerEventDesc')}</span>
                </div>
            `;
        }

        const limitTransitionHtml = renderLimitTransitionBadge(release.limitTransitions);

        // Gold Ticket Unlock 표시 (goldTicketUnlocks 필드 사용)
        let goldTicketHtml = '';
        if (release.goldTicketUnlocks && Array.isArray(release.goldTicketUnlocks) && release.goldTicketUnlocks.length > 0) {
            // 자동 추가된 것인지 확인 (모든 항목이 자동 추가된 경우에만 Predict 표시)
            const autoUnlocks = release.goldTicketUnlocksAuto && Array.isArray(release.goldTicketUnlocksAuto) ? release.goldTicketUnlocksAuto : [];
            const allAuto = autoUnlocks.length > 0 && autoUnlocks.length === release.goldTicketUnlocks.length &&
                release.goldTicketUnlocks.every(codename => autoUnlocks.includes(codename));

            // 미래 일정인 경우에도 Predict 표시 (수동 입력 포함)
            const isFuture = status === 'upcoming' || status === 'future';
            const labelText = (allAuto || isFuture) ? t('goldTicketPredict') : t('goldTicketDesc');

            // codename으로 캐릭터 찾기
            const charData = window.characterData || {};
            // 첫 번째 캐릭터의 URL을 뱃지 전체 링크로 사용
            let firstCharName = '';

            const characterIcons = release.goldTicketUnlocks.map(codename => {
                // codename으로 캐릭터 찾기
                let charName = null;
                for (const [name, info] of Object.entries(charData)) {
                    if (info.codename === codename) {
                        charName = name;
                        break;
                    }
                }

                if (charName) {
                    firstCharName ||= charName;

                    // 뱃지 전체가 링크이므로 내부는 이미지 태그만 반환 (a 태그 제거)
                    return `<img class="gold-ticket-character-icon" ${TierImages.attributes(`${BASE_URL}/assets/img/tier/${charName}.webp`, '20px')} alt="${codename}" title="${codename}" onerror="this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/character-cards/card_skeleton.webp'">`;
                }
                return '';
            }).filter(icon => icon).join('');

            // 첫 번째 캐릭터 URL이 있으면 a 태그로, 없으면 div 태그 사용
            const badgeTag = firstCharName ? 'a' : 'div';
            const badgeHref = firstCharName ? characterDetailAttributes(firstCharName) : '';
            const badgeClick = firstCharName ? `onclick="event.stopPropagation();"` : '';
            const badgeStyle = firstCharName ? 'style="text-decoration: none; color: inherit; cursor: pointer;"' : '';

            goldTicketHtml = `
                <${badgeTag} ${badgeHref} class="content-badge gold-ticket-badge" ${badgeClick} ${badgeStyle}>
                    <img class="gold-ticket-icon" src="${BASE_URL}/assets/img/character-detail/limit_non.png" alt="${t('goldTicketTitle')}" title="${t('goldTicketTitle')}">
                    ${characterIcons}
                    <span class="content-label">${labelText}</span>
                </${badgeTag}>
            `;
        }

        // Mindscape Core 표시 (mindscape_core 필드 사용)
        let mindscapeCoreHtml = '';
        if (release.mindscape_core && Array.isArray(release.mindscape_core) && release.mindscape_core.length > 0) {
            const mindscapeCoreListHtml = release.mindscape_core.map(charName => {
                const displayName = getCharacterName(charName);

                return `
                    <a ${characterDetailAttributes(charName)} class="mindscape-core-item" style="cursor: pointer;" onclick="event.stopPropagation();">
                        <img class="mindscape-core-icon" ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/character-detail/innate/core.png`, '20px')} alt="${t('coreLabel')}" title="${t('coreLabel')}">
                        <img class="mindscape-core-character-icon" ${TierImages.attributes(`${BASE_URL}/assets/img/tier/${charName}.webp`, '20px')} alt="${displayName}" title="${displayName}" onerror="this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/character-cards/card_skeleton.webp'">
                        <span class="mindscape-core-label">LV100</span>
                    </a>
                `;
            }).join('');

            mindscapeCoreHtml = `
                <div class="mindscape-core-list">
                    ${mindscapeCoreListHtml}
                </div>
            `;
        }

        // Sync Mindscape 표시 (mindscape_sync 필드 사용)
        let mindscapeSyncHtml = '';
        if (release.mindscape_sync && Array.isArray(release.mindscape_sync) && release.mindscape_sync.length > 0) {
            const syncMindscapeLabel = t('gameTerms.syncMindscape', t('characterSyncMindscapeButton', '싱크로 심상'));
            const mindscapeSyncListHtml = release.mindscape_sync.map(charName => {
                const displayName = getCharacterName(charName);
                return `
                    <a ${characterDetailAttributes(charName)} class="mindscape-sync-character-link" onclick="event.stopPropagation();" title="${displayName}">
                        <img class="mindscape-sync-character-icon" ${TierImages.attributes(`${BASE_URL}/assets/img/tier/${charName}.webp`, '20px')} alt="${displayName}" title="${displayName}" onerror="this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/character-cards/card_skeleton.webp'">
                        <span class="mindscape-sync-character-name">${displayName}</span>
                    </a>
                `;
            }).join('');

            mindscapeSyncHtml = `
                <div class="content-badge mindscape-sync-badge" title="${syncMindscapeLabel}">
                    <span class="content-label mindscape-sync-label">${syncMindscapeLabel}</span>
                    <div class="mindscape-sync-characters">
                        ${mindscapeSyncListHtml}
                    </div>
                </div>
            `;
        }

        // Attribute Mindscape 표시 (mindscape_nature 필드 사용)
        let mindscapeNatureHtml = '';
        if (release.mindscape_nature) {
            const mindscapeNatureLabel = t('gameTerms.mindscapeNature', '속성 심상');
            mindscapeNatureHtml = `
                <div class="content-badge mindscape-nature-badge" title="${mindscapeNatureLabel}">
                    <img class="content-icon mindscape-nature-icon" src="${BASE_URL}/assets/img/character-detail/innate/item-302069.png" alt="${mindscapeNatureLabel}" title="${mindscapeNatureLabel}">
                    <span class="content-label mindscape-nature-label">${mindscapeNatureLabel}</span>
                </div>
            `;
        }

        return `
                        ${release.persona?.length ? detailSlot(release, 'persona', renderSchedulePersonas) : ''}
                        <div class="badges-group">
                            ${collaboIconHtml}
                            ${mainStoryHtml}
                            ${summerHtml}
                            ${goldTicketHtml}
                            ${release.weapon?.length || release.weapon_stamp?.length ? detailSlot(release, 'weapon', renderScheduleWeapons) : ''}
                            ${release.revelation?.length || release.rev_set?.length || release.revelation_rework?.length ? detailSlot(release, 'revelation', renderScheduleRevelations) : ''}
                            ${mindscapeCoreHtml}
                            ${mindscapeSyncHtml}
                            ${mindscapeNatureHtml}
                            ${limitTransitionHtml}
                        </div>
        `;
    }

    function renderScheduleWeapons(release) {
        // Weapon 표시 (weapon 필드 사용)
        let weaponHtml = '';
        const hasWeapons = release.weapon && Array.isArray(release.weapon) && release.weapon.length > 0;
        const hasWeaponStamps = release.weapon_stamp && Array.isArray(release.weapon_stamp) && release.weapon_stamp.length > 0;

        if (hasWeapons || hasWeaponStamps) {
            // Merge both arrays so stamp-only weapons also render as pills.
            const weaponsToShow = [...new Set([
                ...(hasWeapons ? release.weapon : []),
                ...(hasWeaponStamps ? release.weapon_stamp : [])
            ])];
            const weaponListHtml = weaponsToShow.map(weaponName => {
                const localizedName = getLocalizedWeaponName(weaponName);
                const hasStamp = hasWeaponStamps && release.weapon_stamp.includes(weaponName);

                // Check if weapon data exists (if not, disable click and hover)
                const hasWeaponData = weaponsData && weaponsData[weaponName];
                const clickable = hasWeaponData;
                const cursorStyle = clickable ? 'cursor: pointer;' : 'cursor: default;';
                const dataAttrs = clickable ? `data-weapon-id="${weaponName}" data-weapon-image="${BASE_URL}/assets/img/wonder-weapon/${weaponName}.webp" data-weapon-name="${localizedName}"` : '';
                const noHoverClass = clickable ? '' : 'weapon-item-no-hover';

                const weaponImageUrl = `${BASE_URL}/assets/img/wonder-weapon/${weaponName}.webp`;
                const stampAttr = hasStamp ? 'data-weapon-has-stamp="true"' : '';
                // Weapon click handler (Prevent modal, go to link) -> a 태그로 변경
                const tag = clickable ? 'a' : 'div';
                const hrefAttr = clickable ? `href="${buildWonderWeaponUrl(weaponName)}"` : '';
                const onClickAttr = clickable ? `onclick="event.stopPropagation();"` : '';
                const lightningStampLabel = t('labelLightningStamp');

                return `
                    <${tag} class="weapon-item ${noHoverClass}" ${dataAttrs} ${stampAttr} style="${cursorStyle}" ${hrefAttr} ${onClickAttr}>
                        ${hasStamp ? `<img class="weapon-stamp-icon" src="${BASE_URL}/assets/img/wonder-weapon/lightning_stamp.png" alt="${lightningStampLabel}" title="${lightningStampLabel}">` : ''}
                        <img class="weapon-icon" src="${weaponImageUrl}" alt="${localizedName}" title="${localizedName}" onerror="this.src='${BASE_URL}/assets/img/placeholder.png';">
                        <span class="weapon-name">${localizedName}</span>
                    </${tag}>
                `;
            }).join('');

            weaponHtml = `
                <div class="weapon-list">
                    ${weaponListHtml}
                </div>
            `;
        }

        return weaponHtml;
    }

    function renderScheduleRevelations(release) {
        // Revelation 표시 (revelation 필드 사용)
        let revelationHtml = '';
        if (release.revelation && Array.isArray(release.revelation) && release.revelation.length > 0) {
            const revelationListHtml = release.revelation.map(revelationName => renderRevelationItem(revelationName)).join('');

            revelationHtml = `
                <div class="revelation-list">
                    ${revelationListHtml}
                </div>
            `;
        }

        // Revelation set effect addition 표시 (rev_set 필드 사용)
        let revelationSetHtml = '';
        if (release.rev_set && Array.isArray(release.rev_set) && release.rev_set.length > 0) {
            const revelationSetListHtml = release.rev_set.map(revelationName => renderRevelationItem(revelationName, 'rev-set-item')).join('');

            revelationSetHtml = `
                <div class="content-badge rev-set-list" title="${t('revelationSetEffectAdded')}">
                    <span class="content-label rev-set-label">${t('revelationSetEffectAdded')}</span>
                    <div class="rev-set-items">
                        ${revelationSetListHtml}
                    </div>
                </div>
            `;
        }

        let revelationReworkHtml = '';
        if (Array.isArray(release.revelation_rework) && release.revelation_rework.length > 0) {
            const items = release.revelation_rework.map(name => renderRevelationItem(name, 'rev-set-item')).join('');
            revelationReworkHtml = `<div class="content-badge rev-set-list" title="${t('revelationSetEffectChanged')}">
                <span class="content-label rev-set-label">${t('revelationSetEffectChanged')}</span>
                <div class="rev-set-items">${items}</div>
            </div>`;
        }

        return revelationHtml + revelationSetHtml + revelationReworkHtml;
    }

    function renderSchedulePersonas(release) {
        // 페르소나 표시 (persona 필드 사용) - character-list와 뱃지 사이에 배치
        let personaHtml = '';
        if (release.persona && Array.isArray(release.persona) && release.persona.length > 0) {
            const personaListHtml = release.persona.map(personaName => {
                // 이름 끝의 ! 표시 여부에 따라 하이라이트 적용
                const hasHighlight = /!+$/.test(personaName);
                const cleanPersonaName = personaName.replace(/!+$/, '');
                const localizedName = getLocalizedPersonaName(cleanPersonaName);

                // 사악한 프로스트는 링크 막기
                const isBlackFrost = cleanPersonaName === '사악한 프로스트' || cleanPersonaName === 'Black Frost' || cleanPersonaName === 'ジャアクフロスト';
                const personaPageUrl = isBlackFrost ? '#' : buildPersonaUrl(cleanPersonaName);

                // CSV에서 combination 및 rank 정보 가져오기
                const personaData = personaCsvMap && personaCsvMap[cleanPersonaName] ? personaCsvMap[cleanPersonaName] : null;
                const rank = personaData ? personaData.rank : '';
                const combinations = personaData ? [
                    personaData.combination1,
                    personaData.combination2,
                    personaData.combination3
                ].filter(c => c) : [];

                // EVENT 체크
                const hasEvent = combinations.some(c => /^EVENT$/i.test(c));

                // rainbow+ 체크
                const rainbowMatch = combinations.find(c => /^rainbow\+(\d+)$/i.test(c));
                const rainbowNum = rainbowMatch ? rainbowMatch.match(/^rainbow\+(\d+)$/i)[1] : null;

                // 이미지 처리
                const imgElement = `
                    <img 
                        ${ResponsiveImages.attributes(`${BASE_URL}/assets/img/persona/${cleanPersonaName}.webp`, '(max-width: 768px) 40px, 48px')}
                        alt="${localizedName}"
                        onerror="this.onerror=null; this.removeAttribute('srcset'); this.src='${BASE_URL}/assets/img/placeholder.png';"
                    />
                `;

                // EVENT 및 rainbow+ 표시
                let extraInfoHtml = '';
                if (hasEvent) {
                    extraInfoHtml += `<span class="persona-event-label">${window.__LUFEL_SPANISH_PAGE__ ? 'EVENTO' : 'EVENT'}</span>`;
                }
                if (rainbowNum) {
                    const iconNameKr = '와일드 엠블럼 무지개';
                    extraInfoHtml += `
                        <span class="persona-emblem">
                            <img class="persona-emblem-icon" src="${BASE_URL}/apps/persona/persona_icon/${encodeURIComponent(iconNameKr)}.png" alt="${iconNameKr}" />
                            <span class="persona-emblem-num">${rainbowNum}</span>
                        </span>
                    `;
                }

                // Rank 아이콘
                const rankIconHtml = rank
                    ? `<img class="persona-grade-img" src="${BASE_URL}/assets/img/persona/persona-grade${rank}.webp" alt="${window.__LUFEL_SPANISH_PAGE__ ? 'Rango' : 'Grade'} ${rank}" />`
                    : '';

                // persona-item 전체 클릭 가능하게 (사악한 프로스트 제외)
                const onClickHandler = isBlackFrost
                    ? ''
                    : `onclick="window.open('${personaPageUrl}', '_blank');"`;
                const noHoverClass = isBlackFrost ? 'persona-item-no-hover' : '';

                return `
                    <div class="persona-item ${hasHighlight ? 'super-highlight' : ''} ${noHoverClass}" ${onClickHandler} title="${localizedName}">
                        ${imgElement}
                        <div class="persona-info">
                            <div class="persona-name-wrapper">
                                <span class="persona-name">${localizedName}</span>
                                ${rankIconHtml}
                            </div>
                            ${extraInfoHtml ? `<div class="persona-extra-info">${extraInfoHtml}</div>` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            personaHtml = `
                <div class="persona-list">
                    ${personaListHtml}
                </div>
            `;
        }

        return personaHtml;
    }

    // Get all anniversary events (past and future)
    function getAllAnniversaryEvents() {
        return [...window.ReleaseScheduleData.anniversaryEvents].sort((a, b) => new Date(a.date) - new Date(b.date));
    }

    // Render anniversary event
    function renderAnniversaryEvent(event) {
        const eventDate = parseDate(event.date);
        const daysText = getDaysText(event.date);

        // Get localized event name
        let localizedName = event.name;
        if (event.type === 'debut') localizedName = event.server === 'global' ? t('anniversaryGlobalDebut') : t('anniversaryCnDebut');
        else if (event.type === 'half') localizedName = event.server === 'global' ? t('anniversaryGlobalHalf') : t('anniversaryCnHalf');
        else if (event.type === 'first') localizedName = event.server === 'global' ? t('anniversaryGlobalFirst') : t('anniversaryCnFirst');
        else if (event.type === 'onehalf') localizedName = event.server === 'global' ? t('anniversaryGlobalOneHalf') : t('anniversaryCnOneHalf');
        else if (event.type === 'second') localizedName = event.server === 'global' ? t('anniversaryGlobalSecond') : t('anniversaryCnSecond');
        else if (event.type === 'twohalf') localizedName = t('anniversaryCnTwoHalf');
        else if (event.type === 'third') localizedName = t('anniversaryCnThird');
        else if (event.type === 'persona30th') localizedName = t('anniversaryPersona30th');

        if (!localizedName || localizedName === event.type) {
            localizedName = event.name;
        }

        // Server icon
        const anniversaryLabel = t('anniversary');
        const serverIcon = `<img class="server-icon" src="${BASE_URL}/apps/schedule/aniver.png" alt="${anniversaryLabel}" title="${anniversaryLabel}">`;

        return `
            <div class="release-card status-${getStatus(event.date)}" data-status="${getStatus(event.date)}">
                <div class="timeline-node"></div>
                <div class="card-content section-card-cut">
                    <div class="card-header">
                        <div class="version-info">
                            <span class="release-date">${formatDate(event.date)} · ${daysText}</span>
                        </div>
                        <span class="status-badge ${getStatus(event.date)}">${t(getStatus(event.date))}</span>
                    </div>
                    <div class="character-list-wrapper">
                        <div class="anniversary-event">
                            <div class="anniversary-info">
                                ${serverIcon}
                                <span class="anniversary-name">${localizedName}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // Render year divider
    function renderYearDivider(year) {
        return `
            <div class="year-divider">
                <span class="year-label">${year}</span>
            </div>
        `;
    }

    // Render current banner info
    function renderCurrentBanner(releases) {
        const container = document.getElementById('current-banner');
        if (!container) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Find current release
        const currentRelease = releases.find(r => r.date && getStatus(r.date) === 'current');

        // Find next upcoming release
        const upcomingReleases = releases.filter(r => {
            if (!r.date) return false;
            const releaseDate = parseDate(r.date);
            return releaseDate > today;
        });
        const nextRelease = upcomingReleases.length > 0 ? upcomingReleases[0] : null;
        window.LufelNavigationPrefetch?.prepareCharacterPrefetch(() =>
            [currentRelease, nextRelease].flatMap(release => release?.characters ?? [])
        );

        let currentHtml = '';
        let nextHtml = '';

        // Current banner
        if (currentRelease) {
            const firstChar = currentRelease.characters[0];
            const charNames = currentRelease.characters.map(c => getCharacterName(c)).join(', ');
            const charImgSrc = `${BASE_URL}/assets/img/tier/${firstChar}.webp`;

            currentHtml = `
                <div class="banner-item current-info">
                    <div class="banner-label">${t('currentBanner')}</div>
                    <div class="banner-character">
                        <img class="banner-char-avatar" ${TierImages.attributes(charImgSrc, '40px')} alt="${charNames}" onerror="this.style.display='none'">
                        <span class="banner-char-name">${charNames}</span>
                    </div>
                </div>
            `;
        }

        // Next release
        if (nextRelease) {
            const nextDate = parseDate(nextRelease.date);
            const diffDays = Math.ceil((nextDate - today) / (1000 * 60 * 60 * 24));
            const firstNextChar = nextRelease.characters[0];
            const nextCharNames = nextRelease.characters.map(c => getCharacterName(c)).join(', ');
            const nextCharImgSrc = `${BASE_URL}/assets/img/tier/${firstNextChar}.webp`;

            nextHtml = `
                <div class="banner-item next-release">
                    <div class="banner-label">${t('nextRelease')}</div>
                    <div class="banner-character">
                        <img class="banner-char-avatar" ${TierImages.attributes(nextCharImgSrc, '40px')} alt="${nextCharNames}" onerror="this.style.display='none'">
                        <span class="banner-char-name">${nextCharNames}</span>
                    </div>
                    <div class="banner-countdown">${window.__LUFEL_SPANISH_PAGE__ ? getDaysText(nextRelease.date) : diffDays + ' ' + t('daysLeft')}</div>
                </div>
            `;
        }

        if (!currentHtml && !nextHtml) {
            container.style.display = 'none';
            return;
        }

        container.style.display = '';
        container.innerHTML = currentHtml + nextHtml;
    }

    const SCHEDULE_INLINE_AD_INTERVAL = 10;

    function renderScheduleInlineAd(group, index) {
        const safeGroup = String(group || 'all').replace(/[^a-z0-9-]/gi, '-').toLowerCase();
        const id = `schedule-${safeGroup}-incontent-${index}`;

        return `
            <div class="nitro-ad-container nitro-ad-container--incontent schedule-inline-ad nitro-ad-container--with-placeholder">
                <div class="nitro-ad-slot-frame">
                    <div id="${id}" class="nitro-ad-slot" data-nitro-ad data-nitro-format="incontent" data-nitro-render-visible-only="true"></div>
                    <div class="nitro-ad-placeholder" data-nitro-ad-placeholder aria-hidden="true">
                        <span data-i18n="footer.advertisement">Advertisement</span>
                    </div>
                </div>
            </div>
        `;
    }

    function renderTimelineItems(items, adGroup, includeAd = true) {
        let html = '';
        let currentYear = null;
        let renderedCount = 0;

        items.forEach((item, itemIndex) => {
            const itemYear = getScheduleYearLabel(item);
            if (itemYear !== currentYear) {
                currentYear = itemYear;
                html += renderYearDivider(currentYear);
            }

            html += item.server
                ? renderAnniversaryEvent(item)
                : renderReleaseCard(item);
            renderedCount += 1;

            const hasFollowingCard = itemIndex < items.length - 1;
            if (includeAd && hasFollowingCard && renderedCount === SCHEDULE_INLINE_AD_INTERVAL) {
                html += renderScheduleInlineAd(adGroup, 1);
            }
        });

        return html;
    }

    function initializeScheduleAds() {
        window.requestAnimationFrame(() => {
            if (window.LufelNitroAds && typeof window.LufelNitroAds.initializePlacements === 'function') {
                window.LufelNitroAds.initializePlacements();
            }
        });
    }

    // Render timeline
    function renderTimeline(releases, filter = 'all') {
        const container = document.getElementById('timeline-container');
        if (!container) return;

        pendingDetails = [];

        // Get all anniversary events
        const anniversaryEvents = getAllAnniversaryEvents();

        // Separate anniversary events by status
        const releasedAnniversaries = anniversaryEvents.filter(event => getStatus(event.date) === 'released');
        const nonReleasedAnniversaries = anniversaryEvents.filter(event => getStatus(event.date) !== 'released');

        // Separate releases by status
        const releasedReleases = releases.filter(r => r.date && getStatus(r.date) === 'released');
        const nonReleasedReleases = releases.filter(r => !r.date || getStatus(r.date) !== 'released');

        // Apply filter
        let filteredReleases;
        if (filter === 'all') {
            filteredReleases = releases;
        } else if (filter === 'released') {
            filteredReleases = releasedReleases;
        } else {
            filteredReleases = releases.filter(r => getStatus(r.date) === filter);
        }

        if (filteredReleases.length === 0 && anniversaryEvents.length === 0) {
            container.innerHTML = `<div class="empty-state">${t('noCharacters')}</div>`;
            return;
        }

        let html = '';

        // If showing all, render released as collapsible section
        if (filter === 'all' && (releasedReleases.length > 0 || releasedAnniversaries.length > 0)) {
            const totalReleasedCount = releasedReleases.length + releasedAnniversaries.length;

            html += `
                <div class="released-section">
                    <div class="released-content" id="released-content" inert>
            `;

            // Combine released releases and released anniversaries, sort by date
            const allReleasedItems = [...releasedReleases, ...releasedAnniversaries];
            allReleasedItems.sort(compareScheduleItems);

            html += renderTimelineItems(allReleasedItems, 'released', false);

            html += `
                    </div>
                    <button class="released-toggle-btn" type="button" aria-controls="released-content" aria-expanded="false" onclick="toggleReleasedSection(this)">
                        <span class="toggle-text">${t('showReleased')}</span>
                        <span class="toggle-count">${totalReleasedCount}</span>
                        <span class="toggle-icon">+</span>
                    </button>
                </div>
            `;

            // Render non-released and non-released anniversary events together
            const allFutureEvents = [...nonReleasedReleases, ...nonReleasedAnniversaries];
            allFutureEvents.sort(compareScheduleItems);

            html += renderTimelineItems(allFutureEvents, 'future');
        } else {
            // Standard rendering for filtered view - include anniversary events for all filters
            let allEvents = [...filteredReleases];

            // Add anniversary events based on filter
            if (filter === 'released') {
                allEvents = [...allEvents, ...releasedAnniversaries];
            } else if (filter === 'upcoming' || filter === 'future' || filter === 'current') {
                allEvents = [...allEvents, ...nonReleasedAnniversaries];
            } else {
                allEvents = [...allEvents, ...anniversaryEvents];
            }

            // Sort by date
            allEvents.sort(compareScheduleItems);

            html += renderTimelineItems(allEvents, `filter-${filter}`);
        }

        container.innerHTML = html;
        initializeScheduleAds();

        bindScheduleTooltips();
    }

    function bindScheduleTooltips() {
        setTimeout(() => {
            // Manually bind tooltips for revelation items
            document.querySelectorAll('.revelation-item.tooltip-text').forEach(el => {
                if (typeof bindTooltipElement === 'function') {
                    bindTooltipElement(el);
                } else if (window.bindTooltipElement) {
                    window.bindTooltipElement(el);
                }
            });

            // Also call addTooltips if available
            if (typeof addTooltips === 'function') {
                addTooltips();
            } else if (window.addTooltips) {
                window.addTooltips();
            }
        }, 100);
    }

    // Toggle released section (expand/collapse upward while keeping current scroll anchored)
    window.toggleReleasedSection = function (btn) {
        const content = document.getElementById('released-content');
        if (!content) return;

        const isExpanded = content.classList.contains('expanded');
        const anchorTopBefore = btn.getBoundingClientRect().top;

        content.inert = isExpanded;
        btn.setAttribute('aria-expanded', String(!isExpanded));
        const toggleText = btn.querySelector('.toggle-text');
        const toggleIcon = btn.querySelector('.toggle-icon');

        content.style.transition = 'none';
        content.style.maxHeight = 'none';

        if (isExpanded) {
            content.classList.remove('expanded');
            content.style.display = 'none';
            btn.classList.remove('expanded');
            toggleText.textContent = t('showReleased');
            toggleIcon.textContent = '+';
        } else {
            content.classList.add('expanded');
            content.style.display = 'block';
            btn.classList.add('expanded');
            toggleText.textContent = t('hideReleased');
            toggleIcon.textContent = '−';
        }

        const anchorTopAfter = btn.getBoundingClientRect().top;
        const scrollDelta = anchorTopAfter - anchorTopBefore;
        if (Math.abs(scrollDelta) > 1) {
            window.scrollTo({ top: Math.max(0, window.scrollY + scrollDelta), behavior: 'instant' });
        }
    };

    // Initialize filter buttons
    function initFilters(releases, isSeaServer) {
        const filterBtns = document.querySelectorAll('.filter-btn');

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(button => {
                    const selected = button === btn;
                    button.classList.toggle('active', selected);
                    button.setAttribute('aria-pressed', String(selected));
                });

                const filter = btn.dataset.filter;
                renderTimeline(releases, filter);
            });
        });

        // Add SEA Server Mode checkbox
        const filterSection = document.querySelector('.filter-section');
        if (filterSection && !document.getElementById('seaServerCheckbox')) {
            const seaServerContainer = document.createElement('div');
            seaServerContainer.className = 'sea-server-toggle-container';
            seaServerContainer.innerHTML = `
                <label class="sea-server-label">
                    <input type="checkbox" id="seaServerCheckbox" ${isSeaServer ? 'checked' : ''}>
                    <span>${t('seaServerLabel')}</span>
                </label>
            `;

            filterSection.appendChild(seaServerContainer);

            // Add event listener for checkbox
            const checkbox = document.getElementById('seaServerCheckbox');
            if (checkbox) {
                checkbox.addEventListener('change', (e) => {
                    const isChecked = e.target.checked;

                    // Save to localStorage
                    localStorage.setItem('schedule_isSeaServer', isChecked.toString());

                    // Apply server delay
                    applyServerDelayToData(isChecked);

                    // Re-generate schedule
                    releases = generateFullSchedule(isChecked);
                    renderCurrentBanner(releases);
                    const filter = document.querySelector('.filter-btn.active')?.dataset.filter || 'all';
                    renderTimeline(releases, filter);
                });
            }
        }
    }

    // Main initialization
    async function init() {
        try {
            const charactersReady = ensureScheduleCharacterData();

            // Wait for i18n service (window.t) to be ready while data loads.
            if (typeof window.t !== 'function') {
                await new Promise(resolve => {
                    const checkI18n = setInterval(() => {
                        if (typeof window.t === 'function') {
                            clearInterval(checkI18n);
                            resolve();
                        }
                    }, 50);
                    setTimeout(() => {
                        clearInterval(checkI18n);
                        resolve();
                    }, 3000);
                });
            }

            // Data requests start before the i18n readiness wait and join here.
            await charactersReady;

            // Get SEA server preference
            const urlParams = new URLSearchParams(window.location.search);
            const isSea = urlParams.has('sea') ? urlParams.get('sea') === 'true' : localStorage.getItem('schedule_isSeaServer') === 'true';

            // Apply SEA server delay if needed
            applyServerDelayToData(isSea);

            const releases = generateFullSchedule(isSea);
            renderTimeline(releases);
            renderCurrentBanner(releases);
            initFilters(releases, isSea);
            requestAnimationFrame(() => {
                prepareDetails('weapon', loadWeaponsData, renderScheduleWeapons);
                prepareDetails('revelation', loadRevelationData, renderScheduleRevelations);
                prepareDetails('persona', loadPersonaCsv, renderSchedulePersonas);
            });
        } catch (error) {
            console.error('Schedule initialization failed:', error);
            const container = document.getElementById('timeline-container');
            if (container) {
                container.innerHTML = `<div class="empty-state">${t('loadScheduleFailed')}</div>`;
            }
        } finally {
            window.LufelPageEntrance?.finish();
            window.LufelPageLifecycle?.release('schedule');
        }
    }

    // Initialize weapon modal events
    function initWeaponModalEvents() {
        // Weapon item click events (delegated) - click on entire weapon-item
        document.addEventListener('click', function (e) {
            const weaponItem = e.target.closest('.weapon-item[data-weapon-id]');
            if (weaponItem) {
                const weaponId = weaponItem.getAttribute('data-weapon-id');
                const imageUrl = weaponItem.getAttribute('data-weapon-image');
                const weaponName = weaponItem.getAttribute('data-weapon-name');
                const hasStamp = weaponItem.getAttribute('data-weapon-has-stamp') === 'true';
                showWeaponEffect(weaponId, imageUrl, weaponName, hasStamp);
                return;
            }

            // Close modal when clicking close button
            if (e.target.closest('.weapon-effect-close')) {
                closeWeaponEffectModal();
                return;
            }

            // Close modal when clicking outside the modal content
            const modal = document.getElementById('weapon-effect-modal');
            if (modal && modal.classList.contains('show') && !e.target.closest('.weapon-effect-modal-content') && !e.target.closest('.weapon-item')) {
                closeWeaponEffectModal();
            }
        });

        // Close modal with Escape key
        document.addEventListener('keydown', function (e) {
            const modal = document.getElementById('weapon-effect-modal');
            if (e.key === 'Escape' && modal && modal.classList.contains('show')) {
                closeWeaponEffectModal();
            }
        });
    }

    // Start initialization when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
