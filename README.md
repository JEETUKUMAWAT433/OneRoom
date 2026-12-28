# OneRoom

OneRoom is a MERN-stack foundation for an online video conferencing application. It includes independent React/Vite and Express applications, a reusable responsive UI system, cookie-based account authentication, meeting management, real-time participant presence and text chat, and LiveKit-powered WebRTC audio/video.

## Requirements

- Backend: Node.js 20.19+ or 22.12+
- Frontend: Node.js 22.22+ (required by the locked LiveKit dependency tree)
- npm
- MongoDB

## Project structure

```text
OneRoom/
├── backend/
│   ├── src/ (config, controllers, middleware, models, routes, services, sockets, utils)
│   └── test/
└── frontend/
    └── src/ (components, context, dashboard, hooks, meeting, pages, services, utils)
```

## Setup

Install dependencies independently:

```bash
cd frontend
npm install
```

```bash
cd backend
npm install
```

Create `backend/.env` and `frontend/.env` using the variable names below. Configure the backend `MONGODB_URI`, `JWT_SECRET`, and `COOKIE_SECRET`. Both secrets must be private values of at least 32 bytes; generate each locally with a cryptographically secure random generator, for example `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Do not commit `.env` files or put backend secrets in frontend variables.

The frontend's `VITE_API_URL` should point to the backend API (default `http://localhost:5000/api`). `CLIENT_URL` in the backend must match the frontend origin (default `http://localhost:5173`).

Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in `backend/.env` from your LiveKit deployment. They must be provided together. The API secret stays on the backend; the frontend receives only a room-scoped participant token and the public WebSocket URL. For local development, follow LiveKit's [local server guide](https://docs.livekit.io/transport/self-hosting/local/) (`livekit-server --dev`) and configure its matching development credentials. Use `wss://` for production deployments; the backend rejects insecure `ws://` URLs in production. LiveKit must be reachable by every browser joining the meeting.

| Variable | Application | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Backend | MongoDB connection string; use a local database for development and a restricted Atlas database user in production. |
| `JWT_SECRET` | Backend | Private signing secret for account authentication. |
| `COOKIE_SECRET` | Backend | Private secret for signed session cookies. |
| `CLIENT_URL` | Backend | Exact frontend origin allowed by credentialed CORS (for example `http://localhost:5173`). |
| `LIVEKIT_URL` | Backend | LiveKit WebSocket URL; use `wss://` in production. |
| `LIVEKIT_API_KEY` | Backend | LiveKit server API key. |
| `LIVEKIT_API_SECRET` | Backend | LiveKit server API secret; never expose it to the browser. |
| `VITE_API_URL` | Frontend | Backend API base URL (for example `http://localhost:5000/api`). |

The backend listens on port `5000` by default. Store production values in the deployment platform's secret manager, not in source control or build-time frontend variables.

## Run the applications

Start MongoDB, then run each application in a separate terminal:

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

The frontend is served at <http://localhost:5173>. The backend listens at <http://localhost:5000> by default; check <http://localhost:5000/api/health> for API/database health.

## Authentication

- `POST /api/auth/register` creates an account and sets a signed, HttpOnly session cookie.
- `POST /api/auth/login` authenticates and sets the session cookie.
- `POST /api/auth/logout` clears the session cookie.
- `GET /api/auth/me` returns the current authenticated user.
- `PATCH /api/auth/profile` updates the authenticated user's name, email, or profile image. Email changes require the current password; image uploads accept JPEG, PNG, or WebP up to 512 KB.
- `PUT /api/auth/settings` persists theme, meeting-device, notification, and privacy preferences for the authenticated user.
- `GET /api/auth/notifications` lists that user's meeting notifications; `PATCH /api/auth/notifications/:notificationId/read` marks one as read.
- `POST /api/meetings/:meetingId/invitations` lets the host send an in-app invitation to a OneRoom member by email.
- `GET /api/auth/meetings/:meetingId/participants/:userId/avatar` serves a profile image only to another authenticated member of the same meeting when sharing is enabled.
- `POST /api/meetings` creates a meeting for the authenticated user, optionally password-protected, scheduled, configured for a waiting room, or explicitly open to guests.
- `POST /api/meetings/:meetingId/join` validates a meeting ID, password, and guest policy, then creates a participant admission request.
- `GET /api/meetings/:meetingId/join-status` checks a participant's waiting-room status using its short-lived meeting access token.
- `GET /api/meetings/:meetingId` returns meeting details to its host or an admitted participant.
- `GET /api/meetings/:meetingId/waiting-participants` lists pending requests for the host.
- `GET /api/meetings/:meetingId/messages` returns chronological persisted chat history only to the host or an admitted meeting participant.
- `POST /api/meetings/:meetingId/participants/:participantId/admit` and `/deny` let the host decide waiting-room requests.
- `POST /api/meetings/:meetingId/start` marks the host's scheduled meeting active.
- `PATCH /api/meetings/:meetingId` edits a future scheduled meeting; `POST /api/meetings/:meetingId/cancel` cancels one. Both require the meeting host.
- `GET /api/meetings/history` returns paginated, searchable meeting history for the authenticated host or a participant who joined. It accepts `search`, `status`, ISO 8601 `from`/`to`, `page`, and `limit` query parameters.

The account JWT is stored only in the signed HttpOnly cookie, never in browser storage or the JSON response. Meeting admission uses a separate random, short-lived, meeting-scoped token stored in session storage; only its hash is persisted. Cookies use `Secure` in production; serve the frontend and API over HTTPS in production. Login and registration are available at `/login` and `/signup`; successful authentication opens the protected `/dashboard`. The dashboard shows upcoming scheduled meetings, and the meeting-history page supports search, status/date filters, and pagination. Active history rows refresh once per minute and show elapsed duration; host-ended meetings persist their actual end time and final duration. Account profile and preferences are stored per user; email changes require password confirmation, and profile images are limited to 512 KB with JPEG/PNG/WebP signature validation. Device defaults are mirrored locally for pre-join device selection. Notification preferences control upcoming, invitation, waiting-room, and meeting-end notices. Meeting IDs are cryptographically random, scheduled start times are stored as UTC instants with their IANA time zone, and optional meeting passwords are bcrypt-hashed. Guests can join only when the host explicitly enables guest access; waiting-room requests require host approval before the pre-join lobby opens. The lobby provides camera/microphone previews and stops its temporary tracks when leaving. Choosing **Join Now** is the explicit consent to publish the selected camera and microphone in the LiveKit room; turning either device off in the lobby keeps it off when the room opens. Direct room URLs do not request or publish media.

`POST /api/meetings/:meetingId/livekit-token` issues an active meeting member a short-lived token scoped to the corresponding LiveKit room, camera/microphone/screen-share publishing, and subscription. The host or an admitted participant must be authorized for that meeting; waiting-room participants and unrelated users cannot receive a token. The meeting room uses LiveKit for participant video, screen sharing, and remote audio playback, with device selection, participant status, connection feedback, and distinct leave/end actions.

## Realtime meeting events

Socket.IO is attached to the same HTTP server as the API. Socket handshakes authenticate the signed HttpOnly account cookie, or a valid meeting-scoped admission token for guests. Every meeting event rechecks meeting membership and permissions; sender identity, display name, and role are derived on the server. Event acknowledgements use `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

Client events are `join-meeting`, `leave-meeting`, `send-message`, `participant-status`, `request-admission`, `admit-participant`, and `reject-participant`; hosts can also use `set-meeting-lock`, `mute-participant`, `remove-participant`, and `end-meeting`. Server events include `participant-joined`, `participant-left`, `participant-removed`, `receive-message`, `participant-updated`, `meeting-lock-changed`, `waiting-room-updated`, `meeting-ended`, `admission-requested`, `admission-approved`, and `admission-rejected`. Privileged socket events validate the authenticated meeting host on the server; mute and remove actions use LiveKit's server-side room administration API.

The meeting room displays live participant video, screen shares, audio, text chat, and LiveKit participant status. Hosts can review waiting-room requests, mute or remove admitted participants, lock a meeting against new joins, and end it for everyone. Meeting chat history is stored in MongoDB; admitted participants load it through the authorized messages endpoint, while Socket.IO delivers new messages in real time. Message submissions include an idempotency key to avoid duplicate persistence on retries. Socket.IO connection-state recovery is enabled for short interruptions on a single server process. Multi-instance deployments need a shared Socket.IO adapter and sticky sessions. Socket.IO carries meeting status and text only; WebRTC media is carried by LiveKit.

## Tests

Backend integration tests use Node's built-in test runner and dedicated temporary MongoDB databases. Account tests cover profile updates, image validation, settings persistence, and notification ownership. Meeting tests cover scheduling, host-only edits/cancellation, invitations, history authorization, filtering, and pagination. The Socket.IO integration test connects multiple independently authenticated clients and checks member-only chat/presence, admission decisions, meeting-lock enforcement, participant moderation permissions, duplicate connections, and host-only meeting termination. The LiveKit integration test verifies active-meeting membership, guest and waiting-room authorization, room-scoped token grants, participant identity claims, and server-side mute/removal requests:

```bash
cd backend
npm test
```

The test database is dropped after the test run. The frontend production bundle can be checked with:

```bash
cd frontend
npm run build
```

## Production deployment

Deploy the frontend and backend as separate applications. Provision MongoDB and LiveKit first, configure their credentials as backend secrets, and verify that browsers can reach both the HTTPS frontend/API and the LiveKit signaling/media endpoints.

### MongoDB Atlas

1. Create an Atlas cluster and a dedicated database user with only the permissions required by this application.
2. Restrict Atlas network access to the backend deployment's outbound IP addresses; do not allow unrestricted access in production.
3. Copy the driver's SRV connection string into the backend secret `MONGODB_URI`. URL-encode reserved characters in the username or password, and keep the URI out of frontend configuration and logs.
4. Deploy the backend and verify `GET /api/health` reports a healthy database connection.

### LiveKit

Create a LiveKit Cloud project or deploy a production LiveKit server using the [LiveKit deployment documentation](https://docs.livekit.io/transport/self-hosting/deployment/). Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` only in the backend's secret store. Use TLS (`wss://`) and configure the signaling and WebRTC media ports/firewall rules required by your LiveKit deployment. A working backend token endpoint alone does not prove browser-to-browser media connectivity; test audio, camera video, screen sharing, permissions, and reconnects from separate browsers on the deployed network.

### Backend

1. Use a supported Node.js release, install production dependencies with `npm ci --omit=dev`, and provide the backend environment variables from the table above.
2. Configure `CLIENT_URL` to the exact HTTPS origin serving the frontend. Credentialed CORS must not use a wildcard origin.
3. Run the production entry point with `npm start` behind a managed HTTPS reverse proxy or platform ingress. Configure the proxy to preserve the original host/protocol so production secure cookies work.
4. Keep the API private behind HTTPS, enable deployment health checks against `/api/health`, and store logs without authentication cookies, tokens, passwords, or database connection strings.

#### Render

For a Render Web Service in this monorepo, set the root directory to `backend`, the build command to `npm ci`, and the start command to `npm start` (not `npm run dev`, which starts the development watcher). Add `MONGODB_URI`, `JWT_SECRET`, `COOKIE_SECRET`, `CLIENT_URL`, and the three LiveKit variables as Render environment variables; Render supplies `PORT`. In MongoDB Atlas, allow the Render service's outbound IP addresses in the Atlas IP access list and ensure the database user and SRV URI are valid. If startup logs report MongoDB server selection failure, the API cannot reach Atlas and exits before opening its health endpoint; check the URI, credentials, Atlas IP access list, and outbound connectivity. Deploy the frontend separately with root directory `frontend`, build command `npm ci && npm run build`, publish directory `dist`, and `VITE_API_URL` set to the deployed API URL ending in `/api`. Set backend `CLIENT_URL` to the frontend's exact public origin.

### Frontend

1. Set `VITE_API_URL` to the HTTPS API base URL, for example `https://api.example.com/api`.
2. Use Node.js 22.22 or newer, then build with `npm ci` and `npm run build`; deploy the contents of `frontend/dist` to a static host/CDN.
3. Configure SPA fallback routing to `index.html`; serve only over HTTPS and use the same origin configured as backend `CLIENT_URL`.
4. Vite variables are embedded in the public bundle. Only public configuration such as the API URL belongs in `VITE_*`; never put database, JWT, cookie, or LiveKit API secrets there.

## Known limitations

- Automated LiveKit tests validate meeting authorization and token grants; they do not exercise real camera, microphone, screen-share, or network connectivity between browsers. Complete that check against a configured LiveKit deployment before release.
- The Socket.IO server uses in-process connection-state recovery. Multi-instance deployment requires a shared Socket.IO adapter and sticky sessions, as well as a deployment-specific scaling test.
- `npm run build` currently succeeds but reports frontend JavaScript chunks larger than 500 kB; monitor load performance and consider code-splitting before scaling the application.
- Browser validation of authenticated meeting flows requires a running backend, MongoDB, and valid LiveKit credentials. Public page rendering does not establish end-to-end meeting readiness.

## UI and backend foundations

The frontend uses React Router, Axios with credentialed requests, Context API, Tailwind CSS v4, Remix Icon, and the official LiveKit React components/client. Shared controls and layout components are in `frontend/src/components/`; the light/dark theme tokens and focus styles are in `frontend/src/index.css`. Flowbite React is not installed because native reusable components cover the current UI.

The backend uses Express, Mongoose, Helmet, credentialed origin-restricted CORS, bounded JSON parsing, and development request logging. API responses use consistent JSON success/error envelopes and centralized error handling. User passwords are bcrypt-hashed, excluded from normal queries and JSON, and validated against bcrypt's 72-byte limit.
