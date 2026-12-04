// item_from.js
// 선물 아이템의 획득처 표시 및 재귀적 조합/씨앗 경로 모달

(function() {
    'use strict';

    const BASE_URL = (typeof window !== 'undefined' && window.BASE_URL) || '';

    function getI18nServiceInstance() {
        if (window.__I18nService__) return window.__I18nService__;
        if (window.I18nService) return window.I18nService;
        return null;
    }

    function getNestedValue(obj, key) {
        if (!obj || !key) return undefined;

        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            return obj[key];
        }

        if (typeof key !== 'string' || !key.includes('.')) {
            return undefined;
        }

        return key.split('.').reduce((current, part) => {
            if (current && Object.prototype.hasOwnProperty.call(current, part)) {
                return current[part];
            }
            return undefined;
        }, obj);
    }

    function getTranslationByLang(lang, key) {
        const service = getI18nServiceInstance();
        if (!service || !service.cache || !lang) return undefined;

        const pageValue = getNestedValue(service.cache[lang]?.pages?.synergy, key);
        if (pageValue !== undefined) return pageValue;

        const commonValue = getNestedValue(service.cache[lang]?.common, key);
        if (commonValue !== undefined) return commonValue;

        return undefined;
    }

    // i18n 텍스트 헬퍼
    function t(key, fallback) {
        if (window.t && typeof window.t === 'function') {
            const translated = window.t(key, key);
            if (translated !== key) {
                return translated;
            }
        }

        const service = getI18nServiceInstance();
        if (service && typeof service.t === 'function') {
            const translated = service.t(key, key);
            if (translated !== key) {
                return translated;
            }
        }

        const fallbackKr = getTranslationByLang('kr', key);
        if (fallbackKr !== undefined) return fallbackKr;
        return fallback !== undefined ? fallback : key;
    }

    function addStringToSet(set, value) {
        if (typeof value === 'string' && value.trim()) {
            set.add(value);
        }
    }

    function getI18nValuesAllLanguages(key, fallback = []) {
        const values = new Set();
        const langs = ['kr', 'en', 'jp', 'cn', 'es'];

        langs.forEach(lang => {
            const value = getTranslationByLang(lang, key);
            if (Array.isArray(value)) {
                value.forEach(v => addStringToSet(values, v));
            } else {
                addStringToSet(values, value);
            }
        });

        let currentValue = fallback;
        if (window.t && typeof window.t === 'function') {
            const translated = window.t(key, key);
            if (translated !== key) {
                currentValue = translated;
            }
        } else {
            const service = getI18nServiceInstance();
            if (service && typeof service.t === 'function') {
                const translated = service.t(key, key);
                if (translated !== key) {
                    currentValue = translated;
                }
            }
        }

        if (Array.isArray(currentValue)) {
            currentValue.forEach(v => addStringToSet(values, v));
        } else {
            addStringToSet(values, currentValue);
        }

        return Array.from(values);
    }

    function isCashCurrency(moneyName) {
        if (!moneyName) return false;
        const cashKeywords = getI18nValuesAllLanguages('currencyCashKeywords', []);
        const cashName = t('moneyCash');
        return cashKeywords.includes(moneyName) || moneyName === cashName;
    }

    // 조합식 텍스트 생성
    function generateCompoundText(item) {
        if (!item.compound || item.compound.length === 0) {
            return null;
        }

        const parts = item.compound.map(comp => {
            const itemName = comp.item?.name || '';
            const count = comp.itemCount || 1;
            return `${count} ${itemName}`;
        });

        return parts.join(' + ');
    }

    // 재귀적으로 아이템 경로 추적 (트리 구조 생성)
    function buildItemTree(item, depth = 0, maxDepth = 10) {
        if (depth > maxDepth) {
            return { type: 'max_depth', name: item.name || '...' };
        }

        const sources = item.source || [];
        const tree = {
            name: item.name || '',
            icon: item.image || item.icon || '',
            type: item.type || '',
            sources: [],
            depth: depth
        };

        // compound가 있으면 조합 경로 추가
        if (sources.includes('compound') && item.compound && item.compound.length > 0) {
            tree.sources.push({
                type: 'compound',
                label: t('itemFromWorkbench'),
                materials: item.compound.map(comp => {
                    const material = comp.item;
                    const count = comp.itemCount || 1;
                    if (!material) return null;
                    const materialTree = buildItemTree(material, depth + 1, maxDepth);
                    materialTree.itemCount = count; // 개수 정보 추가
                    return materialTree;
                }).filter(Boolean)
            });
        }

        // seed가 있으면 씨앗 경로 추가
        if (sources.includes('seed') && item.seed && item.seed.length > 0) {
            item.seed.forEach(seedData => {
                const seed = seedData.seed;
                if (!seed) return;
                
                const materialTree = buildItemTree(seed, depth + 1, maxDepth);
                // material에 seedCount 정보 추가 (가격 표시용)
                materialTree.seedCount = seedData.count || '1';
                
                tree.sources.push({
                    type: 'seed',
                    label: seedData.rate || '100%',
                    count: seedData.count || '1', // count 정보 저장
                    consume_ap: seedData.consume_ap || [],
                    material: materialTree
                });
            });
        }

        // shop이 있으면 상점 경로 추가
        if (sources.includes('shop') && item.shop && item.shop.length > 0) {
            tree.sources.push({
                type: 'shop',
                shops: item.shop.map(shop => ({
                    mapName: shop.mapName,
                    shopName: shop.shopName,
                    price: shop.price,
                    discountPrice: shop.discountPrice,
                    moneyName: shop.moneyName,
                    resetType: shop.resetType,
                    maxBuy: shop.maxBuy
                }))
            });
        }

        // 가격 정보 추가 (재귀적으로 계산)
        tree.price = calculateItemPrice(tree);
        tree.content_bg = item.content_bg || null;

        return tree;
    }

    // 재귀적으로 아이템의 현금 가치 계산
    function calculateItemPrice(tree) {
        if (!tree || !tree.sources || tree.sources.length === 0) {
            return null;
        }

        const prices = [];

        // shop에서 현금 가격 찾기
        const shopSource = tree.sources.find(s => s.type === 'shop');
        if (shopSource && shopSource.shops && shopSource.shops.length > 0) {
            const shop = shopSource.shops[0];
            // 현금인 경우만 가격 추가
            const moneyName = shop.moneyName || '';
            if (isCashCurrency(moneyName)) {
                const shopPrice = shop.discountPrice && shop.discountPrice < shop.price 
                    ? shop.discountPrice 
                    : shop.price;
                if (shopPrice) {
                    prices.push(shopPrice);
                }
            }
        }

        // seed가 여러 개인 경우, 각각의 가격을 계산하고 가장 싼 것을 선택
        const seedSources = tree.sources.filter(s => s.type === 'seed');
        seedSources.forEach(seedSource => {
            if (seedSource.material) {
                const seedPrice = calculateItemPrice(seedSource.material);
                if (seedPrice !== null) {
                    // 확률 파싱 (예: "100%" -> 1.0, "30.0%" -> 0.3)
                    const rateStr = seedSource.label || '100%';
                    const rateMatch = rateStr.match(/(\d+(?:\.\d+)?)/);
                    const rate = rateMatch ? parseFloat(rateMatch[1]) / 100 : 1.0;
                    
                    // count 처리: random(a,b)인 경우 (a+b)/2로 나눔 (개당 가격 계산)
                    let countDivisor = 1;
                    const countStr = seedSource.count || '1';
                    const randomMatch = countStr.match(/random\((\d+),(\d+)\)/);
                    if (randomMatch) {
                        const a = parseInt(randomMatch[1], 10);
                        const b = parseInt(randomMatch[2], 10);
                        countDivisor = (a + b) / 2; // 평균값 사용
                    } else {
                        // 숫자인 경우 그대로 사용
                        const numMatch = countStr.match(/(\d+)/);
                        if (numMatch) {
                            countDivisor = parseFloat(numMatch[1]);
                        }
                    }
                    
                    // 확률을 곱하고 개수로 나눠서 계산 (예: 100% 확률, random(1,6)이면 820 * 1.0 / 3.5 = 234원)
                    const finalPrice = (seedPrice * rate) / countDivisor;
                    prices.push(finalPrice);
                }
            }
        });

        // compound인 경우 재료들의 가격 합산
        const compoundSource = tree.sources.find(s => s.type === 'compound');
        if (compoundSource && compoundSource.materials && compoundSource.materials.length > 0) {
            let totalPrice = 0;
            let allHavePrice = true;
            
            compoundSource.materials.forEach(material => {
                const materialPrice = calculateItemPrice(material);
                if (materialPrice === null) {
                    allHavePrice = false;
                } else {
                    const count = material.itemCount || 1;
                    totalPrice += materialPrice * count;
                }
            });
            
            if (allHavePrice) {
                prices.push(totalPrice);
            }
        }

        // 모든 가능한 가격 중 가장 싼 것을 반환
        if (prices.length > 0) {
            return Math.min(...prices);
        }

        return null;
    }

    // 모달 HTML 생성
    function createModalHTML(itemTree, sourceNotice) {
        function renderTree(node, depth = 0) {
            if (!node) return '';

            let html = '';
            const marginLeft = depth * 24;

            // 아이템 정보
            const iconPath = node.icon ? `${BASE_URL}/assets/img/synergy/item/${node.icon}` : '';
            
            // 가격 정보 생성 (계산된 가격 사용)
            let priceInfo = '';
            let countSuffix = ''; // random count 표시용
            
            // seedCount 정보 확인 (seed로부터 얻어진 아이템인 경우)
            if (node.seedCount) {
                const countStr = node.seedCount;
                const randomMatch = countStr.match(/random\((\d+),(\d+)\)/);
                if (randomMatch) {
                    const a = parseInt(randomMatch[1], 10);
                    const b = parseInt(randomMatch[2], 10);
                    countSuffix = ` (${a}~${b})`;
                }
            }
            
            if (node.price !== null && node.price !== undefined) {
                priceInfo = `<span class="item-tree-price">${Math.round(node.price).toLocaleString()} ${t('moneyCash')}${countSuffix}</span>`;
            } else if (node.sources) {
                // 계산된 가격이 없으면 shop에서 직접 가져오기
                const shopSource = node.sources.find(s => s.type === 'shop');
                if (shopSource && shopSource.shops && shopSource.shops.length > 0) {
                    const shop = shopSource.shops[0];
                    const moneyName = shop.moneyName || '';
                    // 현금인 경우만 표시
                    if (isCashCurrency(moneyName)) {
                        if (shop.discountPrice && shop.discountPrice < shop.price) {
                            priceInfo = `<span class="item-tree-price">${shop.discountPrice.toLocaleString()} ${moneyName}${countSuffix}</span>`;
                        } else if (shop.price) {
                            priceInfo = `<span class="item-tree-price">${shop.price.toLocaleString()} ${moneyName}${countSuffix}</span>`;
                        }
                    }
                }
            }
            
            // content_bg 정보
            let contentBgInfo = '';
            if (node.content_bg) {
                contentBgInfo = `<div class="item-tree-content-bg">${node.content_bg}</div>`;
            }
            
            html += `
                <div class="item-tree-node" style="margin-left: ${marginLeft}px;">
                    ${iconPath ? `<img ${SynergyImages.attributes(iconPath, '24px')} alt="${node.name}" class="item-tree-icon" onerror="this.onerror=null; this.style.display='none';">` : ''}
                    <div class="item-tree-info">
                        <div class="item-tree-header">
                            <span class="item-tree-name">${node.name}</span>
                            ${node.type ? `<span class="item-tree-type">(${node.type})</span>` : ''}
                            ${priceInfo}
                        </div>
                        ${contentBgInfo}
                    </div>
                </div>
            `;

            // 각 획득 경로 표시
            if (node.sources && node.sources.length > 0) {
                node.sources.forEach(source => {
                    if (source.type === 'compound') {
                        html += `<div class="item-tree-compound" style="margin-left: ${marginLeft + 28}px;">
                            <span class="item-tree-label">${source.label}:</span>
                        </div>`;
                        source.materials.forEach(material => {
                            // 개수 정보를 이름에 추가
                            const count = material.itemCount || 1;
                            const originalName = material.name;
                            if (count > 1) {
                                material.name = `${count} ${originalName}`;
                            }
                            html += renderTree(material, depth + 1);
                            // 원래 이름 복원 (다른 곳에서 사용할 수 있으므로)
                            if (count > 1) {
                                material.name = originalName;
                            }
                        });
                    } else if (source.type === 'seed') {
                        html += `<div class="item-tree-seed" style="margin-left: ${marginLeft + 28}px;">
                            <span class="item-tree-label">${t('itemFromCultivation')} (${source.label}):</span>
                        </div>`;
                        html += renderTree(source.material, depth + 1);
                    } else if (source.type === 'shop') {
                        html += `<div class="item-tree-shop" style="margin-left: ${marginLeft + 28}px;">
                            <span class="item-tree-label">${t('itemFromShop')}:</span>
                            ${source.shops.map(shop => {
                                const shopName = (shop.mapName ? shop.mapName + ' ' : '') + (shop.shopName || '');
                                let shopInfo = shopName;
                                
                                // resetType과 maxBuy 정보 추가
                                const resetTypeText = shop.resetType && window.translateResetType ? window.translateResetType(shop.resetType) : (shop.resetType || '');
                                const maxBuyText = shop.maxBuy !== undefined && shop.maxBuy !== null ? (shop.maxBuy === -1 ? '-' : shop.maxBuy) : '';
                                
                                const additionalInfo = [];
                                if (resetTypeText && resetTypeText !== '-') {
                                    additionalInfo.push(resetTypeText);
                                }
                                if (maxBuyText && maxBuyText !== '') {
                                    additionalInfo.push(maxBuyText);
                                }
                                
                                if (additionalInfo.length > 0) {
                                    shopInfo += ` (${additionalInfo.join(', ')})`;
                                }
                                
                                return `<span class="item-tree-shop-name">${shopInfo}</span>`;
                            }).join(', ')}
                        </div>`;
                    }
                });
            }

            return html;
        }

        return `
            <div class="item-from-modal-overlay" id="itemFromModalOverlay">
                <div class="item-from-modal">
                    <div class="item-from-modal-header">
                        <h3>${t('labelSource')}</h3>
                        <button class="item-from-modal-close" id="itemFromModalClose">×</button>
                    </div>
                    <div class="item-from-modal-content">
                        ${sourceNotice ? `<p class="fallback-notice">${sourceNotice}</p>` : ''}
                        ${renderTree(itemTree, 0)}
                    </div>
                </div>
            </div>
        `;
    }

    // 모달 표시
    function showItemFromModal(item, sourceNotice = '') {
        const itemTree = buildItemTree(item);
        const modalHTML = createModalHTML(itemTree, sourceNotice);
        
        // 기존 모달 제거
        const existingModal = document.getElementById('itemFromModalOverlay');
        if (existingModal) {
            existingModal.remove();
        }

        // 모달 추가
        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // 닫기 버튼 이벤트
        const closeBtn = document.getElementById('itemFromModalClose');
        const overlay = document.getElementById('itemFromModalOverlay');
        
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                if (overlay) overlay.remove();
            });
        }

        if (overlay) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.remove();
                }
            });
        }
    }

    // 획득처 텍스트 생성 (compound 우선)
    function generateSourceText(item) {
        if (!item || !item.source || item.source.length === 0) {
            return '-';
        }

        const sources = item.source;

        // compound가 있으면 조합식 반환
        if (sources.includes('compound')) {
            const compoundText = generateCompoundText(item);
            if (compoundText) {
                return compoundText;
            }
        }

        // seed가 있으면 씨앗 정보 반환
        if (sources.includes('seed') && item.seed && item.seed.length > 0) {
            const seedLabel = t('itemFromSeed');
            const seedName = item.seed[0]?.seed?.name || seedLabel;
            return `${seedLabel}: ${seedName}`;
        }

        // shop이 있으면 기존 로직 사용 (synergy.js에서 처리)
        if (sources.includes('shop')) {
            return null; // null 반환 시 synergy.js의 기존 로직 사용
        }

        return '-';
    }

    // 전역 함수로 노출
    window.generateSourceText = generateSourceText;
    window.showItemFromModal = showItemFromModal;
    window.calculateItemPrice = calculateItemPrice;
    window.buildItemTree = buildItemTree;
})();
