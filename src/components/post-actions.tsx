import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Heart, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { getCurrentUser, toggleLike, toggleRepost, type Tweet } from "@/lib/api";

/** Small line above a post that says who reposted it. */
export function RepostLabel({ tweet }: { tweet: Tweet }) {
  const me = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });
  if (!tweet.reposted_by) return null;
  const who = me.data?.id === tweet.reposted_by.id ? "You" : tweet.reposted_by.name;
  return (
    <p className="mb-1 flex items-center gap-1 text-xs font-medium text-muted-foreground">
      <Repeat2 className="size-3.5" />
      {who} reposted
    </p>
  );
}

/** Like and repost buttons with counts. */
export function PostActions({ tweet }: { tweet: Tweet }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const me = useQuery({ queryKey: ["me"], queryFn: getCurrentUser });

  // Update every cached list right away so the click feels instant.
  const patch = (fn: (t: Tweet) => Tweet) =>
    qc.setQueriesData<Tweet[]>({ queryKey: ["tweets"] }, (old) =>
      old?.map((t) => (t.id === tweet.id ? fn(t) : t)),
    );

  const like = useMutation({
    mutationFn: () => toggleLike(tweet.id),
    onMutate: () =>
      patch((t) => ({
        ...t,
        liked_by_me: !t.liked_by_me,
        like_count: t.like_count + (t.liked_by_me ? -1 : 1),
      })),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["tweets"] }),
  });

  const repost = useMutation({
    mutationFn: () => toggleRepost(tweet.id),
    onMutate: () =>
      patch((t) => ({
        ...t,
        reposted_by_me: !t.reposted_by_me,
        repost_count: t.repost_count + (t.reposted_by_me ? -1 : 1),
      })),
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["tweets"] }),
  });

  function needLogin() {
    toast("Log in to like or repost.");
    navigate({ to: "/auth" });
  }

  return (
    <div className="-ml-2 mt-2 flex items-center gap-1">
      <button
        type="button"
        aria-pressed={tweet.liked_by_me}
        aria-label={tweet.liked_by_me ? "Unlike" : "Like"}
        onClick={() => (me.data ? like.mutate() : needLogin())}
        className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-sm transition-colors hover:bg-muted ${
          tweet.liked_by_me ? "text-rose-500" : "text-muted-foreground hover:text-rose-500"
        }`}
      >
        <Heart className={`size-4 ${tweet.liked_by_me ? "fill-current" : ""}`} />
        <span className="min-w-3 tabular-nums">{tweet.like_count > 0 ? tweet.like_count : ""}</span>
      </button>

      <button
        type="button"
        aria-pressed={tweet.reposted_by_me}
        aria-label={tweet.reposted_by_me ? "Undo repost" : "Repost"}
        onClick={() => (me.data ? repost.mutate() : needLogin())}
        className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-sm transition-colors hover:bg-muted ${
          tweet.reposted_by_me ? "text-green-600" : "text-muted-foreground hover:text-green-600"
        }`}
      >
        <Repeat2 className="size-4" />
        <span className="min-w-3 tabular-nums">{tweet.repost_count > 0 ? tweet.repost_count : ""}</span>
      </button>
    </div>
  );
}