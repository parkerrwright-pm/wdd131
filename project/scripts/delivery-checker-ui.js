import { supportedZipCodes } from "./delivery-checker.js";

const form = document.querySelector("#delivery-form");
const zipInput = document.querySelector("#delivery-zip");
const toast = document.querySelector("#delivery-toast");
const icon = document.querySelector("#delivery-icon");
const message = document.querySelector("#delivery-message");

form.addEventListener("submit", event => {
    event.preventDefault();
    const zip = zipInput.value.trim();
    if (!/^\d{5}$/.test(zip)) {
        message.textContent = "Enter a valid 5-digit ZIP code.";
        toast.dataset.state = "error";
        zipInput.setAttribute("aria-invalid", "true");
    } else {
        zipInput.removeAttribute("aria-invalid");
        const supported = supportedZipCodes.includes(zip);
        message.textContent = supported
            ? `We deliver to ${zip}. Standard delivery is $10 per delivery.`
            : `We do not currently deliver to ${zip}. Please double-check your ZIP code and try again. We currently deliver to Salt Lake County, Northern Utah County, and Southern Davis County.`;
        toast.dataset.state = supported ? "success" : "error";
    }
    icon.textContent = toast.dataset.state === "success" ? "✓" : "!";
    toast.hidden = false;
    zipInput.blur();
    // Let the keyboard close before bringing the response into view.
    window.setTimeout(() => {
        if (!toast.hidden) {
            toast.scrollIntoView({ block: "end", inline: "nearest", behavior: "smooth" });
        }
    }, 350);
});

document.querySelector("#delivery-dismiss").addEventListener("click", () => {
    toast.hidden = true;
    zipInput.focus();
});
zipInput.addEventListener("input", () => {
    toast.hidden = true;
    zipInput.removeAttribute("aria-invalid");
});

