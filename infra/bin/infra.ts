#!/usr/bin/env node
import { App, Tags } from 'aws-cdk-lib';
import { StaticAssetsStack } from '../lib/static-assets-stack.js';

/**
 * TechStore Checkout infrastructure. One stack per concern so the API and SPA stacks can be added
 * later without touching the assets stack.
 */
const app = new App();
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

new StaticAssetsStack(app, 'TechStoreStaticAssets', {
  env,
  description: 'TechStore Checkout - product images on S3 behind CloudFront',
});

Tags.of(app).add('Project', 'techstore-checkout');
Tags.of(app).add('ManagedBy', 'aws-cdk');
