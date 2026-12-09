import {
  Document,
  HeadingLevel,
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
import type {
  EventInput,
  EventPlan,
  VendorCategoryResult,
} from "@/types/planner";

function fmtMoney(amount: number, currency: EventInput["currency"]): string {
  const prefix = currency === "INR" ? "INR " : "USD ";
  return `${prefix}${amount.toLocaleString("en-IN")}`;
}

function safeFileSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "event";
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportPlanAsDocx(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
) {
  const remaining = input.budget - plan.totalAllocated;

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
    ["Event Type", input.eventType],
    ["Date", input.date],
    ["Location", input.location],
    ["Time Window", `${input.startTime} - ${input.endTime} (${input.durationHours} hrs)`],
    ["Guests", String(input.guests)],
    ["Total Budget", fmtMoney(input.budget, input.currency)],
    ["Setting / Venue Booked", `${input.setting} / ${input.venueBooked ? "Booked" : "Not booked yet"}`],
    ["Food & Meals", `${input.foodType} (${input.mealsNeeded.join(", ") || "None"})`],
    ["Seating / AV", `${input.seatingStyle} / ${input.avAndLivestream}`],
    ["Decor / Photography", `${input.decorationLevel} / ${input.photography}`],
    ["Volunteers / Security / Parking", `${input.volunteersCount} staff | Security: ${input.securityNeeded ? "Yes" : "No"} | Parking: ${input.parkingNeeded ? "Yes" : "No"}`],
    ["Accessibility", input.accessibilityNeeds || "Standard"],
    ["Contingency Buffer Target", `${input.contingencyPercent}%`],
  ];
  if (input.notes?.trim()) {
    briefLines.push(["Notes", input.notes.trim()]);
  }

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: `${input.eventType} — Event Run-Sheet (v${plan.version})`,
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            text: plan.summary,
            spacing: { after: 200 },
          }),

          new Paragraph({
            text: "Event Brief",
            heading: HeadingLevel.HEADING_2,
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Field", "Details"], true),
              ...briefLines.map(([k, v]) => makeRow([k, v])),
            ],
          }),

          new Paragraph({
            text: "Schedule",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Time", "Activity", "Owner", "Notes"], true),
              ...plan.schedule.map((s) =>
                makeRow([`${s.startTime} - ${s.endTime}`, s.title, s.owner, s.notes])
              ),
            ],
          }),

          new Paragraph({
            text: "Budget",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(["Category", "Amount", "Basis", "Notes"], true),
              ...plan.budgetSplit.map((b) =>
                makeRow([
                  b.category,
                  fmtMoney(b.allocatedAmount, input.currency),
                  b.priceBasis,
                  b.rationale,
                ])
              ),
              makeRow(
                [
                  "Total Planned",
                  fmtMoney(plan.totalAllocated, input.currency),
                  "",
                  `Remaining: ${fmtMoney(remaining, input.currency)}`,
                ],
                true
              ),
            ],
          }),

          new Paragraph({
            text: "Checklist",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240 },
          }),
          ...plan.checklist.map(
            (c) =>
              new Paragraph({
                text: `${c.completed ? "[x]" : "[ ]"} [${c.phase}] ${c.task} — Due: ${c.deadline} (${c.owner})`,
              })
          ),

          new Paragraph({
            text: "Vendors & Sources",
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240 },
          }),
          ...(vendors.length === 0
            ? [new Paragraph({ text: "No vendor records attached." })]
            : [
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: [
                    makeRow(["Item", "Vendor", "Price Range", "Source"], true),
                    ...vendors.flatMap((cat) =>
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
                              "price not found, please confirm with the vendor",
                              cat.searchNote || "-",
                            ]),
                          ]
                    ),
                  ],
                }),
              ]),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${safeFileSlug(input.eventType)}-v${plan.version}.docx`);
}

export function exportPlanAsPdf(
  input: EventInput,
  plan: EventPlan,
  vendors: VendorCategoryResult[]
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const remaining = input.budget - plan.totalAllocated;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(`${input.eventType} — Run-Sheet (v${plan.version})`, 40, 44);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `${input.date} | ${input.location} | ${input.startTime}-${input.endTime} | ${input.guests} guests`,
    40,
    62
  );

  autoTable(doc, {
    startY: 76,
    head: [["Event Brief", "Details"]],
    body: [
      ["Budget / Contingency", `${fmtMoney(input.budget, input.currency)} (${input.contingencyPercent}% buffer)`],
      ["Setting & Venue", `${input.setting} | Venue booked: ${input.venueBooked ? "Yes" : "No"}`],
      ["Food & Meals", `${input.foodType} | ${input.mealsNeeded.join(", ") || "None"}`],
      ["Seating & AV", `${input.seatingStyle} | ${input.avAndLivestream}`],
      ["Decor & Photo", `${input.decorationLevel} | ${input.photography}`],
      ["Staff & Logistics", `${input.volunteersCount} volunteers | Security: ${input.securityNeeded ? "Yes" : "No"} | Parking: ${input.parkingNeeded ? "Yes" : "No"}`],
      ["Accessibility", input.accessibilityNeeds || "Standard"],
    ],
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [26, 26, 26] },
  });

  const yAfterBrief = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;

  autoTable(doc, {
    startY: yAfterBrief,
    head: [["Time", "Schedule Item", "Owner", "Notes"]],
    body: plan.schedule.map((s) => [
      `${s.startTime} - ${s.endTime}`,
      s.title,
      s.owner,
      s.notes,
    ]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [26, 26, 26] },
  });

  const yAfterSchedule = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;

  autoTable(doc, {
    startY: yAfterSchedule,
    head: [["Budget Category", "Amount", "Basis", "Notes"]],
    body: [
      ...plan.budgetSplit.map((b) => [
        b.category,
        fmtMoney(b.allocatedAmount, input.currency),
        b.priceBasis,
        b.rationale,
      ]),
      [
        "Total Planned",
        fmtMoney(plan.totalAllocated, input.currency),
        "",
        `Remaining: ${fmtMoney(remaining, input.currency)}`,
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [26, 26, 26] },
  });

  const yAfterBudget = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;

  autoTable(doc, {
    startY: yAfterBudget,
    head: [["Status", "Phase", "Checklist Task", "Due", "Owner"]],
    body: plan.checklist.map((c) => [
      c.completed ? "Done" : "Open",
      c.phase,
      c.task,
      c.deadline,
      c.owner,
    ]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [26, 26, 26] },
  });

  const yAfterChecklist = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;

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
            "price not found, please confirm with the vendor",
            cat.searchNote || "-",
          ],
        ]
  );

  if (vendorRows.length > 0) {
    autoTable(doc, {
      startY: yAfterChecklist,
      head: [["Item", "Vendor", "Price Range", "Source"]],
      body: vendorRows,
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [217, 72, 28] },
    });
  }

  doc.save(`${safeFileSlug(input.eventType)}-v${plan.version}.pdf`);
}
