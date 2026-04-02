"use client";

import { WorkspaceErrorScreen } from "../components/WorkspaceErrorScreen";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <WorkspaceErrorScreen section="upgrade" error={error} reset={reset} />;
}
