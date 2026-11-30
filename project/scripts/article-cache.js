const articleRequests = new Map();
const articleCacheLifetime = 5 * 60 * 1000;

function loadArticleMarkdown(article) {
    const key = `macroplate-article:${article.file}`;
    if (articleRequests.has(key)) return articleRequests.get(key);
    try {
        const saved = JSON.parse(sessionStorage.getItem(key));
        if (saved && Date.now() - saved.time < articleCacheLifetime && typeof saved.markdown === 'string') {
            return Promise.resolve(saved.markdown);
        }
    } catch {
        // Articles still load when browser storage is unavailable.
    }
    const request = fetch(article.file).then(async response => {
        if (!response.ok) throw new Error(`Could not load article: ${response.status}`);
        const markdown = await response.text();
        try {
            sessionStorage.setItem(key, JSON.stringify({time: Date.now(), markdown}));
        } catch {
            // Storage is optional.
        }
        return markdown;
    }).catch(error => {
        articleRequests.delete(key);
        throw error;
    });
    articleRequests.set(key, request);
    return request;
}

function preloadArticle(event) {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const url = new URL(link.href, window.location.href);
    const articlePage = new URL('article.html', window.location.href);
    if (url.origin !== articlePage.origin || url.pathname !== articlePage.pathname) return;
    const article = articles.find(item => item.id === url.searchParams.get('id'));
    if (article) loadArticleMarkdown(article).catch(() => {});
}

document.addEventListener('pointerover', preloadArticle);
document.addEventListener('focusin', preloadArticle);
