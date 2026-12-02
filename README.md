# Callora

**Callora** is a web console for managing AI voice operations through the OmniDimension API. It brings agent setup, single-call dispatch, bulk campaigns, voice management, and call-log review into one responsive dashboard.

> **Project status:** This repository contains the application source. You need an OmniDimension account and API key to use account-backed features. The app does not currently include user sign-in or role-based access control; treat it as a private, trusted-admin tool until an authentication layer is added.

## What you can do

| Area | What it provides |
| --- | --- |
| **Overview** | Account call metrics, volume and outcome visualizations, agent activity, and recent calls. |
| **Dispatch** | Validate and send a single outbound call with agent and recipient details. |
| **Campaigns** | Prepare and submit bulk calling campaigns from contact data, with campaign options and validation. |
| **Agent studio** | Configure an agent’s instructions, voice and model, speech recognition, languages, call flow, audio, voicemail, and post-call actions. |
| **Voice library** | Upload a voice sample, create and manage cloned voices, check processing state, and preview available samples. |
| **Call logs** | Filter and page through call records, view details, request daily summaries, and export CSV. Phone numbers are masked in the overview, call-log table and details, and CSV export. |

The app uses the OmniDimension account connected through the configured server API key. Available models, providers, agents, calls, and voices depend on that account and on the provider API.

## How it is built

- **Application:** React 19, TanStack Start and TanStack Router, with Vite.
- **Language and validation:** TypeScript and Zod.
- **Styling and UI:** Tailwind CSS v4, Radix-based UI components, Lucide icons, and Recharts.
- **Server integration:** TanStack server functions call OmniDimension over HTTPS. The API key is read from the server process environment and is not intentionally embedded in browser code.
- **Tests:** Vitest and Testing Library. Unit tests cover API request construction, data formatting, validation, voice helpers, and routing.
- **Package manager:** Bun, using the committed `bun.lock` lockfile.

### Request path

```text
Browser UI
   │ typed, validated server-function request
   ▼
TanStack Start server functions (src/lib/*.functions.ts)
   │ Authorization: Bearer <server-side OMNIDIM_API_KEY>
   ▼
OmniDimension API
```

Form and request-building helpers live separately from network calls so they can be tested without sending calls to the provider. Server functions validate incoming data and read the credential at request time.

## Requirements

- Git
- Bun installed on your machine
- An OmniDimension account and API key for live provider-backed features

The interface can be explored locally without a working API key, but actions that call the provider will not succeed until the server environment has the key.

## Run locally

1. Clone the repository and enter its directory:

   ```sh
   git clone https://github.com/Fhiroj93/callora-ai.git
   cd callora-ai
   ```

2. Install the locked dependencies:

   ```sh
   bun install --frozen-lockfile
   ```

3. Create a local environment file from the safe template:

   **macOS / Linux**
   ```sh
   cp .env.example .env.local
   ```

   **PowerShell**
   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Open `.env.local` and set your own OmniDimension API key:

   ```dotenv
   OMNIDIM_API_KEY=replace-with-your-own-key
   ```

   Keep the real value only in your local environment or your hosting provider’s secret manager. Never paste a real key into source files, issues, screenshots, logs, or commits.

5. Start the development server:

   ```sh
   bun run dev
   ```

   Open the local URL printed by Vite in your terminal.

## Common commands

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the local development server. |
| `bun run build` | Create a production build. |
| `bun run preview` | Preview the production build locally. |
| `bun run lint` | Run ESLint. |
| `bun run test` | Run the Vitest suite once. |
| `bun run test:watch` | Run Vitest in watch mode. |

## Repository map

```text
src/
├── components/                 Shared application shell and feature UI
│   ├── agents/                 Agent-builder form components
│   ├── call-logs/              Log table, detail drawer, summaries
│   ├── campaigns/              Contact and campaign editors
│   ├── dispatch/               Dispatch form controls
│   ├── voices/                 Voice upload, details, and sample player
│   └── ui/                     Reusable UI primitives
├── hooks/                      Shared React hooks
├── lib/                        Types, validation, formatting, and API logic
│   ├── *.functions.ts          Server-side provider calls
│   └── *.test.ts               Unit tests for feature helpers
├── routes/                     File-based TanStack routes
│   ├── index.tsx               Overview dashboard (/)
│   ├── dispatch.tsx            Single-call dispatch (/dispatch)
│   ├── campaigns.tsx           Bulk campaigns (/campaigns)
│   ├── agents.tsx              Agent studio (/agents)
│   ├── voices.tsx              Voice library (/voices)
│   └── call-logs.tsx           Logs and exports (/call-logs)
├── routeTree.gen.ts            Generated route tree; do not edit manually
├── router.tsx                  Router setup
├── server.ts                   Server entry and error handling
└── styles.css                  Global styles and design tokens
```

`src/routes/README.md` documents the route-file conventions used by TanStack Router.

## Configuration and deployment

The only application secret currently required for provider calls is `OMNIDIM_API_KEY`. Configure it as a **server-side** environment variable in the deployment platform’s secret manager. Do not use a `VITE_`-prefixed variable: Vite exposes those variables to client-side code.

Build and preview using the commands above. The Vite configuration is supplied through `@lovable.dev/vite-tanstack-config`, whose current configuration includes a Cloudflare-oriented Nitro target. Before deploying elsewhere, verify that the selected runtime supports the app’s server functions and that the API key is available to the server runtime. Do not assume a static-only host can serve the provider-backed features.

## Security and privacy

- `.env` and local `.env.*` files are ignored by Git; `.env.example` is a placeholder with no credential.
- OmniDimension requests are made from server functions and use the API key as a Bearer token on the server.
- Phone numbers are masked in the listed UI and CSV surfaces. Masking is a presentation measure: it does not remove phone numbers or other personal data from the provider account, network responses, browser memory, or every possible field in a call record.
- Call records, transcripts, recordings, and voice samples can contain sensitive information. Use only an account and data you are authorized to access, and handle exports and local files accordingly.
- **There is currently no app-level authentication or authorization.** Anyone who can reach the deployed app may be able to invoke its server functions using the deployment’s configured provider account. Keep deployments private and add authentication and access controls before exposing the app to other users or the public internet.
- Never commit API keys, tokens, customer data, phone numbers, recordings, transcripts, or real `.env` files. If a credential was committed, revoke or rotate it; deleting it in a later commit does not remove it from Git history.

See [SECURITY.md](SECURITY.md) for reporting guidance and a short release checklist.

## Troubleshooting

- **Provider actions report a missing key:** Check that `OMNIDIM_API_KEY` is set in `.env.local` for local work or in the deployment’s server-side secrets. Restart the dev server after changing local environment values.
- **Provider requests fail despite a configured key:** Confirm that the key is valid for the OmniDimension account and that the deployment can make outbound HTTPS requests to the provider.
- **Build works locally but not after deployment:** Confirm that the selected host supports the configured Nitro/TanStack Start server runtime and server-side environment variables.
- **A feature shows different providers or voices:** Those lists are loaded from the connected OmniDimension account and may vary by account configuration.

## Contributing

Changes to documentation, tests, and application code are welcome. Keep credentials and customer information out of commits. Run the relevant checks before submitting a change:

```sh
bun run lint
bun run test
bun run build
```

## License

No license file is present in this repository. Unless a license is added, do not assume that the source is available for reuse, modification, or redistribution under an open-source license.
