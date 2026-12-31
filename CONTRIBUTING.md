# Contributing to goals-client

Thanks for helping. This guide covers how work is planned, branched, committed, reviewed and released. The same process applies to [goals-server](https://github.com/fernandofedora/goals-server).

## Found a bug or have an idea?

- **Users**: use **Report Issue** in the app (or [open an issue](https://github.com/fernandofedora/goals-client/issues/new)). Don't include passwords, emails, account numbers or real amounts: issues are public.
- **Security problems**: don't open a public issue. Contact the maintainer through GitHub first.

## Planning: the Trello board

Work is tracked on the **Goals-Project** board: <https://trello.com/b/xCcgPrw6/goals-project>. The board is visible to workspace members, so ask the maintainer for access.

| List | Meaning |
|---|---|
| **To-do** | Approved and ready to pick up |
| **on hold** | Agreed, but waiting (a decision, a dependency, or simply later) |
| **in-progress** | Someone is working on it: move the card here when you start |
| **Review** | Pull request open, waiting for review |
| **QA** | Merged to `dev`, being tested |
| **Done** | Released to production |

A good card has:

- **Feature**: the goal, the scope, dependencies, and acceptance criteria.
- **Bug**: what happens, steps to reproduce, what should happen, and evidence (screenshot, log line, request and response).

Each card has a number (`#126`). Use it in commits and pull requests so the work can be traced back.

## Branches

There is **one working branch per release**, shared by every card in it, named `goalsNN` (`goals10`, `goals11`, …). There are no per-card branches.

```
master ◄── dev ◄── goalsNN      (goals-server)
main   ◄── dev ◄── goalsNN      (goals-client)
```

- Create the next `goalsNN` from the up-to-date default branch (`main` here, `master` in goals-server) once the previous one is merged. Run `git fetch` first: a local `main` can be stale.
- Commit every card of the release on that branch.
- When a change touches both repos (a new endpoint and the screen that uses it), use the same `goalsNN` name in both.

## Commits

- One card, one or more focused commits. Don't mix unrelated changes.
- Write the subject in English, in the imperative, and put the card number at the end:

  ```
  Share debts with the person who owes them (#119)
  Resume a scheduled payment without recording what fell due during the pause (#77)
  ```

- Changes without a card use a conventional prefix: `fix(deps): update vite (npm audit)`, `docs: …`, `chore: …`.
- Never commit `.env`, credentials, tokens, database dumps or real user data. This repository is public.

## Pull requests and release

1. Push `goalsNN` and open a PR **`goalsNN` → `dev`**. List the cards it contains (`#126`, `#77`), what changed, and how to test it.
2. Move the cards to **Review**. After approval, merge (merge commit) and move them to **QA**.
3. Test on `dev`. Then open a PR **`dev` → `main`** (`master` in goals-server) and merge it to release.
4. Move the cards to **Done**.

When a release needs a new endpoint, **release the server before the client**: a client that calls an endpoint the server doesn't have yet breaks for everyone.

## Review checklist

Before asking for review, and when reviewing:

- [ ] `npm run lint` and `npm run build` pass (there is no test runner). Look at the change in the browser at phone and desktop widths, in light and dark themes.
- [ ] Every visible string uses `t('…')` and exists in **both** `src/locales/en.json` and `src/locales/es.json`.
- [ ] API calls go through `src/api.js`, with paths that leave out `/api`. A failure shows a useful message instead of failing silently.
- [ ] UI preferences use `getPref` / `setPref` (`src/utils/userStorage.js`), never raw `localStorage`.
- [ ] Existing primitives from `src/components/ui/` are reused, and colors come from the theme variables, not fixed values.
- [ ] Controls work with the keyboard, have an accessible name, and are big enough to tap on a phone.
- [ ] A new route is added to `App.jsx` with the right guard, and to the README's route table.
- [ ] A new Dashboard card is in `layout.js`, `registry.jsx`, both locale files and the server's `dashboardLayout.js`.
- [ ] No secrets, hosting details or real data in code, commits or screenshots.
- [ ] The README is updated when routes, configuration or architecture change.

## Definition of done

A card is done when:

- [ ] The acceptance criteria are met and the checklist above passes.
- [ ] It is merged to `main` (and `master` in goals-server, if it touched the API) and deployed.
- [ ] **If the change shows in the app, its user guide in [goal-document](https://github.com/fernandofedora/goal-document) is updated in both languages, English and Spanish.** Button and menu names are copied from the app's `en.json` and `es.json`.
- [ ] The Trello card is in **Done**, with the PR linked.

## Local setup

See the [README](README.md#quick-start). Run goals-server locally against a local database, with its mail pointed at a closed port (`EMAIL_HOST=127.0.0.1 EMAIL_PORT=9`) unless you are testing email. Use made-up data in screenshots.
