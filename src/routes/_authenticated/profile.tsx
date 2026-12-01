import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Mail, CalendarDays, MessageSquare, Pencil, Trash2, Camera } from "lucide-react";
import { deleteTweet, listUserTweets, updateProfile, updateTweet, type Tweet, type User } from "@/lib/api";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PostActions } from "@/components/post-actions";
// import { UserAvatar } from "@/components/ui/user-avatar";

const MAX = 280;
const BIO_MAX = 160;

export const Route = createFileRoute("/_authenticated/profile")({
  component: Profile,
});

/** Crops the picked image to a square and shrinks it to 256x256 so it stays small. */
function fileToAvatar(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not process the image."));
        return;
      }
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file isn't a valid image."));
    };
    img.src = url;
  });
}

function Counter({ n, max }: { n: number; max: number }) {
  const left = max - n;
  return (
    <span className={`text-sm tabular-nums ${left < 0 ? "text-destructive" : left < 20 ? "text-primary" : "text-muted-foreground"}`}>
      {left}
    </span>
  );
}

function Profile() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const displayName = user.name || user.email.split("@")[0] || "user";

  const posts = useQuery({
    queryKey: ["tweets", "user", user.id],
    queryFn: () => listUserTweets(user.id),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["tweets"] });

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

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-3">
          <Link to="/feed" aria-label="Back to feed" className="rounded-full p-2 hover:bg-muted">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold">{displayName}</p>
            <p className="text-sm text-muted-foreground">{posts.data?.length ?? 0} posts</p>
          </div>
        </div>
      </header>

      <main className="mx-auto min-h-[calc(100vh-65px)] max-w-2xl border-x">
        <section className="border-b p-6">
          <div className="flex items-start justify-between gap-4">
            <UserAvatar name={displayName} src={user.avatar_url} className="size-20 text-3xl" />
            <Button variant="outline" className="rounded-full" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" />Edit profile
            </Button>
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold">{displayName}</h1>
          <p className="text-muted-foreground">@{displayName}</p>

          {user.bio ? (
            <p className="mt-3 whitespace-pre-wrap break-words">{user.bio}</p>
          ) : (
            <p className="mt-3 text-sm italic text-muted-foreground">No bio yet. Tap "Edit profile" to add one.</p>
          )}

          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li className="flex min-w-0 items-center gap-2"><Mail className="size-4 shrink-0" /><span className="truncate">{user.email}</span></li>
            <li className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0" />Joined {new Date(user.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</li>
            <li className="flex items-center gap-2"><MessageSquare className="size-4 shrink-0" />{posts.data?.length ?? 0} posts</li>
          </ul>
        </section>

        <h2 className="border-b px-4 py-3 font-semibold">Your posts</h2>
        {posts.isLoading && <p className="p-6 text-center text-muted-foreground">Loading…</p>}
        {posts.data?.length === 0 && (
          <p className="p-10 text-center text-muted-foreground">
            You haven't posted yet. <Link to="/feed" className="text-primary underline">Write your first post</Link>
          </p>
        )}
        <ul>
          {posts.data?.map((t) => (
            <ProfilePost
              key={t.id}
              tweet={t}
              onSave={(content) => update.mutateAsync({ id: t.id, content })}
              onDelete={() => remove.mutate(t.id)}
            />
          ))}
        </ul>
      </main>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>Change your name, bio and photo.</DialogDescription>
          </DialogHeader>
          <EditProfileForm user={user} onDone={() => setEditOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditProfileForm({ user, onDone }: { user: User; onDone: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio ?? "");
  const [avatar, setAvatar] = useState<string | null>(user.avatar_url ?? null);

  const save = useMutation({
    mutationFn: () => updateProfile({ name, bio, avatar_url: avatar }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["tweets"] });
      qc.invalidateQueries({ queryKey: ["me"] });
      await router.invalidate(); // refreshes the signed-in user shown on the page
      toast.success("Profile updated");
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    try {
      setAvatar(await fileToAvatar(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load that image.");
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || bio.length > BIO_MAX) return;
        save.mutate();
      }}
    >
      <div className="flex items-center gap-4">
        <UserAvatar name={name || "?"} src={avatar} className="size-20 text-3xl" />
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Camera className="size-4" />{avatar ? "Change photo" : "Add photo"}
          </Button>
          {avatar && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setAvatar(null)}>
              Remove
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="profile-name">Name</Label>
        <Input id="profile-name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="profile-bio">Bio</Label>
          <Counter n={bio.length} max={BIO_MAX} />
        </div>
        <Textarea
          id="profile-bio"
          value={bio}
          placeholder="Tell people about yourself"
          className="min-h-24 resize-none"
          onChange={(e) => setBio(e.target.value)}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" className="rounded-full" disabled={!name.trim() || bio.length > BIO_MAX || save.isPending}>
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

function ProfilePost({
  tweet,
  onSave,
  onDelete,
}: {
  tweet: Tweet;
  onSave: (content: string) => Promise<unknown>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(tweet.content);
  const edited = tweet.updated_at !== tweet.created_at;

  return (
    <li className="border-b p-4 transition-colors hover:bg-muted/40">
      <p className="text-sm text-muted-foreground">
        {new Date(tweet.created_at).toLocaleString()}{edited && " · edited"}
      </p>

      {editing ? (
        <div className="mt-2 space-y-2">
          <Textarea aria-label="Edit post" value={text} onChange={(e) => setText(e.target.value)} className="resize-none" />
          <div className="flex items-center justify-end gap-2">
            <Counter n={text.length} max={MAX} />
            <Button size="sm" variant="ghost" onClick={() => { setText(tweet.content); setEditing(false); }}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              disabled={!text.trim() || text.length > MAX}
              onClick={async () => {
                await onSave(text.trim());
                setEditing(false);
              }}
            >
              Save
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1 whitespace-pre-wrap break-words">{tweet.content}</p>
          <PostActions tweet={tweet} />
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
        </>
      )}
    </li>
  );
}