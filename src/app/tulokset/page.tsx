import { ResultsView } from "@/components/ResultsView";
import { getDataset } from "@/lib/dataset";

export const dynamic = "force-dynamic";

export default async function ResultsPage() {
  const data = await getDataset();
  return <ResultsView data={data} />;
}
