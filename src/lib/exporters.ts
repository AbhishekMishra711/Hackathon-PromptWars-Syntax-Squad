import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { generateIcsContent } from "@/lib/calendar";
import type {
  EventInput,
  EventPlan,
  ScheduleItem,
  VendorCategoryResult,
} from "@/types/planner";

function fmtMoney(amount: number, currency: EventInput["currency"]): string {
  const prefix = currency === "INR" ? "INR " : "USD ";
  return `${prefix}${amount.toLocaleString("en-IN")}`;
}

export function safeFileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "event"
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function getLogoPng(): Promise<{
  dataUrl: string;
  bytes: Uint8Array;
} | null> {
  try {
    const res = await fetch("/eventwise-logo.svg");
    if (!res.ok) return null;
    const svgText = await res.text();
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(url);
      return null;
    }
    ctx.drawImage(img, 0, 0, 128, 128);
    URL.revokeObjectURL(url);

    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.split(",")[1] || "";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { dataUrl, bytes };
  } catch {
    return null;
  }
}

export async function buildDocxBlob(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
): Promise<{ blob: Blob; filename: string }> {
  const remaining = input.budget - plan.totalAllocated;
  const doneCount = plan.checklist.filter((c) => c.completed).length;
  const logo = await getLogoPng();

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
    left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
    right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
  };

  const makeCell = (
    text: string,
    opts?: {
      bold?: boolean;
      color?: string;
      fill?: string;
      center?: boolean;
      widthPct?: number;
      size?: number;
    }
  ) =>
    new TableCell({
      borders: cellBorders,
      shading: opts?.fill
        ? { type: ShadingType.CLEAR, color: "auto", fill: opts.fill }
        : undefined,
      width: opts?.widthPct
        ? { size: opts.widthPct, type: WidthType.PERCENTAGE }
        : undefined,
      margins: { top: 90, bottom: 90, left: 120, right: 120 },
      children: [
        new Paragraph({
          alignment: opts?.center ? AlignmentType.CENTER : AlignmentType.LEFT,
          children: [
            new TextRun({
              text,
              bold: opts?.bold ?? false,
              color: opts?.color ?? "16233B",
              size: opts?.size ?? 19,
            }),
          ],
        }),
      ],
    });

  const makeHeaderRow = (titles: Array<{ label: string; center?: boolean; widthPct?: number }>) =>
    new TableRow({
      tableHeader: true,
      children: titles.map((t) =>
        makeCell(t.label, {
          bold: true,
          color: "1E3A8A",
          fill: "EFF6FF",
          center: t.center,
          widthPct: t.widthPct,
          size: 19,
        })
      ),
    });

  const sectionHeading = (title: string, subtitle?: string) => [
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 40 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: "DBEAFE" },
      },
      children: [
        new TextRun({
          text: title,
          bold: true,
          color: "16233B",
          size: 24,
        }),
      ],
    }),
    ...(subtitle
      ? [
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: subtitle,
                color: "64748B",
                size: 17,
              }),
            ],
          }),
        ]
      : []),
  ];

  const briefLines: Array<[string, string]> = [
    ["Event & Date", `${input.eventType} (${input.date})`],
    ["Location & Hours", `${input.location} | ${input.startTime}–${input.endTime}`],
    [
      "Guests & Ceiling",
      `${input.guests} guests | Budget: ${fmtMoney(input.budget, input.currency)} | Remaining: ${fmtMoney(remaining, input.currency)}`,
    ],
    ["Venue & Setting", `${input.setting} | ${input.venueBooked ? "Venue booked" : "Venue needed"}`],
    [
      "Catering & Setup",
      `${input.foodType} (${input.mealsNeeded.join(", ") || "No meals"}) | ${input.seatingStyle}`,
    ],
    [
      "AV, Decor & Staff",
      `${input.avAndLivestream} | ${input.decorationLevel} decor | ${input.volunteersCount} staff`,
    ],
  ];

  const headerParagraph = new Paragraph({
    spacing: { after: 60 },
    children: [
      ...(logo
        ? [
            new ImageRun({
              type: "png",
              data: logo.bytes,
              transformation: { width: 28, height: 28 },
            }),
            new TextRun({ text: "   ", size: 28 }),
          ]
        : []),
      new TextRun({
        text: `Eventwise Planning Workbook · ${input.eventType}`,
        bold: true,
        color: "16233B",
        size: 32,
      }),
    ],
  });

  const subBannerParagraph = new Paragraph({
    spacing: { after: 180 },
    children: [
      new TextRun({
        text: `Draft ${plan.version}  |  Checklist: ${doneCount}/${plan.checklist.length} done  |  Print & tick boxes marked [ ] as you execute`,
        color: "475569",
        size: 18,
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        children: [
          headerParagraph,
          subBannerParagraph,

          ...sectionHeading("1. Event Snapshot", "Core parameters & verified budget targets"),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeHeaderRow([
                { label: "Field", widthPct: 28 },
                { label: "Planned Details", widthPct: 72 },
              ]),
              ...briefLines.map(([k, v], i) =>
                new TableRow({
                  children: [
                    makeCell(k, { bold: true, fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(v, { fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                  ],
                })
              ),
            ],
          }),

          ...sectionHeading(
            "2. Event Day Schedule",
            "Use the Check column on printouts to sign off each session as it starts"
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeHeaderRow([
                { label: "Done", center: true, widthPct: 9 },
                { label: "Time", widthPct: 18 },
                { label: "Session / Activity", widthPct: 36 },
                { label: "Lead / Owner", widthPct: 17 },
                { label: "Day-Of Notes", widthPct: 20 },
              ]),
              ...plan.schedule.map((s, i) =>
                new TableRow({
                  children: [
                    makeCell("☐", { center: true, color: "64748B", size: 22, fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(`${s.startTime}–${s.endTime}`, { bold: true, fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(s.title, { fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(s.owner, { fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell("", { fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                  ],
                })
              ),
            ],
          }),

          ...sectionHeading(
            "3. Budget & Payment Tracker",
            "Track planned vs actual spend and mark Paid as vendor invoices settle"
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeHeaderRow([
                { label: "Paid", center: true, widthPct: 9 },
                { label: "Category", widthPct: 32 },
                { label: "Planned", widthPct: 20 },
                { label: "Basis", widthPct: 19 },
                { label: "Actual Spend", widthPct: 20 },
              ]),
              ...plan.budgetSplit.map((b, i) =>
                new TableRow({
                  children: [
                    makeCell("☐", { center: true, color: "64748B", size: 22, fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(b.category, { fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(fmtMoney(b.allocatedAmount, input.currency), { bold: true, fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell(b.priceBasis, { color: "475569", fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                    makeCell("_____________", { color: "94A3B8", fill: i % 2 === 1 ? "F8FAFC" : undefined }),
                  ],
                })
              ),
              new TableRow({
                children: [
                  makeCell("—", { center: true, bold: true, fill: "F1F5F9" }),
                  makeCell("Total Planned Spend", { bold: true, fill: "F1F5F9" }),
                  makeCell(fmtMoney(plan.totalAllocated, input.currency), {
                    bold: true,
                    color: "1E4EEB",
                    fill: "F1F5F9",
                  }),
                  makeCell(`Remaining: ${fmtMoney(remaining, input.currency)}`, {
                    bold: true,
                    color: remaining < 0 ? "DC2626" : "059669",
                    fill: "F1F5F9",
                  }),
                  makeCell("_____________", { color: "94A3B8", fill: "F1F5F9" }),
                ],
              }),
            ],
          }),

          ...sectionHeading(
            "4. Action Checklist",
            "Checked items reflect your live workspace progress; blank boxes are ready for print use"
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeHeaderRow([
                { label: "Check", center: true, widthPct: 9 },
                { label: "Phase", widthPct: 16 },
                { label: "Action Item", widthPct: 43 },
                { label: "Deadline", widthPct: 16 },
                { label: "Owner", widthPct: 16 },
              ]),
              ...plan.checklist.map((c, i) =>
                new TableRow({
                  children: [
                    makeCell(c.completed ? "☑" : "☐", {
                      center: true,
                      bold: Boolean(c.completed),
                      color: c.completed ? "059669" : "64748B",
                      size: 22,
                      fill: c.completed ? "ECFDF5" : i % 2 === 1 ? "F8FAFC" : undefined,
                    }),
                    makeCell(c.phase, {
                      fill: c.completed ? "ECFDF5" : i % 2 === 1 ? "F8FAFC" : undefined,
                    }),
                    makeCell(c.task, {
                      fill: c.completed ? "ECFDF5" : i % 2 === 1 ? "F8FAFC" : undefined,
                    }),
                    makeCell(c.deadline, {
                      fill: c.completed ? "ECFDF5" : i % 2 === 1 ? "F8FAFC" : undefined,
                    }),
                    makeCell(c.owner, {
                      fill: c.completed ? "ECFDF5" : i % 2 === 1 ? "F8FAFC" : undefined,
                    }),
                  ],
                })
              ),
            ],
          }),

          ...sectionHeading("5. Vendor Directory", "Confirmed organizer vendors and sourced local options"),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeHeaderRow([
                { label: "Service", widthPct: 22 },
                { label: "Vendor", widthPct: 26 },
                { label: "Price / Estimate", widthPct: 24 },
                { label: "Source / Notes", widthPct: 28 },
              ]),
              ...(vendors.length > 0
                ? vendors.flatMap((cat) =>
                    cat.suggestions.length > 0
                      ? cat.suggestions.map((v) =>
                          new TableRow({
                            children: [
                              makeCell(cat.itemName, { bold: true }),
                              makeCell(v.vendorName),
                              makeCell(
                                `${v.priceRange}${v.isEstimate ? " (estimate)" : ""}`
                              ),
                              makeCell(v.sourceUrl || v.sourceTitle, {
                                color: "475569",
                              }),
                            ],
                          })
                        )
                      : [
                          new TableRow({
                            children: [
                              makeCell(cat.itemName, { bold: true }),
                              makeCell("None found"),
                              makeCell(
                                cat.estimatedAverage
                                  ? `${fmtMoney(cat.estimatedAverage, input.currency)} (estimate)`
                                  : "Confirm with vendor"
                              ),
                              makeCell("-"),
                            ],
                          }),
                        ]
                  )
                : [
                    new TableRow({
                      children: [
                        makeCell("-"),
                        makeCell("No vendors listed"),
                        makeCell("-"),
                        makeCell("-"),
                      ],
                    }),
                  ]),
            ],
          }),

          ...sectionHeading(
            "6. Field Notes & Day-Of Sign-Off",
            "Write venue contact numbers, gate codes, and last-minute notes below"
          ),
          ...Array.from({ length: 4 }, () =>
            new Paragraph({
              spacing: { before: 140, after: 60 },
              border: {
                bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
              },
              children: [new TextRun({ text: " ", size: 20 })],
            })
          ),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return {
    blob,
    filename: `eventwise-${safeFileSlug(input.eventType)}-workbook-v${plan.version}.docx`,
  };
}

function drawVectorCheckbox(
  doc: jsPDF,
  x: number,
  y: number,
  size: number,
  checked: boolean
) {
  doc.saveGraphicsState();
  if (checked) {
    doc.setFillColor(220, 252, 231); // emerald-100
    doc.setDrawColor(22, 163, 74); // emerald-600
    doc.setLineWidth(1.1);
    doc.roundedRect(x, y, size, size, 1.8, 1.8, "FD");
    doc.setDrawColor(21, 128, 61);
    doc.setLineWidth(1.3);
    doc.line(x + size * 0.22, y + size * 0.54, x + size * 0.44, y + size * 0.76);
    doc.line(x + size * 0.44, y + size * 0.76, x + size * 0.8, y + size * 0.28);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(100, 116, 139); // slate-500 crisp print box
    doc.setLineWidth(1);
    doc.roundedRect(x, y, size, size, 1.8, 1.8, "FD");
  }
  doc.restoreGraphicsState();
}

export async function buildPdfBlob(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
): Promise<{ blob: Blob; filename: string }> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const remaining = input.budget - plan.totalAllocated;
  const doneCount = plan.checklist.filter((c) => c.completed).length;
  const logo = await getLogoPng();

  const ensureSpace = (needed: number, currentY: number) => {
    if (currentY + needed > 765) {
      doc.addPage();
      return 44;
    }
    return currentY;
  };

  const drawSectionLabel = (y: number, title: string, subtitle: string) => {
    const safeY = ensureSpace(56, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(22, 35, 59);
    doc.text(title, 36, safeY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 36, safeY + 12);

    doc.setDrawColor(219, 234, 254);
    doc.setLineWidth(1);
    doc.line(36, safeY + 17, 559, safeY + 17);
    return safeY + 24;
  };

  // Workbook Header Strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(36, 24, 523, 62, 6, 6, "FD");

  if (logo) {
    doc.addImage(logo.dataUrl, "PNG", 48, 36, 30, 30);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(30, 78, 235);
  doc.text("EVENTWISE · PLANNING WORKBOOK", logo ? 88 : 48, 41);

  doc.setFontSize(15);
  doc.setTextColor(22, 35, 59);
  doc.text(`${input.eventType} (Draft ${plan.version})`, logo ? 88 : 48, 58);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${input.date}  |  ${input.location}  |  ${input.startTime}-${input.endTime}  |  ${input.guests} guests`,
    logo ? 88 : 48,
    73
  );

  // Quick 4-box workbook KPI row
  const kpis = [
    { label: "Total Budget", val: fmtMoney(input.budget, input.currency) },
    { label: "Planned Spend", val: fmtMoney(plan.totalAllocated, input.currency) },
    { label: "Remaining", val: fmtMoney(remaining, input.currency) },
    { label: "Checklist", val: `${doneCount} / ${plan.checklist.length} done` },
  ];
  kpis.forEach((k, i) => {
    const x = 36 + i * 133;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 96, 125, 36, 4, 4, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 8, 110);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(22, 35, 59);
    doc.text(k.val, x + 8, 124);
  });

  // 1. Event Snapshot
  let cursorY = drawSectionLabel(
    148,
    "1. Event Details",
    "Core assumptions and logistics for your team"
  );
  autoTable(doc, {
    startY: cursorY,
    margin: { left: 36, right: 36 },
    head: [["Setting", "Configuration"]],
    body: [
      ["Venue & Indoor/Outdoor", `${input.setting} (${input.venueBooked ? "Booked" : "Needed"})`],
      ["Food & Meals", `${input.foodType} (${input.mealsNeeded.join(", ") || "None"})`],
      ["Seating & Staging", `${input.seatingStyle} | ${input.avAndLivestream}`],
      ["Decor, Photo & Staff", `${input.decorationLevel} decor | ${input.photography} | ${input.volunteersCount} staff`],
    ],
    styles: { fontSize: 8.5, cellPadding: 4.5, lineColor: [226, 232, 240], lineWidth: 0.5 },
    headStyles: { fillColor: [239, 246, 255], textColor: [30, 58, 138], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  // 2. Schedule Workbook Table (with blank printable checkbox + Day-of Notes)
  cursorY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  cursorY = drawSectionLabel(
    cursorY,
    "2. Event Day Schedule",
    "Print this page to tick off sessions and write live cue notes"
  );
  autoTable(doc, {
    startY: cursorY,
    margin: { left: 36, right: 36 },
    head: [["Tick", "Time", "Activity", "Owner", "Live Notes"]],
    body: plan.schedule.map((s) => ["", `${s.startTime}-${s.endTime}`, s.title, s.owner, ""]),
    styles: { fontSize: 8.5, cellPadding: 5, lineColor: [226, 232, 240], lineWidth: 0.5 },
    headStyles: { fillColor: [22, 35, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 32, halign: "center" },
      1: { cellWidth: 74, fontStyle: "bold" },
      4: { cellWidth: 105 },
    },
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 0) {
        const boxSize = 10;
        const bx = data.cell.x + (data.cell.width - boxSize) / 2;
        const by = data.cell.y + (data.cell.height - boxSize) / 2;
        drawVectorCheckbox(doc, bx, by, boxSize, false);
      }
    },
  });

  // 3. Budget & Payment Tracker
  cursorY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  cursorY = drawSectionLabel(
    cursorY,
    "3. Budget & Payment Tracker",
    "Log actual amounts and mark Paid once vendor payments clear"
  );
  autoTable(doc, {
    startY: cursorY,
    margin: { left: 36, right: 36 },
    head: [["Paid", "Category", "Planned", "Basis", "Actual Spend"]],
    body: [
      ...plan.budgetSplit.map((b) => [
        "",
        b.category,
        fmtMoney(b.allocatedAmount, input.currency),
        b.priceBasis,
        "_____________",
      ]),
      [
        "-",
        "Total Planned",
        fmtMoney(plan.totalAllocated, input.currency),
        `Left: ${fmtMoney(remaining, input.currency)}`,
        "_____________",
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 5, lineColor: [226, 232, 240], lineWidth: 0.5 },
    headStyles: { fillColor: [22, 35, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 32, halign: "center" },
      2: { cellWidth: 85, fontStyle: "bold" },
      4: { cellWidth: 92, textColor: [148, 163, 184] },
    },
    didDrawCell: (data) => {
      if (
        data.section === "body" &&
        data.column.index === 0 &&
        data.row.index < plan.budgetSplit.length
      ) {
        const boxSize = 10;
        const bx = data.cell.x + (data.cell.width - boxSize) / 2;
        const by = data.cell.y + (data.cell.height - boxSize) / 2;
        drawVectorCheckbox(doc, bx, by, boxSize, false);
      }
    },
  });

  // 4. Action Checklist Workbook (Checked boxes ticked; unchecked rendered as crisp blank checkboxes!)
  cursorY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  cursorY = drawSectionLabel(
    cursorY,
    "4. Action Checklist",
    "Completed items are ticked; open items have blank checkboxes ready for print"
  );
  autoTable(doc, {
    startY: cursorY,
    margin: { left: 36, right: 36 },
    head: [["Done", "Phase", "Action Item", "Due", "Owner"]],
    body: plan.checklist.map((c) => ["", c.phase, c.task, c.deadline, c.owner]),
    styles: { fontSize: 8.5, cellPadding: 5, lineColor: [226, 232, 240], lineWidth: 0.5 },
    headStyles: { fillColor: [22, 35, 59], textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 34, halign: "center" },
      1: { cellWidth: 68 },
      3: { cellWidth: 74 },
      4: { cellWidth: 80 },
    },
    didParseCell: (data) => {
      if (data.section === "body") {
        const item = plan.checklist[data.row.index];
        if (item?.completed) {
          data.cell.styles.fillColor = [236, 253, 245];
        } else if (data.row.index % 2 === 1) {
          data.cell.styles.fillColor = [248, 250, 252];
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section === "body" && data.column.index === 0) {
        const item = plan.checklist[data.row.index];
        const boxSize = 10.5;
        const bx = data.cell.x + (data.cell.width - boxSize) / 2;
        const by = data.cell.y + (data.cell.height - boxSize) / 2;
        drawVectorCheckbox(doc, bx, by, boxSize, Boolean(item?.completed));
      }
    },
  });

  // 5. Vendor Directory
  const vendorRows = vendors.flatMap((cat) =>
    cat.suggestions.length > 0
      ? cat.suggestions.map((v) => [
          cat.itemName,
          v.vendorName,
          `${v.priceRange}${v.isEstimate ? " (estimate)" : ""}`,
          v.sourceUrl || v.sourceTitle,
        ])
      : [
          [
            cat.itemName,
            "None found",
            cat.estimatedAverage
              ? `${fmtMoney(cat.estimatedAverage, input.currency)} (estimate)`
              : "Confirm with vendor",
            "-",
          ],
        ]
  );

  if (vendorRows.length > 0) {
    cursorY =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
    cursorY = drawSectionLabel(
      cursorY,
      "5. Vendor Directory",
      "Organizer vendors & sourced local options"
    );
    autoTable(doc, {
      startY: cursorY,
      margin: { left: 36, right: 36 },
      head: [["Service", "Vendor", "Price / Estimate", "Source"]],
      body: vendorRows,
      styles: { fontSize: 8, cellPadding: 4.5, lineColor: [226, 232, 240], lineWidth: 0.5 },
      headStyles: { fillColor: [30, 78, 235], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
  }

  // 6. Field Notes ruled lines
  cursorY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  cursorY = ensureSpace(88, cursorY);
  cursorY = drawSectionLabel(
    cursorY,
    "6. Field Notes & Sign-Off",
    "Venue contacts, gate timing, or post-event wrap notes"
  );
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.75);
  for (let i = 0; i < 3; i++) {
    const lineY = cursorY + 16 + i * 20;
    doc.line(36, lineY, 559, lineY);
  }

  // Page footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Eventwise Planning Workbook · ${input.eventType} · Draft ${plan.version}`,
      36,
      820
    );
    doc.text(`Page ${p} of ${pageCount}`, 559, 820, { align: "right" });
  }

  const blob = doc.output("blob");
  return {
    blob,
    filename: `eventwise-${safeFileSlug(input.eventType)}-workbook-v${plan.version}.pdf`,
  };
}

export async function exportPlanAsDocx(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
) {
  const { blob, filename } = await buildDocxBlob(input, plan, vendors);
  triggerDownload(blob, filename);
}

export async function exportPlanAsPdf(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
) {
  const { blob, filename } = await buildPdfBlob(input, plan, vendors);
  triggerDownload(blob, filename);
}

export function buildIcsFile(
  input: EventInput,
  plan: EventPlan,
  singleItem?: ScheduleItem
): { content: string; blob: Blob; filename: string } {
  const content = generateIcsContent(input, plan, singleItem);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const suffix = singleItem
    ? `-block-${safeFileSlug(singleItem.title)}`
    : `-v${plan.version}`;
  return {
    content,
    blob,
    filename: `eventwise-${safeFileSlug(input.eventType)}${suffix}.ics`,
  };
}

export function exportPlanAsIcs(
  input: EventInput,
  plan: EventPlan,
  singleItem?: ScheduleItem
) {
  const { blob, filename } = buildIcsFile(input, plan, singleItem);
  triggerDownload(blob, filename);
}
