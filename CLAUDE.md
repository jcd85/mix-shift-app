# Mix Shift Analysis Tool

## What This Is
A web app for mix shift decomposition. The user enters segment-level
data for two time periods (revenue and gross margin dollars per segment).
The app decomposes the change in the aggregate gross margin rate into
rate effect, mix effect, and (where applicable) an interaction term,
using Kitagawa-Oaxaca-Blinder (KOB) attribution at the category level.

## Math Reference
See mix_shift_example.xlsx for the canonical decomposition logic.
All calculations should match this spreadsheet exactly.

## Decomposition Methods (toggle in UI)
1. **Paasche** — KOB with current period weights. Mix attribution:
   (w_i1 - w_i0)(r_i0 - R_0). Rate attribution: w_i1 × Δr_i.
2. **Laspeyres** — KOB with base period weights. Mix attribution:
   (w_i1 - w_i0)(r_i1 - R_1). Rate attribution: w_i0 × Δr_i.
3. **Shapley (Fisher)** — simple average of Paasche and Laspeyres.
4. **Volume-weighted (Backdoor Criterion)** — weighted average of
   Paasche and Laspeyres where weights = each period's share of
   total volume across both periods: w_LY = V0/(V0+V1),
   w_TY = V1/(V0+V1). This is the default method.

## Aggregate Check
Each sheet also includes an aggregate mix-rate method as a validation
check. The KOB category-level attributions should sum to match the
aggregate-level mix and rate effects.

## Stack
- React with TypeScript
- Tailwind CSS for styling
- Recharts for charts
- Vite as the build tool

## Structure
- Keep all decomposition math in a separate utils file
- Components in a components/ directory
- Write unit tests for the math functions
- Include a pre-loaded sample dataset so the user can see how it
  works immediately

## UI Requirements
- User can toggle between the four decomposition methods
- Results table showing category-level mix, rate, and total attribution
- Waterfall chart showing aggregate rate walk from Period A to Period B
- Support adding/removing segments
- Support CSV paste for bulk data entry
