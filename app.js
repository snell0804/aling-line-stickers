'use strict';

(() => {
  const STORAGE_KEYS = {
    SCHEME: 'aling-color-scheme',
    BG: 'aling-preview-bg',
    NOTES: 'aling-sticker-notes-v1',
  };

  const VALID_BGS = new Set(['line-blue', 'line-dark', 'checker', 'white']);

  const CHAT_PROMPTS_BY_CATEGORY = {
    '封面貼圖': '聽說阿伶的新貼圖做好了，快給我看！',
    '標籤圖': '在貼圖選單一眼就看到阿伶的圖示了！',
    '日常打招呼': '哈囉～今天過得怎麼樣呀？',
    '回覆確認': '這件事就先這樣安排，沒問題嗎？',
    '感謝撒嬌': '幫你帶了熱騰騰的小點心喔～',
    '情緒反應': '欸！跟你說一件剛剛發生的超誇張的事！',
    '生活加油': '今天行程好滿，感覺快沒電了…',
  };

  const state = {
    manifest: null,
    featuredItems: [],
    stickerItems: [],
    allItems: [],
    itemById: new Map(),
    notes: {},
    activeBg: 'line-blue',
    activeCategory: '全部',
    searchQuery: '',
    onlyNoted: false,
    cacheBust: '',
    currentLightboxIndex: -1,
    isZipping: false,
    toastTimer: null,
  };

  // DOM References
  const el = {
    projectTitle: document.getElementById('project-title'),
    projectSubtitle: document.getElementById('project-subtitle'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    refreshImagesBtn: document.getElementById('refresh-images-btn'),
    downloadAllZipBtn: document.getElementById('download-all-zip-btn'),
    zipBtnLabel: document.getElementById('zip-btn-label'),
    zipProgressWrap: document.getElementById('zip-progress-wrap'),
    zipProgressText: document.getElementById('zip-progress-text'),
    zipProgressPercent: document.getElementById('zip-progress-percent'),
    zipProgressBar: document.getElementById('zip-progress-bar'),
    zipProgressFill: document.getElementById('zip-progress-fill'),

    bgSwitcher: document.getElementById('bg-switcher'),
    lightboxBgSwitcher: document.getElementById('lightbox-bg-switcher'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    onlyNotedCheckbox: document.getElementById('only-noted-checkbox'),
    notedFilterCount: document.getElementById('noted-filter-count'),
    categoryPills: document.getElementById('category-pills'),
    resultSummary: document.getElementById('result-summary'),

    loadErrorBanner: document.getElementById('load-error-banner'),
    featuredSection: document.getElementById('featured-section'),
    featuredGrid: document.getElementById('featured-grid'),
    stickersGrid: document.getElementById('stickers-grid'),
    gridCountTag: document.getElementById('grid-count-tag'),
    emptyState: document.getElementById('empty-state'),
    emptyStateMessage: document.getElementById('empty-state-message'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),

    dockStampDot: document.getElementById('dock-stamp-dot'),
    dockNotedCount: document.getElementById('dock-noted-count'),
    openNotesModalBtn: document.getElementById('open-notes-modal-btn'),
    quickCopyNotesBtn: document.getElementById('quick-copy-notes-btn'),
    exportJsonBtn: document.getElementById('export-json-btn'),
    importJsonBtn: document.getElementById('import-json-btn'),
    importJsonInput: document.getElementById('import-json-input'),
    clearAllNotesBtn: document.getElementById('clear-all-notes-btn'),

    previewDialog: document.getElementById('preview-dialog'),
    lightboxCode: document.getElementById('lightbox-code'),
    lightboxCategory: document.getElementById('lightbox-category'),
    lightboxTitle: document.getElementById('lightbox-title'),
    lightboxPrevBtn: document.getElementById('lightbox-prev-btn'),
    lightboxNextBtn: document.getElementById('lightbox-next-btn'),
    lightboxCounter: document.getElementById('lightbox-counter'),
    lightboxStage: document.getElementById('lightbox-stage'),
    lightboxImg: document.getElementById('lightbox-img'),
    lightboxMissing: document.getElementById('lightbox-missing'),
    lightboxRetryBtn: document.getElementById('lightbox-retry-btn'),
    lightboxDescription: document.getElementById('lightbox-description'),
    lightboxFilename: document.getElementById('lightbox-filename'),
    lightboxDimensions: document.getElementById('lightbox-dimensions'),
    lightboxDownloadBtn: document.getElementById('lightbox-download-btn'),
    lineChatScreen: document.getElementById('line-chat-screen'),
    simPromptBubble: document.getElementById('sim-prompt-bubble'),
    simStickerImg: document.getElementById('sim-sticker-img'),
    simStickerFallback: document.getElementById('sim-sticker-fallback'),
    lineTabTray: document.getElementById('line-tab-tray'),
    simTabImg: document.getElementById('sim-tab-img'),
    lightboxNoteTextarea: document.getElementById('lightbox-note-textarea'),
    lightboxSaveHint: document.getElementById('lightbox-save-hint'),
    lightboxClearNoteBtn: document.getElementById('lightbox-clear-note-btn'),

    notesSummaryDialog: document.getElementById('notes-summary-dialog'),
    summaryDialogCount: document.getElementById('summary-dialog-count'),
    summaryListPreview: document.getElementById('summary-list-preview'),
    summaryInlineFeedback: document.getElementById('summary-inline-feedback'),
    summaryDownloadTxtBtn: document.getElementById('summary-download-txt-btn'),
    summaryCopyBtn: document.getElementById('summary-copy-btn'),

    confirmClearDialog: document.getElementById('confirm-clear-dialog'),

    statusToast: document.getElementById('status-toast'),
    statusToastText: document.getElementById('status-toast-text'),
    statusToastClose: document.getElementById('status-toast-close'),
    srStatus: document.getElementById('sr-status'),
  };

  /* ------------------------------------------------------------------------
     Storage Helpers (safe against blocked storage)
     ------------------------------------------------------------------------ */

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function safeStorageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage restrictions
    }
  }

  /* ------------------------------------------------------------------------
     Theme Toggle (Modern Web Guidance dark-mode-toggle)
     ------------------------------------------------------------------------ */

  const colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)');

  function getSystemScheme() {
    return colorSchemeMedia.matches ? 'dark' : 'light';
  }

  function getColorSchemeMeta() {
    return document.querySelector('meta[name="color-scheme"]');
  }

  function applyColorSchemeFromStorage() {
    const meta = getColorSchemeMeta();
    if (!meta) return;
    const saved = safeStorageGet(STORAGE_KEYS.SCHEME);
    meta.content = saved === 'light' || saved === 'dark' ? saved : 'light dark';
  }

  function toggleColorScheme() {
    const meta = getColorSchemeMeta();
    if (!meta) return;

    const saved = safeStorageGet(STORAGE_KEYS.SCHEME);
    const currentRendered = saved === 'light' || saved === 'dark' ? saved : getSystemScheme();
    const target = currentRendered === 'dark' ? 'light' : 'dark';

    if (target === getSystemScheme()) {
      safeStorageRemove(STORAGE_KEYS.SCHEME);
      meta.content = 'light dark';
      announceStatus('已恢復跟隨系統色彩模式');
    } else {
      safeStorageSet(STORAGE_KEYS.SCHEME, target);
      meta.content = target;
      announceStatus(target === 'dark' ? '已切換至深色模式' : '已切換至淺色模式');
    }
  }

  /* ------------------------------------------------------------------------
     Status Announcements & Toast Feedback
     ------------------------------------------------------------------------ */

  function isAnyModalOpen() {
    return Boolean(document.querySelector('dialog:modal'));
  }

  function announceStatus(message) {
    if (el.srStatus) {
      el.srStatus.textContent = '';
      window.requestAnimationFrame(() => {
        el.srStatus.textContent = message;
      });
    }
  }

  function showToast(message) {
    announceStatus(message);
    // Per Modern Web Guidance: do not surface background toasts while a modal dialog is open
    if (isAnyModalOpen() || !el.statusToast || !el.statusToastText) return;

    el.statusToastText.textContent = message;
    el.statusToast.hidden = false;

    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
    }
    state.toastTimer = window.setTimeout(() => {
      if (!el.statusToast.contains(document.activeElement)) {
        el.statusToast.hidden = true;
      }
    }, 3600);
  }

  function hideToast() {
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
    if (el.statusToast) {
      el.statusToast.hidden = true;
    }
  }

  /* ------------------------------------------------------------------------
     Dialog Light-Dismiss Fallback (Safari / browsers without closedby)
     ------------------------------------------------------------------------ */

  function setupDialogFallbacks() {
    const dialogs = document.querySelectorAll('dialog[closedby="any"]');

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutsideDialog = (event, dialog) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      for (const dialog of dialogs) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (event) => {
          pressedOutside = isOutsideDialog(event, dialog);
        });
        dialog.addEventListener('pointerup', (event) => {
          if (pressedOutside && isOutsideDialog(event, dialog)) {
            dialog.close();
          }
          pressedOutside = false;
        });
      }
    }

    // Reset returnValue on close to avoid stale values across openings
    for (const dialog of document.querySelectorAll('dialog')) {
      dialog.addEventListener('close', () => {
        if (dialog === el.confirmClearDialog) {
          handleConfirmClearClose(dialog.returnValue);
        }
        dialog.returnValue = '';
      });
    }
  }

  /* ------------------------------------------------------------------------
     Asset URLs & Preview Background Mode
     ------------------------------------------------------------------------ */

  function getImageUrl(item, bustToken = state.cacheBust) {
    const cleanPath = item.path.startsWith('./') ? item.path : `./${item.path.replace(/^\/+/, '')}`;
    return bustToken ? `${cleanPath}?v=${encodeURIComponent(bustToken)}` : cleanPath;
  }

  function setPreviewBg(bgKey, persist = true) {
    if (!VALID_BGS.has(bgKey)) return;
    state.activeBg = bgKey;

    if (persist) {
      safeStorageSet(STORAGE_KEYS.BG, bgKey);
    }

    // Update all bg-chip buttons (toolbar + lightbox)
    for (const btn of document.querySelectorAll('.bg-chip[data-bg]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.bg === bgKey));
    }

    // Update every preview stage
    for (const stage of document.querySelectorAll('.sticker-stage, #lightbox-stage')) {
      stage.dataset.bg = bgKey;
    }

    // Keep LINE chat simulation theme aligned when picking LINE classic/dark
    if (bgKey === 'line-blue') {
      setSimChatTheme('classic');
    } else if (bgKey === 'line-dark') {
      setSimChatTheme('dark');
    }
  }

  function setSimChatTheme(theme) {
    if (!el.lineChatScreen) return;
    const resolved = theme === 'dark' ? 'dark' : 'classic';
    el.lineChatScreen.dataset.simTheme = resolved;
    for (const btn of document.querySelectorAll('.sim-mode-btn[data-sim-theme]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.simTheme === resolved));
    }
  }

  /* ------------------------------------------------------------------------
     Notes Persistence & Formatting
     ------------------------------------------------------------------------ */

  function loadNotesFromStorage() {
    const raw = safeStorageGet(STORAGE_KEYS.NOTES);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const sanitized = {};
        for (const [id, text] of Object.entries(parsed)) {
          if (typeof text === 'string' && text.trim().length > 0) {
            sanitized[id] = text;
          }
        }
        return sanitized;
      }
    } catch {
      // Malformed storage ignored safely
    }
    return {};
  }

  function saveNotesToStorage() {
    safeStorageSet(STORAGE_KEYS.NOTES, JSON.stringify(state.notes));
  }

  function getNote(id) {
    return state.notes[id] || '';
  }

  function hasNote(id) {
    return Boolean(state.notes[id] && state.notes[id].trim().length > 0);
  }

  function getNotedItems() {
    return state.allItems.filter((item) => hasNote(item.id));
  }

  function setNote(id, text, source = 'card') {
    const trimmed = text.trim();
    if (trimmed.length > 0) {
      state.notes[id] = text;
    } else {
      delete state.notes[id];
    }
    saveNotesToStorage();
    syncCardNoteUI(id, source);
    updateNotesSummaryCounters();
  }

  function syncCardNoteUI(id, source = 'external') {
    const noted = hasNote(id);
    const noteText = getNote(id);

    const card = document.querySelector(`[data-card-id="${CSS.escape(id)}"]`);
    if (card) {
      card.dataset.hasNote = String(noted);
      const stamp = card.querySelector('.revise-stamp');
      if (stamp) stamp.hidden = !noted;

      const clearBtn = card.querySelector('.card-clear-note-btn');
      if (clearBtn) clearBtn.disabled = !noted;

      if (source !== 'card') {
        const textarea = card.querySelector('.card-note-textarea');
        if (textarea && textarea.value !== noteText) {
          textarea.value = noteText;
        }
      }
    }

    if (source !== 'lightbox' && el.previewDialog.open && state.currentLightboxIndex >= 0) {
      const currentItem = state.allItems[state.currentLightboxIndex];
      if (currentItem && currentItem.id === id) {
        if (el.lightboxNoteTextarea.value !== noteText) {
          el.lightboxNoteTextarea.value = noteText;
        }
        el.lightboxClearNoteBtn.disabled = !noted;
      }
    }
  }

  function syncAllCardNoteUIs() {
    for (const item of state.allItems) {
      syncCardNoteUI(item.id, 'external');
    }
    updateNotesSummaryCounters();
  }

  function updateNotesSummaryCounters() {
    const count = getNotedItems().length;
    el.dockNotedCount.textContent = String(count);
    el.notedFilterCount.textContent = String(count);
    el.dockStampDot.dataset.active = String(count > 0);

    const disableWhenEmpty = count === 0;
    el.quickCopyNotesBtn.disabled = disableWhenEmpty;
    el.clearAllNotesBtn.disabled = disableWhenEmpty;
  }

  function formatItemCode(item) {
    if (item.kind === 'cover') return '封面';
    if (item.kind === 'tab') return '標籤圖';
    return `#${item.id}`;
  }

  function formatDateTime(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function formatDateStamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  }

  function buildNotesReportText() {
    const notedItems = getNotedItems();
    const title = state.manifest?.title || '阿伶 LINE 貼圖系列';

    if (notedItems.length === 0) {
      return `【${title} — 修改註記清單】\n目前尚無任何修改註記。`;
    }

    const lines = [
      `【${title} — 修改註記清單】`,
      `整理時間：${formatDateTime()}`,
      `共計 ${notedItems.length} 張待修改：`,
      '',
    ];

    notedItems.forEach((item, index) => {
      const code = formatItemCode(item);
      const noteBody = getNote(item.id).trim().replace(/\r\n/g, '\n');
      const indentedNote = noteBody.replace(/\n/g, '\n   ');
      lines.push(`${index + 1}. [${code} ${item.filename}]「${item.text}」（${item.category}）`);
      lines.push(`   修改敘述：${indentedNote}`);
      lines.push('');
    });

    return lines.join('\n').trimEnd();
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    temp.remove();
    if (!ok) {
      throw new Error('無法寫入剪貼簿');
    }
  }

  /* ------------------------------------------------------------------------
     Single File Download & Blob Helpers
     ------------------------------------------------------------------------ */

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function downloadSingleSticker(item) {
    const url = getImageUrl(item);
    try {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      triggerBlobDownload(blob, item.filename);
      showToast(`已開始下載 ${item.filename}`);
    } catch {
      showToast(`找不到 ${item.filename}，圖片可能尚未產出`);
    }
  }

  /* ------------------------------------------------------------------------
     One-Click ZIP Download (local vendor/jszip.min.js)
     ------------------------------------------------------------------------ */

  function setZipProgress(percent, text) {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    el.zipProgressWrap.hidden = false;
    el.zipProgressText.textContent = text;
    el.zipProgressPercent.textContent = `${clamped}%`;
    el.zipProgressBar.setAttribute('aria-valuenow', String(clamped));
    el.zipProgressFill.style.width = `${clamped}%`;
  }

  async function handleDownloadAllZip() {
    if (state.isZipping || state.allItems.length === 0) return;

    if (typeof window.JSZip !== 'function') {
      showToast('ZIP 打包程式尚未載入完成，請稍後再試');
      return;
    }

    state.isZipping = true;
    el.downloadAllZipBtn.disabled = true;
    el.zipBtnLabel.textContent = '打包下載中…';

    const zip = new window.JSZip();
    const total = state.allItems.length;
    let processed = 0;
    let packedCount = 0;
    const missingFiles = [];

    setZipProgress(2, `正在讀取貼圖檔案（0 / ${total}）…`);

    const batchSize = 6;
    try {
      for (let i = 0; i < total; i += batchSize) {
        const batch = state.allItems.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (item) => {
            try {
              const res = await fetch(getImageUrl(item), { cache: 'no-cache' });
              if (!res.ok) {
                missingFiles.push(item.filename);
              } else {
                const buffer = await res.arrayBuffer();
                zip.file(item.filename, buffer);
                packedCount += 1;
              }
            } catch {
              missingFiles.push(item.filename);
            } finally {
              processed += 1;
              const fetchPct = (processed / total) * 70;
              setZipProgress(fetchPct, `正在讀取貼圖檔案（${processed} / ${total}）…`);
            }
          })
        );
      }

      if (packedCount === 0) {
        setZipProgress(0, '目前沒有可打包的圖片檔案');
        showToast('目前 stickers/ 內尚無 PNG 圖片可供打包');
        window.setTimeout(() => {
          el.zipProgressWrap.hidden = true;
        }, 2500);
        return;
      }

      const notedItems = getNotedItems();
      if (notedItems.length > 0) {
        const reportContent = `\uFEFF${buildNotesReportText()}\n`;
        zip.file('修改註記清單.txt', reportContent);
      }

      setZipProgress(72, '正在壓縮 aling-line-stickers.zip…');

      const zipBlob = await zip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        (metadata) => {
          const overall = 72 + (metadata.percent * 0.28);
          setZipProgress(overall, '正在壓縮 aling-line-stickers.zip…');
        }
      );

      setZipProgress(100, `打包完成！共 ${packedCount} 張圖片${notedItems.length > 0 ? ' + 修改註記清單.txt' : ''}`);
      triggerBlobDownload(zipBlob, 'aling-line-stickers.zip');

      const missingNote = missingFiles.length > 0 ? `（略過尚未產出的 ${missingFiles.length} 張）` : '';
      showToast(`已下載 aling-line-stickers.zip（共 ${packedCount} 張圖片${notedItems.length > 0 ? '與修改清單' : ''}）${missingNote}`);

      window.setTimeout(() => {
        if (!state.isZipping) {
          el.zipProgressWrap.hidden = true;
        }
      }, 3200);
    } catch (error) {
      console.error('ZIP packaging failed:', error);
      showToast('打包 ZIP 失敗，請稍後重試');
      el.zipProgressWrap.hidden = true;
    } finally {
      state.isZipping = false;
      el.downloadAllZipBtn.disabled = false;
      el.zipBtnLabel.textContent = '一鍵下載全部 ZIP';
    }
  }

  /* ------------------------------------------------------------------------
     SVG Icon Factories (clean 1.75px stroke)
     ------------------------------------------------------------------------ */

  function createDownloadSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>';
    return svg;
  }

  /* ------------------------------------------------------------------------
     Card DOM Builders (Featured Cover/Tab + 40 Stickers)
     ------------------------------------------------------------------------ */

  function bindStageImage(stageEl, imgEl, missingEl, item) {
    stageEl.dataset.status = 'loading';
    missingEl.hidden = true;

    imgEl.onload = () => {
      stageEl.dataset.status = 'loaded';
      missingEl.hidden = true;
    };

    imgEl.onerror = () => {
      stageEl.dataset.status = 'error';
      missingEl.hidden = false;
    };

    imgEl.src = getImageUrl(item);
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      stageEl.dataset.status = 'loaded';
      missingEl.hidden = true;
    }
  }

  function createPreviewStage(item, isFeatured) {
    const stageWrap = document.createElement('div');
    stageWrap.className = 'sticker-stage-wrap';

    const stageBtn = document.createElement('button');
    stageBtn.type = 'button';
    stageBtn.className = 'sticker-stage';
    stageBtn.dataset.bg = state.activeBg;
    stageBtn.dataset.status = 'loading';
    stageBtn.setAttribute('aria-label', `放大預覽 ${formatItemCode(item)} ${item.text}（開啟 LINE 聊天室模擬）`);

    const skeleton = document.createElement('span');
    skeleton.className = 'stage-skeleton';
    skeleton.setAttribute('aria-hidden', 'true');

    const img = document.createElement('img');
    img.alt = `${item.text} — ${item.description}`;
    img.decoding = 'async';
    img.loading = isFeatured ? 'eager' : 'lazy';
    img.width = item.width;
    img.height = item.height;

    const zoomHint = document.createElement('span');
    zoomHint.className = 'stage-zoom-hint';
    zoomHint.setAttribute('aria-hidden', 'true');
    zoomHint.textContent = '放大預覽';

    stageBtn.append(skeleton, img, zoomHint);
    stageBtn.addEventListener('click', () => openLightboxById(item.id));

    const missing = document.createElement('div');
    missing.className = 'stage-missing';
    missing.hidden = true;

    const missingLabel = document.createElement('span');
    missingLabel.textContent = '圖片生成中…';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'secondary-btn btn-xs';
    retryBtn.textContent = '重新載入';
    retryBtn.addEventListener('click', () => {
      const bust = String(Date.now());
      stageBtn.dataset.status = 'loading';
      missing.hidden = true;
      img.src = getImageUrl(item, bust);
    });

    missing.append(missingLabel, retryBtn);

    stageWrap.append(stageBtn, missing);
    bindStageImage(stageBtn, img, missing, item);

    return { stageWrap, stageBtn, img, missing };
  }

  function createNoteBox(item) {
    const noted = hasNote(item.id);
    const noteId = `note-input-${item.id}`;

    const box = document.createElement('div');
    box.className = 'card-note-box';

    const labelRow = document.createElement('div');
    labelRow.className = 'note-label-row';

    const label = document.createElement('label');
    label.className = 'note-label';
    label.htmlFor = noteId;
    label.textContent = '修改敘述註記';

    const hint = document.createElement('span');
    hint.className = 'save-hint';
    hint.textContent = '自動儲存';

    labelRow.append(label, hint);

    const textarea = document.createElement('textarea');
    textarea.id = noteId;
    textarea.className = 'note-textarea card-note-textarea';
    textarea.rows = 2;
    textarea.placeholder = '輸入想修改的表情、文字或細節…';
    textarea.value = getNote(item.id);
    textarea.addEventListener('input', () => {
      setNote(item.id, textarea.value, 'card');
    });

    const footerActions = document.createElement('div');
    footerActions.className = 'card-footer-actions';

    const downloadBtn = document.createElement('button');
    downloadBtn.type = 'button';
    downloadBtn.className = 'card-action-link';
    downloadBtn.append(createDownloadSvg(), document.createTextNode(`下載 ${item.filename}`));
    downloadBtn.addEventListener('click', () => downloadSingleSticker(item));

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'text-danger-btn card-clear-note-btn';
    clearBtn.textContent = '清除註記';
    clearBtn.disabled = !noted;
    clearBtn.addEventListener('click', () => {
      setNote(item.id, '', 'external');
      if (state.onlyNoted) {
        applyFilters();
      }
      showToast(`已清除 ${formatItemCode(item)} 的修改註記`);
    });

    footerActions.append(downloadBtn, clearBtn);
    box.append(labelRow, textarea, footerActions);

    return box;
  }

  function createMetaRow(item) {
    const noted = hasNote(item.id);
    const metaRow = document.createElement('div');
    metaRow.className = 'card-meta-row';

    const metaLeft = document.createElement('div');
    metaLeft.className = 'card-meta-left';

    const codeBadge = document.createElement('span');
    codeBadge.className = 'item-code-badge tabular-nums';
    codeBadge.textContent = formatItemCode(item);

    const catChip = document.createElement('span');
    catChip.className = 'item-category-chip';
    catChip.textContent = item.kind === 'sticker' ? item.category : `${item.width}×${item.height}`;

    metaLeft.append(codeBadge, catChip);

    const stamp = document.createElement('span');
    stamp.className = 'revise-stamp';
    stamp.textContent = '待修改';
    stamp.hidden = !noted;

    metaRow.append(metaLeft, stamp);
    return metaRow;
  }

  function buildFeaturedCard(item) {
    const article = document.createElement('article');
    article.className = 'featured-card';
    article.dataset.id = item.id;
    article.dataset.cardId = item.id;
    article.dataset.hasNote = String(hasNote(item.id));

    const visualCol = document.createElement('div');
    visualCol.className = 'featured-card-visual';

    const { stageWrap } = createPreviewStage(item, true);
    visualCol.append(stageWrap);

    if (item.kind === 'tab') {
      const sizeNote = document.createElement('span');
      sizeNote.className = 'tab-actual-note';
      sizeNote.textContent = '以 96×74 實際像素比例預覽';
      visualCol.append(sizeNote);
    }

    const bodyCol = document.createElement('div');
    bodyCol.className = 'featured-card-body';

    const info = document.createElement('div');
    info.className = 'card-info';

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = item.text;

    const filename = document.createElement('span');
    filename.className = 'card-filename';
    filename.textContent = item.filename;

    titleRow.append(title, filename);

    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = item.description;

    info.append(titleRow, desc);

    bodyCol.append(createMetaRow(item), info, createNoteBox(item));
    article.append(visualCol, bodyCol);
    return article;
  }

  function buildStickerCard(item) {
    const article = document.createElement('article');
    article.className = 'sticker-card';
    article.dataset.id = item.id;
    article.dataset.cardId = item.id;
    article.dataset.hasNote = String(hasNote(item.id));

    const { stageWrap } = createPreviewStage(item, false);

    const info = document.createElement('div');
    info.className = 'card-info';

    const titleRow = document.createElement('div');
    titleRow.className = 'card-title-row';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = item.text;

    const filename = document.createElement('span');
    filename.className = 'card-filename';
    filename.textContent = item.filename;

    titleRow.append(title, filename);

    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = item.description;

    info.append(titleRow, desc);

    article.append(createMetaRow(item), stageWrap, info, createNoteBox(item));
    return article;
  }

  function renderCategoryPills() {
    el.categoryPills.innerHTML = '';
    const categories = state.manifest?.categories || ['全部'];

    for (const category of categories) {
      const count =
        category === '全部'
          ? state.stickerItems.length
          : state.stickerItems.filter((item) => item.category === category).length;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'category-pill';
      btn.dataset.category = category;
      btn.setAttribute('aria-pressed', String(state.activeCategory === category));

      const labelSpan = document.createElement('span');
      labelSpan.textContent = category;

      const countSpan = document.createElement('span');
      countSpan.className = 'pill-count';
      countSpan.textContent = String(count);

      btn.append(labelSpan, countSpan);
      btn.addEventListener('click', () => {
        state.activeCategory = category;
        for (const pill of el.categoryPills.querySelectorAll('.category-pill')) {
          pill.setAttribute('aria-pressed', String(pill.dataset.category === category));
        }
        applyFilters();
      });

      el.categoryPills.append(btn);
    }
  }

  function renderAllCards() {
    el.featuredGrid.innerHTML = '';
    const featuredFrag = document.createDocumentFragment();
    for (const item of state.featuredItems) {
      featuredFrag.append(buildFeaturedCard(item));
    }
    el.featuredGrid.append(featuredFrag);

    el.stickersGrid.innerHTML = '';
    const stickersFrag = document.createDocumentFragment();
    for (const item of state.stickerItems) {
      stickersFrag.append(buildStickerCard(item));
    }
    el.stickersGrid.append(stickersFrag);
  }

  /* ------------------------------------------------------------------------
     Filtering & Search
     ------------------------------------------------------------------------ */

  function matchesSearch(item, query) {
    if (!query) return true;
    const haystack = [
      item.id,
      `#${item.id}`,
      item.filename,
      item.text,
      item.category,
      item.description,
      getNote(item.id),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  }

  function applyFilters() {
    const query = state.searchQuery.trim().toLowerCase();
    el.clearSearchBtn.hidden = query.length === 0;

    // Filter featured cards only by search & onlyNoted (category pills apply to the 40 stickers)
    let visibleFeatured = 0;
    for (const item of state.featuredItems) {
      const card = el.featuredGrid.querySelector(`[data-card-id="${CSS.escape(item.id)}"]`);
      if (!card) continue;
      const show =
        (state.activeCategory === '全部') &&
        matchesSearch(item, query) &&
        (!state.onlyNoted || hasNote(item.id));
      card.hidden = !show;
      if (show) visibleFeatured += 1;
    }
    el.featuredSection.hidden = visibleFeatured === 0;

    // Filter 40 stickers
    let visibleStickers = 0;
    for (const item of state.stickerItems) {
      const card = el.stickersGrid.querySelector(`[data-card-id="${CSS.escape(item.id)}"]`);
      if (!card) continue;
      const matchesCat = state.activeCategory === '全部' || item.category === state.activeCategory;
      const show = matchesCat && matchesSearch(item, query) && (!state.onlyNoted || hasNote(item.id));
      card.hidden = !show;
      if (show) visibleStickers += 1;
    }

    el.gridCountTag.textContent =
      visibleStickers === state.stickerItems.length
        ? `共 ${state.stickerItems.length} 張`
        : `顯示 ${visibleStickers} / ${state.stickerItems.length} 張`;

    const totalVisible = visibleFeatured + visibleStickers;
    el.resultSummary.textContent = `顯示 ${totalVisible} / ${state.allItems.length} 張`;

    el.emptyState.hidden = visibleStickers > 0 || visibleFeatured > 0;
    if (!el.emptyState.hidden) {
      el.emptyStateMessage.textContent = state.onlyNoted
        ? '目前條件下沒有填寫修改註記的貼圖，可取消勾選「只顯示有修改註記」查看全部。'
        : '試著調整搜尋關鍵字或切換回「全部」分類。';
    }
  }

  function resetAllFilters() {
    state.activeCategory = '全部';
    state.searchQuery = '';
    state.onlyNoted = false;

    el.searchInput.value = '';
    el.onlyNotedCheckbox.checked = false;
    for (const pill of el.categoryPills.querySelectorAll('.category-pill')) {
      pill.setAttribute('aria-pressed', String(pill.dataset.category === '全部'));
    }
    applyFilters();
  }

  /* ------------------------------------------------------------------------
     Refresh Images (useful while PNGs are being generated or updated)
     ------------------------------------------------------------------------ */

  function refreshAllImages() {
    state.cacheBust = String(Date.now());
    for (const item of state.allItems) {
      const card = document.querySelector(`[data-card-id="${CSS.escape(item.id)}"]`);
      if (!card) continue;
      const stage = card.querySelector('.sticker-stage');
      const img = stage?.querySelector('img');
      const missing = card.querySelector('.stage-missing');
      if (stage && img && missing) {
        bindStageImage(stage, img, missing, item);
      }
    }

    if (el.previewDialog.open && state.currentLightboxIndex >= 0) {
      populateLightbox(state.currentLightboxIndex);
    }

    showToast('已重新檢查並載入最新貼圖檔案');
  }

  /* ------------------------------------------------------------------------
     Lightbox & LINE Chatroom Simulation Dialog
     ------------------------------------------------------------------------ */

  function openLightboxById(id) {
    const index = state.allItems.findIndex((item) => item.id === id);
    if (index === -1) return;
    populateLightbox(index);
    if (!el.previewDialog.open) {
      el.previewDialog.showModal();
    }
  }

  function populateLightbox(index) {
    const total = state.allItems.length;
    if (total === 0) return;

    const normalized = ((index % total) + total) % total;
    state.currentLightboxIndex = normalized;
    const item = state.allItems[normalized];

    el.lightboxCode.textContent = formatItemCode(item);
    el.lightboxCategory.textContent = item.category;
    el.lightboxTitle.textContent = item.text;
    el.lightboxCounter.textContent = `${normalized + 1} / ${total}`;
    el.lightboxDescription.textContent = item.description;
    el.lightboxFilename.textContent = item.filename;
    el.lightboxDimensions.textContent = `${item.width} × ${item.height} px`;

    // Main magnified stage image
    const imgUrl = getImageUrl(item);
    el.lightboxStage.dataset.bg = state.activeBg;
    el.lightboxStage.dataset.status = 'loading';
    el.lightboxMissing.hidden = true;

    el.lightboxImg.onload = () => {
      el.lightboxStage.dataset.status = 'loaded';
      el.lightboxMissing.hidden = true;
    };
    el.lightboxImg.onerror = () => {
      el.lightboxStage.dataset.status = 'error';
      el.lightboxMissing.hidden = false;
    };
    el.lightboxImg.alt = `${item.text} — ${item.description}`;
    el.lightboxImg.src = imgUrl;
    if (el.lightboxImg.complete && el.lightboxImg.naturalWidth > 0) {
      el.lightboxStage.dataset.status = 'loaded';
      el.lightboxMissing.hidden = true;
    }

    // LINE Chatroom simulation
    el.simPromptBubble.textContent =
      CHAT_PROMPTS_BY_CATEGORY[item.category] || '哈囉～快傳一張阿伶貼圖看看！';

    el.simStickerFallback.hidden = true;
    el.simStickerImg.hidden = false;
    el.simStickerImg.onload = () => {
      el.simStickerImg.hidden = false;
      el.simStickerFallback.hidden = true;
    };
    el.simStickerImg.onerror = () => {
      el.simStickerImg.hidden = true;
      el.simStickerFallback.hidden = false;
    };
    el.simStickerImg.src = imgUrl;

    // Show mini tab tray specifically when viewing tab.png
    if (item.kind === 'tab') {
      el.lineTabTray.hidden = false;
      el.simTabImg.src = imgUrl;
    } else {
      el.lineTabTray.hidden = true;
    }

    // Sync revision note textarea
    const noteText = getNote(item.id);
    el.lightboxNoteTextarea.value = noteText;
    el.lightboxClearNoteBtn.disabled = !hasNote(item.id);
    el.lightboxSaveHint.textContent = '即時自動儲存';
  }

  function stepLightbox(delta) {
    if (!el.previewDialog.open || state.currentLightboxIndex < 0) return;
    populateLightbox(state.currentLightboxIndex + delta);
  }

  /* ------------------------------------------------------------------------
     Revision Notes Summary Modal, JSON Export/Import & Clear Confirm
     ------------------------------------------------------------------------ */

  function openNotesSummaryModal() {
    const notedCount = getNotedItems().length;
    el.summaryDialogCount.textContent = `${notedCount} 張待修改`;
    el.summaryListPreview.textContent = buildNotesReportText();
    el.summaryInlineFeedback.textContent = '';
    el.summaryCopyBtn.disabled = notedCount === 0;
    el.summaryDownloadTxtBtn.disabled = notedCount === 0;
    el.notesSummaryDialog.showModal();
  }

  async function handleCopyNotesList(inModal = false) {
    const notedCount = getNotedItems().length;
    if (notedCount === 0) {
      if (inModal) {
        el.summaryInlineFeedback.textContent = '目前尚未填寫任何修改註記';
      } else {
        showToast('目前尚未填寫任何修改註記');
      }
      return;
    }

    try {
      await copyTextToClipboard(buildNotesReportText());
      if (inModal) {
        el.summaryInlineFeedback.textContent = `已複製 ${notedCount} 筆修改註記到剪貼簿！`;
        announceStatus(`已複製 ${notedCount} 筆修改註記到剪貼簿`);
      } else {
        showToast(`已複製 ${notedCount} 筆修改註記，可直接貼回對話！`);
      }
    } catch {
      if (inModal) {
        el.summaryInlineFeedback.textContent = '複製失敗，請手動選取上方文字複製';
      } else {
        showToast('無法存取剪貼簿，請點擊「檢視清單」手動複製');
      }
    }
  }

  function handleDownloadNotesTxt() {
    const notedCount = getNotedItems().length;
    if (notedCount === 0) return;
    const blob = new Blob([`\uFEFF${buildNotesReportText()}\n`], {
      type: 'text/plain;charset=utf-8',
    });
    triggerBlobDownload(blob, `修改註記清單-${formatDateStamp()}.txt`);
    el.summaryInlineFeedback.textContent = '已下載文字檔！';
  }

  function handleExportJson() {
    const payload = {
      project: state.manifest?.title || '阿伶 LINE 貼圖系列',
      version: state.manifest?.version || '1.0',
      exportedAt: new Date().toISOString(),
      notedCount: getNotedItems().length,
      notes: state.notes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, `aling-sticker-notes-${formatDateStamp()}.json`);
    showToast(`已匯出 JSON 備份（含 ${payload.notedCount} 筆修改註記）`);
  }

  async function handleImportJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawNotes =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.notes && typeof parsed.notes === 'object'
          ? parsed.notes
          : parsed;

      if (!rawNotes || typeof rawNotes !== 'object' || Array.isArray(rawNotes)) {
        throw new Error('JSON 格式不符');
      }

      let importedCount = 0;
      const merged = { ...state.notes };
      for (const [id, value] of Object.entries(rawNotes)) {
        if (!state.itemById.has(id)) continue;
        if (typeof value === 'string' && value.trim().length > 0) {
          merged[id] = value;
          importedCount += 1;
        }
      }

      state.notes = merged;
      saveNotesToStorage();
      syncAllCardNoteUIs();
      applyFilters();
      showToast(`已成功匯入 ${importedCount} 筆修改註記`);
    } catch {
      showToast('匯入失敗：請確認選擇的是有效的修改註記 JSON 檔');
    } finally {
      el.importJsonInput.value = '';
    }
  }

  function handleConfirmClearClose(returnValue) {
    if (returnValue !== 'confirm') return;
    state.notes = {};
    saveNotesToStorage();
    syncAllCardNoteUIs();
    applyFilters();
    showToast('已清空所有修改註記');
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */

  function wireEvents() {
    el.themeToggleBtn.addEventListener('click', toggleColorScheme);
    el.refreshImagesBtn.addEventListener('click', refreshAllImages);
    el.downloadAllZipBtn.addEventListener('click', handleDownloadAllZip);

    // Background switchers (toolbar & lightbox)
    const handleBgClick = (event) => {
      const chip = event.target.closest('.bg-chip[data-bg]');
      if (!chip) return;
      setPreviewBg(chip.dataset.bg, true);
    };
    el.bgSwitcher.addEventListener('click', handleBgClick);
    el.lightboxBgSwitcher.addEventListener('click', handleBgClick);

    // LINE chat simulation theme toggle inside lightbox
    document.querySelector('.line-sim-mode-toggle')?.addEventListener('click', (event) => {
      const btn = event.target.closest('.sim-mode-btn[data-sim-theme]');
      if (!btn) return;
      setSimChatTheme(btn.dataset.simTheme);
    });

    // Search & filter
    el.searchInput.addEventListener('input', () => {
      state.searchQuery = el.searchInput.value;
      applyFilters();
    });

    el.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      el.searchInput.value = '';
      el.searchInput.focus();
      applyFilters();
    });

    el.onlyNotedCheckbox.addEventListener('change', () => {
      state.onlyNoted = el.onlyNotedCheckbox.checked;
      applyFilters();
    });

    el.resetFiltersBtn.addEventListener('click', resetAllFilters);

    // Notes dock actions
    el.openNotesModalBtn.addEventListener('click', openNotesSummaryModal);
    el.quickCopyNotesBtn.addEventListener('click', () => handleCopyNotesList(false));
    el.exportJsonBtn.addEventListener('click', handleExportJson);
    el.importJsonBtn.addEventListener('click', () => el.importJsonInput.click());
    el.importJsonInput.addEventListener('change', (event) => {
      handleImportJsonFile(event.target.files?.[0]);
    });
    el.clearAllNotesBtn.addEventListener('click', () => {
      if (getNotedItems().length === 0) return;
      el.confirmClearDialog.showModal();
    });

    // Summary dialog buttons
    el.summaryCopyBtn.addEventListener('click', () => handleCopyNotesList(true));
    el.summaryDownloadTxtBtn.addEventListener('click', handleDownloadNotesTxt);

    // Lightbox controls
    el.lightboxPrevBtn.addEventListener('click', () => stepLightbox(-1));
    el.lightboxNextBtn.addEventListener('click', () => stepLightbox(1));

    el.lightboxRetryBtn.addEventListener('click', () => {
      if (state.currentLightboxIndex < 0) return;
      state.cacheBust = String(Date.now());
      populateLightbox(state.currentLightboxIndex);
    });

    el.lightboxDownloadBtn.addEventListener('click', () => {
      const item = state.allItems[state.currentLightboxIndex];
      if (item) downloadSingleSticker(item);
    });

    el.lightboxNoteTextarea.addEventListener('input', () => {
      const item = state.allItems[state.currentLightboxIndex];
      if (!item) return;
      const val = el.lightboxNoteTextarea.value;
      setNote(item.id, val, 'lightbox');
      el.lightboxClearNoteBtn.disabled = !hasNote(item.id);
      el.lightboxSaveHint.textContent = '已自動儲存';
    });

    el.lightboxClearNoteBtn.addEventListener('click', () => {
      const item = state.allItems[state.currentLightboxIndex];
      if (!item) return;
      setNote(item.id, '', 'external');
      el.lightboxNoteTextarea.value = '';
      el.lightboxClearNoteBtn.disabled = true;
      el.lightboxSaveHint.textContent = '已清除註記';
      if (state.onlyNoted) {
        applyFilters();
      }
    });

    // Keyboard navigation in Lightbox (ignore when editing text)
    document.addEventListener('keydown', (event) => {
      if (!el.previewDialog.open) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepLightbox(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepLightbox(1);
      }
    });

    // Toast dismiss
    el.statusToastClose.addEventListener('click', hideToast);

    // Cross-tab sync for theme and notes
    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEYS.SCHEME) {
        applyColorSchemeFromStorage();
      } else if (event.key === STORAGE_KEYS.BG && VALID_BGS.has(event.newValue)) {
        setPreviewBg(event.newValue, false);
      } else if (event.key === STORAGE_KEYS.NOTES) {
        state.notes = loadNotesFromStorage();
        syncAllCardNoteUIs();
        applyFilters();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */

  async function init() {
    setupDialogFallbacks();
    wireEvents();

    // Restore persisted background & notes
    const savedBg = safeStorageGet(STORAGE_KEYS.BG);
    setPreviewBg(VALID_BGS.has(savedBg) ? savedBg : 'line-blue', false);
    state.notes = loadNotesFromStorage();

    try {
      const response = await fetch('./stickers/manifest.json', { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`無法讀取 manifest.json（HTTP ${response.status}）`);
      }
      const manifest = await response.json();
      state.manifest = manifest;
      if (manifest.version && !state.cacheBust) {
        state.cacheBust = String(manifest.version);
      }

      if (manifest.title) {
        el.projectTitle.textContent = manifest.title;
        document.title = `${manifest.title}｜線上預覽站`;
      }
      if (manifest.subtitle) {
        el.projectSubtitle.textContent = manifest.subtitle;
      }

      const coverSpec = manifest.specs?.cover || { width: 240, height: 240 };
      const tabSpec = manifest.specs?.tab || { width: 96, height: 74 };
      const stickerSpec = manifest.specs?.sticker || { width: 370, height: 320 };

      const coverItem = {
        ...manifest.cover,
        kind: 'cover',
        width: manifest.cover?.width || coverSpec.width,
        height: manifest.cover?.height || coverSpec.height,
      };

      const tabItem = {
        ...manifest.tab,
        kind: 'tab',
        width: manifest.tab?.width || tabSpec.width,
        height: manifest.tab?.height || tabSpec.height,
      };

      const stickerItems = (manifest.stickers || []).map((sticker) => ({
        ...sticker,
        kind: 'sticker',
        width: sticker.width || stickerSpec.width,
        height: sticker.height || stickerSpec.height,
      }));

      state.featuredItems = [coverItem, tabItem];
      state.stickerItems = stickerItems;
      state.allItems = [...state.featuredItems, ...state.stickerItems];
      state.itemById = new Map(state.allItems.map((item) => [item.id, item]));

      renderCategoryPills();
      renderAllCards();
      updateNotesSummaryCounters();
      applyFilters();
    } catch (error) {
      console.error(error);
      el.loadErrorBanner.hidden = false;
      el.loadErrorBanner.textContent = `載入貼圖清單失敗：${error.message}。若在本機直接開啟檔案，請改用本地靜態伺服器（如 python3 -m http.server）或透過 GitHub Pages 瀏覽。`;
      el.resultSummary.textContent = '載入失敗';
    }
  }

  init();
})();
