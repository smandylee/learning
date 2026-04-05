import { NextResponse } from "next/server";
import { toLearnerClass } from "@/lib/lexicon-engine";
import { generateQuestWithFallback } from "@/lib/oracle-quest";

interface QuestRequestBody {
  learnerClass?: string;
  itemLevel?: number;
  dateSeed?: string;
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function POST(request: Request) {
  const roleHeader = request.headers.get("x-smartlearn-role");
  if (roleHeader !== "student") {
    return NextResponse.json(
      { error: "Only student role can request daily quests." },
      { status: 403 },
    );
  }

  let body: QuestRequestBody;
  try {
    body = (await request.json()) as QuestRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const learnerClass = toLearnerClass(body.learnerClass ?? "");
  const itemLevel =
    typeof body.itemLevel === "number" && Number.isFinite(body.itemLevel)
      ? Math.max(1000, Math.round(body.itemLevel))
      : 1000;
  const dateSeed =
    typeof body.dateSeed === "string" && isIsoDate(body.dateSeed)
      ? body.dateSeed
      : new Date().toISOString().slice(0, 10);

  const { source, pack, fallbackReason } = await generateQuestWithFallback({
    learnerClass,
    itemLevel,
    dateSeed,
  });

  return NextResponse.json({
    source,
    generatedAt: new Date().toISOString(),
    fallbackReason: source === "local-fallback" ? fallbackReason ?? null : null,
    pack,
  });
}
