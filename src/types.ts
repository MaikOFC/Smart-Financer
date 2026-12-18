export interface Transaction {
  id: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD (Data do gasto ou Quitação da parcela)
  type: "income" | "expense";
  tableSection: "left" | "right" | "bottom_left";
  category?: string;
  isOrangeHighlight?: boolean;
  isDiscount?: boolean;
  note?: string;
  startDate?: string; // YYYY-MM ou YYYY-MM-DD
  totalInstallments?: number;
  imageUrl?: string;
  productUrl?: string;
  productUrls?: string[];
  isRecurring?: boolean;
  isChecked?: boolean;
  checkedMonths?: string[];
}

export interface ChecklistConfig {
  expenses: boolean;
  planning: boolean;
}

export interface AccentColorsConfig {
  income: string;
  expenses: string;
  planning: string;
}

export interface MonthlyBudget {
  month: string; // YYYY-MM
  income: number;
}

export type IncomeMode = "monthly" | "hourly";

export type WorkScheduleType = "6x1" | "5x2" | "12x36" | "custom";

export type EmploymentType = "clt" | "apprentice";

export interface IncomeConfig {
  mode: IncomeMode;
  monthlySalary?: number;
  hourlyRate: number;
  hoursPerDay: number;
  weeklyHours?: number;
  paidDaysOff: boolean;
  scheduleType: WorkScheduleType;
  workWeekDays: number[]; // 0=Dom .. 6=Sáb
  customWorkDays?: number;
  customOffDays?: number;
  employmentType?: EmploymentType;
  applyInssDiscount?: boolean;
  showFgtsInfo?: boolean;
  fixedDiscount?: number;
  applyFgtsDiscount?: boolean; // legado: migrado para showFgtsInfo (FGTS é informativo)
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  defaultSalary?: number;
  incomeConfig?: IncomeConfig;
}

export type ReminderType = "payment" | "collection";

export type ReminderRepeat = "once" | "daily" | "weekly" | "monthly";

export interface Reminder {
  id: string;
  title: string;
  description?: string;
  type: ReminderType;
  amount: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  repeat: ReminderRepeat;
  enabled: boolean;
  isCompleted?: boolean;
  lastNotifiedKey?: string;
  snoozedUntil?: number;
  googleCalendarEventId?: string;
  googleCalendarLink?: string;
  googleCalendarSyncedAt?: string;
  googleCalendarMinutesBefore?: number;
  createdAt: string;
}

export interface DebtCollection {
  id: string;
  personName: string;
  amount: number;
  description?: string;
  dueDate?: string; // YYYY-MM-DD
  isPaid: boolean;
  paidAt?: string;
  createdAt: string;
}

