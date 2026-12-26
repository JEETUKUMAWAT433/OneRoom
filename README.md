# OneRoom

OneRoom is a MERN-stack foundation for an online video conferencing application. It includes independent React/Vite and Express applications, a reusable responsive UI system, cookie-based account authentication, meeting management, real-time participant presence and text chat, and LiveKit-powered WebRTC audio/video.

## Requirements

- Node.js 20.19+ or 22.12+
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

Copy `frontend/.env.example` and `backend/.env.example` to `.env` in their respective folders. Configure the backend `MONGODB_URI`, `JWT_SECRET`, and `COOKIE_SECRET`. Both secrets must be private values of at least 32 bytes; generate each locally with a cryptographically secure random generator, for example `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. The example file intentionally contains no credentials. Do not commit `.env` files.

The frontend's `VITE_API_URL` should point to the backend API (default `http://localhost:5000/api`). `CLIENT_URL` in the backend must match the frontend origin (default `http://localhost:5173`).

Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in `backend/.env` from your LiveKit deployment. They must be provided together. The API secret stays on the backend; the frontend receives only a room-scoped participant token and the public WebSocket URL. For local development, follow LiveKit's [local server guide](https://docs.livekit.io/transport/self-hosting/local/) (`livekit-server --dev`) and configure its matching development credentials. Use `wss://` for production deployments; the backend rejects insecure `ws://` URLs in production. LiveKit must be reachable by every browser joining the meeting.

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
- `POST /api/meetings` creates a meeting for the authenticated user, optionally password-protected, scheduled, configured for a waiting room, or explicitly open to guests.
- `POST /api/meetings/:meetingId/join` validates a meeting ID, password, and guest policy, then creates a participant admission request.
- `GET /api/meetings/:meetingId/join-status` checks a participant's waiting-room status using its short-lived meeting access token.
- `GET /api/meetings/:meetingId` returns meeting details to its host or an admitted participant.
- `GET /api/meetings/:meetingId/waiting-participants` lists pending requests for the host.
- `POST /api/meetings/:meetingId/participants/:participantId/admit` and `/deny` let the host decide waiting-room requests.
- `POST /api/meetings/:meetingId/start` marks the host's scheduled meeting active.

The account JWT is stored only in the signed HttpOnly cookie, never in browser storage or the JSON response. Meeting admission uses a separate random, short-lived, meeting-scoped token stored in session storage; only its hash is persisted. Cookies use `Secure` in production; serve the frontend and API over HTTPS in production. Login and registration are available at `/login` and `/signup`; successful authentication opens the protected `/dashboard`. The dashboard has active sidebar navigation, a mobile drawer, an account menu, appearance settings, and empty upcoming/recent-meeting, statistics, and activity sections. Profile details come from the authenticated user endpoint. Meeting IDs are cryptographically random and optional meeting passwords are bcrypt-hashed. Guests can join only when the host explicitly enables guest access; waiting-room requests require host approval before the pre-join lobby opens. The lobby provides camera/microphone previews and stops its temporary tracks when leaving. Choosing **Join Now** is the explicit consent to publish the selected camera and microphone in the LiveKit room; turning either device off in the lobby keeps it off when the room opens. Direct room URLs do not request or publish media.

`POST /api/meetings/:meetingId/livekit-token` issues an active meeting member a short-lived token scoped to the corresponding LiveKit room, camera/microphone/screen-share publishing, and subscription. The host or an admitted participant must be authorized for that meeting; waiting-room participants and unrelated users cannot receive a token. The meeting room uses LiveKit for participant video, screen sharing, and remote audio playback, with device selection, participant status, connection feedback, and distinct leave/end actions.

## Realtime meeting events

Socket.IO is attached to the same HTTP server as the API. Socket handshakes authenticate the signed HttpOnly account cookie, or a valid meeting-scoped admission token for guests. Every meeting event rechecks meeting membership and permissions; sender identity, display name, and role are derived on the server. Event acknowledgements use `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

Client events are `join-meeting`, `leave-meeting`, `send-message`, `participant-status`, `request-admission`, `admit-participant`, and `reject-participant`; hosts can also use `end-meeting`. Server events include `participant-joined`, `participant-left`, `receive-message`, `participant-updated`, `meeting-ended`, `admission-requested`, `admission-approved`, and `admission-rejected`.

The meeting room displays live participant video, screen shares, audio, text chat, and LiveKit participant status. The host lobby receives and handles admission requests. Socket.IO connection-state recovery is enabled for short interruptions on a single server process. Multi-instance deployments need a shared Socket.IO adapter and sticky sessions. Socket.IO carries meeting status and text only; WebRTC media is carried by LiveKit.

## Tests

Backend integration tests use Node's built-in test runner and dedicated temporary MongoDB databases. The Socket.IO integration test connects multiple independently authenticated clients and checks member-only chat/presence, admission decisions, duplicate connections, and host-only meeting termination. The LiveKit integration test verifies active-meeting membership, guest and waiting-room authorization, room-scoped token grants, and host-only room administration:

```bash
cd backend
npm test
```

The test database is dropped after the test run. The frontend production bundle can be checked with:

```bash
cd frontend
npm run build
```

## UI and backend foundations

The frontend uses React Router, Axios with credentialed requests, Context API, Tailwind CSS v4, Remix Icon, and the official LiveKit React components/client. Shared controls and layout components are in `frontend/src/components/`; the light/dark theme tokens and focus styles are in `frontend/src/index.css`. Flowbite React is not installed because native reusable components cover the current UI.

The backend uses Express, Mongoose, Helmet, credentialed origin-restricted CORS, bounded JSON parsing, and development request logging. API responses use consistent JSON success/error envelopes and centralized error handling. User passwords are bcrypt-hashed, excluded from normal queries and JSON, and validated against bcrypt's 72-byte limit.
