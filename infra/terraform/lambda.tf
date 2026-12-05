# API: the Express app bundled into one file (npm run build:lambda -w apps/backend).

data "archive_file" "api" {
  type        = "zip"
  source_dir  = "${path.module}/../../apps/backend/dist-lambda"
  output_path = "${path.module}/.build/api.zip"
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api" {
  name               = "${var.project_name}-api"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

resource "aws_iam_role_policy_attachment" "api_logs" {
  role       = aws_iam_role.api.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

data "aws_caller_identity" "current" {}

locals {
  database_url_parameter_arn = "arn:aws:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter/${trimprefix(var.database_url_parameter, "/")}"
}

# Read the database URL at cold start. The default aws/ssm KMS key allows decryption through SSM.
data "aws_iam_policy_document" "api_ssm" {
  statement {
    actions   = ["ssm:GetParameter"]
    resources = [local.database_url_parameter_arn]
  }
}

resource "aws_iam_role_policy" "api_ssm" {
  name   = "read-database-url"
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api_ssm.json
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${var.project_name}-api"
  retention_in_days = 14
}

# Shared secret CloudFront adds to every /api request; the app rejects requests without it.
resource "random_password" "origin_secret" {
  length  = 40
  special = false
}

resource "aws_lambda_function" "api" {
  function_name    = "${var.project_name}-api"
  role             = aws_iam_role.api.arn
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.api.output_path
  source_code_hash = data.archive_file.api.output_base64sha256
  memory_size      = var.lambda_memory_mb
  timeout          = 15

  environment {
    variables = {
      NODE_ENV               = "production"
      NODE_OPTIONS           = "--enable-source-maps"
      DATABASE_URL_SSM_PARAM = var.database_url_parameter
      PG_POOL_MAX            = "2"
      ORIGIN_SECRET          = random_password.origin_secret.result
      CLIENT_IP_HEADER       = "cloudfront-viewer-address"
      MEDIA_BUCKET           = aws_s3_bucket.media.bucket
    }
  }

  depends_on = [
    aws_cloudwatch_log_group.api,
    aws_iam_role_policy_attachment.api_logs,
    aws_iam_role_policy.api_ssm,
  ]
}

resource "aws_lambda_function_url" "api" {
  function_name      = aws_lambda_function.api.function_name
  authorization_type = "NONE"
}

# A public (auth NONE) function URL needs both permissions. InvokeFunction is limited to calls
# that arrive through the function URL, so the function cannot be invoked any other way.
resource "aws_lambda_permission" "url_invoke_url" {
  statement_id           = "FunctionURLAllowPublicAccess"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.api.function_name
  principal              = "*"
  function_url_auth_type = "NONE"
}

resource "aws_lambda_permission" "url_invoke_function" {
  statement_id             = "FunctionURLAllowInvokeAction"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.api.function_name
  principal                = "*"
  invoked_via_function_url = true
}
