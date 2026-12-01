import { VoteFlow } from "@/components/VoteFlow";
import { getDataset } from "@/lib/dataset";

export const dynamic = "force-dynamic";

export default async function VotePage() {
  const data = await getDataset();
  const votes = [...data.votes].sort((a, b) => a.sortOrder - b.sortOrder);
  return <VoteFlow votes={votes} />;
}
