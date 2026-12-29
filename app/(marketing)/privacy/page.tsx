import { PolicyPage, policyMetadata } from "@/components/marketing/policy-page";

export const generateMetadata = () => policyMetadata("privacy");

export default function PrivacyPage() {
  return <PolicyPage policy="privacy" />;
}
