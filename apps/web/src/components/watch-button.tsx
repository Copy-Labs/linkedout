import { Button } from "@workspace/ui/components/button";
import { toast } from "sonner";
import { toggleWatch, useWatchlist, type WatchedCompany } from "@/lib/watchlist";

export function WatchButton({ company }: { company: WatchedCompany }) {
  const watching = useWatchlist();
  const active = watching.some((item) => item.id === company.id);

  return (
    <Button
      variant={active ? "default" : "outline"}
      size="xs"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleWatch(company);
        toast.success(active ? "Removed from Following." : "Added to Following.");
      }}
    >
      {active ? "Following" : "Watch"}
    </Button>
  );
}
