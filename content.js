/**
 * 設定：既知の動画（視聴済み・視聴中）を非表示にする確率 (0.0 ～ 1.0)
 * 0.7 に設定すると、既知の動画の約7割が消え、3割が残ります。0 にすると間引きを行いません。
 * @constant {number}
 */
const REMOVE_PROBABILITY = 0.7;

/**
 * 処理対象とする動画カードのコンテナセレクタ
 * @constant {string}
 */
const VIDEO_CONTAINER_SELECTOR = [
    'ytd-rich-item-renderer',
    'ytd-compact-video-renderer',
    'ytd-grid-video-renderer',
    'ytd-video-renderer',
    'yt-lockup-view-model'
].join(', ');

/**
 * 視聴済み判定に使う要素のセレクタ（サムネイル下の赤いバー）
 * @constant {string}
 */
const WATCHED_INDICATOR_SELECTOR = [
    'ytd-thumbnail-overlay-resume-playback-renderer',
    'yt-thumbnail-overlay-progress-bar-view-model'
].join(', ');

/**
 * 間引きを行わないページ（視聴済みの動画を探すためのページ）
 * @constant {RegExp}
 */
const EXCLUDED_PATH = /^\/(feed\/(history|library|you|playlists)|playlist)(\/|$)/;

/**
 * 非表示にした動画カードにつける属性名（style.css で非表示にする）
 * @constant {string}
 */
const HIDDEN_ATTR = 'data-no-mix-hidden';

/**
 * 動画IDごとの「非表示にするか」の抽選結果。
 * 同じ動画の表示が、再描画のたびに変わらないようにする。
 * @type {Map<string, boolean>}
 */
const decisions = new Map();

/**
 * 動画カードのリンクから動画IDを取り出します。
 * @param {HTMLElement} element - 動画カード要素
 * @returns {string|null} 動画ID（動画でない場合はnull）
 */
function getVideoId(element) {
    const link = element.querySelector('a[href*="/watch?"]');
    return link ? new URL(link.href, location.origin).searchParams.get('v') : null;
}

/**
 * 動画を非表示にするかを抽選します。同じ動画には同じ結果を返します。
 * @param {string} videoId - 動画ID
 * @returns {boolean} 非表示にする場合はtrue
 */
function shouldRemove(videoId) {
    if (!decisions.has(videoId)) {
        decisions.set(videoId, Math.random() < REMOVE_PROBABILITY);
    }
    return decisions.get(videoId);
}

/**
 * 動画カードの表示・非表示を、今の中身に合わせて切り替えます。
 * YouTubeはカード要素を別の動画に使い回し、視聴済みバーも後から追加するため、
 * 一度判定した要素も毎回判定し直します。
 * @param {HTMLElement} element - 動画カード要素
 */
function processVideoElement(element) {
    const isWatched = element.querySelector(WATCHED_INDICATOR_SELECTOR) !== null;
    const videoId = isWatched ? getVideoId(element) : null;
    const hide = videoId !== null && !EXCLUDED_PATH.test(location.pathname) && shouldRemove(videoId);
    element.toggleAttribute(HIDDEN_ATTR, hide);
}

/**
 * ページ内の全動画をスキャンして処理を実行します。
 */
function scanAndFilterVideos() {
    document.querySelectorAll(VIDEO_CONTAINER_SELECTOR).forEach(processVideoElement);
}

/**
 * DOMの変更を監視します。変更が続く間も、スキャンは1フレームに1回までにします。
 */
function observeDomChanges() {
    let scheduled = false;
    const observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            scanAndFilterVideos();
        });
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['href']
    });
}

// --- 実行 ---
scanAndFilterVideos();
observeDomChanges();
