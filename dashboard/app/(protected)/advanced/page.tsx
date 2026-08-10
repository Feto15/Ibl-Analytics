import { advancedBpmDb } from "@/lib/db";
import { AdvancedClient } from "./advanced-client";

export const metadata = {
  title: "Advanced Impact | IBL Analytics",
};

export default async function AdvancedPage() {
  const dataset = await advancedBpmDb.getAdvancedImpactData();

  return (
    <div className="p-6 space-y-6">
      <AdvancedClient dataset={dataset} />
    </div>
  );
}
