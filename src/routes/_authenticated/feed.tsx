
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, LogOut, User, Globe } from "lucide-react";
import { createTweet, deleteTweet, listTweets, signOut as apiSignOut, updateTweet, type Tweet } from "@/lib/api";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PostActions, RepostLabel } from "@/components/post-actions";

const MAX = 280;

export const Route = createFileRoute("/_authenticated/feed")({
  component: Feed,
});

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString();
}

function Feed() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const displayName = user.name || user.email.split("@")[0] || "user";

  const tweets = useQuery({
    queryKey: ["tweets"],
    queryFn: listTweets,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["tweets"] });

  const create = useMutation({
    mutationFn: async (content: string) => {
      await createTweet(content);
    },
    onSuccess: () => { invalidate(); toast.success("Posted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => updateTweet(id, content),
    onSuccess: () => { invalidate(); toast.success("Updated"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteTweet(id),
    onSuccess: () => { invalidate(); toast.success("Deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const [draft, setDraft] = useState("");

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await apiSignOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <span className="font-display text-2xl font-bold text-primary">chirp.</span>
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/profile" className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground hover:text-primary">
              <UserAvatar name={displayName} src={user.avatar_url} className="size-8 text-sm" />
              <span className="truncate">@{displayName}</span>
            </Link>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/explore"><Globe className="size-4" />Explore</Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/profile"><User className="size-4" />Profile</Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={signOut}>
              <LogOut className="size-4" />Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl border-x min-h-[calc(100vh-57px)]">
        <form
          className="border-b p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const c = draft.trim();
            if (!c || c.length > MAX) return;
            create.mutate(c, { onSuccess: () => setDraft("") });
          }}
        >
          <div className="flex gap-3">
            <UserAvatar name={displayName} src={user.avatar_url} />
            <Textarea
              aria-label="What's happening?"
              placeholder="What's happening?"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-h-20 resize-none border-0 text-lg shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="mt-2 flex items-center justify-end gap-3">
            <Counter n={draft.length} />
            <Button type="submit" className="rounded-full px-6" disabled={!draft.trim() || draft.length > MAX || create.isPending}>
              Post
            </Button>
          </div>
        </form>

        {tweets.isLoading && <p className="p-6 text-center text-muted-foreground">Loading…</p>}
        {tweets.data?.length === 0 && <p className="p-10 text-center text-muted-foreground">No posts yet. Write the first one!</p>}

        <ul>
          {tweets.data?.map((t) => (
            <TweetItem
              key={t.feed_id}
              tweet={t}
              mine={t.user_id === user.id}
              onSave={(content) => update.mutateAsync({ id: t.id, content })}
              onDelete={() => remove.mutate(t.id)}
            />
          ))}
        </ul>
      </main>
    </div>
  );
}

function Counter({ n }: { n: number }) {
  const left = MAX - n;
  return (
    <span className={`text-sm tabular-nums ${left < 0 ? "text-destructive" : left < 20 ? "text-primary" : "text-muted-foreground"}`}>
      {left}
    </span>
  );
}

function TweetItem({ tweet, mine, onSave, onDelete }: {
  tweet: Tweet;
  mine: boolean;
  onSave: (c: string) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(tweet.content);
  const edited = tweet.updated_at !== tweet.created_at;

  return (
    <li className="flex gap-3 border-b p-4 transition-colors hover:bg-muted/40">
      <Link to="/u/$userId" params={{ userId: tweet.user_id }} className="shrink-0">
        <UserAvatar name={tweet.author_name || "?"} src={tweet.author_avatar} />
      </Link>

      <div className="min-w-0 flex-1">
        <RepostLabel tweet={tweet} />

        <div className="flex items-center gap-2 text-sm">
          <Link to="/u/$userId" params={{ userId: tweet.user_id }} className="truncate font-semibold hover:underline">
            {tweet.author_name}
          </Link>
          <span className="shrink-0 text-muted-foreground">
            · {timeAgo(tweet.created_at)}{edited && " · edited"}
          </span>
        </div>

        {editing ? (
          <div className="mt-2 space-y-2">
            <Textarea
              aria-label="Edit post"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="resize-none"
            />
            <div className="flex items-center justify-end gap-2">
              <Counter n={text.length} />
              <Button size="sm" variant="ghost" onClick={() => { setText(tweet.content); setEditing(false); }}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="rounded-full"
                disabled={!text.trim() || text.length > MAX}
                onClick={async () => { await onSave(text.trim()); setEditing(false); }}
              >
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-wrap break-words">{tweet.content}</p>
        )}

        {!editing && <PostActions tweet={tweet} />}

        {mine && !editing && (
          <div className="mt-2 flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />Edit
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                  <Trash2 className="size-4" />Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this post?</AlertDialogTitle>
                  <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>
    </li>
  );
}
