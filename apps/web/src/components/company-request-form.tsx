import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { useMutation } from "convex/react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { captureException } from "@/lib/posthog";
import { requestToken } from "@/lib/tokens";

export function CompanyRequestForm({ initialName = "" }: { initialName?: string }) {
  const createRequest = useMutation(api.companyRequests.create);
  const [name, setName] = useState(initialName);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const token = await requestToken();
      await createRequest({
        name,
        reason: reason.trim() || undefined,
        token,
      });
      toast.success("Request noted. Thanks — it helps us know where to focus.");
      setName("");
      setReason("");
    } catch (error) {
      captureException(error, "company_request_failed");
      toast.error(error instanceof Error ? error.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Company name"
        minLength={2}
        maxLength={120}
        required
      />
      <Input
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Why do you need this company? (optional)"
        maxLength={500}
      />
      <Button type="submit" size="sm" disabled={busy || name.trim().length < 2} className="w-fit">
        {busy ? "Sending…" : "Request this company"}
      </Button>
    </form>
  );
}
