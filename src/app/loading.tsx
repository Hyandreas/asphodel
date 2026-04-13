import demoConfig from "../../demo.config";
import {
  LongLoadingOverlay,
  RouteLoadingSignal,
} from "@/components/long-loading-overlay";

export default function Loading() {
  if (!demoConfig.long_loading) {
    return <LongLoadingOverlay />;
  }

  return (
    <>
      <LongLoadingOverlay />
      <RouteLoadingSignal />
    </>
  );
}
