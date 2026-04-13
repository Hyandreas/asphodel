import { NextRequest, NextResponse } from "next/server";
import {
  getTranscriptionUnavailableMessage,
  getTranscriptionProvider,
  providerSupportsTranscription,
} from "@/lib/ai/config";
import { getTranscriptionErrorMessage, transcribeAudio } from "@/lib/ai/server";

export async function POST(request: NextRequest) {
  try {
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

    const text = await transcribeAudio(audio);

    return NextResponse.json({ text });
  } catch (error) {
    return NextResponse.json(
      { error: getTranscriptionErrorMessage(error) },
      { status: 500 }
    );
  }
}
