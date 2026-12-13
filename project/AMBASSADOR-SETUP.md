# Ambassador program setup

The landing page is `ambassador-program/index.html`. It uses the current site branding and is linked from the homepage and shared navigation. The delivery-page template includes the same navigation link.

## Connect real applications

The application uses an embedded Google Form linked to the private business tracker owned by **Bebekita@gmail.com**. The existing WEX Drive connection is not the destination for applicant or referral records.

The separate owner packet contains:

- `Macro-Plate-Ambassador-Tracker.xlsx`: the blank tracking workbook to import as native Google Sheets.
- `GOOGLE-FORM-SETUP.md`: the account, import, publishing, and test-submission steps.
- `setup-google-form.gs`: a one-time owner-run form builder. It creates an unpublished form for review and links it to the imported tracker.
- The workbook operating guide: data-entry, monthly review, and history instructions.

After creating and publishing the Google Form, edit `scripts/ambassador-config.js`:

```js
export const ambassadorConfig = {
    formUrl: "",
    embedUrl: ""
};
```

Use the public respondent link for `formUrl` and the iframe `src` supplied by Google for `embedUrl`. Supported links use HTTPS on `docs.google.com/forms/`; a `forms.gle` short link can also supply the direct application link. The script derives a direct link from a valid embed URL if needed.

The page shows its real application only when valid links are configured. Until then it explains that applications are not open and shows an overview of the information applicants will provide. Loading an iframe never counts as a submitted application. Google Forms displays the actual submission confirmation.

Keep private editor links, spreadsheet IDs, applicant responses, customer records, and reward data in the owner's private Google resources. The website configuration contains only public form URLs. The website does not create checkout coupons or automatically apply meal-plan discounts.

## Program rules

- A referral code activates after approval, purchase verification, and configuration of the actual first-order offer. A verified existing meal-plan purchase can satisfy the initial-purchase requirement.
- Qualified referrals are new customers with a completed, paid meal-plan order using the ambassador's code. Self-referrals, cancellations, and fully refunded qualifying orders do not qualify.
- At calendar month-end in America/Denver, qualified customers with active weekly subscriptions determine the following month's tier. Paused or cancelled subscriptions do not count.
- Registered Affiliate: 0 referrals / 0%; Bronze: 1–2 / 15%; Silver: 3–4 / 30%; Gold: 5–9 / 50%; Platinum: 10+ / up to 100%.
- Weekly reward value is `min(eligible meal-plan subtotal × earned percentage, $150)` across that week's orders. Delivery and extras are excluded. The owner checks this limit in sales records; the workbook records actual monthly discounts used.
- Referral revenue includes first and recurring meal-plan purchases, less refunds, excluding taxes and delivery. Month-to-month retention follows the previous month's active customer cohort; newly added customers do not increase that retention rate.

## Verify before opening applications

Run `npm test` from the project folder. This checks ambassador configuration and availability behavior, article rendering, and delivery coverage/navigation.

Then follow the owner guide to publish and test the actual form while signed out of Google. Required fields must block incomplete submissions, social details must remain optional, and a clearly labeled test application must appear in the private tracker. Keep test records out of ambassador/referral tracking.

Review both the embedded application and its direct-link fallback on a phone. Confirm the spreadsheet and response summaries are not publicly accessible. Only Google Forms confirms receipt; application approval and rewards are reviewed separately.

This implementation is for WDD131 review. Publishing to `macroplatemealprep.com/ambassador-program/` is a later step. The new landing page retains `noindex,follow` until production activation.
