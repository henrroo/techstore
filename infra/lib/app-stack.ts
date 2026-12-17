import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Platform } from 'aws-cdk-lib/aws-ecr-assets';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as logs from 'aws-cdk-lib/aws-logs';
import type * as rds from 'aws-cdk-lib/aws-rds';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as iam from 'aws-cdk-lib/aws-iam';
import type * as kms from 'aws-cdk-lib/aws-kms';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import type { Construct } from 'constructs';
import { allowDistributionRead } from './constructs/private-bucket-origin.js';
import { PAYMENT_SECRET_KEYS } from './data-stack.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_DIR = path.resolve(here, '../../backend');
export const WEB_DIST_DIR = path.resolve(here, '../../frontend/dist');

/** AWS-managed prefix list of CloudFront's origin-facing addresses. */
const CLOUDFRONT_ORIGIN_FACING = 'com.amazonaws.global.cloudfront.origin-facing';

export interface AppStackProps extends StackProps {
  readonly vpc: ec2.IVpc;
  readonly database: rds.DatabaseInstance;
  readonly databaseSecret: secretsmanager.ISecret;
  readonly paymentSecret: secretsmanager.ISecret;
  /** KMS key that encrypts both secrets. */
  readonly secretsKey: kms.IKey;
  /** Public base URL of the product images CDN (StaticAssetsStack). */
  readonly assetsBaseUrl: string;
  /** Checkout fees in COP cents. */
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  /** Overridable for tests. */
  readonly backendDir?: string;
  readonly webDistDir?: string;
}

/**
 * The checkout app behind one CloudFront distribution (one origin for the browser, so no CORS):
 * - `/*`      the React SPA from a private S3 bucket (Origin Access Control).
 * - `/api/*`, `/docs*`  the NestJS API on ECS Fargate, reached through an internal Application
 *   Load Balancer that CloudFront connects to as a VPC origin (nothing public listens on it).
 */
export class AppStack extends Stack {
  readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);
    const webDistDir = props.webDistDir ?? WEB_DIST_DIR;
    if (!fs.existsSync(path.join(webDistDir, 'index.html'))) {
      throw new Error(
        `Web app not built: ${webDistDir}/index.html is missing. Run "npm run build:web" in infra/.`,
      );
    }

    // --- API: internal load balancer reachable only from CloudFront --------------------------
    const albSecurityGroup = new ec2.SecurityGroup(this, 'AlbSecurityGroup', {
      vpc: props.vpc,
      description: 'TechStore API load balancer - HTTP from CloudFront only',
      allowAllOutbound: false,
    });
    const cloudFrontPrefixList = ec2.PrefixList.fromLookup(this, 'CloudFrontOriginFacing', {
      prefixListName: CLOUDFRONT_ORIGIN_FACING,
    });
    albSecurityGroup.addIngressRule(
      ec2.Peer.prefixList(cloudFrontPrefixList.prefixListId),
      ec2.Port.tcp(80),
      'CloudFront VPC origin',
    );

    const alb = new elbv2.ApplicationLoadBalancer(this, 'ApiLoadBalancer', {
      vpc: props.vpc,
      internetFacing: false,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroup: albSecurityGroup,
      dropInvalidHeaderFields: true,
    });

    // --- Web: private bucket + distribution ----------------------------------------------------
    const webBucket = new s3.Bucket(this, 'WebBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });
    const webOac = new cloudfront.S3OriginAccessControl(this, 'WebOac', {
      description: 'TechStore web app - CloudFront reads the private bucket',
      signing: cloudfront.Signing.SIGV4_ALWAYS,
    });

    const assetsHost = props.assetsBaseUrl;
    const webHeaders = new cloudfront.ResponseHeadersPolicy(this, 'WebSecurityHeaders', {
      comment: 'TechStore web app - security headers',
      securityHeadersBehavior: {
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        contentSecurityPolicy: {
          // connect-src allows https: because cards are tokenized directly with the gateway, whose
          // host comes from configuration. Styles are bundled files only: React sets the few dynamic
          // styles through the DOM style API, which CSP does not treat as inline styles.
          contentSecurityPolicy: [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self'",
            `img-src 'self' data: ${assetsHost}`,
            "connect-src 'self' https:",
            "font-src 'self' data:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
          ].join('; '),
          override: true,
        },
      },
      customHeadersBehavior: {
        customHeaders: [
          {
            header: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=()',
            override: true,
          },
        ],
      },
    });

    const apiOrigin = origins.VpcOrigin.withApplicationLoadBalancer(alb, {
      httpPort: 80,
      protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
      vpcOriginName: 'techstore-api',
      readTimeout: Duration.seconds(30),
    });
    const apiBehavior: cloudfront.BehaviorOptions = {
      origin: apiOrigin,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
      responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      compress: true,
    };

    this.distribution = new cloudfront.Distribution(this, 'WebDistribution', {
      comment: 'TechStore checkout - web app and API',
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withBucketDefaults(webBucket, {
          originAccessControlId: webOac.originAccessControlId,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: webHeaders,
        compress: true,
      },
      additionalBehaviors: {
        '/api/*': apiBehavior,
        '/docs*': {
          ...apiBehavior,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        },
      },
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
    });
    allowDistributionRead(webBucket, this.distribution);
    const appUrl = `https://${this.distribution.distributionDomainName}`;

    // Hashed bundles never change: cache for a year. Everything else is revalidated.
    new s3deploy.BucketDeployment(this, 'WebHashedAssets', {
      sources: [s3deploy.Source.asset(path.join(webDistDir, 'assets'))],
      destinationBucket: webBucket,
      destinationKeyPrefix: 'assets/',
      cacheControl: [s3deploy.CacheControl.fromString('public, max-age=31536000, immutable')],
      // Keep previous bundles for browsers still running the old index.html.
      prune: false,
      memoryLimit: 256,
    });
    new s3deploy.BucketDeployment(this, 'WebEntryFiles', {
      sources: [s3deploy.Source.asset(webDistDir, { exclude: ['assets/**', 'images/**'] })],
      destinationBucket: webBucket,
      exclude: ['assets/*', 'images/*'],
      cacheControl: [s3deploy.CacheControl.fromString('no-cache')],
      distribution: this.distribution,
      distributionPaths: ['/*'],
      memoryLimit: 256,
    });

    // --- API service --------------------------------------------------------------------------
    const cluster = new ecs.Cluster(this, 'Cluster', { vpc: props.vpc });

    const taskDefinition = new ecs.FargateTaskDefinition(this, 'ApiTask', {
      cpu: 256,
      memoryLimitMiB: 512,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });
    // Secrets are referenced by ARN so every grant lands on this stack's task role (identity
    // policies) instead of the data stack's key policy, which would create a stack cycle.
    const databaseSecret = secretsmanager.Secret.fromSecretCompleteArn(
      this,
      'DatabaseSecretRef',
      props.databaseSecret.secretArn,
    );
    const paymentSecret = secretsmanager.Secret.fromSecretCompleteArn(
      this,
      'PaymentSecretRef',
      props.paymentSecret.secretArn,
    );
    taskDefinition.obtainExecutionRole().addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['kms:Decrypt'],
        resources: [props.secretsKey.keyArn],
        conditions: { StringEquals: { 'kms:ViaService': `secretsmanager.${this.region}.amazonaws.com` } },
      }),
    );

    const logGroup = new logs.LogGroup(this, 'ApiLogs', {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    taskDefinition.addContainer('api', {
      image: ecs.ContainerImage.fromAsset(props.backendDir ?? BACKEND_DIR, {
        platform: Platform.LINUX_ARM64,
      }),
      portMappings: [{ containerPort: 3000 }],
      logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: 'api' }),
      environment: {
        NODE_ENV: 'production',
        PORT: '3000',
        CORS_ORIGIN: appUrl,
        TRUST_PROXY: '2', // CloudFront + load balancer
        ASSETS_BASE_URL: props.assetsBaseUrl,
        DB_HOST: props.database.dbInstanceEndpointAddress,
        DB_PORT: props.database.dbInstanceEndpointPort,
        DB_NAME: 'techstore',
        DB_SYNCHRONIZE: 'false',
        DB_MIGRATIONS_RUN: 'true',
        BASE_FEE_IN_CENTS: String(props.baseFeeInCents),
        DELIVERY_FEE_IN_CENTS: String(props.deliveryFeeInCents),
      },
      secrets: {
        DB_USER: ecs.Secret.fromSecretsManager(databaseSecret, 'username'),
        DB_PASSWORD: ecs.Secret.fromSecretsManager(databaseSecret, 'password'),
        ...Object.fromEntries(
          PAYMENT_SECRET_KEYS.map((key) => [
            key,
            ecs.Secret.fromSecretsManager(paymentSecret, key),
          ]),
        ),
      },
    });

    const serviceSecurityGroup = new ec2.SecurityGroup(this, 'ApiSecurityGroup', {
      vpc: props.vpc,
      description: 'TechStore API tasks - traffic from the load balancer only',
    });
    const service = new ecs.FargateService(this, 'ApiService', {
      cluster,
      taskDefinition,
      desiredCount: 1,
      // Public subnets with a public IP give the tasks outbound internet (payment gateway, ECR,
      // Secrets Manager) without a NAT gateway; the security group admits only the load balancer.
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      assignPublicIp: true,
      securityGroups: [serviceSecurityGroup],
      minHealthyPercent: 100,
      maxHealthyPercent: 200,
      circuitBreaker: { enable: true, rollback: true },
      healthCheckGracePeriod: Duration.seconds(90),
    });
    // Imported so the ingress rule is created in this stack (no data -> app stack dependency).
    const databaseSecurityGroup = ec2.SecurityGroup.fromSecurityGroupId(
      this,
      'DatabaseSecurityGroupRef',
      props.database.connections.securityGroups[0].securityGroupId,
    );
    databaseSecurityGroup.addIngressRule(
      serviceSecurityGroup,
      ec2.Port.tcp(5432),
      'TechStore API tasks',
    );

    const listener = alb.addListener('Http', { port: 80, open: false });
    listener.addTargets('Api', {
      port: 3000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targets: [service],
      deregistrationDelay: Duration.seconds(15),
      healthCheck: {
        path: '/api/v1/health',
        healthyHttpCodes: '200',
        interval: Duration.seconds(15),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });
    albSecurityGroup.addEgressRule(serviceSecurityGroup, ec2.Port.tcp(3000), 'To API tasks');

    new CfnOutput(this, 'AppUrl', { description: 'Checkout web app', value: appUrl });
    new CfnOutput(this, 'ApiUrl', { value: `${appUrl}/api/v1` });
    new CfnOutput(this, 'SwaggerUrl', { value: `${appUrl}/docs` });
    new CfnOutput(this, 'PaymentWebhookUrl', {
      description: 'Events URL to configure in the payment gateway dashboard',
      value: `${appUrl}/api/v1/webhooks/payments`,
    });
    new CfnOutput(this, 'DistributionId', { value: this.distribution.distributionId });
    new CfnOutput(this, 'ClusterName', { value: cluster.clusterName });
    new CfnOutput(this, 'ServiceName', { value: service.serviceName });
  }
}
