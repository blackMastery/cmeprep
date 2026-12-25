import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import {
  findHowToTopic,
  HOW_TO_TOPICS,
  type HowToSlug,
} from "@/lib/how-to-topics";
import { HowToArticle } from "@/components/guide/how-to-layout";
import { Account } from "@/components/guide/pages/account";
import { CaseStudies } from "@/components/guide/pages/case-studies";
import { Cme } from "@/components/guide/pages/cme";
import { CommonQuestions } from "@/components/guide/pages/common-questions";
import { GettingStarted } from "@/components/guide/pages/getting-started";
import { Organisations } from "@/components/guide/pages/organisations";
import { QuestionTypes } from "@/components/guide/pages/question-types";
import { Results } from "@/components/guide/pages/results";
import { StudyTools } from "@/components/guide/pages/study-tools";
import { TakeATest } from "@/components/guide/pages/take-a-test";

const CONTENT: Record<HowToSlug, ComponentType> = {
  "getting-started": GettingStarted,
  "take-a-test": TakeATest,
  "case-studies": CaseStudies,
  "question-types": QuestionTypes,
  results: Results,
  "study-tools": StudyTools,
  cme: Cme,
  organisations: Organisations,
  account: Account,
  "common-questions": CommonQuestions,
};

export async function generateMetadata({
  params,
}: PageProps<"/how-to/[topic]">): Promise<Metadata> {
  const topic = findHowToTopic((await params).topic);
  return { title: topic?.title ?? "How-to guides" };
}

export default async function HowToTopicPage({
  params,
}: PageProps<"/how-to/[topic]">) {
  await requireUser();

  const topic = findHowToTopic((await params).topic);
  if (!topic) notFound();

  const Content = CONTENT[topic.slug];

  return (
    <HowToArticle topics={HOW_TO_TOPICS} topic={topic} basePath="/how-to">
      <Content />
    </HowToArticle>
  );
}
