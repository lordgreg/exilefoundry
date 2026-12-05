# Synthetic asset validation operations

The `Validate synthetic asset workflow` GitHub Actions workflow runs weekly and
can also be started manually with **Actions → Validate synthetic asset
workflow → Run workflow**. It uses only checked-in synthetic fixtures and the
existing asset permission/report validation code. It does not fetch or acquire
game assets, publish or promote assets, or establish rights for any source.

## What a successful run means

- Asset permission and validation tests pass, including unresolved permissions
  remaining fail-closed.
- The synthetic report prints inventory coverage for its explicit buckets.
- The report test confirms that a deliberately critical fixture exits nonzero.

This validates workflow plumbing and synthetic behavior only. It is not
evidence that any production asset is available, licensed, or approved for a
particular operation. CI failures must not be bypassed by loosening permission
decisions or replacing the synthetic fixtures with external sources.

Production-source update PR generation remains blocked until source material
and each intended operation have permission-cleared evidence. This workflow
does not generate such PRs.

## Failure response and rollback

1. Inspect the failed job and report before changing code or policy.
2. For a test or workflow regression, disable the schedule by reverting the
   workflow change or remove its `schedule` trigger; manual execution can remain
   available while diagnosing.
3. If the workflow itself must be withdrawn, revert its workflow and this
   document in a normal reviewed commit. No asset data or external state needs
   restoration because the workflow is read-only and synthetic.
4. Re-run the workflow after a reviewed fix. Do not waive a critical finding or
   treat an unresolved permission as allowed to obtain a green run.

Rollback is safe at any time, including during a run: it cancels validation
only. There are no deployment, publication, permission, credential, or
persistent-data side effects. Notify the repository maintainers if a rollback
is used to suppress a recurring failure.
