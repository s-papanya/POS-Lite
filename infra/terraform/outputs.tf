output "site_url" {
  description = "Open this address in the browser."
  value       = "https://${aws_cloudfront_distribution.site.domain_name}"
}

output "cloudfront_distribution_id" {
  description = "Use to invalidate the CDN cache if ever needed."
  value       = aws_cloudfront_distribution.site.id
}
