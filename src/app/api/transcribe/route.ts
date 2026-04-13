import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import {
  getTranscriptionUnavailableMessage,
  getTranscriptionProvider,
  providerSupportsTranscription,
} from "@/lib/ai/config";
import { getTranscriptionErrorMessage, transcribeAudio } from "@/lib/ai/server";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { user, error: userError } = await getUserOrNull(supabase);

    if (userError) {
      return NextResponse.json(
        { error: "Could not verify your session." },
        { status: 500 }
      );
    }

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const provider = getTranscriptionProvider();

    if (!providerSupportsTranscription(provider)) {
      return NextResponse.json(
        {
          error:
            getTranscriptionUnavailableMessage(provider) ??
            "Voice transcription is unavailable for the active AI provider.",
        },
        { status: 501 }
      );
    }

    const formData = await request.formData();
    const audio = formData.get("audio") as File | null;

    if (!audio) {
      return NextResponse.json({ error: "No audio file" }, { status: 400 });
    }

    if (audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file exceeds the 25 MB limit." },
        { status: 413 }
      );
    }

    const text = await transcribeAudio(audio);

    return NextResponse.json({ text });
  } catch (error) {
    return NextResponse.json(
      { error: getTranscriptionErrorMessage(error) },
      { status: 500 }
    );
  }
}
