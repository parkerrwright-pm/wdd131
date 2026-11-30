export const activityFactors = [1.2, 1.375, 1.465, 1.55, 1.725, 1.9];

export function estimateProtein({ units, age, sex, weight, height, feet, inches, activity }) {
    if (!['us', 'metric'].includes(units)) throw new Error('Choose US or metric units.');
    if (!Number.isInteger(age) || age < 18 || age > 80) throw new Error('Enter an age from 18 to 80.');
    if (!['male', 'female'].includes(sex)) throw new Error('Choose a gender.');
    if (!Number.isFinite(weight) || weight <= 0) throw new Error('Enter a weight greater than zero.');
    if (!activityFactors.includes(activity)) throw new Error('Choose an activity level.');
    let heightCm = height;
    if (units === 'us') {
        if (!Number.isInteger(feet) || feet < 1 || !Number.isFinite(inches) || inches < 0 || inches >= 12) {
            throw new Error('Enter your height in feet and inches (inches must be under 12).');
        }
        heightCm = (feet * 12 + inches) * 2.54;
    }
    if (!Number.isFinite(heightCm) || heightCm <= 0) throw new Error('Enter a height greater than zero.');
    const kg = units === 'us' ? weight * 0.45359237 : weight;
    const bmr = 10 * kg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
    if (bmr <= 0) throw new Error('Check your height and weight for the selected units.');
    const calories = bmr * activity;
    return {
        kg, heightCm, bmr, calories,
        low: kg, high: kg * 1.8,
        lowerLimit: kg * 0.83,
        calorieLow: calories * 0.1 / 4.1,
        calorieHigh: calories * 0.35 / 4.1
    };
}
