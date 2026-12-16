import { Stack } from 'aws-cdk-lib';
import type * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as iam from 'aws-cdk-lib/aws-iam';
import type * as s3 from 'aws-cdk-lib/aws-s3';

/**
 * Lets one CloudFront distribution (SourceArn), in this account only (SourceAccount), read the
 * objects of a private bucket through Origin Access Control.
 */
export function allowDistributionRead(
  bucket: s3.IBucket,
  distribution: cloudfront.IDistribution,
): void {
  const stack = Stack.of(bucket);
  bucket.addToResourcePolicy(
    new iam.PolicyStatement({
      sid: 'AllowCloudFrontOacRead',
      principals: [new iam.ServicePrincipal('cloudfront.amazonaws.com')],
      actions: ['s3:GetObject'],
      resources: [bucket.arnForObjects('*')],
      conditions: {
        StringEquals: {
          'AWS:SourceArn': stack.formatArn({
            service: 'cloudfront',
            region: '',
            resource: 'distribution',
            resourceName: distribution.distributionId,
          }),
          'AWS:SourceAccount': stack.account,
        },
      },
    }),
  );
}
