# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep route-level UI in React components and use the shared API client for relative `/api` requests. Each capability should expose accessible loading, empty, success, and error states.
- Logic tier decision: Keep HTTP parsing, validation, status codes, and response shapes in Express routes; put persistence and business rules in explicit TypeScript service functions.
- Data tier decision: Enforce required fields, references, defaults, and valid ranges in Mongoose schemas. Seed stable demo records with upserts, preserve unrelated records, and reconcile a seeded user's former team membership when moving that user.
- Activity tracking approach: Validate activity type, positive minutes, and well-formed IDs for an existing user and team before writing. Store the submitted user/team references and activity details, calculate points as the activity's minutes, and set `occurredAt` when creating the record. Return deliberate 4xx responses for invalid or missing references.
- Team management approach: Require a name and mascot, default members to an empty array, and preserve submitted members when creating and listing teams. Reject a missing name with `400`.
- Leaderboard approach: Sum activity points by team, sort by total points descending, and return `teamName`, `totalPoints`, and a 1-based rank for each result.
- Workout suggestions approach: Find the user by email and use their most recent activity to select the first suggestion's focus when available; otherwise use their fitness goal. Include a short reason tied to that focus and return a deliberate 4xx when no user matches.

## Test plan

- Data tier: `npm run test:data --prefix octofit-tracker/backend` checks schema requirements/defaults and repeatable, non-destructive seeding. A failure points to a model contract or seed behavior regression. Baseline: 4 of 5 tests fail because required validation is missing for User, Team, Activity, and Workout; the seeding test passes.
- API logic: `npm run test:api --prefix octofit-tracker/backend` checks input validation, persistence, response shapes, leaderboard ordering, and workout recommendations. A failure points to an endpoint or business-rule contract regression. Baseline: all 4 tests fail: invalid activity/team input returns `501` instead of `400`, the leaderboard is empty, and the first workout suggestion does not match the user's activity pattern.
- Presentation: `npm test --prefix octofit-tracker/frontend` checks API-backed rendering and accessible loading, empty, and error states for each route. A failure points to route rendering, API-client use, or a missing/incorrect UI state. Baseline: all 15 tests fail, including the three shared rendering/request checks and the state checks across all four routes.
- Backend build: `npm run build --prefix octofit-tracker/backend` checks TypeScript compilation. A failure indicates a backend type/build error. Baseline: passes.
- Frontend build: `npm run build --prefix octofit-tracker/frontend` checks TypeScript compilation and the Vite production bundle. A failure indicates a frontend type/build error. Baseline: passes.
