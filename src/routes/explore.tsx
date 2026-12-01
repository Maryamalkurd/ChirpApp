
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Home } from "lucide-react";
import { getCurrentUser, listTweets } from "@/lib/api";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PostActions, RepostLabel } from "@/components/post-actions";

// Public page: anyone can read it, no sign-in needed.
export const Route = createFileRoute("/explore")({
  component: Explore,
});

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString();
}

function Explore() {
  const [search, setSearch] = useState("");

  const me = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });
  const tweets = useQuery({
    queryKey: ["tweets"],
    queryFn: listTweets,
    refetchInterval: 30_000, // pick up new posts automatically
  });

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tweets.data ?? [];
    return (tweets.data ?? []).filter(
      (t) => t.content.toLowerCase().includes(q) || t.author_name.toLowerCase().includes(q),
    );
  }, [tweets.data, search]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <span className="font-display text-2xl font-bold text-primary">chirp.</span>
          <div className="flex items-center gap-2">
            {me.data ? (
              <Button size="sm" asChild>
                <Link to="/feed"><Home className="size-4" />Home</Link>
              </Button>
            ) : (
              <>
                <Button size="sm" variant="ghost" asChild>
                  <Link to="/auth">Log in</Link>
                </Button>
                <Button size="sm" className="rounded-full" asChild>
                  <Link to="/auth">Sign up</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto min-h-[calc(100vh-57px)] max-w-2xl border-x">
        <div className="border-b p-4">
          <h1 className="font-display text-2xl font-bold">Explore</h1>
          <p className="text-sm text-muted-foreground">Everyone's latest posts, newest first.</p>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search posts"
              placeholder="Search posts or people"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-full pl-9"
            />
          </div>
        </div>

        {tweets.isLoading && <p className="p-6 text-center text-muted-foreground">Loading…</p>}
        {tweets.isError && (
          <p className="p-6 text-center text-destructive">Couldn't load posts. Please try again.</p>
        )}
        {tweets.data && shown.length === 0 && (
          <p className="p-10 text-center text-muted-foreground">
            {search ? "No posts match your search." : "No posts yet."}
          </p>
        )}

        <ul>
          {shown.map((t) => (
            <li key={t.feed_id} className="flex gap-3 border-b p-4 transition-colors hover:bg-muted/40">
              <Link to="/u/$userId" params={{ userId: t.user_id }} className="shrink-0">
                <UserAvatar name={t.author_name || "?"} src={t.author_avatar} />
              </Link>

              <div className="min-w-0 flex-1">
                <RepostLabel tweet={t} />

                <div className="flex items-center gap-2 text-sm">
                  <Link
                    to="/u/$userId"
                    params={{ userId: t.user_id }}
                    className="truncate font-semibold hover:underline"
                  >
                    {t.author_name}
                  </Link>
                  <span className="shrink-0 text-muted-foreground">
                    · {timeAgo(t.created_at)}
                    {t.updated_at !== t.created_at && " · edited"}
                  </span>
                </div>

                <p className="mt-1 whitespace-pre-wrap break-words">{t.content}</p>

                <PostActions tweet={t} />
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
