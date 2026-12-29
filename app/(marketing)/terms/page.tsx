import { PolicyPage, policyMetadata } from "@/components/marketing/policy-page";

export const generateMetadata = () => policyMetadata("terms");

export default function TermsPage() {
  return <PolicyPage policy="terms" />;
}
