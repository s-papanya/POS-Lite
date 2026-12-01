# One-time setup, applied by hand with local state (see README, "Deploy (Serverless)"):
#   - an S3 bucket for the main stack's Terraform state
#   - GitHub Actions OIDC trust, so the deploy workflow needs no stored AWS keys
#   - the IAM role the workflow assumes, limited to this project's resources
#   - an S3 bucket for weekly database backups

terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

variable "aws_region" {
  type    = string
  default = "ap-southeast-1"
}

variable "project_name" {
  description = "Must match project_name of infra/terraform."
  type        = string
  default     = "pos-lite"
}

variable "github_repository" {
  description = "owner/name of the GitHub repository allowed to deploy."
  type        = string
}

variable "github_branch" {
  description = "Only workflow runs on this branch may assume the deploy role."
  type        = string
  default     = "main"
}

# GitHub may put immutable numeric IDs in the OIDC subject:
#   repo:<owner>@<owner_id>/<repo>@<repo_id>:ref:refs/heads/<branch>
# Find them with: gh api repos/<owner>/<repo> --jq '{owner_id: .owner.id, repo_id: .id}'
variable "github_owner_id" {
  description = "Numeric ID of the repository owner (optional; needed when GitHub sends ID-based subjects)."
  type        = number
  default     = null
}

variable "github_repository_id" {
  description = "Numeric ID of the repository (optional; needed when GitHub sends ID-based subjects)."
  type        = number
  default     = null
}

variable "create_github_oidc_provider" {
  description = "Set to false if the account already has the token.actions.githubusercontent.com provider."
  type        = bool
  default     = true
}

variable "database_url_parameter" {
  description = "PROD database URL parameter; must match database_url_parameter of infra/terraform."
  type        = string
  default     = "/pos-lite/database-url"
}

variable "github_environments" {
  description = <<-EOT
    GitHub Environments the deploy workflow runs in (dev, prod). A job that uses an environment
    gets an OIDC subject like repo:<owner>/<repo>:environment:<name> instead of the branch.
  EOT
  type        = list(string)
  default     = ["dev", "prod"]
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project = var.project_name
    }
  }
}

data "aws_caller_identity" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  prefix     = var.project_name
}

# ---------- Terraform state bucket ----------

resource "aws_s3_bucket" "state" {
  bucket_prefix = "${local.prefix}-tfstate-"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket                  = aws_s3_bucket.state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# ---------- Database backups (written weekly by .github/workflows/backup.yml) ----------

resource "aws_s3_bucket" "backups" {
  bucket_prefix = "${local.prefix}-backups-"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "backups" {
  bucket = aws_s3_bucket.backups.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "backups" {
  bucket                  = aws_s3_bucket.backups.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Keep one year of weekly dumps (each is only a few KB to a few MB).
resource "aws_s3_bucket_lifecycle_configuration" "backups" {
  bucket = aws_s3_bucket.backups.id
  rule {
    id     = "expire-old-weekly-backups"
    status = "Enabled"
    filter {
      prefix = "weekly/"
    }
    expiration {
      days = 365
    }
  }
}

# ---------- GitHub Actions OIDC ----------

resource "aws_iam_openid_connect_provider" "github" {
  count          = var.create_github_oidc_provider ? 1 : 0
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_openid_connect_provider" "github" {
  count = var.create_github_oidc_provider ? 0 : 1
  url   = "https://token.actions.githubusercontent.com"
}

locals {
  github_owner = split("/", var.github_repository)[0]
  github_repo  = split("/", var.github_repository)[1]

  # The repository as it appears in OIDC subjects: by name, and (when IDs are given) by ID too.
  github_repo_refs = concat(
    [var.github_repository],
    var.github_owner_id != null && var.github_repository_id != null ? [
      "${local.github_owner}@${var.github_owner_id}/${local.github_repo}@${var.github_repository_id}"
    ] : [],
  )

  # Who may assume the deploy role: jobs on the main branch (e.g. the backup workflow) and jobs
  # running in one of the deploy environments (dev, prod).
  github_subjects = flatten([
    for repo in local.github_repo_refs : concat(
      ["repo:${repo}:ref:refs/heads/${var.github_branch}"],
      [for env in var.github_environments : "repo:${repo}:environment:${env}"],
    )
  ])

  github_oidc_arn = var.create_github_oidc_provider ? aws_iam_openid_connect_provider.github[0].arn : data.aws_iam_openid_connect_provider.github[0].arn
}

data "aws_iam_policy_document" "deploy_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [local.github_oidc_arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = local.github_subjects
    }
  }
}

resource "aws_iam_role" "deploy" {
  name                 = "${local.prefix}-github-deploy"
  assume_role_policy   = data.aws_iam_policy_document.deploy_trust.json
  max_session_duration = 3600
}

# What `terraform apply` of infra/terraform needs, limited to resources named after the project
# where the AWS service supports it (CloudFront does not, so it is account-wide).
data "aws_iam_policy_document" "deploy" {
  statement {
    sid       = "TerraformState"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.state.arn]
  }
  statement {
    sid       = "TerraformStateObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.state.arn}/${local.prefix}/*"]
  }
  statement {
    sid       = "Lambda"
    actions   = ["lambda:*"]
    resources = ["arn:aws:lambda:${var.aws_region}:${local.account_id}:function:${local.prefix}-*"]
  }
  statement {
    sid = "LambdaRole"
    actions = [
      "iam:GetRole", "iam:CreateRole", "iam:DeleteRole", "iam:UpdateRole", "iam:UpdateAssumeRolePolicy",
      "iam:TagRole", "iam:UntagRole", "iam:PassRole",
      "iam:AttachRolePolicy", "iam:DetachRolePolicy", "iam:ListAttachedRolePolicies",
      "iam:PutRolePolicy", "iam:GetRolePolicy", "iam:DeleteRolePolicy", "iam:ListRolePolicies",
      "iam:ListInstanceProfilesForRole",
    ]
    # PROD's role is <prefix>-api; other environments use <prefix>-<env>-api (e.g. pos-lite-dev-api).
    resources = [
      "arn:aws:iam::${local.account_id}:role/${local.prefix}-api",
      "arn:aws:iam::${local.account_id}:role/${local.prefix}-*-api",
    ]
  }
  statement {
    sid       = "Logs"
    actions   = ["logs:*"]
    resources = ["arn:aws:logs:${var.aws_region}:${local.account_id}:log-group:/aws/lambda/${local.prefix}-*"]
  }
  statement {
    sid       = "LogsDescribe"
    actions   = ["logs:DescribeLogGroups", "logs:ListTagsForResource"]
    resources = ["*"]
  }
  statement {
    sid     = "WebBucket"
    actions = ["s3:*"]
    resources = [
      "arn:aws:s3:::${local.prefix}-web-*", "arn:aws:s3:::${local.prefix}-web-*/*",
      "arn:aws:s3:::${local.prefix}-*-web-*", "arn:aws:s3:::${local.prefix}-*-web-*/*",
    ]
  }
  # Write-only: CI can add backups but cannot read or delete existing ones.
  statement {
    sid       = "WriteBackups"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.backups.arn}/weekly/*"]
  }
  statement {
    sid       = "CloudFront"
    actions   = ["cloudfront:*"]
    resources = ["*"]
  }
  statement {
    sid     = "ReadDatabaseUrlForMigrations"
    actions = ["ssm:GetParameter"]
    # PROD's parameter plus one per non-production environment, e.g. /pos-lite/dev/database-url.
    resources = [
      "arn:aws:ssm:${var.aws_region}:${local.account_id}:parameter/${trimprefix(var.database_url_parameter, "/")}",
      "arn:aws:ssm:${var.aws_region}:${local.account_id}:parameter/${local.prefix}/*/database-url",
    ]
  }
}

resource "aws_iam_role_policy" "deploy" {
  name   = "deploy-${local.prefix}"
  role   = aws_iam_role.deploy.id
  policy = data.aws_iam_policy_document.deploy.json
}

# ---------- Outputs: copy these into GitHub repository variables ----------

output "state_bucket" {
  description = "GitHub variable TF_STATE_BUCKET"
  value       = aws_s3_bucket.state.bucket
}

output "backup_bucket" {
  description = "GitHub variable BACKUP_BUCKET"
  value       = aws_s3_bucket.backups.bucket
}

output "deploy_role_arn" {
  description = "GitHub variable AWS_DEPLOY_ROLE_ARN"
  value       = aws_iam_role.deploy.arn
}

output "allowed_github_subjects" {
  description = "OIDC subjects the deploy role trusts (compare with CloudTrail if a deploy is refused)."
  value       = local.github_subjects
}

output "aws_region" {
  description = "GitHub variable AWS_REGION"
  value       = var.aws_region
}
