import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const runtime = "nodejs";
export const maxDuration = 30;

interface SendPlanEmailBody {
  toEmail?: string;
  note?: string;
  eventType?: string;
  date?: string;
  location?: string;
  guests?: number;
  budgetSummary?: string;
  filenameStem?: string;
  pdfBase64?: string;
  docxBase64?: string;
  icsContent?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_TOTAL_BYTES = 8 * 1024 * 1024;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeStem(raw: string | undefined): string {
  const clean = (raw || "eventwise-plan")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return clean || "eventwise-plan";
}

export async function POST(req: Request) {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.trim();

  if (!gmailUser || !gmailAppPassword) {
    return NextResponse.json(
      {
        error:
          "Email sending is not configured yet. Add GMAIL_USER and GMAIL_APP_PASSWORD in your environment variables.",
      },
      { status: 503 }
    );
  }

  let body: SendPlanEmailBody;
  try {
    body = (await req.json()) as SendPlanEmailBody;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const toEmail = body.toEmail?.trim() || "";
  if (!EMAIL_REGEX.test(toEmail) || toEmail.length > 254) {
    return NextResponse.json(
      { error: "Please enter a valid recipient email address." },
      { status: 400 }
    );
  }

  const pdfBuf =
    typeof body.pdfBase64 === "string" && body.pdfBase64.length > 0
      ? Buffer.from(body.pdfBase64, "base64")
      : null;
  const docxBuf =
    typeof body.docxBase64 === "string" && body.docxBase64.length > 0
      ? Buffer.from(body.docxBase64, "base64")
      : null;
  const icsBuf =
    typeof body.icsContent === "string" && body.icsContent.length > 0
      ? Buffer.from(body.icsContent, "utf8")
      : null;

  const totalSize =
    (pdfBuf?.byteLength || 0) +
    (docxBuf?.byteLength || 0) +
    (icsBuf?.byteLength || 0);

  if (totalSize === 0) {
    return NextResponse.json(
      { error: "No plan files were attached to send." },
      { status: 400 }
    );
  }

  if (totalSize > MAX_TOTAL_BYTES) {
    return NextResponse.json(
      { error: "Generated attachments exceed the 8 MB email size limit." },
      { status: 413 }
    );
  }

  const stem = safeStem(body.filenameStem);
  const eventType = (body.eventType || "Event").trim();
  const date = (body.date || "").trim();
  const location = (body.location || "").trim();
  const guests = typeof body.guests === "number" ? body.guests : 0;
  const budgetSummary = (body.budgetSummary || "").trim();
  const note = (body.note || "").trim();

  const attachments: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }> = [];

  if (pdfBuf) {
    attachments.push({
      filename: `${stem}.pdf`,
      content: pdfBuf,
      contentType: "application/pdf",
    });
  }
  if (docxBuf) {
    attachments.push({
      filename: `${stem}.docx`,
      content: docxBuf,
      contentType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  }
  if (icsBuf) {
    attachments.push({
      filename: `${stem}.ics`,
      content: icsBuf,
      contentType: "text/calendar; charset=utf-8",
    });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #16233B; max-width: 600px; margin: 0 auto; padding: 24px; background: #F8FAFC;">
        <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 24px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #1E4EEB; text-transform: uppercase;">
            Eventwise · Planning Workbook
          </div>
          <h1 style="margin: 8px 0 6px; font-size: 20px; color: #16233B;">
            ${escapeHtml(eventType)} Plan &amp; Files
          </h1>
          <p style="margin: 0 0 16px; font-size: 13px; color: #475569; line-height: 1.5;">
            Attached are your print-ready PDF workbook, editable Word document, and calendar file (${escapeHtml(String(attachments.length))} attachments).
          </p>

          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; font-size: 13px; margin-bottom: 16px;">
            ${date ? `<div><strong>Date:</strong> ${escapeHtml(date)}</div>` : ""}
            ${location ? `<div><strong>Location:</strong> ${escapeHtml(location)}</div>` : ""}
            ${guests > 0 ? `<div><strong>Guests:</strong> ${escapeHtml(String(guests))}</div>` : ""}
            ${budgetSummary ? `<div><strong>Budget:</strong> ${escapeHtml(budgetSummary)}</div>` : ""}
          </div>

          ${
            note
              ? `<div style="border-left: 3px solid #1E4EEB; padding-left: 12px; margin-bottom: 16px; font-size: 13px; color: #334155;">${escapeHtml(note)}</div>`
              : ""
          }

          <p style="margin: 0; font-size: 12px; color: #64748B;">
            Tip: Unchecked checklist boxes inside the PDF &amp; Word files are left blank so your team can print and tick them off directly on event day.
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `Eventwise <${gmailUser}>`,
      to: toEmail,
      subject: `Eventwise Plan: ${eventType}${date ? ` (${date})` : ""}`,
      text: `Here is your Eventwise planning kit for ${eventType} (${date} · ${location}). Attached: PDF workbook, Word (.docx) workbook, and Calendar (.ics).`,
      html,
      attachments,
    });

    return NextResponse.json({
      sent: true,
      toEmail,
      attachedFiles: attachments.map((a) => a.filename),
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to send email via SMTP.";
    return NextResponse.json(
      { error: `Could not send email: ${msg}` },
      { status: 500 }
    );
  }
}
