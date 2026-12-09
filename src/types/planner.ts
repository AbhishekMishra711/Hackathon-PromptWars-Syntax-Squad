export type CurrencyCode = "INR" | "USD";

export type EventSetting = "Indoor" | "Outdoor" | "Hybrid";
export type FoodType = "Veg" | "Non-Veg" | "Mixed" | "None";
export type SeatingStyle =
  | "Theater"
  | "Roundtable"
  | "Classroom"
  | "Standing / Cocktail"
  | "Open Seating";
export type AvLevel =
  | "None"
  | "Basic Mic & Projector"
  | "Full Sound + Stage + Livestream";
export type DecorLevel = "Minimal" | "Standard" | "Themed";
export type PhotoLevel = "None" | "Photo Only" | "Photo + Video";

export interface EventInput {
  // Main fields
  eventType: string;
  date: string;
  location: string;
  budget: number;
  guests: number;
  currency: CurrencyCode;

  // Additional Options (all with visible defaults)
  startTime: string;
  endTime: string;
  durationHours: number;
  setting: EventSetting;
  venueBooked: boolean;
  foodType: FoodType;
  mealsNeeded: string[];
  seatingStyle: SeatingStyle;
  avAndLivestream: AvLevel;
  decorationLevel: DecorLevel;
  photography: PhotoLevel;
  securityNeeded: boolean;
  volunteersCount: number;
  parkingNeeded: boolean;
  accessibilityNeeds: string;
  contingencyPercent: number;
  notes: string;
}

export interface VendorIntakeItem {
  id: string;
  itemName: string;
  category: string;
  reason: string;
  hasOwnVendor: boolean;
  ownVendorName: string;
  ownVendorPrice: number | "";
}

export interface VendorSuggestion {
  vendorName: string;
  sourceUrl: string;
  sourceTitle: string;
  priceRange: string;
  isEstimate: boolean;
  isUserProvided: boolean;
}

export interface VendorCategoryResult {
  itemId: string;
  itemName: string;
  category: string;
  mode: "user-vendor" | "web-search";
  estimatedAverage?: number;
  suggestions: VendorSuggestion[];
  searchNote?: string;
}

export interface MastermindTask {
  id: string;
  title: string;
  assignedTo: "Workhorse";
  category: "Schedule" | "Budget" | "Checklist" | "Logistics";
  instructions: string;
}

export interface MastermindOutput {
  summary: string;
  perGuestBudget: number;
  daysUntilEvent: number;
  reasoningSteps: string[];
  requiredRentals: Array<{
    id: string;
    itemName: string;
    category: string;
    reason: string;
  }>;
  tasks: MastermindTask[];
}

export interface ScheduleItem {
  id: string;
  startTime: string; // HH:MM (24-hour)
  endTime: string;   // HH:MM (24-hour)
  title: string;
  owner: string;
  notes: string;
}

export type PriceBasis = "user-quote" | "sourced" | "estimate";

export interface BudgetItem {
  id: string;
  category: string;
  allocatedAmount: number;
  percentage: number;
  priceBasis: PriceBasis;
  rationale: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  phase: "Pre-Event" | "Day-Of" | "Post-Event";
  deadline: string;
  owner: string;
  completed?: boolean;
}

export interface EventPlan {
  version: number;
  summary: string;
  reasoningSteps: string[];
  schedule: ScheduleItem[];
  budgetSplit: BudgetItem[];
  totalAllocated: number;
  checklist: ChecklistItem[];
  changesApplied: string[];
}

export interface AuditIssue {
  id: string;
  problem: string;
  fix: string;
  source?: "CodeValidator" | "DevilsAdvocate";
}

export interface DevilsAdvocateOutput {
  approved: boolean;
  reasoningSteps: string[];
  issues: AuditIssue[];
  sendBackToWorkhorse: boolean;
  revisionBrief: string;
}

export type AgentName = "Mastermind" | "Workhorse" | "Devil's Advocate" | "System";

export interface AgentLogEntry {
  id: string;
  agent: AgentName;
  role: string;
  timestamp: string;
  message: string;
  round?: number;
  flagged?: boolean;
  durationSeconds?: number;
  reasoningSteps?: string[];
}
