import type { LocalCloudLab } from './types'

export const awsS3Lab: LocalCloudLab = {
  id: 'aws-s3-local',
  provider: 'aws',
  title: 'AWS S3: Create, Upload, Read Back',
  summary: 'Practice creating an S3 bucket and round-tripping an object against the isolated AWS emulator, without cloud credentials or resources.',
  minutes: 25,
  services: ['Amazon S3'],
  gui: {
    status: 'available',
    steps: [
      'Open the provider console, choose Storage, and select Create bucket. Name it local-s3-lab and leave the region on Default.',
      'Select the bucket and use Upload to pick a small text file. Open the object’s Download link and compare the downloaded file with the original.',
      'Delete the object and confirm. Then delete the bucket, confirm again, and check that it disappears from the list.',
    ],
  },
  terraform: {
    status: 'supported',
    summary: 'Save main.tf in a fresh folder. Tested with the pinned AWS emulator and AWS provider 5.100.0.',
    files: [{ path: '/labs/local-cloud/aws/terraform/main.tf', label: 'Terraform configuration' }],
    initialize: ['terraform init'],
    apply: ['terraform plan -out=local.plan', 'terraform apply local.plan'],
    verify: [
      'AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_DEFAULT_REGION=us-east-1 AWS_EC2_METADATA_DISABLED=true uvx --from awscli==1.46.3 aws s3 cp s3://local-s3-lab/hello.txt - --endpoint-url http://127.0.0.1:4566',
      '# Expected: Hello from the local S3 lab.',
    ],
    destroy: ['terraform destroy'],
  },
  pulumi: {
    status: 'unverified',
    summary: 'No Pulumi example supplied: custom endpoint support for this isolated S3 setup was not verified.',
    files: [],
    initialize: [],
    apply: [],
    verify: [],
    destroy: [],
  },
  notes: [
    'Finish cleanup before switching paths: both paths use the same bucket name.',
  ],
}
