# Supabase database changes

The existing `setup_all.sql` is a one-time setup script and is not run by the deployment workflow. The workflow applies only new migration files, so it won't replay that setup against the existing project.

## Add a database change

Create a migration, add the SQL, and commit it under `migrations/`:

```sh
supabase migration new describe_your_change --workdir workbench/supabase
```

Push the commit to `main` to apply the migration automatically. You can also run the workflow manually from the Actions tab. Keep migrations additive and create a new migration for each subsequent change; don't edit migrations that have already been applied.

## Configure GitHub secrets

In the repository's **Settings → Secrets and variables → Actions**, add these repository secrets:

- `SUPABASE_ACCESS_TOKEN`: a Supabase personal access token
- `SUPABASE_DB_PASSWORD`: the database password for the target Supabase project
- `SUPABASE_PROJECT_ID`: the project's project reference (the ref shown in its Supabase dashboard URL)
