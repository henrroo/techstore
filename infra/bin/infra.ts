#!/usr/bin/env node
import { App, Tags } from 'aws-cdk-lib';
import { AppStack } from '../lib/app-stack.js';
import { DataStack } from '../lib/data-stack.js';
import { StaticAssetsStack } from '../lib/static-assets-stack.js';

/**
 * TechStore Checkout infrastructure, one stack per concern:
 * - TechStoreStaticAssets: product images (S3 + CloudFront).
 * - TechStoreData: VPC, PostgreSQL (RDS) and secrets - stateful, rarely changes.
 * - TechStoreApp: API (ECS Fargate + internal ALB) and web app, behind one CloudFront distribution.
 */
const app = new App();
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

const assets = new StaticAssetsStack(app, 'TechStoreStaticAssets', {
  env,
  description: 'TechStore Checkout - product images on S3 behind CloudFront',
});

const data = new DataStack(app, 'TechStoreData', {
  env,
  description: 'TechStore Checkout - VPC, PostgreSQL database and secrets',
});

new AppStack(app, 'TechStoreApp', {
  env,
  description: 'TechStore Checkout - API on ECS Fargate and web app behind CloudFront',
  vpc: data.vpc,
  database: data.database,
  databaseSecret: data.databaseSecret,
  paymentSecret: data.paymentSecret,
  secretsKey: data.secretsKey,
  assetsBaseUrl: `https://${assets.distribution.distributionDomainName}`,
  baseFeeInCents: Number(app.node.tryGetContext('baseFeeInCents') ?? 300000),
  deliveryFeeInCents: Number(app.node.tryGetContext('deliveryFeeInCents') ?? 1000000),
});

Tags.of(app).add('Project', 'techstore-checkout');
Tags.of(app).add('ManagedBy', 'aws-cdk');
