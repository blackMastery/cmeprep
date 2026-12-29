import { PolicyPage, policyMetadata } from "@/components/marketing/policy-page";

export const generateMetadata = () => policyMetadata("refunds");

export default function RefundsPage() {
  return <PolicyPage policy="refunds" />;
}
