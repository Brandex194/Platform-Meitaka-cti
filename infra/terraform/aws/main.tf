terraform {
  required_version = ">= 1.9"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "5.13.0"

  name = "meitaka-vpc-${var.environment}"
  cidr = "10.0.0.0/16"

  azs             = ["${var.aws_region}a", "${var.aws_region}b"]
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24"]

  enable_nat_gateway = true
  single_nat_gateway = true
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "20.29.0"

  cluster_name    = "meitaka-eks-${var.environment}"
  cluster_version = "1.31"
  vpc_id          = module.vpc.vpc_id
  subnet_ids      = module.vpc.private_subnets

  eks_managed_node_groups = {
    default = {
      desired_size   = var.eks_node_count
      min_size       = 1
      max_size       = 4
      instance_types = [var.eks_instance_type]
    }
  }

  cluster_endpoint_public_access = false
}

resource "aws_db_subnet_group" "main" {
  name       = "meitaka-db-${var.environment}"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_db_instance" "main" {
  identifier              = "meitaka-pg-${var.environment}"
  engine                  = "postgres"
  engine_version          = "16.3"
  instance_class          = var.db_instance_class
  allocated_storage       = 20
  db_name                 = "meitaka"
  username                = "pgadmin"
  password                = var.db_password
  db_subnet_group_name    = aws_db_subnet_group.main.name
  skip_final_snapshot     = true
  storage_encrypted       = true
  deletion_protection     = false
  backup_retention_period = 7
}

resource "aws_elasticache_subnet_group" "main" {
  name       = "meitaka-redis-${var.environment}"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_elasticache_cluster" "main" {
  cluster_id           = "meitaka-redis-${var.environment}"
  engine               = "redis"
  node_type            = "cache.t3.micro"
  num_cache_nodes      = 1
  parameter_group_name = "default.redis7"
  subnet_group_name    = aws_elasticache_subnet_group.main.name
}

resource "aws_secretsmanager_secret" "encryption_key" {
  name                    = "meitaka/${var.environment}/encryption-master-key"
  recovery_window_in_days = 7
}
