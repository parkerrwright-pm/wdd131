export function initializeToolTabs(page, browser) {
    const tabList = page.querySelector('#tool-tabs');
    if (!tabList) return;
    const tabs = [...tabList.querySelectorAll('button')];
    const panels = tabs.map(tab => page.getElementById(tab.dataset.tool));
    if (panels.some(panel => !panel)) return;
    const defaultTool = 'food-cost';

    function selectTool(tool, updateUrl = false) {
        const selected = tabs.some(tab => tab.dataset.tool === tool) ? tool : defaultTool;
        tabs.forEach((tab, index) => {
            const active = tab.dataset.tool === selected;
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            panels[index].hidden = !active;
        });
        if (updateUrl && browser.location.hash !== `#${selected}`) {
            const url = new URL(browser.location.href);
            url.hash = selected;
            browser.history.pushState(null, '', url);
        }
    }

    tabList.setAttribute('role', 'tablist');
    tabs.forEach((tab, index) => {
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', panels[index].id);
        panels[index].setAttribute('role', 'tabpanel');
        panels[index].setAttribute('aria-labelledby', tab.id);
        panels[index].tabIndex = 0;
        tab.addEventListener('click', () => selectTool(tab.dataset.tool, true));
        tab.addEventListener('keydown', event => {
            let next;
            if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
            if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = tabs.length - 1;
            if (next === undefined) return;
            event.preventDefault();
            selectTool(tabs[next].dataset.tool, true);
            tabs[next].focus({ preventScroll: true });
        });
    });
    function selectFromUrl() {
        selectTool(browser.location.hash.slice(1));
    }
    selectFromUrl();
    tabList.hidden = false;
    browser.addEventListener('popstate', selectFromUrl);
    browser.addEventListener('hashchange', selectFromUrl);
}

if (typeof document !== 'undefined') initializeToolTabs(document, window);
