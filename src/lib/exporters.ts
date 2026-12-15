import {
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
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

function safeFileSlug(name: string): string {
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

export async function exportPlanAsDocx(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
) {
  const remaining = input.budget - plan.totalAllocated;
  const logo = await getLogoPng();

  const makeRow = (cells: string[], bold = false) =>
    new TableRow({
      children: cells.map(
        (text) =>
          new TableCell({
            children: [
              new Paragraph({
                children: [new TextRun({ text, bold, size: 20 })],
              }),
            ],
          })
      ),
    });

  const briefLines: Array<[string, string]> = [
    ["Event / Date", `${input.eventType} (${input.date})`],
    ["Location / Time", `${input.location} | ${input.startTime}–${input.endTime}`],
    ["Guests / Budget", `${input.guests} guests | ${fmtMoney(input.budget, input.currency)}`],
    ["Venue & Setting", `${input.setting} | ${input.venueBooked ? "Booked" : "Needed"}`],
    ["Food & Setup", `${input.foodType} (${input.mealsNeeded.join(", ") || "None"}) | ${input.seatingStyle}`],
    ["AV & Staffing", `${input.avAndLivestream} | ${input.volunteersCount} staff`],
  ];

  const headerParagraph = new Paragraph({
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
        text: `Eventwise · ${input.eventType} (v${plan.version})`,
        bold: true,
        size: 32,
      }),
    ],
    spacing: { after: 160 },
  });

  const doc = new Document({
    sections: [
      {
        children: [
          headerParagraph,

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Event Brief", "Details"], true),
              ...briefLines.map(([k, v]) => makeRow([k, v])),
            ],
          }),

          new Paragraph({
            text: "Schedule",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Time", "Activity", "Owner"], true),
              ...plan.schedule.map((s) =>
                makeRow([`${s.startTime}–${s.endTime}`, s.title, s.owner])
              ),
            ],
          }),

          new Paragraph({
            text: "Budget",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Category", "Amount", "Basis"], true),
              ...plan.budgetSplit.map((b) =>
                makeRow([
                  b.category,
                  fmtMoney(b.allocatedAmount, input.currency),
                  b.priceBasis,
                ])
              ),
              makeRow(
                [
                  "Total Planned",
                  fmtMoney(plan.totalAllocated, input.currency),
                  `Left: ${fmtMoney(remaining, input.currency)}`,
                ],
                true
              ),
            ],
          }),

          new Paragraph({
            text: "Checklist",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Done", "Phase", "Task", "Due"], true),
              ...plan.checklist.map((c) =>
                makeRow([
                  c.completed ? "Yes" : "No",
                  c.phase,
                  c.task,
                  c.deadline,
                ])
              ),
            ],
          }),

          new Paragraph({
            text: "Vendors",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Item", "Vendor", "Price Range", "Source"], true),
              ...(vendors.length > 0
                ? vendors.flatMap((cat) =>
                    cat.suggestions.length > 0
                      ? cat.suggestions.map((v) =>
                          makeRow([
                            cat.itemName,
                            v.vendorName,
                            `${v.priceRange}${v.isEstimate ? " (estimate)" : ""}`,
                            v.sourceUrl || v.sourceTitle,
                          ])
                        )
                      : [
                          makeRow([
                            cat.itemName,
                            "None found",
                            cat.estimatedAverage
                              ? `${fmtMoney(cat.estimatedAverage, input.currency)} (estimate)`
                              : "Confirm with vendor",
                            "-",
                          ]),
                        ]
                  )
                : [makeRow(["-", "No vendors listed", "-", "-"])]),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `eventwise-${safeFileSlug(input.eventType)}-v${plan.version}.docx`);
}

export async function exportPlanAsPdf(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const remaining = input.budget - plan.totalAllocated;
  const logo = await getLogoPng();

  if (logo) {
    doc.addImage(logo.dataUrl, "PNG", 40, 28, 28, 28);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 30, 61);
  doc.text(`Eventwise · ${input.eventType} (v${plan.version})`, logo ? 76 : 40, 47);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${input.date} | ${input.location} | ${input.startTime}–${input.endTime} | ${input.guests} guests`,
    40,
    72
  );

  autoTable(doc, {
    startY: 84,
    head: [["Event Brief", "Details"]],
    body: [
      ["Budget / Buffer", `${fmtMoney(input.budget, input.currency)} (${input.contingencyPercent}% buffer)`],
      ["Setting & Venue", `${input.setting} | ${input.venueBooked ? "Booked" : "Needed"}`],
      ["Food & Setup", `${input.foodType} (${input.mealsNeeded.join(", ") || "None"}) | ${input.seatingStyle}`],
      ["AV & Staffing", `${input.avAndLivestream} | ${input.volunteersCount} staff`],
    ],
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 78, 235] },
  });

  const y1 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  autoTable(doc, {
    startY: y1,
    head: [["Time", "Schedule", "Owner"]],
    body: plan.schedule.map((s) => [`${s.startTime}–${s.endTime}`, s.title, s.owner]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 30, 61] },
  });

  const y2 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  autoTable(doc, {
    startY: y2,
    head: [["Budget Category", "Amount", "Basis"]],
    body: [
      ...plan.budgetSplit.map((b) => [
        b.category,
        fmtMoney(b.allocatedAmount, input.currency),
        b.priceBasis,
      ]),
      [
        "Total Planned",
        fmtMoney(plan.totalAllocated, input.currency),
        `Left: ${fmtMoney(remaining, input.currency)}`,
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 30, 61] },
  });

  const y3 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  autoTable(doc, {
    startY: y3,
    head: [["Done", "Phase", "Checklist Task", "Due"]],
    body: plan.checklist.map((c) => [
      c.completed ? "Yes" : "No",
      c.phase,
      c.task,
      c.deadline,
    ]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 30, 61] },
  });

  const y4 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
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
    autoTable(doc, {
      startY: y4,
      head: [["Item", "Vendor", "Price Range", "Source"]],
      body: vendorRows,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [30, 78, 235] },
    });
  }

  doc.save(`eventwise-${safeFileSlug(input.eventType)}-v${plan.version}.pdf`);
}

export function exportPlanAsIcs(
  input: EventInput,
  plan: EventPlan,
  singleItem?: ScheduleItem
) {
  const ics = generateIcsContent(input, plan, singleItem);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const suffix = singleItem ? `-block-${safeFileSlug(singleItem.title)}` : `-v${plan.version}`;
  triggerDownload(blob, `eventwise-${safeFileSlug(input.eventType)}${suffix}.ics`);
}
