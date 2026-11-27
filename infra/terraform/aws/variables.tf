variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "eu-west-1"
}

variable "environment" {
  description = "prod | staging"
  type        = string
  default     = "prod"
  validation {
    condition     = contains(["prod", "staging"], var.environment)
    error_message = "Must be prod or staging."
  }
}

variable "eks_node_count" {
  type    = number
  default = 2
}

variable "eks_instance_type" {
  type    = string
  default = "t3.medium"
}

variable "db_instance_class" {
  type    = string
  default = "db.t3.medium"
}

variable "db_password" {
  description = "RDS master password — supply via env var TF_VAR_db_password"
  type        = string
  sensitive   = true
}
