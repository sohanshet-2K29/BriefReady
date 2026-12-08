# BriefReady — UI refresh

This refresh focuses on the freelancer-facing interface: compact navigation, a clearer first screen, a side-by-side request/workspace overview, responsive spacing, and a persistent one-click light/dark theme toggle.

## Run locally

Requirements: Node.js 22+

1. Extract this folder.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and add your own Adaption AI key/model if you want AI analysis.
4. Run `npm run dev`.
5. Open the local URL printed by Vite (usually `http://localhost:5173`).

The API key belongs only in `.env` on your machine or in your hosting provider's environment settings. Do not put it in frontend code or commit `.env`.

## What changed

- Reworked the header into a compact workspace navigation with a light/dark toggle.
- Reduced the hero height and clarified the product value proposition.
- Tightened the workspace heading and made the request panel more compact.
- Replaced the empty-state illustration area with a scannable explanation of confirmed, unclear and missing information.
- Added a four-card findings summary above the existing report after analysis.
- Kept existing analysis, editing, file import/export and API source files intact.

## Important verification notes

- Backend/API and shared analysis files were not intentionally modified in this UI refresh.
- The frontend JSX syntax was checked. A full Vite production build could not be completed in the authoring environment because the platform-specific Rolldown native binding was unavailable.
