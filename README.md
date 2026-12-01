<<<<<<< HEAD
# Chirp 

React + TypeScript + TanStack Router + Tailwind.

## Run

```sh
npm install
npm run dev
```

## Connecting your backend

All data access lives in **`src/lib/api.ts`**. Today each function is a mock that
uses `localStorage`, so the UI works on its own. Replace the body of each function
with a real `fetch` call (a `TODO` comment shows the suggested endpoint). Keep the
function names and return types and the rest of the app needs no changes.

| Function | Suggested endpoint |
| --- | --- |
| `getCurrentUser()` | `GET /auth/me` |
| `signUp({ name, email, password })` | `POST /auth/signup` |
| `signIn({ email, password })` | `POST /auth/login` |
| `signOut()` | `POST /auth/logout` |
| `listTweets()` | `GET /tweets` |
| `listUserTweets(userId)` | `GET /users/:id/tweets` |
| `createTweet(content)` | `POST /tweets` |
| `updateTweet(id, content)` | `PATCH /tweets/:id` |
| `deleteTweet(id)` | `DELETE /tweets/:id` |
=======
# ChirpApp
Chirp – A Twitter-like social media app built with React, TypeScript &amp; Tailwind CSS. Post chirps, follow users, like &amp; reply.
>>>>>>> 597c3589c9d8eac45b776a00bc2dff5a9c29cbc6
