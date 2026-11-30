import { estimateProtein } from "./protein-core.js";

const form = document.querySelector("#protein-form");
const units = document.querySelector("#protein-units");
const weight = document.querySelector("#protein-weight");
const feet = document.querySelector("#protein-feet");
const inches = document.querySelector("#protein-inches");
const height = document.querySelector("#protein-height");
const getUnits = () => document.querySelector("#protein-metric").checked ? "metric" : "us";
let previousUnits = getUnits();
const setText = (id, text) => { document.querySelector(`#${id}`).textContent = text; };
const number = input => input.value.trim() === "" ? NaN : Number(input.value);
const round = value => Math.round(value);

function showUnits() {
    const metric = getUnits() === "metric";
    document.querySelector("#protein-us-height").hidden = metric;
    document.querySelector("#protein-metric-height").hidden = !metric;
    feet.disabled = metric;
    inches.disabled = metric;
    height.disabled = !metric;
    setText("protein-weight-label", metric ? "Weight (kg)" : "Weight (lb)");
}

function updateProtein() {
    try {
        const result = estimateProtein({
            units: getUnits(),
            age: number(document.querySelector("#protein-age")),
            sex: document.querySelector("#protein-sex").value,
            weight: number(weight), height: number(height), feet: number(feet), inches: number(inches),
            activity: number(document.querySelector("#protein-activity"))
        });
        setText("protein-range", `${round(result.calorieLow)}–${round(result.calorieHigh)} g/day`);
        setText("protein-calorie-range", `${round(result.low)}–${round(result.high)} g/day`);
        setText("protein-calories", `${round(result.calories).toLocaleString("en-US")} calories/day`);
        setText("protein-lower-limit", `${round(result.lowerLimit)} g/day`);
        setText("protein-error", "");
    } catch (error) {
        for (const id of ["protein-range", "protein-calorie-range", "protein-calories", "protein-lower-limit"]) setText(id, "—");
        setText("protein-error", error.message);
    }
}

units.addEventListener("change", () => {
    if (getUnits() !== previousUnits) {
        if (weight.value !== "" && Number.isFinite(number(weight))) {
            weight.value = String(getUnits() === "metric" ? number(weight) * 0.45359237 : number(weight) / 0.45359237);
        }
        if (getUnits() === "metric") {
            height.value = Number.isFinite(number(feet)) && Number.isFinite(number(inches))
                ? String((number(feet) * 12 + number(inches)) * 2.54) : "";
        } else if (Number.isFinite(number(height))) {
            const totalInches = number(height) / 2.54;
            feet.value = String(Math.floor(totalInches / 12));
            inches.value = String(totalInches - Number(feet.value) * 12);
        } else {
            feet.value = "";
            inches.value = "";
        }
        previousUnits = getUnits();
    }
    showUnits();
    updateProtein();
});
form.addEventListener("input", updateProtein);
form.addEventListener("change", updateProtein);
form.addEventListener("submit", event => { event.preventDefault(); updateProtein(); });
form.addEventListener("reset", () => queueMicrotask(() => {
    previousUnits = getUnits();
    showUnits();
    updateProtein();
}));
showUnits();
updateProtein();
