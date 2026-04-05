import { NextResponse } from "next/server";
import { generateReflectionReport } from "@/lib/oracle-reflection";

interface ReflectionRequest {
  totalMembers?: number;
  pendingReviews?: number;
  approvedCount?: number;
  redoCount?: number;
  weakestStat?: string;
}

export async function POST(request: Request) {
  const roleHeader = request.headers.get("x-smartlearn-role");
  if (roleHeader !== "instructor" && roleHeader !== "admin") {
    return NextResponse.json(
      { error: "Only instructor/admin can generate reflection reports." },
      { status: 403 },
    );
  }

  let body: ReflectionRequest;
  try {
    body = (await request.json()) as ReflectionRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const result = await generateReflectionReport({
    totalMembers: Math.max(0, Math.round(body.totalMembers ?? 0)),
    pendingReviews: Math.max(0, Math.round(body.pendingReviews ?? 0)),
    approvedCount: Math.max(0, Math.round(body.approvedCount ?? 0)),
    redoCount: Math.max(0, Math.round(body.redoCount ?? 0)),
    weakestStat:
      typeof body.weakestStat === "string" && body.weakestStat.trim()
        ? body.weakestStat.trim()
        : "N/A",
  });

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    ...result,
  });
}
