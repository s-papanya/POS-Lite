# Photos and videos uploaded in the app (recipes, ingredients). The browser uploads straight to this
# bucket with a short-lived presigned POST made by the API; CloudFront serves the files at /media/*.
#
# The name starts with "<project>-web-" on purpose: the deploy role may already manage buckets named
# that way (infra/bootstrap, statement WebBucket), so adding this needs no new bootstrap permissions.

resource "aws_s3_bucket" "media" {
  bucket_prefix = "${var.project_name}-web-media-"

  # Holds what people uploaded; never delete it together with the stack.
  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket                  = aws_s3_bucket.media.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "media" {
  bucket = aws_s3_bucket.media.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# A file the app deletes stays recoverable for 30 days as an old version.
resource "aws_s3_bucket_versioning" "media" {
  bucket = aws_s3_bucket.media.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "media" {
  bucket = aws_s3_bucket.media.id
  rule {
    id     = "expire-deleted-files"
    status = "Enabled"
    filter {}
    noncurrent_version_expiration {
      noncurrent_days = 30
    }
    expiration {
      expired_object_delete_marker = true
    }
  }
  depends_on = [aws_s3_bucket_versioning.media]
}

# Uploads come from the app's own address (and the Vite dev server, for testing against AWS).
resource "aws_s3_bucket_cors_configuration" "media" {
  bucket = aws_s3_bucket.media.id
  cors_rule {
    allowed_methods = ["POST"]
    allowed_origins = ["https://${aws_cloudfront_distribution.site.domain_name}", "http://localhost:5173"]
    allowed_headers = ["*"]
    max_age_seconds = 3600
  }
}

# Only this CloudFront distribution may read the files.
data "aws_iam_policy_document" "media_bucket" {
  statement {
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.media.arn}/media/*"]
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "media" {
  bucket     = aws_s3_bucket.media.id
  policy     = data.aws_iam_policy_document.media_bucket.json
  depends_on = [aws_s3_bucket_public_access_block.media]
}

# The API signs uploads with its own role, so the role needs to write (and delete unused) files.
data "aws_iam_policy_document" "api_media" {
  statement {
    actions   = ["s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.media.arn}/media/*"]
  }
}

resource "aws_iam_role_policy" "api_media" {
  name   = "media"
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api_media.json
}
