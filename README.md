# Asphodel

Asphodel is a Next.js app backed by Supabase for note capture, inbox/archive views, and AI-assisted distillation.

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create your local env file from the example:

```bash
cp .env.local.example .env.local
```

3. Fill in these values in `.env.local`:

- `NEXT_PUBLIC_TEXT_AI_PROVIDER` set to `google`, `openai`, or `anthropic`
- `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER` set to `google`, `openai`, or `disabled`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `ANTHROPIC_API_KEY`
- `OPENAI_API_KEY`

4. Open your Supabase project SQL Editor and run [`supabase-schema.sql`](./supabase-schema.sql).

5. Start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## AI Provider Switch

Set these in `.env.local` to control provider routing:

- `NEXT_PUBLIC_TEXT_AI_PROVIDER`: controls distill, background AI jobs, and weekly digests
- `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER`: controls mic/audio transcription

Recommended hybrid setup:

- `NEXT_PUBLIC_TEXT_AI_PROVIDER=anthropic`
- `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER=openai`

Gemini 2.5 Pro setup:

- `NEXT_PUBLIC_TEXT_AI_PROVIDER=google`
- `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER=google`
- `GEMINI_API_KEY=...`

All-OpenAI setup:

- `NEXT_PUBLIC_TEXT_AI_PROVIDER=openai`
- `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER=openai`

Text-only Anthropic setup with mic disabled:

- `NEXT_PUBLIC_TEXT_AI_PROVIDER=anthropic`
- `NEXT_PUBLIC_TRANSCRIPTION_PROVIDER=disabled`

Backward compatibility:

- `NEXT_PUBLIC_AI_PROVIDER` still works as a legacy fallback for text if `NEXT_PUBLIC_TEXT_AI_PROVIDER` is not set

## Desktop Companion

Asphodel now includes an Electron desktop companion focused on the fast capture loop.

- `npm run desktop:dev`: starts Next.js and opens Asphodel in Electron
- `npm run desktop:start`: runs Electron against a built app via `next start`
- Global shortcut: `Cmd+Shift+D` on macOS, `Ctrl+Shift+D` on Windows/Linux
- The shortcut opens a 600x400 floating capture window over any app
- Desktop auth currently supports email/password login. Google OAuth stays disabled in the desktop shell for now.

This is the fastest desktop path for the current codebase because Asphodel relies on live Next.js server routes. We can still revisit Tauri later if we want to refactor toward a more static or local-first desktop architecture.

## Troubleshooting

If you see `Could not find the table 'public.notes' in the schema cache`, the app is connected to a Supabase project that does not have the Asphodel schema yet. Run [`supabase-schema.sql`](./supabase-schema.sql) in that project's SQL Editor, then restart `npm run dev`.
