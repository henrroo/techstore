import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import type { Construct } from 'constructs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Product illustrations drawn by scripts/draw-product-images.py: the single source of truth. */
export const PRODUCT_IMAGES_DIR = path.resolve(here, '../../frontend/public/images/products');

/** Same key layout as the relative paths stored in the catalog (`/images/products/<name>.svg`). */
export const PRODUCT_IMAGES_PREFIX = 'images/products/';

/** Browsers keep an image for 7 days; CloudFront keeps it for a year and is invalidated on deploy. */
export const PRODUCT_IMAGES_CACHE_CONTROL = 'public, max-age=604800, s-maxage=31536000';

export interface StaticAssetsStackProps extends StackProps {
  /** Folder with the SVG files to publish. Defaults to the frontend's product images. */
  readonly productImagesDir?: string;
}

/**
 * Static assets (product images) for the checkout: a private, encrypted S3 bucket that only a
 * CloudFront distribution can read (Origin Access Control), served over HTTPS with security headers.
 */
export class StaticAssetsStack extends Stack {
  readonly bucket: s3.Bucket;
  readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: StaticAssetsStackProps = {}) {
    super(scope, id, props);

    this.bucket = new s3.Bucket(this, 'AssetsBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      // Content is rebuilt from the repository, so tearing the stack down leaves nothing behind.
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const responseHeadersPolicy = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeaders', {
      comment: 'TechStore static assets - security headers',
      securityHeadersBehavior: {
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          preload: true,
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        // SVG is a document format: forbid scripts and external loads if one is opened directly.
        contentSecurityPolicy: {
          contentSecurityPolicy:
            "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; frame-ancestors 'none'",
          override: true,
        },
      },
      customHeadersBehavior: {
        customHeaders: [
          // Images are embedded by the SPA from another origin.
          { header: 'Cross-Origin-Resource-Policy', value: 'cross-origin', override: true },
        ],
      },
      // Origin details the browser does not need.
      removeHeaders: ['Server', 'x-amz-server-side-encryption'],
    });

    const originAccessControl = new cloudfront.S3OriginAccessControl(this, 'AssetsOac', {
      description: 'TechStore static assets - CloudFront reads the private bucket',
      signing: cloudfront.Signing.SIGV4_ALWAYS,
    });

    this.distribution = new cloudfront.Distribution(this, 'AssetsDistribution', {
      comment: 'TechStore static assets - product images',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withBucketDefaults(this.bucket, {
          originAccessControlId: originAccessControl.originAccessControlId,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy,
        compress: true,
      },
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      // North America and Europe edges only: the cheapest price class.
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
    });

    // Read access for this distribution only (SourceArn), in this account only (SourceAccount).
    this.bucket.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: 'AllowCloudFrontOacRead',
        principals: [new iam.ServicePrincipal('cloudfront.amazonaws.com')],
        actions: ['s3:GetObject'],
        resources: [this.bucket.arnForObjects('*')],
        conditions: {
          StringEquals: {
            'AWS:SourceArn': this.formatArn({
              service: 'cloudfront',
              region: '',
              resource: 'distribution',
              resourceName: this.distribution.distributionId,
            }),
            'AWS:SourceAccount': this.account,
          },
        },
      }),
    );

    new s3deploy.BucketDeployment(this, 'ProductImages', {
      sources: [s3deploy.Source.asset(props.productImagesDir ?? PRODUCT_IMAGES_DIR)],
      destinationBucket: this.bucket,
      destinationKeyPrefix: PRODUCT_IMAGES_PREFIX,
      contentType: 'image/svg+xml',
      cacheControl: [s3deploy.CacheControl.fromString(PRODUCT_IMAGES_CACHE_CONTROL)],
      prune: true,
      distribution: this.distribution,
      distributionPaths: [`/${PRODUCT_IMAGES_PREFIX}*`],
      memoryLimit: 256,
    });

    new CfnOutput(this, 'AssetsBaseUrl', {
      description: 'Value for the API ASSETS_BASE_URL variable',
      value: `https://${this.distribution.distributionDomainName}`,
    });
    new CfnOutput(this, 'DistributionId', { value: this.distribution.distributionId });
    new CfnOutput(this, 'BucketName', { value: this.bucket.bucketName });
  }
}
