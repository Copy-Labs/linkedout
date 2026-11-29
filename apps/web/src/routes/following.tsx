import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Link } from "react-router";
import { toast } from "sonner";
import type { Id } from "../../convex/_generated/dataModel";
import { Scorecard } from "@/components/scorecard";
import { unwatch, useWatchlist } from "@/lib/watchlist";

export function FollowingPage() {
  const watching = useWatchlist();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-xs font-bold tracking-[0.3em] text-primary uppercase">
          Your watchlist
        </p>
        <h1 className="mt-3 font-heading text-4xl font-bold sm:text-5xl">
          Following
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Companies you're watching are stored only in this browser. We don't
          know who you are or what you follow.
        </p>
      </div>

      {watching.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardContent className="flex flex-col items-start gap-4 py-14">
            <p className="text-sm text-muted-foreground">
              You're not following any companies yet.
            </p>
            <Button nativeButton={false} render={<Link to="/companies" />}>
              Browse companies
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {watching.map((company) => (
            <Card key={company.id} className="border-border shadow-none">
              <CardHeader className="flex-row items-center justify-between gap-4 border-b border-border">
                <CardTitle className="text-base normal-case tracking-normal">
                  <Link
                    to={`/companies/${company.slug}`}
                    className="hover:underline"
                  >
                    {company.name}
                  </Link>
                </CardTitle>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    unwatch(company.id);
                    toast.success(`Stopped following ${company.name}.`);
                  }}
                >
                  Unfollow
                </Button>
              </CardHeader>
              <CardContent className="pt-5">
                <Scorecard companyId={company.id as Id<"companies">} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
