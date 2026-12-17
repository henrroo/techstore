import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { AppStack } from '../lib/app-stack.js';
import { DataStack, PAYMENT_SECRET_KEYS, PAYMENT_SECRET_NAME } from '../lib/data-stack.js';

const env = { account: '111111111111', region: 'us-east-1' };

// Tiny stand-ins for the built web app and the API build context.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'techstore-infra-'));
const webDistDir = path.join(tmp, 'web');
fs.mkdirSync(path.join(webDistDir, 'assets'), { recursive: true });
fs.writeFileSync(path.join(webDistDir, 'index.html'), '<!doctype html>');
fs.writeFileSync(path.join(webDistDir, 'assets', 'index-abc.js'), '');
const backendDir = path.join(tmp, 'api');
fs.mkdirSync(backendDir);
fs.writeFileSync(path.join(backendDir, 'Dockerfile'), 'FROM scratch');

// The CloudFront prefix list lookup resolves to a dummy id in tests (no AWS calls).
const app = new App();
const data = new DataStack(app, 'Data', { env });
const appStack = new AppStack(app, 'App', {
  env,
  vpc: data.vpc,
  database: data.database,
  databaseSecret: data.databaseSecret,
  paymentSecret: data.paymentSecret,
  secretsKey: data.secretsKey,
  assetsBaseUrl: 'https://assets.example',
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  webDistDir,
  backendDir,
});
const dataTemplate = Template.fromStack(data);
const appTemplate = Template.fromStack(appStack);

describe('DataStack', () => {
  it('creates a VPC without NAT gateways', () => {
    dataTemplate.resourceCountIs('AWS::EC2::NatGateway', 0);
  });

  it('runs a private, encrypted PostgreSQL instance', () => {
    dataTemplate.hasResourceProperties('AWS::RDS::DBInstance', {
      Engine: 'postgres',
      DBInstanceClass: 'db.t4g.micro',
      PubliclyAccessible: false,
      StorageEncrypted: true,
      MultiAZ: false,
    });
  });

  it('keeps secrets under a rotating customer managed key', () => {
    dataTemplate.hasResourceProperties('AWS::KMS::Key', { EnableKeyRotation: true });
    dataTemplate.hasResourceProperties('AWS::SecretsManager::Secret', {
      Name: PAYMENT_SECRET_NAME,
      KmsKeyId: Match.anyValue(),
    });
  });
});

describe('AppStack', () => {
  it('keeps the load balancer internal and reachable only from CloudFront', () => {
    appTemplate.hasResourceProperties('AWS::ElasticLoadBalancingV2::LoadBalancer', {
      Scheme: 'internal',
    });
    appTemplate.hasResourceProperties('AWS::EC2::SecurityGroupIngress', {
      SourcePrefixListId: Match.stringLikeRegexp('^pl-'),
      FromPort: 80,
      ToPort: 80,
    });
    appTemplate.resourceCountIs('AWS::CloudFront::VpcOrigin', 1);
  });

  it('routes the API and docs to the load balancer without caching', () => {
    appTemplate.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: 'index.html',
        CacheBehaviors: Match.arrayWith([
          Match.objectLike({
            PathPattern: '/api/*',
            ViewerProtocolPolicy: 'https-only',
            CachePolicyId: '4135ea2d-6df8-44a3-9df3-4b5a84be39ad',
          }),
          Match.objectLike({ PathPattern: '/docs*' }),
        ]),
      }),
    });
  });

  it('runs the API on ARM Fargate with secrets from Secrets Manager', () => {
    appTemplate.hasResourceProperties('AWS::ECS::TaskDefinition', {
      RuntimePlatform: { CpuArchitecture: 'ARM64', OperatingSystemFamily: 'LINUX' },
      ContainerDefinitions: [
        Match.objectLike({
          Environment: Match.arrayWith([
            { Name: 'NODE_ENV', Value: 'production' },
            { Name: 'TRUST_PROXY', Value: '2' },
            { Name: 'ASSETS_BASE_URL', Value: 'https://assets.example' },
            { Name: 'DB_SYNCHRONIZE', Value: 'false' },
            { Name: 'DB_MIGRATIONS_RUN', Value: 'true' },
          ]),
          Secrets: Match.arrayWith(
            ['DB_USER', 'DB_PASSWORD', ...PAYMENT_SECRET_KEYS].map((name) =>
              Match.objectLike({ Name: name }),
            ),
          ),
        }),
      ],
    });
    appTemplate.hasResourceProperties('AWS::ECS::Service', {
      DeploymentConfiguration: Match.objectLike({
        DeploymentCircuitBreaker: { Enable: true, Rollback: true },
      }),
    });
  });

  it('lets only the API tasks reach the database', () => {
    appTemplate.hasResourceProperties('AWS::EC2::SecurityGroupIngress', {
      FromPort: 5432,
      ToPort: 5432,
      SourceSecurityGroupId: Match.anyValue(),
    });
  });

  it('serves the web app with a content security policy', () => {
    appTemplate.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentSecurityPolicy: Match.objectLike({
            ContentSecurityPolicy: Match.stringLikeRegexp("script-src 'self'"),
          }),
        }),
      }),
    });
  });

  it('allows no inline scripts or styles in the content security policy', () => {
    const policies = appTemplate.findResources('AWS::CloudFront::ResponseHeadersPolicy');
    const csp = Object.values(policies).map(
      (p) =>
        p.Properties.ResponseHeadersPolicyConfig.SecurityHeadersConfig.ContentSecurityPolicy
          .ContentSecurityPolicy as string,
    );
    expect(csp.length).toBeGreaterThan(0);
    for (const value of csp) {
      expect(value).toContain("style-src 'self';");
      expect(value).not.toContain('unsafe-inline');
      expect(value).not.toContain('unsafe-eval');
    }
  });

  it('fails fast when the web app has not been built', () => {
    expect(
      () =>
        new AppStack(new App(), 'NoWeb', {
          env,
          vpc: data.vpc,
          database: data.database,
          databaseSecret: data.databaseSecret,
          paymentSecret: data.paymentSecret,
          secretsKey: data.secretsKey,
          assetsBaseUrl: 'https://assets.example',
          baseFeeInCents: 1,
          deliveryFeeInCents: 1,
          webDistDir: path.join(tmp, 'missing'),
          backendDir,
        }),
    ).toThrow(/Web app not built/);
  });
});
