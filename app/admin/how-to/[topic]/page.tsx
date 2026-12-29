import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import {
  ADMIN_HOW_TO_TOPICS,
  findAdminHowToTopic,
  type AdminHowToSlug,
} from "@/lib/admin-how-to-topics";
import { HowToArticle } from "@/components/guide/how-to-layout";
import { AiGuide } from "@/components/guide/admin/ai";
import { CaseStudiesGuide } from "@/components/guide/admin/case-studies";
import { CmeGuide } from "@/components/guide/admin/cme";
import { CommunicationGuide } from "@/components/guide/admin/communication";
import { ExamsGuide } from "@/components/guide/admin/exams";
import { ImportGuide } from "@/components/guide/admin/import";
import { OrganisationsGuide } from "@/components/guide/admin/organisations";
import { OverviewGuide } from "@/components/guide/admin/overview";
import { PaymentsGuide } from "@/components/guide/admin/payments";
import { QuestionsGuide } from "@/components/guide/admin/questions";
import { ReportsGuide } from "@/components/guide/admin/reports";
import { SettingsGuide } from "@/components/guide/admin/settings";
import { UsersGuide } from "@/components/guide/admin/users";

const CONTENT: Record<AdminHowToSlug, ComponentType> = {
  overview: OverviewGuide,
  exams: ExamsGuide,
  questions: QuestionsGuide,
  import: ImportGuide,
  "case-studies": CaseStudiesGuide,
  reports: ReportsGuide,
  ai: AiGuide,
  cme: CmeGuide,
  users: UsersGuide,
  organisations: OrganisationsGuide,
  payments: PaymentsGuide,
  communication: CommunicationGuide,
  settings: SettingsGuide,
};

export async function generateMetadata({
  params,
}: PageProps<"/admin/how-to/[topic]">): Promise<Metadata> {
  const topic = findAdminHowToTopic((await params).topic);
  return { title: topic?.title ?? "How-to guides" };
}

export default async function AdminHowToTopicPage({
  params,
}: PageProps<"/admin/how-to/[topic]">) {
  await requireAdmin();

  const topic = findAdminHowToTopic((await params).topic);
  if (!topic) notFound();

  const Content = CONTENT[topic.slug];

  return (
    <HowToArticle
      topics={ADMIN_HOW_TO_TOPICS}
      topic={topic}
      basePath="/admin/how-to"
    >
      <Content />
    </HowToArticle>
  );
}
