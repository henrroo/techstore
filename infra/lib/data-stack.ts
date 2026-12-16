import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import type { Construct } from 'constructs';

/** Name of the secret the API reads its payment gateway settings from. */
export const PAYMENT_SECRET_NAME = 'techstore/payment-gateway';

/** Keys of the payment gateway secret, filled from backend/.env by scripts/put-payment-secret.sh. */
export const PAYMENT_SECRET_KEYS = [
  'PAYMENT_API_URL',
  'PAYMENT_PUBLIC_KEY',
  'PAYMENT_PRIVATE_KEY',
  'PAYMENT_INTEGRITY_KEY',
  'PAYMENT_EVENTS_KEY',
] as const;

/**
 * Network and stateful resources, kept apart from the app so redeploying the API never touches
 * them: a VPC without NAT gateways (public subnets for the API tasks, isolated ones for the
 * database and the internal load balancer), PostgreSQL on RDS, and the app's secrets.
 */
export class DataStack extends Stack {
  readonly vpc: ec2.Vpc;
  readonly database: rds.DatabaseInstance;
  readonly databaseSecret: secretsmanager.ISecret;
  readonly paymentSecret: secretsmanager.Secret;
  readonly secretsKey: kms.Key;

  constructor(scope: Construct, id: string, props: StackProps = {}) {
    super(scope, id, props);

    this.vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: 'public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'private', subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });

    const secretsKey = (this.secretsKey = new kms.Key(this, 'SecretsKey', {
      alias: 'alias/techstore-secrets',
      description: 'TechStore - encrypts the app secrets in Secrets Manager',
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.DESTROY,
      pendingWindow: Duration.days(7),
    }));

    this.database = new rds.DatabaseInstance(this, 'Database', {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_17 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc: this.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      publiclyAccessible: false,
      databaseName: 'techstore',
      credentials: rds.Credentials.fromGeneratedSecret('techstore', {
        secretName: 'techstore/database',
        encryptionKey: secretsKey,
      }),
      caCertificate: rds.CaCertificate.RDS_CA_RSA2048_G1,
      storageType: rds.StorageType.GP3,
      allocatedStorage: 20,
      maxAllocatedStorage: 50,
      storageEncrypted: true,
      multiAz: false,
      backupRetention: Duration.days(1),
      autoMinorVersionUpgrade: true,
      deletionProtection: false,
      // A final snapshot is kept if the stack is deleted.
      removalPolicy: RemovalPolicy.SNAPSHOT,
    });
    this.databaseSecret = this.database.secret!;

    // Created with placeholders; the real values are written from backend/.env so they never
    // appear in templates, the repository or deploy logs.
    this.paymentSecret = new secretsmanager.Secret(this, 'PaymentGatewaySecret', {
      secretName: PAYMENT_SECRET_NAME,
      description: 'TechStore - payment gateway sandbox URL and keys for the API',
      encryptionKey: secretsKey,
      generateSecretString: {
        secretStringTemplate: JSON.stringify(
          Object.fromEntries(PAYMENT_SECRET_KEYS.map((k) => [k, 'set-me'])),
        ),
        generateStringKey: 'PLACEHOLDER',
      },
    });
  }
}
