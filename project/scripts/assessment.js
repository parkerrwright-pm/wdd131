import { assessmentConfig } from "./assessment-config.js";

function googleBookingUrl(value, embedded = false) {
    try {
        const url = new URL(value);
        const schedule = url.hostname === "calendar.google.com"
            && url.pathname.startsWith("/calendar/appointments/schedules/");
        const shortLink = !embedded && url.hostname === "calendar.app.google" && url.pathname.length > 1;
        if (url.protocol !== "https:" || url.username || url.password || (!schedule && !shortLink)) return "";
        return url.href;
    } catch {
        return "";
    }
}

export function getAssessmentLinks(config) {
    const number = String(config.whatsAppNumber ?? "").replace(/[\s()+.-]/g, "");
    const message = "Hi Macro Plate, I have a question about the free nutritional assessment.";
    const embed = googleBookingUrl(config.bookingEmbedUrl, true);
    return {
        booking: googleBookingUrl(config.bookingUrl) || embed,
        embed,
        whatsApp: /^[1-9]\d{7,14}$/.test(number)
            ? `https://api.whatsapp.com/send/?phone=${number}&text=${encodeURIComponent(message)}` : ""
    };
}

export function configureAssessment(page, config) {
    const links = getAssessmentLinks(config);
    const ready = page.querySelector("#assessment-booking-ready");
    const status = page.querySelector("#assessment-booking-status");
    const fallback = page.querySelector("#assessment-booking-link");
    const embed = page.querySelector("#assessment-booking-embed");
    const contact = page.querySelector("#assessment-contact");
    const whatsApp = page.querySelector("#assessment-whatsapp");
    const configured = Boolean(links.booking || links.embed);

    ready.hidden = !configured;
    status.hidden = configured;
    fallback.hidden = !links.booking;
    if (links.booking) fallback.href = links.booking;
    else fallback.removeAttribute("href");

    embed.replaceChildren();
    embed.hidden = !links.embed;
    if (links.embed) {
        const frame = page.createElement("iframe");
        frame.src = links.embed;
        frame.title = "Book a free Macro Plate nutritional assessment";
        frame.loading = "lazy";
        embed.append(frame);
    }
    contact.hidden = !links.whatsApp;
    if (links.whatsApp) whatsApp.href = links.whatsApp;
    else whatsApp.removeAttribute("href");
}

if (typeof document !== "undefined") configureAssessment(document, assessmentConfig);
