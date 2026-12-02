import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LEAD_EMAIL } from "@/lib/agencyConfig";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const RequestSchema = z.object({
  merchantName: z.string().optional().default(""),
  merchantEmail: z.string().optional().default(""),
  storeUrl: z.string().optional().default(""),
  subject: z.string().min(1).max(240),
  briefText: z.string().min(1).max(20000),
  company_website: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`brief:${ip}`, 6, 10 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          delivered: false,
          mode: "rate-limited",
          recipient: LEAD_EMAIL,
          error: "Too many emails sent in a short window. Try WhatsApp or Copy Fix Brief below.",
        },
        { status: 429 }
      );
    }

    const json = await req.json().catch(() => null);
    const parsed = RequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid Fix Brief payload." },
        { status: 400 }
      );
    }

    const { merchantEmail, subject, briefText, company_website } = parsed.data;
    const publicRecipient = LEAD_EMAIL;

    // Honeypot triggered: pretend success without triggering external mail API
    if (company_website.trim().length > 0) {
      return NextResponse.json({
        delivered: true,
        mode: "direct",
        recipient: publicRecipient,
      });
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    const deliveryRecipient =
      process.env.CONTACT_TO_EMAIL?.trim() || publicRecipient;

    if (resendKey) {
      const fromAddress =
        process.env.RESEND_FROM_EMAIL?.trim() ||
        process.env.STOREDOCTOR_FROM_EMAIL?.trim() ||
        "StoreDoctor <onboarding@resend.dev>";

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [deliveryRecipient],
          ...(merchantEmail.trim() && merchantEmail.includes("@")
            ? { reply_to: merchantEmail.trim() }
            : {}),
          subject,
          text: briefText,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        return NextResponse.json({
          delivered: true,
          mode: "direct",
          recipient: publicRecipient,
        });
      }
    }

    return NextResponse.json({
      delivered: false,
      mode: "client-handoff",
      recipient: publicRecipient,
    });
  } catch {
    return NextResponse.json({
      delivered: false,
      mode: "client-handoff",
      recipient: LEAD_EMAIL,
    });
  }
}
