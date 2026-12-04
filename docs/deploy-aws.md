# Deploy (Serverless on AWS, recommended)

This option costs almost nothing for light use (a few requests a day) because nothing runs while the app is idle:

- **CloudFront** serves the web app from a private **S3** bucket and forwards `/api/*` to a **Lambda** function URL. Pages and API share one HTTPS address (`https://xxxx.cloudfront.net`).
- **Lambda** runs the same Express app (`apps/backend/src/lambda.ts`). It reads the database URL from **SSM Parameter Store** at cold start, so the secret never appears in Terraform state.
- **Neon** provides the PostgreSQL database. Its free plan includes 1 GB, and the database sleeps when unused.
- **Terraform** (`infra/`) describes the AWS resources. **GitHub Actions** deploys on every push to `main` through OIDC, so no AWS keys are stored in GitHub.

Expected cost: about $0–1/month. Lambda, CloudFront and SSM standard parameters stay within their free tiers at this volume, and S3 costs cents. The first request after a quiet period takes about 1–3 s while Lambda and Neon wake up. Login rate limiting is kept in memory per Lambda instance, so it is looser than on a single server.

## One-time setup

1. **Database.** Create a project at [neon.com](https://neon.com) in the AWS Singapore region. Copy the **pooled** connection string (Connect → Connection pooling on). It looks like `postgresql://…@ep-…-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`.
2. **Store the URL in SSM** (AWS CLI, logged in as an admin of your AWS account):
   ```sh
   aws ssm put-parameter --region ap-southeast-1 --name /pos-lite/database-url --type SecureString --value '<neon pooled URL>'
   ```
3. **Bootstrap** the state bucket and the GitHub deploy role, once and from your own machine. This stack keeps its small state locally in `infra/bootstrap`, so don't lose that folder's `terraform.tfstate`.
   ```sh
   cd infra/bootstrap
   terraform init
   terraform apply -var='github_repository=s-papanya/POS-Lite' -var='github_owner_id=123821204' -var='github_repository_id=1450261415'
   ```
   The repository name must match GitHub's spelling exactly. GitHub's OIDC token identifies the repository by name *and* numeric IDs (`repo:s-papanya@123821204/POS-Lite@1450261415:ref:refs/heads/main`), so pass both IDs; `gh api repos/<owner>/<repo> --jq '{owner_id: .owner.id, repo_id: .id}'` prints them. If your AWS account already has a GitHub OIDC provider, add `-var='create_github_oidc_provider=false'`.
4. **GitHub variables.** In the repository, go to Settings → Secrets and variables → Actions → **Variables** and add `AWS_DEPLOY_ROLE_ARN`, `TF_STATE_BUCKET` and `AWS_REGION` with the values printed by step 3. These are not secrets.
5. **Deploy.** Merge to `main`, or run the **Deploy** workflow manually. The workflow builds, checks, runs database migrations, and runs `terraform apply`. The site URL appears in the run summary. The first deploy takes about 5–10 minutes while CloudFront is created.
6. **First admin.** From your machine, run:
   ```sh
   DATABASE_URL='<neon pooled URL>' npm run user:create -- --admin <username> <display name>
   ```
   Then log in and add Mom in Settings → ผู้ใช้.

To deploy manually instead of through GitHub Actions, run `npm ci && npm run build && npm run build:lambda -w apps/backend`, then `DATABASE_URL=… npm run db:migrate`, then in `infra/terraform`: `terraform init -backend-config="bucket=<TF_STATE_BUCKET>" -backend-config="region=ap-southeast-1"` and `terraform apply`.

## Backups

`.github/workflows/backup.yml` runs every Monday at 03:17 Thailand time (and on demand from the Actions tab). It dumps the production database with `pg_dump`, checks that the dump can be read, and uploads it to `s3://<BACKUP_BUCKET>/weekly/pos-lite-YYYY-MM-DD.dump`. Dumps are kept for one year. The CI role can only add backups; it cannot read or delete them. GitHub emails you if a run fails.

**Setup (once).** Re-apply `infra/bootstrap` with the same command as before. It adds the backup bucket and a `backup_bucket` output. Add that value as the repository variable `BACKUP_BUCKET`, then run the **Backup** workflow once from the Actions tab to check it.

**Restore.** This replaces the current data in the target database. First try it on a new Neon branch (Neon Console → Branches → Create branch), use that branch's connection string, and only restore into the main branch once it looks right. In CloudShell, with Docker available there:
```sh
aws s3 ls s3://<BACKUP_BUCKET>/weekly/
aws s3 cp s3://<BACKUP_BUCKET>/weekly/pos-lite-YYYY-MM-DD.dump .
docker run --rm -v "$PWD:/in" postgres:18 pg_restore --clean --if-exists --no-owner --no-acl -d '<connection string>' /in/pos-lite-YYYY-MM-DD.dump
```

## LINE daily summary timer

The daily LINE summary ([features/line-notifications.md](features/line-notifications.md)) needs something to
wake the app every hour, because nothing runs on AWS between requests. EventBridge Scheduler does this: it
invokes the Lambda directly every hour (`infra/terraform/schedule.tf`, free at this volume). It is off until
you turn it on, once:

1. Re-apply `infra/bootstrap` with the same command as in the one-time setup. This lets the deploy role
   create the schedule and its `pos-lite-scheduler` role.
2. Add the repository variable `SCHEDULED_TASKS_ENABLED` with the value `true` (Settings → Secrets and
   variables → Actions → Variables).
3. Run the **Deploy** workflow (or merge to `main`).

Within the hour, Settings → แจ้งเตือน LINE stops showing "ยังไม่พบตัวตั้งเวลาของระบบ". Notifications about
items waiting for review do not need the timer. Also make sure the deploy that adds LINE has run: it lets
CloudFront forward the `X-Line-Signature` header, without which LINE's webhook calls are refused.

