import { NextRequest } from "next/server";
import { distillNote, getAIErrorMessage } from "@/lib/ai/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseDataErrorMessage } from "@/lib/supabase/data-errors";
import { checkPlanGates } from "@/lib/billing/gate";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import type { DistillMode } from "@/lib/types";

const VALID_MODES: DistillMode[] = ["standard", "question", "action", "title"];
const MAX_BATCH_NOTE_IDS = 10;

function parseMode(value: unknown): DistillMode {
  if (typeof value === "string" && VALID_MODES.includes(value as DistillMode)) {
    return value as DistillMode;
  }
  return "standard";
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = (await request.json()) as {
      note_id?: string;
      note_ids?: string[];
      mode?: string;
      comparative?: boolean;
      chain?: boolean;
    };

    const mode = parseMode(body.mode);

    const { user, error: userError } = await getUserOrNull(supabase);

    if (userError) {
      return new Response(
        getSupabaseDataErrorMessage(userError, "Could not verify your session."),
        { status: 500 }
      );
    }

    if (!user) {
      return new Response("Unauthorized", { status: 401 });
    }

    const gate = await checkPlanGates(user.id);
    if (gate.overDistill) {
      return new Response(
        "Free plan distill cap reached for this week. Upgrade to keep distilling.",
        { status: 402 }
      );
    }

    // Batch / comparative distillation path — accepts note_ids array.
    if (Array.isArray(body.note_ids) && body.note_ids.length > 0) {
      if (body.note_ids.length > MAX_BATCH_NOTE_IDS) {
        return new Response(
          `Batch distillation accepts at most ${MAX_BATCH_NOTE_IDS} notes at once.`,
          { status: 400 }
        );
      }

      const { data: notes, error } = await supabase
        .from("notes")
        .select("id, raw_content, distilled_content")
        .in("id", body.note_ids)
        .eq("user_id", user.id);

      if (error) {
        return new Response(
          getSupabaseDataErrorMessage(error, "Could not load these notes."),
          { status: 500 }
        );
      }

      const combined = (notes ?? [])
        .map((n, i) => {
          const text = n.distilled_content ?? n.raw_content ?? "";
          return `Note ${i + 1}:\n${text}`;
        })
        .join("\n\n---\n\n");

      if (!combined.trim()) {
        return new Response("These notes have no content.", { status: 404 });
      }

      const header = body.comparative
        ? "Compare and contrast these notes. Identify the shared thread and the tension between them.\n\n"
        : "Synthesize these notes into one distilled insight.\n\n";

      const distilled = await distillNote(header + combined, mode);

      if (!distilled) {
        return new Response("The distillation response was empty.", {
          status: 502,
        });
      }

      return new Response(distilled, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    // Single-note path — note_id required.
    if (!body.note_id) {
      return new Response("Missing note_id", { status: 400 });
    }

    const { data: note, error: noteError } = await supabase
      .from("notes")
      .select("raw_content, distilled_content")
      .eq("id", body.note_id)
      .eq("user_id", user.id)
      .single();

    if (noteError) {
      return new Response(
        getSupabaseDataErrorMessage(noteError, "Could not load this note."),
        { status: 500 }
      );
    }

    // Chain mode = distill the already-distilled output again (compression).
    const input = body.chain
      ? note?.distilled_content ?? note?.raw_content ?? ""
      : note?.raw_content ?? note?.distilled_content ?? "";

    if (!input) {
      return new Response("Note not found", { status: 404 });
    }

    const distilledText = await distillNote(input, mode);

    if (!distilledText) {
      return new Response("The distillation response was empty.", {
        status: 502,
      });
    }

    return new Response(distilledText, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (error) {
    return new Response(getAIErrorMessage(error), { status: 500 });
  }
}
