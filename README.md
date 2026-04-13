# Asphodel

Asphodel is an AI capture tool for messy thinking. It lets you dump raw thoughts, voice notes, and fragments without organizing them first, then quietly turns that material into distilled notes, recurring patterns, and resurfaced connections from your past writing.

## What It Is

Most note apps ask you to structure your thinking up front. Asphodel does the opposite.

It is built for the moment when a thought arrives faster than your ability to title it, tag it, or decide where it belongs. You capture first. The system reads across what you have written later and returns meaning back to you.

## Core Experience

- Fast capture in a minimal black-screen writing surface
- Voice transcription for low-friction note capture
- AI distillation that turns rough writing into clear summaries, questions, actions, or titles
- Background analysis that classifies notes and surfaces useful observations
- Semantic search across your note history
- "Soul surfacing" that reconnects a new note with an older related one
- Weekly pattern digests that identify recurring themes in your writing
- Desktop companion with a global shortcut for instant capture

## Product Idea

Asphodel is designed around a simple premise: your notes are full of signal, but most tools leave that signal buried.

Instead of treating notes as documents to be manually maintained, Asphodel treats them as raw material. The value is not just storing what you wrote. The value is helping you rediscover what your own thinking has been pointing toward over time.

## Current Stack

- Next.js + React + TypeScript
- Supabase for database and auth
- Inngest for background jobs
- OpenAI, Anthropic, and Google Gemini for AI workflows
- Stripe for billing
- Electron for desktop capture

## Status

Asphodel is an active in-progress product. The current codebase already supports capture, distillation, semantic search, weekly pattern generation, archive views, and desktop quick-capture, with several deeper interaction and polish features still in progress.
