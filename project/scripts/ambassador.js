import { ambassadorConfig } from "./ambassador-config.js";

function googleFormUrl(value, embedded = false) {
    try {
        const url = new URL(value);
        if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return "";
        const publishedForm = url.hostname === "docs.google.com"
            && /^\/forms\/d\/(?:e\/)?[A-Za-z0-9_-]+\/viewform\/?$/.test(url.pathname);
        const shortLink = url.hostname === "forms.gle" && /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
        if (embedded ? !publishedForm : !publishedForm && !shortLink) return "";
        if (embedded) url.searchParams.set("embedded", "true");
        return url.href;
    } catch {
        return "";
    }
}

export function getApplicationLinks(config = {}) {
    const embedUrl = googleFormUrl(config.embedUrl, true);
    let formUrl = googleFormUrl(config.formUrl);
    if (!formUrl && embedUrl) {
        const direct = new URL(embedUrl);
        direct.searchParams.delete("embedded");
        formUrl = direct.href;
    }
    return { formUrl, embedUrl };
}

export function initializeAmbassadorApplication(page, config) {
    const status = page.querySelector("#ambassador-application-status");
    if (!status) return;
    const overview = page.querySelector("#ambassador-application-overview");
    const container = page.querySelector("#ambassador-form-embed");
    const direct = page.querySelector("#ambassador-form-direct");
    const link = page.querySelector("#ambassador-form-link");
    const links = getApplicationLinks(config);

    container.replaceChildren();
    container.hidden = true;
    direct.hidden = true;
    overview.hidden = false;
    link.removeAttribute("href");
    status.textContent = "Applications are not open yet. Please check back soon.";

    if (!links.formUrl) return;
    link.href = links.formUrl;
    direct.hidden = false;
    overview.hidden = true;
    status.textContent = links.embedUrl
        ? "Complete the application below. If it does not load, select Open application form."
        : "Select Open application form to complete your application.";

    if (links.embedUrl) {
        const frame = page.createElement("iframe");
        frame.className = "ambassador-form-frame";
        frame.title = "Macro Plate Ambassador Application";
        frame.loading = "lazy";
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.src = links.embedUrl;
        container.append(frame);
        container.hidden = false;
    }
}

if (typeof document !== "undefined") initializeAmbassadorApplication(document, ambassadorConfig);
