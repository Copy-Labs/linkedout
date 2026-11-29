import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import { useMutation, useQuery } from "convex/react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { captureException } from "@/lib/posthog";
import { requestToken } from "@/lib/tokens";
import { TagBadge } from "./tag-badge";

const REPORT_REASONS = [
  { value: "defamation", label: "Defamatory" },
  { value: "pii", label: "Personal info" },
  { value: "hate", label: "Hate or threats" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other" },
] as const;

type ReportReason = (typeof REPORT_REASONS)[number]["value"];

type Props = {
  story: Doc<"stories">;
  tagLabels?: Record<string, string>;
  showCompany?: boolean;
};

function formatDate(time: number) {
  return new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function StoryCard({ story, tagLabels = {}, showCompany = true }: Props) {
  const addReaction = useMutation(api.reactions.add);
  const createReport = useMutation(api.reports.create);
  const submitReply = useMutation(api.replies.submit);
  const reply = useQuery(api.replies.forStory, { storyId: story._id });
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [responding, setResponding] = useState(false);
  const [claimant, setClaimant] = useState("");
  const [replyBody, setReplyBody] = useState("");

  async function handleMeToo() {
    setBusy(true);
    try {
      const token = await requestToken();
      await addReaction({ storyId: story._id, token });
      toast.success("Noted. Thank you for speaking up.");
    } catch (error) {
      captureException(error, "me_too_failed");
      toast.error(error instanceof Error ? error.message : "Could not record that.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReport(reason: ReportReason) {
    setBusy(true);
    try {
      const token = await requestToken();
      await createReport({ storyId: story._id, reason, token });
      toast.success("Report sent for review.");
      setReporting(false);
    } catch (error) {
      captureException(error, "report_failed");
      toast.error(error instanceof Error ? error.message : "Could not send the report.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReply(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const token = await requestToken();
      await submitReply({ storyId: story._id, claimant, body: replyBody, token });
      toast.success("Response submitted for review.");
      setResponding(false);
      setClaimant("");
      setReplyBody("");
    } catch (error) {
      captureException(error, "company_reply_failed");
      toast.error(error instanceof Error ? error.message : "Could not send the response.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-border shadow-none">
      <CardHeader className="flex-row items-center justify-between gap-4 border-b border-border py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {showCompany && (
            <Link
              to={`/companies/${story.companySlug ?? story.companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              className="font-bold tracking-widest uppercase hover:text-primary"
            >
              {story.companyName}
            </Link>
          )}
          <span className="text-muted-foreground">·</span>
          <span className="tabular text-muted-foreground">
            {formatDate(story._creationTime)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {story.duplicateOf && (
            <span className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
              Duplicate
            </span>
          )}
          {story.disputed && (
            <span className="text-xs font-bold tracking-widest text-primary uppercase">
              Disputed
            </span>
          )}
          <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
            Anonymous
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 pt-5">
        <h3 className="font-heading text-xl leading-snug font-semibold">
          {story.title}
        </h3>
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/85">
          {story.body}
        </p>

        {story.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {story.tags.map((tag) => (
              <TagBadge key={tag} label={tagLabels[tag] ?? tag.replaceAll("_", " ")} />
            ))}
          </div>
        )}

        {reply && (
          <div className="border-l-2 border-primary bg-muted/30 px-4 py-3">
            <p className="text-xs font-bold tracking-widest text-primary uppercase">
              Response from {reply.claimant}
            </p>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">
              {reply.body}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Submitted by the company and reviewed by us. A response does not
              verify or disprove the story.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={handleMeToo}
            disabled={busy}
          >
            Me too <span className="tabular ml-1 text-primary">{story.meTooCount}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setReporting((value) => !value)}
          >
            {reporting ? "Cancel" : "Report"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setResponding((value) => !value)}
          >
            {responding ? "Cancel" : "Respond as company"}
          </Button>
        </div>

        {reporting && (
          <div className="flex flex-wrap gap-2 border border-border bg-muted/30 p-3">
            <span className="w-full text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Why should this be reviewed?
            </span>
            {REPORT_REASONS.map((reason) => (
              <Button
                key={reason.value}
                variant="outline"
                size="xs"
                disabled={busy}
                onClick={() => handleReport(reason.value)}
              >
                {reason.label}
              </Button>
            ))}
          </div>
        )}

        {responding && (
          <form
            onSubmit={handleReply}
            className="flex flex-col gap-3 border border-border bg-muted/30 p-4"
          >
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Company response — reviewed before publication
            </p>
            <Input
              value={claimant}
              onChange={(event) => setClaimant(event.target.value)}
              placeholder="Your company name"
              minLength={2}
              maxLength={120}
              required
            />
            <Textarea
              value={replyBody}
              onChange={(event) => setReplyBody(event.target.value)}
              placeholder="A short, factual response. No personal details."
              rows={4}
              minLength={20}
              maxLength={1000}
              required
            />
            <Button type="submit" size="sm" disabled={busy} className="w-fit">
              {busy ? "Sending…" : "Submit response"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
