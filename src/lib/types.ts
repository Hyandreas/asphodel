export type NoteTypeTag =
  | "idea"
  | "task"
  | "question"
  | "observation"
  | "reference"
  | "lecture-note"
  | "feeling";

export const NOTE_TYPE_TAGS: NoteTypeTag[] = [
  "idea",
  "task",
  "question",
  "observation",
  "reference",
  "lecture-note",
  "feeling",
];

export type SurfaceType = "standard" | "soul";

export type DistillMode = "standard" | "question" | "action" | "title";

export interface Note {
  id: string;
  user_id: string;
  raw_content: string | null;
  distilled_content: string | null;
  distilled_v1: string | null;
  type_tag: NoteTypeTag | null;
  capture_hour: number | null;
  source_note_ids: string[] | null;
  thread_parent_id: string | null;
  share_token: string | null;
  reaction_emoji: string | null;
  task_completed_at: string | null;
  question_answered_at: string | null;
  split_dismissed: boolean | null;
  aging_dismissed: boolean | null;
  created_at: string;
  last_edited_at: string;
  distilled_at: string | null;
  archived_at: string | null;
  cleared_at: string | null;
  aging_warned_at: string | null;
}

export interface Surface {
  id: string;
  note_id: string;
  user_id: string;
  surface_text: string;
  surface_type: SurfaceType;
  source_note_id: string | null;
  confidence: number;
  dismissed_at: string | null;
  responded_at: string | null;
  response_text: string | null;
  created_at: string;
}

export interface WeeklyDigest {
  id: string;
  user_id: string;
  week_start: string;
  theme_text: string;
  evidence_note_ids: string[];
  open_question: string | null;
  viewed_at: string | null;
}

export type EducationLevel =
  | "high-school"
  | "undergraduate"
  | "postgraduate"
  | "vocational"
  | "other"
  | "prefer-not-to-say";

export interface UserProfile {
  user_id: string;
  plan: "free" | "paid";
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  is_student: boolean;
  onboarded: boolean;
  auto_clear_enabled: boolean;
  field_ambience: boolean;
  display_name: string | null;
  age: number | null;
  education_level: EducationLevel | null;
  country: string | null;
  occupation: string | null;
  profile_completed: boolean;
}

export interface NoteReaction {
  id: string;
  note_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}
