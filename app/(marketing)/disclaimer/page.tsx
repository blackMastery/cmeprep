import { PolicyPage, policyMetadata } from "@/components/marketing/policy-page";

export const generateMetadata = () => policyMetadata("disclaimer");

export default function DisclaimerPage() {
  return <PolicyPage policy="disclaimer" />;
}
