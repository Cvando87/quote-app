# TSC Plan Sketch

Floor-plan sketches and scope-of-work lists for Thomas Street Construction walkthroughs.

```bash
npm install
env -u DATABASE_URL npm run dev
```

Open the app, start from the sample kitchen and bath project, and use Print to save a PDF. Projects stay in the local database folder while `DATABASE_URL` is unset. The published app stores them in its own database.

Sign in with Google before the workspace opens. The server verifies the Google ID token and keeps an HttpOnly session cookie. Only these accounts can sign in, unless `ALLOWED_EMAILS` overrides the list:

- `chris.vandomelen@ts-contracting.com`
- `shane.endicott@ts-contracting.com`
- `michael.hansen@ts-contracting.com`

Set `GOOGLE_CLIENT_ID` for the published app in App Secrets. In Google Cloud Console, create a Web application OAuth client and add this authorized JavaScript origin:

- `https://tsc-plan-sketch.apps.grok.bot`

Add this authorized redirect URI if the Google client asks for one:

- `https://tsc-plan-sketch.apps.grok.bot`

For local testing, also add `http://localhost:3000`. A client secret is not required for this sign-in flow. Until the client ID is set, the published sign-in screen shows a setup notice and does not open the workspace. On a local development server with no client ID, the sign-in screen can open the workspace for drafting checks.
