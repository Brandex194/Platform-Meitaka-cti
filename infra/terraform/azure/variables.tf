variable "location" {
  description = "Azure region"
  type        = string
  default     = "westeurope"
}

variable "resource_group_name" {
  description = "Resource group for all Meitaka CTI resources"
  type        = string
  default     = "meitaka-cti-rg"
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

variable "aks_node_count" {
  type    = number
  default = 2
}

variable "aks_vm_size" {
  type    = string
  default = "Standard_D2s_v3"
}

variable "postgres_sku" {
  type    = string
  default = "GP_Standard_D2s_v3"
}

variable "postgres_admin_password" {
  description = "PostgreSQL admin password — supply via env var TF_VAR_postgres_admin_password"
  type        = string
  sensitive   = true
}
