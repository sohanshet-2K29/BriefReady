# BriefReady

**Turn vague client requests into clear, actionable project briefs.**

BriefReady helps freelancers and developers understand what a client actually needs before starting a project. It analyses unstructured project requests, identifies confirmed, unclear and missing requirements, and generates questions that help clarify expectations.

It also helps freelancers manage ongoing client communication, track changes in project scope, and maintain a history of their projects.

## Live Demo

[Try BriefReady](https://recursivemindsbriefready.vercel.app/)

## Screenshots
### Homepage
![Landing Page](screenshots/Landingpage.png)

### Workspace
![Workspace](screenshots/Workspace.png)

### Requirement Analysis
![Requirement Analysis](screenshots/analysis.png)

### Deep Analysis
![Deep Analysis](screenshots/DeepAnalysis.png)

### Client Reply Merge
![Client Reply Merge](screenshots/ClientLoop.png)

## Try BriefReady in One Minute

Explore BriefReady's core workflow using a sample project:

1. **Start with a Sample:** Open the [Live Demo](https://recursivemindsbriefready.vercel.app/), select *Bakery Orders*, and click **Analyse Request**.
2. **Establish a Baseline:** Navigate to *Version History*, save a version named `Agreed`, and mark it as the agreed baseline.
3. **Simulate a Client Update:** Under *Client Reply*, enter:
   > Also add online payments. The deadline is 15 January 2027.
   
   Click **Analyse Reply**, review the proposed changes, and apply your selected updates.
4. **Track Scope Changes:** Save a new version and compare it against the agreed baseline to generate a scope-change report.
5. **Try Client Questionnaires (Optional):** Create a client link, open it in a new tab, submit answers, and import the generated reply code into BriefReady.

Experience how BriefReady transforms initial requirements into an evolving, reviewable project brief.

## The Problem

Client requests are often incomplete or ambiguous.

A client might describe what they want without specifying important details such as functionality, budget, deadlines, platform or design preferences.

This can lead to misunderstandings, scope creep and unnecessary back-and-forth communication.

## What BriefReady Does

BriefReady transforms an unstructured client request into an organised project brief and helps freelancers manage it throughout the project lifecycle.

## Key Features

### 1. Requirement Analysis
- Analyses unstructured client requests using AI.
- Extracts relevant project requirements.
- Organises information into categories such as features, budget, deadline, design, platform and more.

### 2. Requirement Classification
- **Confirmed Requirements:** Identifies information explicitly provided by the client.
- **Unclear Requirements:** Highlights ambiguous information that needs clarification.
- **Missing Requirements:** Identifies important details that haven't been provided.
- **Client Questions:** Generates questions to help freelancers clarify incomplete requirements.

### 3. Interactive Project Workspace
- Review and edit extracted requirements.
- Refine the generated project brief.
- Track requirement statuses.
- View a summary of confirmed, unclear and missing information.

### 4. Client Reply Merge
Keep the project brief updated as client conversations progress.

- Paste a client's latest reply and analyse it against the existing brief.
- Detect newly introduced requirements.
- Identify updates to existing requirements.
- Flag contradictions instead of automatically overwriting confirmed information.
- Detect vague responses and generate clarification questions.
- Review proposed changes individually.
- Approve only the changes you want to apply.

All proposed changes require freelancer approval before being applied.

### 5. Client Questionnaire
Collect missing information directly from clients.

- Generate a shareable link containing the project's open questions.
- Clients can answer questions through a standalone page.
- The original project request is not included in the questionnaire link.
- Generate a reply code containing the client's answers.
- Import the reply code into BriefReady.
- Review and approve individual answers before merging them into the brief.

The questionnaire workflow does not require a separate database.

### 6. Version History & Scope Tracking
Track how project requirements evolve over time.

- Save named versions of a project brief.
- Mark a version as the agreed project baseline.
- Compare the current brief against the agreed baseline or another saved version.
- Identify added, removed and modified requirements.
- Generate a scope change report.
- Copy the report for documentation or client communication.

This helps freelancers identify changes in project scope and keep track of evolving requirements.

### 7. Project History
Every analysed project is automatically saved in the browser.

- Access previous projects through the History page.
- Reopen projects and continue working on them.
- Maintain separate versions and client conversations for each project.
- Delete projects when they are no longer needed.
- Export projects as JSON files for backup.

Project history is stored locally in the browser. Clearing browser site data removes locally saved projects, so exporting important projects is recommended.

### 8. File Import & Export
- Import and export project information.
- Export saved projects as JSON files.
- Keep backups of project data for future use.

### 9. Modern Workspace UI
- Compact freelancer-focused navigation.
- Side-by-side request and workspace overview.
- Responsive layout.
- Persistent light/dark theme toggle.
- Compact findings summary for quick project assessment.

## How It Works

1. **Submit a Request:** Paste the client's project description.
2. **Analyse Requirements:** BriefReady identifies confirmed, unclear and missing information.
3. **Review the Brief:** Edit and refine the generated requirements.
4. **Clarify with Clients:** Use Client Reply Merge or generate a client questionnaire.
5. **Approve Changes:** Review proposed updates before applying them.
6. **Track Scope:** Save versions and compare changes against the agreed baseline.
7. **Manage Projects:** Reopen previous projects through Project History.

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend |
| Vite | Development and build tooling |
| Node.js | Backend runtime |
| Express | Local development API server |
| Zod | Data validation |
| Adaption AI API | AI-powered requirement analysis |
| Vercel | Deployment and serverless API functions |

## Running Locally

### Prerequisites

- Node.js 22+
- npm

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/sohanshet-2K29/BriefReady.git
   ```

2. Navigate into the project:

   ```bash
   cd BriefReady
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Create a `.env` file using `.env.example` as a template.

5. Add your Adaption API credentials:

   ```env
   ADAPTION_API_KEY=your_api_key
   ADAPTION_MODEL=gemma-4-31b-it
   ```

   The newer `AI_API_KEY`, `AI_MODEL` and `AI_API_URL` environment variable names are also supported.

6. Start the development server:

   ```bash
   npm run dev
   ```

7. Open the local URL printed by Vite, usually:

   `http://localhost:5173`

For local testing of Vercel serverless API functions, use:

```bash
vercel dev
```

Without an AI key, the built-in rule-based analysis engine can be used where supported.

**Important:** Never expose API credentials in frontend code or commit your `.env` file.

### Production Build

Generate the frontend production build:

```bash
npm run build
```

### Run Tests

Execute the automated test suite:

```bash
npm test
```

### Test AI Integration

Check whether the configured AI integration is working:

```bash
npm run check-ai
```

This sends a sample request and may consume API credits.

## Deployment

The project is configured for deployment on Vercel.

- **Frontend:** Vite production build.
- **Backend:** Vercel serverless API functions.
- **Analysis endpoint:** `/api/analyze`
- **Client reply endpoint:** `/api/reply`

Configure the required environment variables in your Vercel project settings:

- `ADAPTION_API_KEY` or `AI_API_KEY`
- `ADAPTION_MODEL` or `AI_MODEL` (optional)
- `AI_API_URL` (optional)

Never expose API credentials in frontend code or commit your `.env` file.

## Project Structure

```text
BriefReady/
├── api/          # Vercel serverless API functions
├── scripts/      # Utility scripts
├── server/       # Backend analysis and reply logic
├── shared/       # Shared analysis, merge and validation logic
├── src/          # React frontend
├── test/         # Automated tests
├── index.html
├── package.json
├── vercel.json
└── vite.config.js
```

## Data Storage

- Project history, saved versions and client conversations are stored locally in the browser.
- Questionnaire links contain only open questions, not the original project request.
- Client questionnaire answers are returned through reply codes.
- Projects can be exported as JSON files for backup.
- AI-powered analysis sends relevant project information to the configured AI service.

No central database is required for the browser-based project history and questionnaire workflow.

## License

This project is currently not distributed under an open-source license.

---

**BriefReady — Understand the requirements. Clarify the scope. Build with confidence.**