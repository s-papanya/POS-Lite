variable "aws_region" {
  description = "AWS region for the Lambda function and S3 bucket (CloudFront is global)."
  type        = string
  default     = "ap-southeast-1"
}

variable "project_name" {
  description = "Prefix for resource names. Lowercase letters, digits and hyphens."
  type        = string
  default     = "pos-lite"

  validation {
    condition     = can(regex("^[a-z0-9-]{3,30}$", var.project_name))
    error_message = "Use 3-30 lowercase letters, digits or hyphens."
  }
}

variable "database_url_parameter" {
  description = <<-EOT
    Name of the SSM Parameter Store SecureString holding the PostgreSQL connection string
    (e.g. Neon's pooled URL). Created by hand so the secret never enters Terraform state.
  EOT
  type        = string
  default     = "/pos-lite/database-url"
}

variable "lambda_memory_mb" {
  description = "Lambda memory. More memory also means more CPU and faster cold starts."
  type        = number
  default     = 512
}

variable "scheduled_tasks_enabled" {
  description = <<-EOT
    Call the API every hour for timed work (the daily LINE summary) through EventBridge Scheduler.
    Needs the scheduler permissions of infra/bootstrap, so re-apply it before turning this on.
  EOT
  type        = bool
  default     = false
}
