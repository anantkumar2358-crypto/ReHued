# Firestore Rules Playground Test Checklist

> [!NOTE]
> These rules have **not** been executed against a local Firebase Firestore Emulator (the Firebase CLI is not installed in this environment). Run each case below in the **Firebase Console -> Firestore Database -> Rules -> Rules Playground** after deploying or pasting `firestore.rules`.

---

## 1. `rooms/{code}` (`/databases/(default)/documents/rooms/K7M4NP`)

### Valid cases (Expect ALLOW)
- [ ] **Create valid room**: Signed in (`auth.uid = "userA"`), operation `create`, path `/rooms/K7M4NP`, data:
  ```json
  {
    "code": "K7M4NP",
    "seed": "room-K7M4NP-m4x9p2",
    "difficulty": "easy",
    "hostUid": "userA",
    "status": "lobby",
    "createdAt": "<request.time>",
    "createdAtMs": 1764892800000
  }
  ```
- [ ] **Create valid hard room**: Same as above with `"difficulty": "hard"` and `"status": "playing"`.
- [ ] **Read room**: Signed in (`auth.uid = "userB"`), operation `get`, path `/rooms/K7M4NP`.

### Invalid cases (Expect DENY)
- [ ] **Unauthenticated create/read**: `auth = null`.
- [ ] **Invalid room code format**: Path `/rooms/abc123` (lowercase), `/rooms/SHORT` (5 chars), or `/rooms/TOOLONG` (7 chars), or containing ambiguous chars `0`, `O`, `1`, `I`.
- [ ] **Mismatched `hostUid`**: `auth.uid = "userB"` creating a doc with `"hostUid": "userA"`.
- [ ] **Mismatched `code` field**: Path `/rooms/K7M4NP` with `"code": "K7M4NQ"`.
- [ ] **Invalid `difficulty`**: `"difficulty": "medium"`.
- [ ] **Seed >= 64 chars or < 4 chars**: `"seed"` with 64 chars (must be `< 64`) or `"abc"`.
- [ ] **Extra unexpected field**: Adding `"extraField": true`.
- [ ] **Update room**: Signed in as `hostUid` (`"userA"`), operation `update` on `/rooms/K7M4NP`.
- [ ] **Delete room**: Signed in as `hostUid` (`"userA"`), operation `delete` on `/rooms/K7M4NP`.

---

## 2. `rooms/{code}/players/{uid}` (`/databases/(default)/documents/rooms/K7M4NP/players/userA`)

> Precondition for valid `create`/`update` tests below: create `/rooms/K7M4NP` first in the Rules Playground mock state (or use Firestore simulated doc state).

### Valid cases (Expect ALLOW)
- [ ] **Create player when room exists**: Room `/rooms/K7M4NP` exists; `auth.uid = "userA"`, operation `create`, path `/rooms/K7M4NP/players/userA`, data:
  ```json
  {
    "name": "Alice",
    "roundScores": [],
    "totalScore": 0,
    "finished": false,
    "scoringVersion": 1,
    "updatedAt": "<request.time>"
  }
  ```
- [ ] **Update in-progress player**: Existing doc has `"finished": false`; `auth.uid = "userA"`, operation `update`, data with `"roundScores": [8.4, 9.1]`, `"totalScore": 17.5`, `"finished": false`, `"scoringVersion": 1`.
- [ ] **Finish game update**: Existing doc has `"finished": false`; `auth.uid = "userA"`, operation `update` setting `"roundScores": [8.4, 9.1, 7.8, 9.0, 8.2]`, `"totalScore": 42.5`, `"finished": true`, `"scoringVersion": 1`.
- [ ] **Read players**: Signed in (`auth.uid = "userB"`), operation `get` or `list` on `/rooms/K7M4NP/players`.

### Invalid cases (Expect DENY)
- [ ] **Create when parent room does NOT exist**: Room `/rooms/ZZZZZZ` does not exist -> `create` `/rooms/ZZZZZZ/players/userA` must fail.
- [ ] **UID mismatch**: `auth.uid = "userB"` attempting `create` or `update` on `/rooms/K7M4NP/players/userA`.
- [ ] **Invalid `name` length / type**: `"name": "A"` (1 char), `"name": "12345678901234567"` (17 chars), or non-string.
- [ ] **`roundScores` > 5 items**: `"roundScores": [8, 8, 8, 8, 8, 8]`.
- [ ] **`roundScores` out of 0–10 range**: `"roundScores": [10.1]` or `"roundScores": [-0.1]` or string entry.
- [ ] **`totalScore` out of 0–50 range**: `"totalScore": 50.1` or `"totalScore": -1`.
- [ ] **`finished: true` with < 5 rounds**: `"roundScores": [9.0, 8.5]`, `"finished": true`.
- [ ] **`scoringVersion` < 1 or non-int**: `"scoringVersion": 0` or `"scoringVersion": 1.5`.
- [ ] **Update after already `finished == true`**: Existing doc has `"finished": true` -> `auth.uid = "userA"` attempting any `update` (score change, name change, or setting `"finished": false`) must fail.
- [ ] **Delete player doc**: `auth.uid = "userA"`, operation `delete` on `/rooms/K7M4NP/players/userA`.

---

## 3. `daily/{date}/entries/{uid}` (`/databases/(default)/documents/daily/<TODAY_UTC>/entries/userA`)

### Valid cases (Expect ALLOW)
- [ ] **Create today's entry**: `auth.uid = "userA"`, `date` matches today's UTC date (`YYYY-MM-DD`), valid 5-element `roundScores`, `totalScore` 0–50, `name` 2–16 chars, `scoringVersion: 1`, `createdAt == request.time`.

### Invalid cases (Expect DENY)
- [ ] **Wrong UTC date** (past or future date).
- [ ] **Duplicate / update / delete** on existing entry (`allow update, delete: if false`).
- [ ] **UID mismatch** (`auth.uid != uid`).
