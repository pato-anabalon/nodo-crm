import { useLocalSearchParams } from "expo-router";
import { ScopeLineForm } from "@/components/scope-line-form";

/** A line at the end of the scope of work. */
export default function NewScopeLine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ScopeLineForm jobId={id} />;
}
