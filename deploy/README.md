# deploy/ — GCE staging demo

**Temporary. Delete this directory when the demo instance is torn down.**

`gce_staging_key` is the SSH private key the `deploy-staging` job uses to rsync
`dist/` to the staging VM (`staging-revven-prompter-environment`,
`34.73.37.232`) as the unprivileged `deploy` user.

It is committed deliberately so the staging deploy needs **no GitHub secrets**,
on the understanding that the instance is disposable: once the VM is deleted the
key authenticates nothing and is inert.

Two things to know:

- The key stays in git history after you delete the file. That is harmless once
  the VM is gone, but it is why this pattern is only appropriate for a throwaway
  box — never reuse this key, or this approach, for anything that outlives the
  demo.
- The matching public key lives on the VM at `/etc/ssh/authorized_keys.d/deploy`
  (not `~/.ssh/authorized_keys` — the project has OS Login enabled and Google's
  guest agent overwrites the in-home file).

## Teardown

```sh
gcloud compute instances delete staging-revven-prompter-environment \
  --project=aiforbusiness --zone=us-east1-b
```

Then remove `deploy/`, `.env.staging`, and the `deploy-staging` job from
`.github/workflows/deploy.yml`.
