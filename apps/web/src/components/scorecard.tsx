import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { MIN_REPORTS_FOR_SCORE } from "../../convex/lib/scoring";

function tone(index: number) {
  if (index >= 70) return "bg-destructive";
  if (index >= 40) return "bg-primary";
  return "bg-muted-foreground";
}

export function Scorecard({ companyId }: { companyId: Id<"companies"> }) {
  const scorecard = useQuery(api.stats.companyScorecard, { companyId });
  const tags = useQuery(api.tags.list);
  const history = useQuery(api.stats.history, { companyId });

  if (!scorecard) {
    return <div className="h-48 animate-pulse border border-border bg-muted/30" />;
  }

  const topTags = Object.entries(scorecard.tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const max = topTags[0]?.[1] ?? 1;
  const credibility = new Map(
    (tags ?? []).map((tag) => [tag.key, tag.credibility]),
  );

  return (
    <Card className="border-border shadow-none">
      <CardHeader className="border-b border-border">
        <CardTitle>Toxicity index</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {scorecard.sufficient ? (
          <>
            <div className="flex items-end gap-3">
              <span className="tabular font-heading text-6xl font-bold leading-none">
                {scorecard.toxicityIndex}
              </span>
              <span className="mb-1 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                / 100
              </span>
            </div>

            <div className="h-2 w-full bg-muted">
              <div
                className={`h-full transition-all duration-500 ${tone(scorecard.toxicityIndex)}`}
                style={{ width: `${scorecard.toxicityIndex}%` }}
              />
            </div>
          </>
        ) : (
          <div className="border border-dashed border-border px-4 py-5 text-sm leading-relaxed text-muted-foreground">
            Not enough data for a score. We need at least {MIN_REPORTS_FOR_SCORE}{" "}
            published reports before showing an index.
            <p className="tabular mt-2 font-semibold text-foreground">
              {scorecard.total} / {MIN_REPORTS_FOR_SCORE} reports
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-semibold tracking-widest text-muted-foreground uppercase">
              Reports
            </p>
            <p className="tabular mt-1 text-xl font-semibold">{scorecard.total}</p>
          </div>
          <div>
            <p className="font-semibold tracking-widest text-muted-foreground uppercase">
              Confidence
            </p>
            <p className="mt-1 text-xl font-semibold capitalize">
              {scorecard.confidence}{" "}
              <span className="tabular text-xs font-normal text-muted-foreground">
                ±{scorecard.margin}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-border pt-5 text-xs">
          <p className="font-semibold tracking-widest text-muted-foreground uppercase">
            Signal quality
          </p>
          <p className="leading-relaxed text-foreground/80">
            {scorecard.consistency === "concentrated" && scorecard.primaryTag
              ? `${scorecard.primaryTagCount} of ${scorecard.total} reports cite ${scorecard.primaryTag.replaceAll("_", " ")}.`
              : scorecard.consistency === "mixed"
                ? "Reports cite different issues — no single pattern dominates yet."
                : "Too few reports to identify a pattern."}
          </p>
          <p className="text-muted-foreground">
            Fact-based: {scorecard.factTotal} · Subjective:{" "}
            {scorecard.subjectiveTotal}
          </p>
          <p className="text-muted-foreground">
            Verifiable issues carry more weight.{" "}
            {scorecard.lastReportAt
              ? `Last report ${new Date(scorecard.lastReportAt).toLocaleDateString()}.`
              : "No reports yet."}
          </p>
        </div>

        {history && history.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border pt-5 text-xs">
            <p className="font-semibold tracking-widest text-muted-foreground uppercase">
              Signal history
            </p>
            <div className="flex h-12 items-end gap-1">
              {[...history].reverse().map((entry) => (
                <div
                  key={entry._id}
                  className="w-2 min-h-1 bg-primary/70"
                  style={{ height: `${Math.max(4, entry.toxicityIndex)}%` }}
                  title={`${entry.total} reports · index ${entry.toxicityIndex} · ${new Date(entry.recordedAt).toLocaleDateString()}`}
                />
              ))}
            </div>
            <p className="text-muted-foreground">
              Latest change: {history[0].toxicityIndex}/100 on{" "}
              {new Date(history[0].recordedAt).toLocaleDateString()} ·{" "}
              {history[0].total} reports
            </p>
          </div>
        )}

        {topTags.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-border pt-5">
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Most reported
            </p>
            {topTags.map(([key, count]) => (
              <div key={key} className="flex items-center gap-3">
                <span className="w-40 truncate text-xs">
                  {key.replaceAll("_", " ")}{" "}
                  <span className="ml-1 text-[10px] text-muted-foreground">
                    {credibility.get(key) === "fact" ? "fact" : "subjective"}
                  </span>
                </span>
                <div className="h-1.5 flex-1 bg-muted">
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </div>
                <span className="tabular w-6 text-right text-xs text-muted-foreground">
                  {count}
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          A signal from anonymous reports, not a verified fact. More reports
          make the index more meaningful.
        </p>
      </CardContent>
    </Card>
  );
}
