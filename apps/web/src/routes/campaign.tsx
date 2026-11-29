import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { useQuery } from "convex/react";
import { Link } from "react-router";
import { api } from "../../convex/_generated/api";

const PROMPTS = [
  {
    tag: "unpaid_salaries",
    question: "Did your salary or allowances arrive late?",
    detail: "How many months, and what happened when you asked?",
  },
  {
    tag: "toxic_management",
    question: "Was there a manager you dreaded dealing with?",
    detail: "What did they actually do? Keep it specific and factual.",
  },
  {
    tag: "burnout_culture",
    question: "Did the hours quietly become the job?",
    detail: "When did 'urgent' stop being exceptional?",
  },
  {
    tag: "no_development",
    question: "Were promises about growth or promotion never honoured?",
    detail: "What were you told, and what actually happened?",
  },
  {
    tag: "layoff_mishandling",
    question: "Were you let go in a way that felt unfair or opaque?",
    detail: "What would you have wanted to know beforehand?",
  },
];

export function CampaignPage() {
  const stats = useQuery(api.stats.campaignStats);

  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col gap-6 border-b border-border pb-12">
        <p className="text-xs font-bold tracking-[0.3em] text-primary uppercase">
          The first 50 voices
        </p>
        <h1 className="max-w-3xl font-heading text-5xl leading-[1.02] font-bold sm:text-6xl">
          Say the thing you couldn&apos;t say in an exit interview.
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
          LinkedOut collects anonymous workplace stories so job seekers can see
          patterns before they accept an offer. No account, no email, no IP
          address stored. Stories are moderated before publication, and
          companies have a right to reply.
        </p>

        <div className="flex flex-wrap items-end gap-10 border border-border px-6 py-5">
          <div>
            <p className="tabular font-heading text-4xl font-bold">
              {stats?.stories ?? "—"}
            </p>
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              stories shared
            </p>
          </div>
          <div>
            <p className="tabular font-heading text-4xl font-bold">
              {stats?.companies ?? "—"}
            </p>
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              companies covered
            </p>
          </div>
          <div>
            <p className="tabular font-heading text-4xl font-bold">
              {stats?.goal ?? 50}
            </p>
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              voices we&apos;re aiming for
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-6">
        <div>
          <p className="text-xs font-bold tracking-[0.3em] text-primary uppercase">
            Pick one question
          </p>
          <h2 className="mt-2 font-heading text-3xl font-bold">
            Start with something specific
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Each question preselects a category, so your answer becomes useful
            data instead of another unread rant.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {PROMPTS.map((prompt) => (
            <Card key={prompt.tag} className="border-border shadow-none">
              <CardHeader className="border-b border-border py-4">
                <CardTitle className="text-base normal-case tracking-normal">
                  {prompt.question}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 pt-4">
                <p className="text-sm text-muted-foreground">{prompt.detail}</p>
                <Button
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link
                      to={`/submit?tag=${prompt.tag}&prompt=${encodeURIComponent(prompt.question)}`}
                    />
                  }
                >
                  Answer anonymously
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 border-t border-border pt-8">
        <p className="text-xs font-bold tracking-[0.3em] text-primary uppercase">
          Not sure what to say?
        </p>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          A short, concrete account is more useful than a long angry one. Avoid
          names, phone numbers and confidential documents. If you just want to
          signal that someone else&apos;s story matches your experience, use
          &quot;Me too&quot; on the story itself.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          nativeButton={false}
          render={<Link to="/companies" />}
        >
          Browse companies instead
        </Button>
      </section>
    </div>
  );
}
