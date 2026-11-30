import { estimateHouseholdGroceries, estimatePlanCost, estimateMixedBudget, allocateMealParticipants, weeksPerMonth, ageWeights } from "./food-cost-core.js";

const form = document.querySelector("#food-cost-form");
const results = document.querySelector("#cost-results");
const error = document.querySelector("#cost-error");
const monthly = document.querySelector("#monthly-grocery");
const summary = document.querySelector("#grocery-summary");
const groceryMessage = document.querySelector("#grocery-message");
const memberButtons = [...form.querySelectorAll("[data-group]")];
const periodButtons = [...document.querySelectorAll("[data-period]")];
let period = "weekly";
const participantGroups = ["adults", "seniors", "teens"];
const participantInput = document.querySelector("#meal-prep-members");
let participantsEdited = false;
const diningInput = document.querySelector("#dining-people");
let diningEdited = false;

const money = value => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Math.round((value + Number.EPSILON * Math.max(1, Math.abs(value))) * 100) / 100);
const setText = (id, text) => { document.querySelector(`#${id}`).textContent = text; };

function updateEstimates() {
    const values = new FormData(form);
    const members = {};
    for (const group of Object.keys(ageWeights)) {
        const value = values.get(group);
        members[group] = value === "" ? NaN : Number(value);
    }
    const total = Object.values(members).reduce((sum, count) => sum + count, 0);
    if (Number.isInteger(total) && total >= 0) {
        diningInput.max = String(total);
        if (!diningEdited || Number(diningInput.value) > total) diningInput.value = String(total);
    }
    const dining = {
        outings: values.get("outings") === "" ? NaN : Number(values.get("outings") ?? 0),
        people: diningInput.value === "" ? NaN : Number(diningInput.value)
    };
    let participants = {};
    let participantProblem = "";
    const validEligible = participantGroups.every(group => Number.isInteger(members[group]) && members[group] >= 0 && members[group] <= 12);
    if (validEligible) {
        const maximum = Math.min(members.adults + members.seniors + members.teens, 12);
        participantInput.max = String(maximum);
        if (!participantsEdited) participantInput.value = String(Math.min(members.adults + members.seniors, 12));
        else if (Number(participantInput.value) > maximum) participantInput.value = String(maximum);
    }
    try {
        participants = allocateMealParticipants(members, participantInput.value === "" ? NaN : Number(participantInput.value));
    } catch (problem) {
        participantProblem = problem.message;
    }
    setText("household-total", Number.isInteger(total)
        ? `${total} ${total === 1 ? "person" : "people"}` : "Check household counts");
    for (const button of memberButtons) {
        button.disabled = button.dataset.step === "-1"
            ? !(members[button.dataset.group] > 0) : total >= 12;
    }
    const isMonthly = period === "monthly";
    const periodName = isMonthly ? "month" : "week";
    let groceries;
    let quote;
    setText("monthly-title", isMonthly ? "Monthly Grocery Budget" : "Weekly Grocery Budget");
    for (const button of periodButtons) button.setAttribute("aria-pressed", String(button.dataset.period === period));
    try {
        groceries = estimateHouseholdGroceries(members, values.get("style"), values.get("dietType"));
        monthly.textContent = money(isMonthly ? groceries.monthly : groceries.weekly);
        const style = { budget: "Budget", moderate: "Standard", premium: "Premium" }[values.get("style")];
        summary.textContent = `${total}-person household · ${style} shopping`;
        setText("person-week", money(groceries.weekly / total));
        setText("person-month", money(groceries.perPerson));
        groceryMessage.textContent = "";
    } catch (problem) {
        monthly.textContent = "—";
        summary.textContent = "";
        setText("person-week", "—"); setText("person-month", "—");
        groceryMessage.textContent = total === 0 ? "Add at least one household member to see your estimate." : problem.message;
    }

    error.textContent = "";
    try {
        if (participantProblem) throw new Error(participantProblem);
        const packages = participantInput.value === "" ? NaN : Number(participantInput.value);
        quote = estimatePlanCost(values.get("plan"), packages);
        if (quote.pricePending) {
            setText("plan-total", "Price to be confirmed");
            setText("plan-summary", `${quote.meals} meals/week · breakfast, lunch & dinner`);
            setText("plan-delivery-note", "A budget estimate will be available once this plan is priced.");
        } else {
            setText("plan-total", `${money(isMonthly ? quote.macroMonthly : quote.macroWeekly)} / ${periodName}`);
            setText("plan-summary", quote.meals === 0 ? "No meal packages selected" : `${quote.meals} meals/week`);
            setText("plan-delivery-note", quote.meals === 0 ? "No delivery needed." : "Delivery: $10 per week.");
        }
        results.hidden = false;
    } catch (problem) {
        results.hidden = true;
        error.textContent = problem.message;
    }
    const budgetValues = document.querySelector("#mixed-budget-values");
    budgetValues.hidden = true;
    setText("mixed-participants", "");
    setText("mixed-difference", "Adjust your household and meal plan to see the combined budget.");
    if (!groceries || !quote) return;
    if (quote.pricePending) {
        setText("mixed-difference", "This plan’s weekly price is not yet available for a household budget estimate.");
        return;
    }
    try {
        if (participantProblem) throw new Error(participantProblem);
        const selected = quote.meals === 0 ? {} : participants;
        const mixed = estimateMixedBudget(members, selected, values.get("style"), values.get("dietType"), values.get("plan"), Number(participantInput.value), dining);
        setText("before-budget", `${money(mixed.beforeWeekly * (isMonthly ? weeksPerMonth : 1))} / ${periodName}`);
        setText("dining-before", money(mixed.diningBefore * (isMonthly ? weeksPerMonth : 1)));
        setText("dining-after", money(mixed.diningAfter * (isMonthly ? weeksPerMonth : 1)));
        monthly.textContent = money(mixed.groceriesBefore * (isMonthly ? weeksPerMonth : 1));
        setText("person-week", money(mixed.groceriesBefore / total));
        setText("person-month", money(mixed.groceriesBefore * weeksPerMonth / total));
        const multiplier = isMonthly ? weeksPerMonth : 1;
        const amount = value => money(value * multiplier);
        const description = participantGroups.filter(group => (selected[group] ?? 0) > 0)
            .map(group => `${selected[group]} ${group === "adults" ? (selected[group] === 1 ? "adult" : "adults") : group === "seniors" ? (selected[group] === 1 ? "senior" : "seniors") : (selected[group] === 1 ? "teen" : "teens")}`);
        setText("mixed-participants", description.length ? `On meal prep: ${description.join(", ")}.` : "No meal plan selected; everyone remains on groceries.");
        setText("off-plan-groceries", amount(mixed.nonParticipantGroceries));
        setText("on-plan-groceries", amount(mixed.participantGroceries));
        setText("remaining-groceries", amount(mixed.remainingGroceries));
        setText("combined-budget", `${amount(mixed.combinedWeekly)} / ${periodName}`);
        const delta = mixed.differenceWeekly * multiplier;
        setText("mixed-difference", Math.abs(delta) < .005 ? "Same estimated household cost as before meal prep."
            : `${money(Math.abs(delta))} ${delta > 0 ? "more" : "less"} per ${periodName} than before meal prep.`);
        budgetValues.hidden = false;
    } catch (problem) {
        setText("mixed-difference", problem.message);
    }

}

for (const button of memberButtons) {
    button.addEventListener("click", () => {
        const input = document.querySelector(`#members-${button.dataset.group}`);
        const next = Number(input.value) + Number(button.dataset.step);
        if (Number.isInteger(next) && next >= 0 && next <= 12) {
            input.value = String(next);
            updateEstimates();
        }
    });
}
for (const button of periodButtons) {
    button.addEventListener("click", () => { period = button.dataset.period; updateEstimates(); });
}
function useManualParticipants() {
    participantsEdited = true;
    updateEstimates();
}
participantInput.addEventListener("input", useManualParticipants);
participantInput.addEventListener("change", useManualParticipants);
diningInput.addEventListener("input", () => { diningEdited = true; updateEstimates(); });
form.addEventListener("input", updateEstimates);
form.addEventListener("change", updateEstimates);
form.addEventListener("submit", event => { event.preventDefault(); updateEstimates(); });
form.addEventListener("reset", () => { period = "weekly"; participantsEdited = false; diningEdited = false; queueMicrotask(updateEstimates); });
updateEstimates();
