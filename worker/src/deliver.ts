export type Failure = { destination: string; error: string };
export type DeliveryStatus = "delivered" | "partial" | "failed";

function errorText(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 300);
}

/**
 * Forwards to every destination at once.
 * delivered: all took it. partial: at least one did. failed: none did.
 * Throws only when there is nowhere to deliver; the caller decides what "failed" means.
 */
export async function forwardAll(
  message: { forward(to: string): Promise<unknown> },
  destinations: string[],
): Promise<{ status: DeliveryStatus; failures: Failure[] }> {
  if (!destinations.length) {
    // Never setReject here: that's a permanent bounce. A throw keeps senders retrying until it's fixed.
    throw new Error("FORWARD_TO is not set; refusing mail temporarily so senders retry");
  }
  const results = await Promise.allSettled(destinations.map((d) => message.forward(d)));
  const failures = results.flatMap((r, i) =>
    r.status === "rejected" ? [{ destination: destinations[i], error: errorText(r.reason) }] : [],
  );
  const status: DeliveryStatus =
    failures.length === 0 ? "delivered" : failures.length < destinations.length ? "partial" : "failed";
  return { status, failures };
}

export { errorText };
