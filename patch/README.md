# Patches awaiting a push with the `workflow` scope

A change under `.github/workflows/` can only be pushed by a credential
that holds GitHub's `workflow` scope. When a writing session does not
have that scope, the change travels here instead as a patch against
`main`, for a maintainer to apply and push.

Remove the patch in the same change that applies it, so this folder
holds only what is still pending.

## Pending patches

### `macos-only-nightly.patch`

Takes macOS out of push and pull-request runs, in both workflows that
used it. `Test`, `.github/workflows/test.yml`, and `Go tests`,
`.github/workflows/go-test.yml`, still run on ubuntu and windows for a
push or a pull request. Their macOS legs now run on new nightly
schedules, at 00:13 and 00:37 UTC, or on a dispatch that sets the new
`macos` input, which both workflows gain with this patch:

```sh
gh workflow run test.yml --ref main -f macos=true
gh workflow run go-test.yml --ref main -f macos=true
```

GitHub-hosted macOS runners are scarce: on 30 November the macOS legs of
both workflows waited five minutes for one after every other leg had
passed. `docs.yml` and `publish.yml` run on ubuntu only and are
unchanged.

Apply it with:

```sh
git switch main && git pull --ff-only
git am patch/macos-only-nightly.patch
git rm -rq patch
git commit --amend --no-edit
git push origin main
```

The `git rm` and the amend delete this folder, which holds nothing else,
and fold the deletion into the applied commit.
