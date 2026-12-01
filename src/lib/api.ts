export type User = {
  id: string;
  email: string;
  name: string;
  bio: string;
  avatar_url: string | null;
  created_at: string;
};

export type PublicUser = Omit<User, "email">;

export type Tweet = {
  id: string;
  user_id: string;
  author_name: string;
  author_avatar: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  like_count: number;
  repost_count: number;
  liked_by_me: boolean;
  reposted_by_me: boolean;
  /** Set when this feed entry is someone reposting the post. */
  reposted_by: { id: string; name: string } | null;
  /** Unique per feed entry. Use it as the React key (a post and its repost share the same id). */
  feed_id: string;
};

// const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/* ───────────── mock storage helpers (delete when using a real backend) ───────────── */

const USERS_KEY = "chirp:users";
const SESSION_KEY = "chirp:session";
const TWEETS_KEY = "chirp:tweets";
const LIKES_KEY = "chirp:likes";
const REPOSTS_KEY = "chirp:reposts";

type StoredUser = User & { password: string };
type StoredTweet = Pick<Tweet, "id" | "user_id" | "author_name" | "content" | "created_at" | "updated_at">;
type Like = { user_id: string; tweet_id: string };
type Repost = { id: string; user_id: string; tweet_id: string; created_at: string };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const uid = () => crypto.randomUUID();

function publicUser(u: StoredUser): User {
  const { password: _pw, ...rest } = u;
  return { ...rest, bio: rest.bio ?? "", avatar_url: rest.avatar_url ?? null };
}

/* ───────────── auth ───────────── */

export async function getCurrentUser(): Promise<User | null> {
  await delay(0);
  const id = read<string | null>(SESSION_KEY, null);
  if (!id) return null;
  const u = read<StoredUser[]>(USERS_KEY, []).find((x) => x.id === id);
  return u ? publicUser(u) : null;
}

export async function signUp(input: { name: string; email: string; password: string }): Promise<User> {
  await delay();
  const users = read<StoredUser[]>(USERS_KEY, []);
  const email = input.email.trim().toLowerCase();
  if (users.some((u) => u.email === email)) throw new Error("An account with this email already exists.");
  const stored: StoredUser = {
    id: uid(),
    email,
    name: input.name.trim(),
    bio: "",
    avatar_url: null,
    password: input.password,
    created_at: new Date().toISOString(),
  };
  write(USERS_KEY, [...users, stored]);
  write(SESSION_KEY, stored.id);
  return publicUser(stored);
}

export async function signIn(input: { email: string; password: string }): Promise<User> {
  await delay();
  const email = input.email.trim().toLowerCase();
  const u = read<StoredUser[]>(USERS_KEY, []).find((x) => x.email === email && x.password === input.password);
  if (!u) throw new Error("Invalid email or password.");
  write(SESSION_KEY, u.id);
  return publicUser(u);
}

export async function signOut(): Promise<void> {
  await delay(0);
  localStorage.removeItem(SESSION_KEY);
}

/** Change name, bio and photo. avatar_url is an image data URL, or null to remove the photo. */
export async function updateProfile(input: {
  name: string;
  bio: string;
  avatar_url: string | null;
}): Promise<User> {
  // TODO: PATCH `${API_URL}/users/me` with { name, bio, avatar_url }
  await delay();
  const me = await getCurrentUser();
  if (!me) throw new Error("You must be signed in.");
  const users = read<StoredUser[]>(USERS_KEY, []);
  const u = users.find((x) => x.id === me.id);
  if (!u) throw new Error("Account not found.");
  const name = input.name.trim();
  if (!name) throw new Error("Name can't be empty.");
  u.name = name;
  u.bio = input.bio.trim();
  u.avatar_url = input.avatar_url;
  write(USERS_KEY, users);
  return publicUser(u);
}

/** Anyone's public profile (no email). */
export async function getUser(userId: string): Promise<PublicUser> {
  // TODO: GET `${API_URL}/users/${userId}`
  await delay();
  const u = read<StoredUser[]>(USERS_KEY, []).find((x) => x.id === userId);
  if (!u) throw new Error("User not found.");
  const { password: _pw, email: _email, ...rest } = u;
  return { ...rest, bio: rest.bio ?? "", avatar_url: rest.avatar_url ?? null };
}

/* ───────────── tweets ───────────── */

/** Builds the feed: every post, plus one extra entry for each repost, newest activity first. */
function buildFeed(): Tweet[] {
  const me = read<string | null>(SESSION_KEY, null);
  const users = read<StoredUser[]>(USERS_KEY, []);
  const tweets = read<StoredTweet[]>(TWEETS_KEY, []);
  const likes = read<Like[]>(LIKES_KEY, []);
  const reposts = read<Repost[]>(REPOSTS_KEY, []);

  const decorate = (t: StoredTweet, repost?: Repost): Tweet => {
    const author = users.find((u) => u.id === t.user_id);
    const reposter = repost ? users.find((u) => u.id === repost.user_id) : undefined;
    return {
      ...t,
      author_name: author?.name ?? t.author_name,
      author_avatar: author?.avatar_url ?? null,
      like_count: likes.filter((l) => l.tweet_id === t.id).length,
      repost_count: reposts.filter((r) => r.tweet_id === t.id).length,
      liked_by_me: !!me && likes.some((l) => l.tweet_id === t.id && l.user_id === me),
      reposted_by_me: !!me && reposts.some((r) => r.tweet_id === t.id && r.user_id === me),
      reposted_by: repost ? { id: repost.user_id, name: reposter?.name ?? "Someone" } : null,
      feed_id: repost ? `repost-${repost.id}` : t.id,
    };
  };

  const entries = [
    ...tweets.map((t) => ({ at: t.created_at, tweet: decorate(t) })),
    ...reposts.flatMap((r) => {
      const t = tweets.find((x) => x.id === r.tweet_id);
      return t ? [{ at: r.created_at, tweet: decorate(t, r) }] : [];
    }),
  ];
  return entries.sort((a, b) => b.at.localeCompare(a.at)).map((e) => e.tweet);
}

export async function listTweets(): Promise<Tweet[]> {
  // TODO: GET `${API_URL}/tweets`
  await delay();
  return buildFeed();
}

/** Posts written by one user (reposts are not included). */
export async function listUserTweets(userId: string): Promise<Tweet[]> {
  // TODO: GET `${API_URL}/users/${userId}/tweets`
  return (await listTweets()).filter((t) => t.user_id === userId && !t.reposted_by);
}

export async function createTweet(content: string): Promise<Tweet> {
  await delay();
  const user = await getCurrentUser();
  if (!user) throw new Error("You must be signed in.");
  const now = new Date().toISOString();
  const tweet: StoredTweet = {
    id: uid(),
    user_id: user.id,
    author_name: user.name,
    content,
    created_at: now,
    updated_at: now,
  };
  write(TWEETS_KEY, [...read<StoredTweet[]>(TWEETS_KEY, []), tweet]);
  return buildFeed().find((t) => t.id === tweet.id && !t.reposted_by)!;
}

export async function updateTweet(id: string, content: string): Promise<void> {
  await delay();
  const user = await getCurrentUser();
  const all = read<StoredTweet[]>(TWEETS_KEY, []);
  const t = all.find((x) => x.id === id);
  if (!t || t.user_id !== user?.id) throw new Error("You can only edit your own posts.");
  t.content = content;
  t.updated_at = new Date().toISOString();
  write(TWEETS_KEY, all);
}

export async function deleteTweet(id: string): Promise<void> {
  await delay();
  const user = await getCurrentUser();
  const all = read<StoredTweet[]>(TWEETS_KEY, []);
  const t = all.find((x) => x.id === id);
  if (!t || t.user_id !== user?.id) throw new Error("You can only delete your own posts.");
  write(TWEETS_KEY, all.filter((x) => x.id !== id));
  write(LIKES_KEY, read<Like[]>(LIKES_KEY, []).filter((l) => l.tweet_id !== id));
  write(REPOSTS_KEY, read<Repost[]>(REPOSTS_KEY, []).filter((r) => r.tweet_id !== id));
}

/* ───────────── likes and reposts ───────────── */

/** Likes the post, or removes your like if you already liked it. */
export async function toggleLike(tweetId: string): Promise<void> {
  // TODO: POST `${API_URL}/tweets/${tweetId}/like` to like, DELETE the same URL to unlike
  await delay(0);
  const user = await getCurrentUser();
  if (!user) throw new Error("You must be signed in.");
  const likes = read<Like[]>(LIKES_KEY, []);
  const has = likes.some((l) => l.tweet_id === tweetId && l.user_id === user.id);
  write(
    LIKES_KEY,
    has
      ? likes.filter((l) => !(l.tweet_id === tweetId && l.user_id === user.id))
      : [...likes, { user_id: user.id, tweet_id: tweetId }],
  );
}

/** Reposts the post, or undoes your repost if you already reposted it. */
export async function toggleRepost(tweetId: string): Promise<void> {
  // TODO: POST `${API_URL}/tweets/${tweetId}/repost` to repost, DELETE the same URL to undo
  await delay(0);
  const user = await getCurrentUser();
  if (!user) throw new Error("You must be signed in.");
  const reposts = read<Repost[]>(REPOSTS_KEY, []);
  const has = reposts.some((r) => r.tweet_id === tweetId && r.user_id === user.id);
  write(
    REPOSTS_KEY,
    has
      ? reposts.filter((r) => !(r.tweet_id === tweetId && r.user_id === user.id))
      : [...reposts, { id: uid(), user_id: user.id, tweet_id: tweetId, created_at: new Date().toISOString() }],
  );
}