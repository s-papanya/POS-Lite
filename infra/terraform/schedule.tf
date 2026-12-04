# Hourly timer for work that is not a web request: the daily LINE summary (the app sends it once a
# day at the hour chosen in Settings). Off until var.scheduled_tasks_enabled is true, because the
# deploy role needs the scheduler permissions from infra/bootstrap first (docs/deploy-aws.md).
#
# The scheduler invokes the function directly with its own role, so the function URL stays the only
# public way in. The Lambda recognises the payload below (apps/backend/src/lambda.ts).

data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  count              = var.scheduled_tasks_enabled ? 1 : 0
  name               = "${var.project_name}-scheduler"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

data "aws_iam_policy_document" "scheduler_invoke" {
  statement {
    actions   = ["lambda:InvokeFunction"]
    resources = [aws_lambda_function.api.arn]
  }
}

resource "aws_iam_role_policy" "scheduler_invoke" {
  count  = var.scheduled_tasks_enabled ? 1 : 0
  name   = "invoke-api"
  role   = aws_iam_role.scheduler[0].id
  policy = data.aws_iam_policy_document.scheduler_invoke.json
}

resource "aws_scheduler_schedule" "hourly" {
  count = var.scheduled_tasks_enabled ? 1 : 0
  name  = "${var.project_name}-hourly"

  schedule_expression          = "cron(0 * * * ? *)"
  schedule_expression_timezone = "Asia/Bangkok"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.api.arn
    role_arn = aws_iam_role.scheduler[0].arn
    input    = jsonencode({ task = "scheduled-tasks" })

    # Running twice is harmless (the summary is sent once a day), so a couple of retries are fine.
    retry_policy {
      maximum_event_age_in_seconds = 1800
      maximum_retry_attempts       = 2
    }
  }
}
