import { NextRequest } from "next/server";
import { z } from "zod";
import { streamClinicalAi } from "@/lib/ai/clinicalEngine";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { StoreAuditReport } from "@/types/audit";

const ClinicalRequestSchema = z.object({
  mode: z.enum(["diagnosis", "copy-rewrite"]),
  customNotes: z.string().max(1000).optional(),
  report: z.record(z.any()),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`clinical:${ip}`, 20, 10 * 60_000);
    if (!limit.allowed) {
      return new Response(
        "Rate limit reached for AI store summaries. Please wait a minute and try again.",
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = ClinicalRequestSchema.safeParse(body);
    if (!parsed.success) {
      return new Response("Invalid diagnostic request payload.", { status: 400 });
    }

    const stream = await streamClinicalAi({
      report: parsed.data.report as unknown as StoreAuditReport,
      mode: parsed.data.mode,
      customNotes: parsed.data.customNotes,
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Unable to generate store summary right now.", {
      status: 500,
    });
  }
}
