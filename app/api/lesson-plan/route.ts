import { NextResponse } from "next/server";
import { generateLessonDraft } from "@/lib/oracle-lesson";

interface LessonPlanRequest {
  topic?: string;
  level?: string;
  durationMinutes?: number;
}

export async function POST(request: Request) {
  const roleHeader = request.headers.get("x-smartlearn-role");
  if (roleHeader !== "instructor" && roleHeader !== "admin") {
    return NextResponse.json(
      { error: "Only instructor/admin can generate lesson drafts." },
      { status: 403 },
    );
  }

  let body: LessonPlanRequest;
  try {
    body = (await request.json()) as LessonPlanRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const topic = typeof body.topic === "string" && body.topic.trim() ? body.topic.trim() : "Speaking Fluency";
  const level = typeof body.level === "string" && body.level.trim() ? body.level.trim() : "Intermediate";
  const durationMinutes =
    typeof body.durationMinutes === "number" && Number.isFinite(body.durationMinutes)
      ? Math.max(20, Math.min(120, Math.round(body.durationMinutes)))
      : 50;

  const draft = await generateLessonDraft({ topic, level, durationMinutes });
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    ...draft,
  });
}
