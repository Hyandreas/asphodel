import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { inngest } from "@/lib/inngest/client";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import { NOTE_TYPE_TAGS } from "@/lib/types";

const MAX_SPLIT_PIECES = 10;

export async function POST(request: NextRequest) {
  // Lightweight "note was updated" pulse — the capture page pings this
  // after every autosave so the background analyzer (3-min debounced) can
  // kick in. Safe to call repeatedly; the Inngest throttle collapses them.
  const { note_id } = (await request.json()) as { note_id?: string };
  if (!note_id) {
    return NextResponse.json({ error: "Missing note_id" }, { status: 400 });
  }

  const supabase = await createClient();
  const { user, error: userError } = await getUserOrNull(supabase);

  if (userError) {
    return NextResponse.json(
      {
        error:
          userError instanceof Error
            ? userError.message
            : "Could not verify your session.",
      },
      { status: 500 }
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await inngest.send({
      name: "note/updated",
      data: { note_id, user_id: user.id },
    });
  } catch {
    // Inngest not configured locally — ignore so capture still works.
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const body = (await request.json()) as {
    note_id: string;
    distilled_content?: string;
    action: "replace" | "keep-both" | "archive" | "clear" | "restore" | "split";
    split_into?: Array<{ raw_content: string; type_tag?: string | null }>;
  };

  const { user, error: userError } = await getUserOrNull(supabase);

  if (userError) {
    return NextResponse.json(
      {
        error:
          userError instanceof Error
            ? userError.message
            : "Could not verify your session.",
      },
      { status: 500 }
    );
  }

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date().toISOString();
  const noteId = body.note_id;

  if (body.action === "replace") {
    // Preserve any previous distilled_content as distilled_v1 so re-distill
    // history isn't lost. If distilled_v1 is already set, we keep it.
    const { data: current } = await supabase
      .from("notes")
      .select("distilled_content, distilled_v1")
      .eq("id", noteId)
      .eq("user_id", user.id)
      .single();

    await supabase
      .from("notes")
      .update({
        distilled_content: body.distilled_content,
        distilled_v1:
          current?.distilled_v1 ?? current?.distilled_content ?? null,
        raw_content: null,
        distilled_at: now,
        last_edited_at: now,
      })
      .eq("id", noteId)
      .eq("user_id", user.id);
  } else if (body.action === "keep-both") {
    const { data: current } = await supabase
      .from("notes")
      .select("distilled_content, distilled_v1")
      .eq("id", noteId)
      .eq("user_id", user.id)
      .single();

    await supabase
      .from("notes")
      .update({
        distilled_content: body.distilled_content,
        distilled_v1:
          current?.distilled_v1 ?? current?.distilled_content ?? null,
        distilled_at: now,
        last_edited_at: now,
      })
      .eq("id", noteId)
      .eq("user_id", user.id);
  } else if (body.action === "archive") {
    await supabase
      .from("notes")
      .update({ archived_at: now, last_edited_at: now })
      .eq("id", noteId)
      .eq("user_id", user.id);
  } else if (body.action === "clear") {
    await supabase
      .from("notes")
      .update({ cleared_at: now, last_edited_at: now })
      .eq("id", noteId)
      .eq("user_id", user.id);
  } else if (body.action === "restore") {
    await supabase
      .from("notes")
      .update({
        archived_at: null,
        cleared_at: null,
        aging_warned_at: null,
        last_edited_at: now,
      })
      .eq("id", noteId)
      .eq("user_id", user.id);
  } else if (body.action === "split") {
    if (!Array.isArray(body.split_into) || body.split_into.length < 2) {
      return NextResponse.json(
        { error: "split requires at least 2 entries" },
        { status: 400 }
      );
    }

    if (body.split_into.length > MAX_SPLIT_PIECES) {
      return NextResponse.json(
        { error: `split accepts at most ${MAX_SPLIT_PIECES} pieces` },
        { status: 400 }
      );
    }

    const children = body.split_into.map((piece) => ({
      user_id: user.id,
      raw_content: piece.raw_content,
      type_tag: NOTE_TYPE_TAGS.includes(piece.type_tag as (typeof NOTE_TYPE_TAGS)[number])
        ? piece.type_tag
        : null,
      source_note_ids: [noteId],
      last_edited_at: now,
    }));

    await supabase.from("notes").insert(children);
    await supabase
      .from("notes")
      .update({ split_dismissed: true, last_edited_at: now })
      .eq("id", noteId)
      .eq("user_id", user.id);
  }

  return NextResponse.json({ ok: true });
}
