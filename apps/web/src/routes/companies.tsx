import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { CompanyCard } from "@/components/company-card";
import { CompanyRequestForm } from "@/components/company-request-form";

export function CompaniesPage() {
  const companies = useQuery(api.companies.list);
  const [filter, setFilter] = useState("");

  const visible = (companies ?? []).filter((company) =>
    company.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <div className="flex flex-col gap-10">
      <div>
        <p className="text-xs font-bold tracking-[0.3em] text-primary uppercase">
          Directory
        </p>
        <h1 className="mt-3 font-heading text-4xl font-bold sm:text-5xl">
          Companies
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Every company here exists because someone shared an experience. The
          more stories, the clearer the signal.
        </p>
      </div>

      <Input
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        placeholder="Filter by company name…"
        aria-label="Filter companies"
        className="max-w-sm"
      />

      {!companies ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Skeleton key={index} className="h-40" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardHeader className="border-b border-border">
            <CardTitle>The directory is just getting started</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 pt-5">
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              We only list companies where someone has shared a story. Tell us
              which ones matter to you and we'll focus our outreach there. Your
              request is anonymous — no email needed.
            </p>
            <CompanyRequestForm />
          </CardContent>
        </Card>
      ) : visible.length === 0 ? (
        <Card className="border-dashed border-border shadow-none">
          <CardHeader className="border-b border-border">
            <CardTitle>No companies match “{filter}”</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 pt-5">
            <p className="text-sm text-muted-foreground">
              Request it below and we'll look into adding coverage.
            </p>
            <CompanyRequestForm initialName={filter} />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((company) => (
              <CompanyCard key={company._id} company={company} />
            ))}
          </div>

          <Card className="border-border shadow-none">
            <CardHeader className="border-b border-border">
              <CardTitle>Missing a company?</CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <p className="mb-4 text-sm text-muted-foreground">
                Requests are anonymous and help us decide where to focus.
              </p>
              <CompanyRequestForm initialName={filter} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
