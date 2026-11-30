// USDA October 2026 monthly amounts; grocery-only, all meals prepared at home.
const rates = {
    budget: { male: 318.5, female: 277, youngerChild: 262.1, olderChild: 271.4 },
    moderate: { male: 398.9, female: 337, youngerChild: 305.6, olderChild: 351.2 },
    premium: { male: 486.8, female: 430.2, youngerChild: 357.8, olderChild: 409.8 }
};

// Cost assumptions recovered from the reference calculator, not USDA diet rates.
export const dietTypes = {
    standard: { label: "Standard", multiplier: 1 },
    vegetarian: { label: "Vegetarian", multiplier: 0.85 },
    vegan: { label: "Vegan", multiplier: 0.81 },
    keto: { label: "Keto", multiplier: 1.30 },
    paleo: { label: "Paleo", multiplier: 1.25 },
    glutenFree: { label: "Gluten-Free", multiplier: 1.13 }
};

export const weeksPerMonth = 4.333;
export const plans = {
    weightLoss: { name: "Weight Loss Program", price: 150, meals: 10 },
    maintenance: { name: "Weight Maintenance Program", price: 150, meals: 10 },
    muscle10: { name: "Muscle Gain Program", price: 190, meals: 10 },
    muscle: { name: "Muscle Gain — Breakfast, Lunch & Dinner", price: 225, meals: 15 },
    weightLoss15: { name: "Weight Loss — Breakfast, Lunch & Dinner", price: 180, meals: 15 },
    maintenance15: { name: "Maintenance — Breakfast, Lunch & Dinner", price: 180, meals: 15 }
};

export const supportedZipCodes = [
    "84006", "84009", "84020", "84044", "84047", "84065", "84070", "84081",
    "84084", "84088", "84092", "84093", "84094", "84095", "84096", "84101",
    "84102", "84103", "84104", "84105", "84106", "84107", "84108", "84109",
    "84111", "84112", "84113", "84114", "84115", "84116", "84117", "84118",
    "84119", "84120", "84121", "84123", "84124", "84128", "84129",
    "84003", "84004", "84005", "84043", "84045", "84062",
    "84010", "84011", "84014", "84025", "84054", "84087"
];

function requireNumber(value, min, max, name, whole = false) {
    if (!Number.isFinite(value) || value < min || value > max || (whole && !Number.isInteger(value))) {
        throw new Error(`Check ${name}. Enter ${whole ? "a whole number" : "a number"} from ${min} to ${max}.`);
    }
}

export function estimateGroceries(size, style, dietType = "standard") {
    requireNumber(size, 1, 12, "household size", true);
    if (!Object.hasOwn(dietTypes, dietType)) throw new Error("Choose a diet type.");
    if (!Object.hasOwn(rates, style)) throw new Error("Choose a shopping style.");
    const rate = rates[style];
    const adults = rate.male + rate.female;
    let base;
    if (size === 1) base = adults / 2;
    else if (size === 2) base = adults;
    else if (size === 3) base = adults + rate.youngerChild;
    else base = adults + rate.youngerChild + rate.olderChild
        + (size - 4) * (rate.youngerChild + rate.olderChild) / 2;

    const factor = size === 1 ? 1.2 : size === 2 ? 1.1 : size === 3 ? 1.05
        : size === 4 ? 1 : size <= 6 ? 0.95 : 0.9;
    const diet = dietTypes[dietType];
    const monthly = base * factor * diet.multiplier;
    return { monthly, weekly: monthly / weeksPerMonth, perPerson: monthly / size,
        dietLabel: diet.label, adjustmentPercent: Math.round((diet.multiplier - 1) * 100) };
}

export function compareMeals(planId, packages, currentMealCost, deliveries, zip) {
    if (!Object.hasOwn(plans, planId)) throw new Error("Choose a Macro Plate plan.");
    requireNumber(packages, 1, 12, "weekly plan packages", true);
    requireNumber(currentMealCost, 0, 200, "current cost per comparable meal");
    requireNumber(deliveries, 1, 7, "deliveries per week", true);
    if (!/^\d{5}$/.test(zip)) throw new Error("Enter a 5-digit ZIP code.");
    const plan = plans[planId];
    if (plan.price === null) throw new Error("Pricing for this plan is not available yet.");
    const meals = plan.meals * packages;
    const currentWeekly = meals * currentMealCost;
    const foodWeekly = plan.price * packages;
    const available = supportedZipCodes.includes(zip);
    // No delivered comparison is quoted outside the supplied service area.
    if (!available) return { available, meals, foodWeekly, currentWeekly };
    const deliveryWeekly = deliveries * 10;
    const macroWeekly = foodWeekly + deliveryWeekly;
    return { available, meals, foodWeekly, currentWeekly, deliveryWeekly, macroWeekly,
        currentMonthly: currentWeekly * weeksPerMonth,
        macroMonthly: macroWeekly * weeksPerMonth,
        difference: macroWeekly - currentWeekly,
        perMeal: macroWeekly / meals };
}

export function estimatePlanCost(planId, packages) {
    if (!Object.hasOwn(plans, planId)) throw new Error("Choose a Macro Plate plan.");
    requireNumber(packages, 0, 12, "weekly plan packages", true);
    const plan = plans[planId];
    const meals = plan.meals * packages;
    if (plan.price === null && packages > 0) {
        return { pricePending: true, meals };
    }
    const foodWeekly = plan.price * packages;
    const deliveryWeekly = packages > 0 ? 10 : 0;
    const macroWeekly = foodWeekly;
    return { meals, foodWeekly, deliveryWeekly, macroWeekly,
        macroMonthly: macroWeekly * weeksPerMonth, perMeal: meals > 0 ? macroWeekly / meals : 0 };
}

// Relative age weights recovered from the reference's public constants module.
export const ageWeights = { adults: 1, seniors: 0.95, teens: 0.98, children: 0.79, infants: 0.54 };

export function estimateHouseholdGroceries(members, style, dietType = "standard") {
    let total = 0;
    let weightedMembers = 0;
    for (const [group, weight] of Object.entries(ageWeights)) {
        const count = members[group] ?? 0;
        requireNumber(count, 0, 12, group, true);
        total += count;
        weightedMembers += count * weight;
    }
    requireNumber(total, 1, 12, "total household members", true);
    if (!Object.hasOwn(dietTypes, dietType)) throw new Error("Choose a diet type.");
    const referenceMembers = total <= 2 ? total : 2 + (total - 2) * ageWeights.children;
    const benchmark = estimateGroceries(Math.min(total, 6), style).monthly;
    // The reference adds $228 per extra member above six before adjusting age mix.
    const base = benchmark + Math.max(0, total - 6) * 228;
    const monthly = base * weightedMembers / referenceMembers * dietTypes[dietType].multiplier;
    return { monthly, weekly: monthly / weeksPerMonth, yearly: monthly * 12,
        perPerson: monthly / total, totalPeople: total };
}

export function compareGroceryCosts(groceries, plan) {
    const householdMeals = groceries.totalPeople * 21;
    if (plan.meals > householdMeals) return { comparable: false, householdMeals };
    const groceryWeekly = groceries.weekly * plan.meals / householdMeals;
    return { comparable: true, householdMeals, groceryWeekly,
        groceryMonthly: groceryWeekly * weeksPerMonth,
        differenceWeekly: plan.macroWeekly - groceryWeekly,
        differenceMonthly: (plan.macroWeekly - groceryWeekly) * weeksPerMonth };
}

export function estimateMixedBudget(members, participants, style, dietType, planId, packages, dining = {}) {
    const groceries = estimateHouseholdGroceries(members, style, dietType);
    const plan = estimatePlanCost(planId, packages);
    if (plan.pricePending) throw new Error("Pricing for this plan is not available yet.");
    let weightedTotal = 0;
    let participantCount = 0;
    for (const [group, weight] of Object.entries(ageWeights)) {
        const count = members[group] ?? 0;
        const selected = participants[group] ?? 0;
        requireNumber(selected, 0, count, `${group} on the meal plan`, true);
        if ((group === "infants" || group === "children") && selected > 0) throw new Error("Children and infants remain on the grocery budget.");
        weightedTotal += count * weight;
        participantCount += selected;
    }
    if (plan.meals > 0 && participantCount === 0) throw new Error("Select who will use the meal plan.");
    if (plan.meals === 0 && participantCount > 0) throw new Error("Choose meal packages or clear the meal-plan participants.");
    if (plan.meals > participantCount * 21) throw new Error("Selected meals exceed 21 per meal-plan participant per week. Reduce packages or add participants.");
    const outings = dining.outings ?? 0;
    const diners = dining.people ?? groceries.totalPeople;
    requireNumber(outings, 0, 21, "times eating out per week");
    requireNumber(diners, 0, groceries.totalPeople, "average people per outing");
    const eatingOutMeals = outings * diners;
    const eatingOutPerPerson = eatingOutMeals / groceries.totalPeople;
    const participantDiningMeals = eatingOutPerPerson * participantCount;
    const replacedDiningMeals = Math.min(plan.meals, participantDiningMeals);
    const homePrepMeals = plan.meals - replacedDiningMeals;
    const groceryShare = 1 - eatingOutPerPerson / 21;
    const replacedShare = participantCount > 0 ? homePrepMeals / (participantCount * 21) : 0;
    const diningBefore = eatingOutMeals * 14.5;
    const diningAfter = (eatingOutMeals - replacedDiningMeals) * 14.5;
    const groceriesBefore = groceries.weekly * groceryShare;
    const beforeWeekly = groceriesBefore + diningBefore;
    const groups = {};
    let nonParticipantGroceries = 0;
    let participantGroceries = 0;
    for (const [group, weight] of Object.entries(ageWeights)) {
        const count = members[group] ?? 0;
        const selected = participants[group] ?? 0;
        const perPersonWeekly = groceries.weekly * weight / weightedTotal;
        const nonPlanWeekly = (count - selected) * perPersonWeekly * groceryShare;
        const onPlanWeekly = selected * perPersonWeekly * Math.max(0, groceryShare - replacedShare);
        groups[group] = { count, onPlan: selected, offPlan: count - selected,
            nonPlanWeekly, onPlanWeekly, remainingWeekly: nonPlanWeekly + onPlanWeekly };
        nonParticipantGroceries += nonPlanWeekly;
        participantGroceries += onPlanWeekly;
    }
    const remainingGroceries = nonParticipantGroceries + participantGroceries;
    const combinedWeekly = remainingGroceries + plan.macroWeekly + diningAfter;
    return { groceries, plan, groups, participantCount, replacedShare, nonParticipantGroceries,
        participantGroceries, remainingGroceries, combinedWeekly,
        diningBefore, diningAfter, groceriesBefore, beforeWeekly, replacedDiningMeals,
        differenceWeekly: combinedWeekly - beforeWeekly };
}

export function allocateMealParticipants(members, count) {
    const order = ["adults", "seniors", "teens"];
    let maximum = 0;
    for (const group of order) {
        requireNumber(members[group] ?? 0, 0, 12, group, true);
        maximum += members[group] ?? 0;
    }
    requireNumber(count, 0, Math.min(maximum, 12), "family members on meal prep", true);
    let remaining = count;
    const participants = {};
    for (const group of order) {
        participants[group] = Math.min(members[group] ?? 0, remaining);
        remaining -= participants[group];
    }
    return participants;
}
