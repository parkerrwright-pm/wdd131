import { supportedZipCodes, deliveryFee, getDeliveryAreasForZip } from "./delivery-checker.js?v=delivery2";

export function initializeDeliveryChecker(page, browser) {
    const form = page.querySelector("#delivery-form");
    if (!form) return;
    const zipInput = page.querySelector("#delivery-zip");
    const toast = page.querySelector("#delivery-toast");
    const icon = page.querySelector("#delivery-icon");
    const message = page.querySelector("#delivery-message");
    const areaLinks = page.querySelector("#delivery-area-links");

    function clearAreas() {
        areaLinks.replaceChildren();
        areaLinks.hidden = true;
    }
    function showAreas(zip) {
        const matches = getDeliveryAreasForZip(zip);
        if (!matches.length) return;
        const heading = page.createElement("p");
        heading.textContent = "Explore delivery coverage for this ZIP:";
        const list = page.createElement("ul");
        for (const area of matches) {
            const item = page.createElement("li");
            const link = page.createElement("a");
            link.href = new URL(`../delivery/${area.slug}/`, import.meta.url).href;
            link.textContent = area.name;
            item.append(link);
            list.append(item);
        }
        areaLinks.append(heading, list);
        areaLinks.hidden = false;
    }
    form.addEventListener("submit", event => {
        event.preventDefault();
        clearAreas();
        const zip = zipInput.value.trim();
        if (!/^\d{5}$/.test(zip)) {
            message.textContent = "Enter a valid 5-digit ZIP code.";
            toast.dataset.state = "error";
            zipInput.setAttribute("aria-invalid", "true");
        } else {
            zipInput.removeAttribute("aria-invalid");
            const supported = supportedZipCodes.includes(zip);
            message.textContent = supported
                ? `We deliver to ${zip}. Standard delivery is $${deliveryFee} per delivery.`
                : `We do not currently deliver to ${zip}. Please double-check your ZIP code and try again. We currently deliver to Salt Lake County, Northern Utah County, and Southern Davis County.`;
            toast.dataset.state = supported ? "success" : "error";
            if (supported) showAreas(zip);
        }
        icon.textContent = toast.dataset.state === "success" ? "✓" : "!";
        toast.hidden = false;
        zipInput.blur();
        browser.setTimeout(() => {
            if (!toast.hidden) toast.scrollIntoView({block:"end", inline:"nearest", behavior:"smooth"});
        }, 350);
    });
    page.querySelector("#delivery-dismiss").addEventListener("click", () => {
        toast.hidden = true;
        zipInput.focus();
    });
    zipInput.addEventListener("input", () => {
        toast.hidden = true;
        clearAreas();
        zipInput.removeAttribute("aria-invalid");
    });
}

if (typeof document !== "undefined") initializeDeliveryChecker(document, window);
