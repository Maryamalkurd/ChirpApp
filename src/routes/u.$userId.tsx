import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, MessageSquare, Pencil } from "lucide-react";
import { getCurrentUser, getUser, listUserTweets } from "@/lib/api";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { PostActions } from "@/components/post-actions";

export const Route = createFileRoute("/u/$userId")({
  component: PublicProfile,
});

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString();
}

function PublicProfile() {
  const { userId } = Route.useParams();

  const me = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });
  const profile = useQuery({
    queryKey: ["user", userId],
    queryFn: () => getUser(userId),
    retry: false,
  });
  const posts = useQuery({
    queryKey: ["tweets", "user", userId],
    queryFn: () => listUserTweets(userId),
  });

  const isMe = me.data?.id === userId;
  const user = profile.data;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-3">
          <Link to="/explore" aria-label="Back to Explore" className="rounded-full p-2 hover:bg-muted">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold">{user?.name ?? "Profile"}</p>
            <p className="text-sm text-muted-foreground">{posts.data?.length ?? 0} posts</p>
          </div>
        </div>
      </header>

      <main className="mx-auto min-h-[calc(100vh-65px)] max-w-2xl border-x">
        {profile.isLoading && <p className="p-6 text-center text-muted-foreground">Loading…</p>}

        {profile.isError && (
          <div className="p-10 text-center">
            <p className="font-semibold">This account doesn't exist</p>
            <p className="mt-1 text-sm text-muted-foreground">The link may be wrong, or the account was removed.</p>
            
            <Button asChild className="mt-4 rounded-full"><Link to="/explore">Back to Explore</Link></Button>
          </div>
        )}

        {user && (
          <>
            <section className="border-b p-6">
              <div className="flex items-start justify-between gap-4">
                <UserAvatar name={user.name || "?"} src={user.avatar_url} className="size-20 text-3xl" />
                {isMe && (
                  <Button variant="outline" className="rounded-full" asChild>
                    <Link to="/profile"><Pencil className="size-4" />Edit profile</Link>
                  </Button>
                )}
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold">{user.name}</h1>
              <p className="text-muted-foreground">@{user.name}</p>

              {user.bio ? (
                <p className="mt-3 whitespace-pre-wrap break-words">{user.bio}</p>
              ) : (
                <p className="mt-3 text-sm italic text-muted-foreground">No bio yet.</p>
              )}

              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CalendarDays className="size-4 shrink-0" />
                  Joined {new Date(user.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                </li>
                <li className="flex items-center gap-2">
                  <MessageSquare className="size-4 shrink-0" />
                  {posts.data?.length ?? 0} posts
                </li>
              </ul>
            </section>

            <h2 className="border-b px-4 py-3 font-semibold">Posts</h2>
            {posts.isLoading && <p className="p-6 text-center text-muted-foreground">Loading…</p>}
            {posts.data?.length === 0 && (
              <p className="p-10 text-center text-muted-foreground">{user.name} hasn't posted yet.</p>
            )}
            <ul>
              {posts.data?.map((t) => (
                <li key={t.id} className="border-b p-4 transition-colors hover:bg-muted/40">
                  <p className="text-sm text-muted-foreground">
                    {timeAgo(t.created_at)}{t.updated_at !== t.created_at && " · edited"}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{t.content}</p>
                  <PostActions tweet={t} />
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}