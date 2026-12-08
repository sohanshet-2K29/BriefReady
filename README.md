# BriefReady

**Turn vague client requests into clear, actionable project briefs.**

BriefReady helps freelancers and developers understand what a client actually needs before starting a project. It analyses unstructured project requests, identifies confirmed, unclear and missing requirements, and generates questions that help clarify expectations.

##  Live Demo

[Try BriefReady](https://recursivemindsbriefready.vercel.app/)
## The Problem

Client requests are often incomplete or ambiguous.

A client might describe what they want without specifying important details such as functionality, budget, deadlines, platform or design preferences.

This can lead to misunderstandings, scope creep and unnecessary back-and-forth communication.

## What BriefReady Does

BriefReady transforms an unstructured client request into an organised project brief.

### Key Features

- **Requirement Analysis:** Analyses client requests and extracts relevant project requirements.
- **Confirmed Requirements:** Identifies information explicitly provided by the client.
- **Unclear Requirements:** Highlights ambiguous information that needs clarification.
- **Missing Requirements:** Identifies important details that haven't been provided.
- **Client Questions:** Generates questions to help freelancers clarify incomplete requirements.
- **Final Project Brief:** Organises the collected information into a structured project brief.
- **Editing:** Allows users to review and refine the extracted information.
- **File Import/Export:** Supports working with project information through file import and export.
- **Light/Dark Mode:** Provides a theme toggle for the workspace.

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend |
| Vite | Development and build tooling |
| Node.js | Backend runtime |
| Express | Local development API server |
| Zod | Data validation |
| Adaption AI API | AI-powered requirement analysis |

## Running Locally

### Prerequisites

- Node.js 22+
- npm

### Installation

1. Clone the repository:

   git clone YOUR_GITHUB_REPOSITORY_URL


2. Navigate into the project:

   cd briefready
   

3. Install dependencies:

   npm install
   

4. Create a `.env` file using `.env.example` as a template.

5. Add your Adaption API credentials:

   ADAPTION_API_KEY=your_api_key
   ADAPTION_MODEL=gemma-4-31b-it

6. Start the development servers:

   npm run dev
   

7. Open the local URL printed by Vite, usually:

   `http://localhost:5173`

### Production Build

To generate the frontend production build:

npm run build


### Run Tests

npm test


## Deployment

The project is configured for deployment on Vercel.

- Frontend: Vite production build.
- Backend: Vercel serverless API function.
- API endpoint: `/api/analyze`.

Configure `ADAPTION_API_KEY` and, optionally, `ADAPTION_MODEL` in your Vercel project environment variables.

Never expose API credentials in frontend code or commit your `.env` file.

## Project Structure

briefready/
├── api/          # Vercel serverless API
├── scripts/      # Utility scripts
├── server/       # Backend analysis logic and local server
├── shared/       # Shared analysis and validation logic
├── src/          # React frontend
├── test/         # Automated tests
├── index.html
├── package.json
├── vercel.json
└── vite.config.js

## License

This project is currently not distributed under an open-source license.