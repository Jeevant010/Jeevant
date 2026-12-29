import { NextRequest } from "next/server";
import connectDB from "@/lib/db";
import { Approval, OutboundMessage } from "@/lib/database/models";
import { evaluateExternalAction } from "@/lib/guardrails/policy";
import { mobileJson, mobileOptions, requireMobileAuth, unauthorized } from "@/lib/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Without this the phone app's request is refused before it is ever sent.
export async function OPTIONS(request: NextRequest) {
  return mobileOptions(request);
}

// The phone executes SMS/calls natively (or opens WhatsApp with a prefilled
// draft) after the user taps once. This endpoint records that outcome and
// updates the approval. It does not trigger a second server-side send.
export async function POST(request: NextRequest) {
  if (!(await requireMobileAuth(request))) return unauthorized(request);

  const body = await request.json().catch(() => null);
  const id = String(body?.id || "").trim();
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return mobileJson(request, { error: "A valid approval id is required." }, { status: 400 });
  }

  await connectDB();
  const approval = await Approval.findById(id);
  if (!approval) return mobileJson(request, { error: "Approval not found." }, { status: 404 });
  if (!["sms", "whatsapp", "call"].includes(approval.kind)) {
    return mobileJson(request, { error: "That approval is not a native message." }, { status: 400 });
  }
  if (!["pending", "approved", "needs_action"].includes(approval.status)) {
    return mobileJson(request, { error: `Approval is already ${approval.status}.` }, { status: 400 });
  }

  const payload = (approval.payload || {}) as Record<string, unknown>;
  const to = String(body?.to || payload.to || "").trim().slice(0, 100);
  const text = String(body?.body ?? payload.body ?? "").trim().slice(0, 5000);
  const ok = body?.ok === true;
  const channel = approval.kind as "sms" | "whatsapp" | "call";

  if (!to) return mobileJson(request, { error: "A phone number or recipient is required." }, { status: 400 });

  const guard = await evaluateExternalAction({
    kind: channel,
    target: to,
    meta: { via: "phone-native", approvalId: id },
  });
  if (!guard.allowed) {
    approval.status = "failed";
    approval.result = guard.reason;
    approval.decidedAt = new Date();
    await approval.save();
    return mobileJson(request, { success: false, detail: guard.reason }, { status: 400 });
  }

  const detail =
    String(body?.result || "").slice(0, 500) ||
    (ok
      ? channel === "whatsapp"
        ? "Opened WhatsApp with the draft. Send it in WhatsApp to finish."
        : channel === "call"
        ? "Call placed from this phone."
        : "SMS sent from this phone."
      : "The phone could not complete the action.");

  approval.status = ok ? "executed" : "failed";
  approval.payload = { ...payload, to, body: text };
  approval.result = detail;
  approval.decidedAt = new Date();
  await approval.save();

  await OutboundMessage.create({
    channel,
    to,
    body: text,
    status: ok ? (channel === "whatsapp" ? "link" : "sent") : "failed",
    mode: channel === "whatsapp" ? "link" : "native",
    provider: "android",
    detail,
  }).catch(() => undefined);

  return mobileJson(request, { ok: true, status: approval.status, detail });
}
