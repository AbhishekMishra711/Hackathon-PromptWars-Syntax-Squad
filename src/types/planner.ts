export type CurrencyCode = "INR" | "USD";

export interface EventInput {
  eventType: string;
  date: string;
  budget: number;
  guests: number;
  currency: CurrencyCode;
  notes?: string;
}

export interface MastermindTask {
  id: string;
  title: string;
  assignedTo: "Workhorse";
  category: "Schedule" | "Budget" | "Checklist" | "Risk";
  priority: "High" | "Medium" | "Low";
  instructions: string;
}

export interface MastermindOutput {
  strategySummary: string;
  perGuestBudget: number;
  daysUntilEvent: number;
  constraints: string[];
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

export interface BudgetItem {
  id: string;
  category: string;
  allocatedAmount: number;
  percentage: number;
  rationale: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  phase: "Pre-Event" | "Day-Of" | "Post-Event";
  deadline: string;
  priority: "Critical" | "High" | "Medium";
  owner: string;
  completed?: boolean;
}

export interface EventPlan {
  version: number;
  summary: string;
  schedule: ScheduleItem[];
  budgetSplit: BudgetItem[];
  totalAllocated: number;
  checklist: ChecklistItem[];
  changesApplied: string[];
}

export interface AuditIssue {
  id: string;
  severity: "Critical" | "Warning";
  area: "Budget" | "Schedule" | "Checklist" | "Feasibility";
  description: string;
  fixInstruction: string;
  source: "DeterministicCheck" | "DevilsAdvocateAI";
}

export interface DevilsAdvocateOutput {
  approved: boolean;
  readinessScore: number;
  verdictSummary: string;
  issues: AuditIssue[];
  sendBackToWorkhorse: boolean;
  revisionBrief: string;
}

export type AgentName = "Mastermind" | "Workhorse" | "Devil's Advocate" | "System";

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  agent: AgentName;
  action: string;
  detail: string;
  status: "working" | "done" | "sent_back" | "approved" | "error";
  round?: number;
}
