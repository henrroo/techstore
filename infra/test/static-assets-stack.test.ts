import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { PRODUCT_IMAGES_CACHE_CONTROL, StaticAssetsStack } from '../lib/static-assets-stack.js';

const template = Template.fromStack(
  new StaticAssetsStack(new App(), 'TestAssets', { env: { account: '111111111111', region: 'us-east-1' } }),
);

describe('StaticAssetsStack', () => {
  it('keeps the bucket private and encrypted', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: {
        ServerSideEncryptionConfiguration: [
          { ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } },
        ],
      },
    });
  });

  it('lets only this distribution read objects, through Origin Access Control', () => {
    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
    template.hasResourceProperties('AWS::S3::BucketPolicy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Effect: 'Deny', Condition: { Bool: { 'aws:SecureTransport': 'false' } } }),
          Match.objectLike({
            Effect: 'Allow',
            Principal: { Service: 'cloudfront.amazonaws.com' },
            Action: 's3:GetObject',
            Condition: {
              StringEquals: { 'AWS:SourceArn': Match.anyValue(), 'AWS:SourceAccount': '111111111111' },
            },
          }),
        ]),
      },
    });
  });

  it('grants CloudFront read access exactly once', () => {
    const policies = template.findResources('AWS::S3::BucketPolicy');
    const statements = Object.values(policies).flatMap(
      (p) => (p as { Properties: { PolicyDocument: { Statement: { Principal?: { Service?: string } }[] } } })
        .Properties.PolicyDocument.Statement,
    );
    expect(statements.filter((s) => s.Principal?.Service === 'cloudfront.amazonaws.com')).toHaveLength(1);
  });

  it('serves over HTTPS with caching and security headers', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        PriceClass: 'PriceClass_100',
        DefaultCacheBehavior: Match.objectLike({
          ViewerProtocolPolicy: 'redirect-to-https',
          CachePolicyId: '658327ea-f89d-4fab-a63d-7e88639e58f6',
          ResponseHeadersPolicyId: Match.anyValue(),
        }),
      }),
    });
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          StrictTransportSecurity: Match.objectLike({ AccessControlMaxAgeSec: 31536000 }),
          ContentTypeOptions: { Override: true },
          FrameOptions: { FrameOption: 'DENY', Override: true },
        }),
      }),
    });
  });

  it('uploads the product images as SVG with long cache headers and invalidates them', () => {
    template.hasResourceProperties('Custom::CDKBucketDeployment', {
      DestinationBucketKeyPrefix: 'images/products/',
      SystemMetadata: {
        'content-type': 'image/svg+xml',
        'cache-control': PRODUCT_IMAGES_CACHE_CONTROL,
      },
      DistributionPaths: ['/images/products/*'],
    });
  });

  it('publishes the base URL the API needs', () => {
    template.hasOutput('AssetsBaseUrl', Match.objectLike({ Value: Match.anyValue() }));
  });
});
