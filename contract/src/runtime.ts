import type { UIFeature, UIFeatureFlags } from "./nui";

declare global {
  interface Window {
    GetParentResourceName?: () => string;
  }
}

const NUI_HOST_PREFIX = "cfx-nui-";

/**
 * Name of the resource that owns this NUI page. FiveM injects GetParentResourceName; resource pages are served from
 * https://cfx-nui-<resource>/, which covers documents the loader navigated to should the global be missing there.
 */
export function getResourceName(): string | undefined {
  if (typeof window.GetParentResourceName === "function")
    return window.GetParentResourceName();

  const { hostname } = window.location;
  return hostname.startsWith(NUI_HOST_PREFIX)
    ? hostname.slice(NUI_HOST_PREFIX.length)
    : undefined;
}

/** Whether the UI should offer a feature; a payload without `features` (resource predating negotiation) enables all */
export function isFeatureEnabled(
  features: UIFeatureFlags | undefined,
  feature: UIFeature,
): boolean {
  return features === undefined || features[feature] === true;
}

/** URL a NUI callback is posted to */
export function nuiCallbackUrl(name: string): string {
  return `https://${getResourceName() ?? "illenium-appearance"}/${name}`;
}
