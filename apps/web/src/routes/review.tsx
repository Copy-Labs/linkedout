import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { createAdminSession } from "@/lib/admin";
import { captureException } from "@/lib/posthog";

type Verdict = "approved" | "rejected" | "flagged";

export function ReviewPage() {
  const [secret, setSecret] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [aliasCompanyId, setAliasCompanyId] = useState("");
  const [aliasValue, setAliasValue] = useState("");
  const [duplicateTargets, setDuplicateTargets] = useState<Record<string, string>>({});

  const companies = useQuery(api.companies.list);
  const aliases = useQuery(api.companies.listAliases);
  const audit = useQuery(
    api.audit.list,
    token ? { adminToken: token } : "skip",
  );
  const takedowns = useQuery(
    api.reports.listRecent,
    token ? { adminToken: token } : "skip",
  );
  const reviewStories = useQuery(
    api.stories.listForReview,
    token ? { adminToken: token } : "skip",
  );
  const companyRequests = useQuery(
    api.companyRequests.pending,
    token ? { adminToken: token } : "skip",
  );
  const queue = useQuery(
    api.moderation.pending,
    token ? { adminToken: token } : "skip",
  );
  const override = useMutation(api.moderation.override);
  const resolve = useMutation(api.reports.resolve);
  const erase = useMutation(api.stories.erase);
  const reviewReply = useMutation(api.replies.review);
  const mergeCompanies = useMutation(api.companies.merge);
  const addAlias = useMutation(api.companies.addAlias);
  const markDuplicate = useMutation(api.stories.markDuplicate);
  const restoreDuplicate = useMutation(api.stories.restoreDuplicate);
  const resolveRequest = useMutation(api.companyRequests.resolve);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await createAdminSession(secret);
      setToken(session.token);
      setSecret("");
      toast.success("Signed in for 30 minutes.");
    } catch (err) {
      captureException(err, "admin_sign_in_failed");
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(storyId: string, verdict: Verdict) {
    try {
      await override({
        adminToken: token,
        storyId: storyId as Id<"stories">,
        verdict,
        reason: `Manual review: ${verdict}`,
      });
      toast.success(`Story ${verdict}.`);
    } catch (err) {
      captureException(err, "moderation_override_failed", { verdict });
      toast.error(err instanceof Error ? err.message : "Could not update.");
    }
  }

  async function removeStory(storyId: string) {
    if (!window.confirm("Permanently delete this story and its reports? This cannot be undone.")) {
      return;
    }
    try {
      await erase({
        adminToken: token,
        storyId: storyId as Id<"stories">,
        reason: "Erased from the review queue",
      });
      toast.success("Story permanently deleted.");
    } catch (err) {
      captureException(err, "story_erase_failed");
      toast.error(err instanceof Error ? err.message : "Could not delete.");
    }
  }

  async function handleReplyVerdict(
    replyId: string,
    verdict: "approved" | "rejected",
  ) {
    try {
      await reviewReply({
        adminToken: token,
        replyId: replyId as Id<"companyReplies">,
        verdict,
        reason: `Manual review: ${verdict}`,
      });
      toast.success(`Response ${verdict}.`);
    } catch (err) {
      captureException(err, "company_reply_review_failed", { verdict });
      toast.error(err instanceof Error ? err.message : "Could not update.");
    }
  }

  async function handleMerge(event: React.FormEvent) {
    event.preventDefault();
    if (!sourceId || !targetId) return;
    if (!window.confirm("Merge the source company into the target? This cannot be undone.")) {
      return;
    }
    setBusy(true);
    try {
      const result = await mergeCompanies({
        adminToken: token,
        sourceId: sourceId as Id<"companies">,
        targetId: targetId as Id<"companies">,
      });
      toast.success(`Merged ${result.storiesMoved} stories.`);
      setSourceId("");
      setTargetId("");
    } catch (err) {
      captureException(err, "company_merge_failed");
      toast.error(err instanceof Error ? err.message : "Could not merge.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddAlias(event: React.FormEvent) {
    event.preventDefault();
    if (!aliasCompanyId || !aliasValue.trim()) return;
    setBusy(true);
    try {
      await addAlias({
        adminToken: token,
        companyId: aliasCompanyId as Id<"companies">,
        alias: aliasValue.trim(),
      });
      toast.success("Alias added.");
      setAliasValue("");
    } catch (err) {
      captureException(err, "company_alias_failed");
      toast.error(err instanceof Error ? err.message : "Could not add alias.");
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkDuplicate(storyId: string, canonicalId: string) {
    if (!canonicalId) return;
    setBusy(true);
    try {
      await markDuplicate({
        adminToken: token,
        storyId: storyId as Id<"stories">,
        canonicalId: canonicalId as Id<"stories">,
      });
      toast.success("Marked as a duplicate; it no longer affects the score.");
      setDuplicateTargets((current) => ({ ...current, [storyId]: "" }));
    } catch (err) {
      captureException(err, "story_mark_duplicate_failed");
      toast.error(err instanceof Error ? err.message : "Could not mark duplicate.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(storyId: string) {
    setBusy(true);
    try {
      await restoreDuplicate({
        adminToken: token,
        storyId: storyId as Id<"stories">,
      });
      toast.success("Restored as an independent report.");
    } catch (err) {
      captureException(err, "story_restore_duplicate_failed");
      toast.error(err instanceof Error ? err.message : "Could not restore.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveRequest(
    requestId: string,
    resolution: "added" | "dismissed",
  ) {
    setBusy(true);
    try {
      await resolveRequest({
        adminToken: token,
        requestId: requestId as Id<"companyRequests">,
        resolution,
      });
      toast.success(`Request ${resolution}.`);
    } catch (err) {
      captureException(err, "company_request_resolve_failed", { resolution });
      toast.error(err instanceof Error ? err.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-xs font-bold tracking-[0.3em] text-primary uppercase">
          Internal
        </p>
        <h1 className="mt-3 font-heading text-4xl font-bold">Review queue</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">
          Pending and flagged stories, plus open takedown requests. This page is
          not linked from the public navigation. The permanent admin secret is
          exchanged for a 30-minute session token at the edge.
        </p>
      </div>

      {!token ? (
        <form onSubmit={signIn} className="flex max-w-md flex-col gap-3">
          <label htmlFor="admin-secret" className="text-xs font-semibold tracking-widest uppercase">
            Admin secret
          </label>
          <Input
            id="admin-secret"
            type="password"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            placeholder="Enter the Convex ADMIN_SECRET"
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy || !secret} className="w-fit">
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Session active · 30 minutes
            </span>
            <Button variant="ghost" size="xs" onClick={() => setToken("")}>
              Sign out
            </Button>
          </div>

          {queue === undefined ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <>
              <div className="grid gap-8 lg:grid-cols-2">
              <Card className="border-border shadow-none">
                <CardHeader className="border-b border-border">
                  <CardTitle>Stories ({queue.stories.length})</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 pt-5">
                  {queue.stories.length === 0 && (
                    <p className="text-sm text-muted-foreground">Nothing to review.</p>
                  )}
                  {queue.stories.map((story) => (
                    <div key={story._id} className="border border-border p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold tracking-widest uppercase">
                          {story.status} · {story.companyName}
                        </span>
                        <span className="tabular text-xs text-muted-foreground">
                          {new Date(story._creationTime).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-3 font-semibold">{story.title}</p>
                      <p className="mt-2 line-clamp-4 text-sm text-muted-foreground">
                        {story.body}
                      </p>
                      {story.flags.length > 0 && (
                        <p className="mt-3 text-xs text-destructive">
                          {story.flags.join(" ")}
                        </p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button size="xs" onClick={() => decide(story._id, "approved")}>
                          Approve
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => decide(story._id, "flagged")}
                        >
                          Flag
                        </Button>
                        <Button
                          size="xs"
                          variant="destructive"
                          onClick={() => decide(story._id, "rejected")}
                        >
                          Reject
                        </Button>
                        <Button
                          size="xs"
                          variant="destructive"
                          onClick={() => removeStory(story._id)}
                        >
                          Delete permanently
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="h-fit border-border shadow-none">
                <CardHeader className="border-b border-border">
                  <CardTitle>Reports ({queue.reports.length})</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 pt-5">
                  {queue.reports.length === 0 && (
                    <p className="text-sm text-muted-foreground">No open reports.</p>
                  )}
                  {queue.reports.map((report) => (
                    <div key={report._id} className="border border-border p-4">
                      <p className="text-xs font-bold tracking-widest uppercase">
                        {report.reason}
                      </p>
                      {report.detail && (
                        <p className="mt-2 text-sm text-muted-foreground">{report.detail}</p>
                      )}
                      <div className="mt-4 flex gap-2">
                        <Button
                          size="xs"
                          variant="destructive"
                          onClick={async () => {
                            try {
                              await resolve({
                                adminToken: token,
                                reportId: report._id,
                                resolution: "removed",
                              });
                              toast.success("Story removed from public view.");
                            } catch (err) {
                              captureException(err, "report_resolve_failed");
                              toast.error(err instanceof Error ? err.message : "Failed.");
                            }
                          }}
                        >
                          Remove story
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await resolve({
                                adminToken: token,
                                reportId: report._id,
                                resolution: "kept",
                              });
                              toast.success("Report closed.");
                            } catch (err) {
                              captureException(err, "report_resolve_failed");
                              toast.error(err instanceof Error ? err.message : "Failed.");
                            }
                          }}
                        >
                          Keep story
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="h-fit border-border shadow-none">
                <CardHeader className="border-b border-border">
                  <CardTitle>Company responses ({queue.replies.length})</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 pt-5">
                  {queue.replies.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No responses awaiting review.
                    </p>
                  )}
                  {queue.replies.map((reply) => (
                    <div key={reply._id} className="border border-border p-4">
                      <p className="text-xs font-bold tracking-widest uppercase">
                        {reply.claimant}
                      </p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {reply.body}
                      </p>
                      <div className="mt-4 flex gap-2">
                        <Button
                          size="xs"
                          onClick={() => handleReplyVerdict(reply._id, "approved")}
                        >
                          Publish
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => handleReplyVerdict(reply._id, "rejected")}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card className="border-border shadow-none">
              <CardHeader className="border-b border-border">
                <CardTitle>Company identities</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6 pt-5 lg:grid-cols-2">
                <form onSubmit={handleMerge} className="flex flex-col gap-3">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                    Merge duplicate company
                  </p>
                  <select
                    value={sourceId}
                    onChange={(event) => setSourceId(event.target.value)}
                    className="h-10 w-full border border-input bg-transparent px-3 text-sm"
                  >
                    <option value="">Source (duplicate)…</option>
                    {(companies ?? []).map((company) => (
                      <option key={company._id} value={company._id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={targetId}
                    onChange={(event) => setTargetId(event.target.value)}
                    className="h-10 w-full border border-input bg-transparent px-3 text-sm"
                  >
                    <option value="">Target (canonical)…</option>
                    {(companies ?? []).map((company) => (
                      <option key={company._id} value={company._id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy || !sourceId || !targetId}
                    className="w-fit"
                  >
                    Merge companies
                  </Button>
                </form>

                <form onSubmit={handleAddAlias} className="flex flex-col gap-3">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                    Add alias
                  </p>
                  <select
                    value={aliasCompanyId}
                    onChange={(event) => setAliasCompanyId(event.target.value)}
                    className="h-10 w-full border border-input bg-transparent px-3 text-sm"
                  >
                    <option value="">Company…</option>
                    {(companies ?? []).map((company) => (
                      <option key={company._id} value={company._id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={aliasValue}
                    onChange={(event) => setAliasValue(event.target.value)}
                    placeholder="e.g. acme inc"
                    minLength={2}
                    maxLength={120}
                    required
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy || !aliasCompanyId || !aliasValue.trim()}
                    className="w-fit"
                  >
                    Add alias
                  </Button>
                </form>

                <div className="flex flex-col gap-2 border-t border-border pt-4 lg:col-span-2">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                    Current aliases
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {(aliases ?? []).map((alias) => (
                      <div
                        key={alias._id}
                        className="flex items-center justify-between gap-2 border border-border px-3 py-2 text-xs"
                      >
                        <span>{alias.alias}</span>
                        <span className="truncate text-muted-foreground">
                          {alias.companyName}
                        </span>
                      </div>
                    ))}
                    {aliases?.length === 0 && (
                      <p className="text-sm text-muted-foreground">No aliases yet.</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border shadow-none">
              <CardHeader className="border-b border-border">
                <CardTitle>Takedown &amp; audit trail</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6 pt-5 lg:grid-cols-2">
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                    Recent reports
                  </p>
                  {(takedowns ?? []).map((report) => (
                    <div key={report._id} className="border border-border p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold tracking-wider uppercase">
                          {report.reason}
                        </span>
                        <span className="text-muted-foreground">{report.status}</span>
                      </div>
                      <p className="mt-1">{report.storyTitle}</p>
                      {report.detail && (
                        <p className="mt-1 text-muted-foreground">{report.detail}</p>
                      )}
                      <p className="mt-1 text-muted-foreground">
                        {new Date(report.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                  {takedowns?.length === 0 && (
                    <p className="text-sm text-muted-foreground">No reports yet.</p>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                    Admin actions
                  </p>
                  {(audit ?? []).map((entry) => (
                    <div
                      key={entry._id}
                      className="flex flex-col gap-1 border border-border p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold tracking-wider uppercase">
                          {entry.action.replaceAll("_", " ")}
                        </span>
                        <span className="text-muted-foreground">
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-muted-foreground">{entry.reason}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {entry.targetId}
                      </p>
                    </div>
                  ))}
                  {audit?.length === 0 && (
                    <p className="text-sm text-muted-foreground">No actions recorded.</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-border shadow-none">
              <CardHeader className="border-b border-border">
                <CardTitle>Duplicate reports</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 pt-5">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Mark repeat reports of the same incident as duplicates. They stay
                  visible, but only independent reports shape the score.
                </p>
                {(reviewStories ?? []).map((story) => {
                  const options = (reviewStories ?? []).filter(
                    (candidate) =>
                      candidate.companyId === story.companyId &&
                      candidate._id !== story._id,
                  );
                  return (
                    <div key={story._id} className="border border-border p-3">
                      <p className="text-sm font-semibold">{story.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {story.companyName}
                      </p>
                      {story.duplicateOf ? (
                        <div className="mt-3 flex items-center gap-2">
                          <span className="text-xs font-bold tracking-widest text-primary uppercase">
                            Duplicate report
                          </span>
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleRestore(story._id)}
                          >
                            Restore as independent
                          </Button>
                        </div>
                      ) : options.length > 0 ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <select
                            value={duplicateTargets[story._id] ?? ""}
                            onChange={(event) =>
                              setDuplicateTargets((current) => ({
                                ...current,
                                [story._id]: event.target.value,
                              }))
                            }
                            className="h-9 max-w-xs border border-input bg-transparent px-2 text-xs"
                          >
                            <option value="">Duplicate of…</option>
                            {options.map((option) => (
                              <option key={option._id} value={option._id}>
                                {option.title}
                              </option>
                            ))}
                          </select>
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busy || !duplicateTargets[story._id]}
                            onClick={() =>
                              handleMarkDuplicate(
                                story._id,
                                duplicateTargets[story._id],
                              )
                            }
                          >
                            Mark duplicate
                          </Button>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          No other stories for this company.
                        </p>
                      )}
                    </div>
                  );
                })}
                {(reviewStories ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground">No approved stories.</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border shadow-none">
              <CardHeader className="border-b border-border">
                <CardTitle>
                  Company requests ({companyRequests?.length ?? 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 pt-5">
                {(companyRequests ?? []).map((request) => (
                  <div key={request._id} className="border border-border p-3">
                    <p className="text-sm font-semibold">{request.name}</p>
                    {request.reason && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {request.reason}
                      </p>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="xs"
                        disabled={busy}
                        onClick={() => handleResolveRequest(request._id, "added")}
                      >
                        Added
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          handleResolveRequest(request._id, "dismissed")
                        }
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                ))}
                {companyRequests?.length === 0 && (
                  <p className="text-sm text-muted-foreground">No open requests.</p>
                )}
              </CardContent>
            </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
