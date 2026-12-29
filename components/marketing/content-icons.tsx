import {
  BookOpen,
  Bookmark,
  FileClock,
  FolderLock,
  Headset,
  KeyRound,
  LayoutDashboard,
  Lightbulb,
  LineChart,
  ListChecks,
  Palette,
  Percent,
  Receipt,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Target,
  Timer,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ContentIcon } from "@/lib/site-content-core";

const ICONS: Record<ContentIcon, LucideIcon> = {
  book: BookOpen,
  bookmark: Bookmark,
  chart: LineChart,
  clipboard: FileClock,
  dashboard: LayoutDashboard,
  folder: FolderLock,
  headset: Headset,
  key: KeyRound,
  lightbulb: Lightbulb,
  list: ListChecks,
  palette: Palette,
  percent: Percent,
  receipt: Receipt,
  refresh: RefreshCw,
  shield: ShieldCheck,
  sliders: SlidersHorizontal,
  sparkles: Sparkles,
  stethoscope: Stethoscope,
  target: Target,
  timer: Timer,
  userSettings: UserCog,
  users: Users,
};

/** The icon an admin picked for a feature. */
export function FeatureIcon({ name }: { name: ContentIcon }) {
  const Icon = ICONS[name];
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}
