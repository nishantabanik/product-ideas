import { awsS3Lab } from './aws'
import type { LocalCloudLab } from './types'

type AwsExercise = {
  id: string
  title: string
  services: string[]
  steps: string[]
  expected: string
  cleanup: string
  verify?: string
  notes?: string[]
}

function awsLab({ id, title, services, steps, expected, cleanup, verify, notes = [] }: AwsExercise): LocalCloudLab {
  return {
    id,
    provider: 'aws',
    title,
    summary: expected,
    minutes: 20,
    services,
    gui: { status: 'partial', steps: [...steps, `Expected: ${expected}`, cleanup] },
    terraform: {
      status: 'unverified',
      summary: `Download main.tf into a fresh ${id} folder. Run Terraform from that folder on the host where the AWS emulator listens on 127.0.0.1:4566. Start with either path; clean it up before switching.`,
      files: [{ path: `/labs/local-cloud/aws/${id}/main.tf`, label: 'Terraform configuration (main.tf)' }],
      initialize: ['terraform init'],
      apply: ['terraform plan -out=local.plan', 'terraform apply local.plan'],
      verify: [`# ${verify ?? `Inspect the resources in the provider console. ${expected}`}`],
      destroy: ['terraform destroy'],
    },
    pulumi: {
      status: 'unverified',
      summary: 'This exercise does not include a Pulumi configuration.',
      files: [],
      initialize: [],
      apply: [],
      verify: [],
      destroy: [],
    },
    notes: [
      'Steps were checked against the pinned emulator and console source. Both paths still need a live run.',
      ...notes,
    ],
  }
}

const exercises: AwsExercise[] = [
  {
    id: 'aws-02',
    title: 'S3: Organize objects with prefixes',
    services: ['Amazon S3'],
    steps: [
      'In Storage → Create bucket, enter sda-aws-02 and leave Region on Default.',
      'Open the bucket. Use Create folder twice to make reports and archive at the root. On your computer, make two different text files both named status.txt in separate folders: put current in one and archived in the other.',
      'Open reports and upload the current file. Return to the bucket root, open archive, and upload the archived file.',
    ],
    expected: 'The reports/ and archive/ folders each contain a status.txt, with different content under different full object keys.',
    cleanup: 'Return to the bucket root, choose Empty bucket and confirm, then delete sda-aws-02 and refresh Storage.',
    verify: 'Open the bucket in Storage. Navigate into each prefix and download its status.txt. Expect current under reports/ and archived under archive/.',
  },
  {
    id: 'aws-03',
    title: 'SQS: Set the default visibility timeout',
    services: ['Amazon SQS'],
    steps: [
      'In SQS → Create queue, enter sda-aws-03-visibility as Queue Name and 45 as Visibility Timeout. Leave other settings unchanged.',
      'Open the queue details and inspect its Visibility Timeout. If you try the console’s Receive messages button, its peek deliberately overrides the default timeout with zero.',
    ],
    expected: 'The queue default is 45 seconds; a worker receive that leaves the timeout unset inherits that value.',
    cleanup: 'Delete sda-aws-03-visibility and refresh SQS to confirm removal.',
  },
  {
    id: 'aws-04',
    title: 'SQS: Hold a new message before delivery',
    services: ['Amazon SQS'],
    steps: [
      'In SQS → Create queue, create sda-aws-04-delay with Delivery Delay 20. Leave the other fields at their defaults and open the queue.',
      'In the message panel, use Send with body delayed-order. Switch to Receive and click Receive messages immediately, then repeat after at least 20 seconds have elapsed since Send.',
    ],
    expected: 'The first peek is empty if made within the delay window. After the delay, delayed-order is available without a resend.',
    cleanup: 'Delete the returned message in the Receive panel, then delete sda-aws-04-delay and refresh SQS.',
    verify: 'On the provisioned queue, send delayed-order and peek within 20 seconds, then again after 20 seconds. The first peek should be empty and the later one should return the message.',
  },
  {
    id: 'aws-05',
    title: 'SQS: Purge a queue without deleting it',
    services: ['Amazon SQS'],
    steps: [
      'In SQS → Create queue, create sda-aws-05-purge with defaults and open it. In Send, submit test-backlog-1 and test-backlog-2 as two separate messages.',
      'In Receive, set Max messages to 10 and choose Receive messages; check for both bodies. Open the Purge tab, choose Purge queue, and confirm the purge.',
      'Return to Receive and poll again.',
    ],
    expected: 'The test backlog is gone, while the same queue still appears in SQS.',
    cleanup: 'Delete the lab queue sda-aws-05-purge from SQS after confirming it still exists.',
    verify: 'On the provisioned queue, send two test messages, peek to confirm them, then use Purge queue. A fresh peek should be empty while the queue remains listed.',
  },
  {
    id: 'aws-06',
    title: 'SNS: Separate notification channels by topic',
    services: ['Amazon SNS'],
    steps: [
      'Open SNS → Create topic. Create sda-aws-06-orders and sda-aws-06-inventory as separate topics.',
      'Open each topic and compare the ARN and confirmed subscription count. Do not add endpoints.',
    ],
    expected: 'Orders and inventory have distinct SNS topic ARNs and zero subscribers.',
    cleanup: 'Delete the two sda-aws-06 topics and refresh SNS to check that both are gone.',
  },
  {
    id: 'aws-07',
    title: 'DynamoDB: Read an order by partition key',
    services: ['Amazon DynamoDB'],
    steps: [
      'In DynamoDB → Create table, enter sda-aws-07-orders and select String for Partition Key id. Leave Sort Key blank.',
      'On the table’s row, choose Explore data and use Add record to submit {"id":"order-42","state":"queued"} as JSON.',
      'Switch to Query, enter order-42 as the Partition key and run the query. Open the returned row to read state.',
    ],
    expected: 'The partition-key query returns one record, with id order-42 and state queued.',
    cleanup: 'Delete sda-aws-07-orders and check that DynamoDB no longer lists the table.',
    verify: 'In DynamoDB, choose Explore data on the table’s row and query Partition key order-42. Expect only the queued order.',
  },
  {
    id: 'aws-08',
    title: 'DynamoDB: Query a numeric sort-key range',
    services: ['Amazon DynamoDB'],
    steps: [
      'In DynamoDB → Create table, name it sda-aws-08-revisions. Use doc_id (String) for Partition Key and revision (Number) for Sort Key.',
      'On the table’s row, choose Explore data and use Add record three times: {"doc_id":"doc-a","revision":1}, {"doc_id":"doc-a","revision":2}, and {"doc_id":"doc-a","revision":10}.',
      'Switch to Query. Set Partition key to doc-a, Sort key condition to Between, and the lower and upper bounds to 2 and 10. Run the query.',
    ],
    expected: 'The query returns revisions 2 and 10 in numeric order and excludes revision 1.',
    cleanup: 'Delete sda-aws-08-revisions and verify it disappears from DynamoDB.',
    verify: 'In DynamoDB, choose Explore data on the table’s row and run the key query for doc-a with Between 2 and 10. Expect revisions 2 and 10.',
  },
  {
    id: 'aws-09',
    title: 'Kinesis: Choose a provisioned shard count',
    services: ['Amazon Kinesis Data Streams'],
    steps: [
      'In Kinesis → Create stream, create sda-aws-09-orders. Select Provisioned under Capacity Mode and enter 2 for Shard Count.',
      'Refresh until the stream is active, then compare the Mode and Open Shards columns. This exercise sizes an empty stream without sending data.',
    ],
    expected: 'The active stream reports PROVISIONED mode and two open shards.',
    cleanup: 'Delete sda-aws-09-orders from Kinesis and confirm it disappears.',
  },
  {
    id: 'aws-10',
    title: 'CloudWatch Logs: Filter worker log groups by prefix',
    services: ['Amazon CloudWatch Logs'],
    steps: [
      'In CloudWatch Logs → Create log group, create /academy/aws/10/worker/payments, /academy/aws/10/worker/receipts, and /academy/aws/10/api.',
      'In Log Groups, enter /academy/aws/10/worker/ in the Name starts with filter. Then change the filter to /academy/aws/10/ to include the API group.',
    ],
    expected: 'The worker prefix matches two groups; the broader prefix matches all three. No log producer is needed.',
    cleanup: 'Delete the three /academy/aws/10/ log groups, then refresh CloudWatch Logs.',
    verify: 'In CloudWatch Logs, filter by /academy/aws/10/worker/ for two groups, then by /academy/aws/10/ for all three.',
  },
  {
    id: 'aws-11',
    title: 'EventBridge: Give order events their own bus',
    services: ['Amazon EventBridge'],
    steps: [
      'Open EventBridge (separate from EventBridge V2) and choose Create. Enter sda-aws-11-orders as Event Bus Name.',
      'Open the new bus and examine its ARN. Compare the bus name and ARN with the default bus if it is listed.',
    ],
    expected: 'A custom event bus has its own name and ARN. This exercise stops before adding routing rules.',
    cleanup: 'Delete sda-aws-11-orders and refresh EventBridge; leave the default bus alone.',
  },
  {
    id: 'aws-12',
    title: 'Parameter Store: Keep environment configuration separate',
    services: ['AWS Systems Manager Parameter Store'],
    steps: [
      'Open Parameter Store → Create parameter. Create String /academy/aws/12/dev/api-url with Value http://localhost:8081 and Description Development API.',
      'Create /academy/aws/12/test/api-url, also a String, with Value http://localhost:8082 and Description Test API. Compare the paths, types and descriptions in the list.',
    ],
    expected: 'The dev and test settings appear as two separate String parameters with matching environment descriptions. The console hides parameter values after creation.',
    cleanup: 'Delete both /academy/aws/12 parameters individually and refresh Parameter Store.',
  },
  {
    id: 'aws-13',
    title: 'Secrets Manager: Reveal a versioned dummy value',
    services: ['AWS Secrets Manager'],
    steps: [
      'Open Secrets Manager → Create secret. Name it academy/aws/13/token and set its value to academy-demo-token-only.',
      'Open the secret, choose Value, then choose Reveal secret value. Note the version ID next to the revealed value. In Details, check the version count.',
    ],
    expected: 'The revealed value is academy-demo-token-only, the Value tab shows a version ID, and Details shows one version.',
    cleanup: 'Delete academy/aws/13/token using the secret’s delete action and refresh the active Secrets Manager list.',
    notes: [
      'The value is deliberately fake. Terraform state contains it.',
    ],
  },
  {
    id: 'aws-14',
    title: 'KMS: Encrypt and decrypt sample text',
    services: ['AWS Key Management Service'],
    steps: [
      'In KMS → Create key, enter Academy 14 symmetric demo as Description. Set Key Usage to ENCRYPT_DECRYPT and Key Spec to SYMMETRIC_DEFAULT.',
      'Open the enabled key. Under KMS Actions → Encrypt, paste academy-sample into Plaintext (UTF-8), leave the context empty, and encrypt. Copy the Base64 ciphertext.',
      'Switch to Decrypt, paste the ciphertext under Ciphertext (Base64), and decrypt with the same key.',
    ],
    expected: 'KMS returns academy-sample after decrypting the ciphertext produced with the same key.',
    cleanup: 'Choose Schedule key deletion for this key and confirm. An AWS KMS deletion is scheduled; expect PendingDeletion rather than immediate disappearance.',
    verify: 'Open the provisioned KMS key, encrypt academy-sample, then decrypt the Base64 result with the same key. Expect academy-sample.',
    notes: [
      'Terraform destroy schedules deletion rather than immediately removing the key; the key may remain visible as PendingDeletion.',
    ],
  },
  {
    id: 'aws-15',
    title: 'IAM: Model a role’s service trust',
    services: ['AWS Identity and Access Management'],
    steps: [
      'Open Identity → Create. Choose the roles kind, enter sda-aws-15-worker as Name and /academy/ as Path, and paste into Trust Policy (JSON): {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}',
      'Open the new role to inspect the policy and ARN. No permission policy is needed for this exercise.',
    ],
    expected: 'The role’s path is /academy/, and its trust policy allows the Lambda service principal to call sts:AssumeRole.',
    cleanup: 'Delete sda-aws-15-worker and confirm it no longer appears under roles.',
  },
  {
    id: 'aws-16',
    title: 'IAM: Author a single-resource permission policy',
    services: ['AWS Identity and Access Management'],
    steps: [
      'Open Identity → Create, choose the policies kind and enter sda-aws-16-list-training. In Policy Document (JSON), paste: {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:ListBucket","Resource":"arn:aws:s3:::sda-training-data"}]}',
      'Open the policy and inspect its document. Compare s3:ListBucket with object-level actions such as s3:GetObject; leave the policy unattached.',
    ],
    expected: 'The managed policy document restricts a single list action to one bucket ARN. It grants no permissions to any identity until attached.',
    cleanup: 'Delete sda-aws-16-list-training, then refresh the policies list.',
  },
  {
    id: 'aws-17',
    title: 'ECR: Make release image tags immutable',
    services: ['Amazon Elastic Container Registry'],
    steps: [
      'Open ECR → Create repository. Use sda-aws-17-releases as Repository Name, IMMUTABLE as Tag Mutability, and Enabled for Scan on Push.',
      'Open the repository and inspect Tag Mutability and Scan on Push. Do not push an image.',
    ],
    expected: 'The empty repository reports immutable image tags and scan-on-push enabled.',
    cleanup: 'Delete the sda-aws-17-releases repository and confirm it disappears.',
  },
  {
    id: 'aws-18',
    title: 'ECS: Create an empty worker cluster',
    services: ['Amazon Elastic Container Service'],
    steps: [
      'Open ECS → Create cluster and enter sda-aws-18-worker-pool as Cluster Name.',
      'Open the cluster and compare the Services, Running Tasks and Pending Tasks counts. Leave the cluster empty.',
    ],
    expected: 'The cluster exists independently of its workloads, with zero services and tasks.',
    cleanup: 'Delete sda-aws-18-worker-pool and refresh ECS.',
  },
  {
    id: 'aws-19',
    title: 'API Gateway: Create a REST API boundary',
    services: ['Amazon API Gateway'],
    steps: [
      'Open API Gateway → Create API. Set API Name to sda-aws-19-orders and Description to Orders control-plane lab.',
      'Open the API and inspect its generated API ID and description. Do not invoke any URL; routes, integrations and deployments are outside this exercise.',
    ],
    expected: 'An API Gateway REST API exists with the lab name, description and generated ID.',
    cleanup: 'Delete sda-aws-19-orders and refresh API Gateway to confirm it is gone.',
  },
  {
    id: 'aws-20',
    title: 'Step Functions: Model a workflow without a worker',
    services: ['AWS Step Functions', 'AWS Identity and Access Management'],
    steps: [
      'Open Identity → Create, choose roles and name it sda-aws-20-sfn. Paste this Trust Policy (JSON), then open the created role and copy its ARN: {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"states.amazonaws.com"},"Action":"sts:AssumeRole"}]}',
      'Open Step Functions → Create state machine. Name it sda-aws-20-prepare, paste the Execution Role ARN and enter this Definition (Amazon States Language): {"StartAt":"Prepare","States":{"Prepare":{"Type":"Pass","Result":{"state":"ready"},"Next":"Done"},"Done":{"Type":"Succeed"}}}',
      'Open the state machine and inspect its definition. This exercise does not start an execution.',
    ],
    expected: 'The workflow starts with Prepare, a Pass state that transitions to the terminal Succeed state Done.',
    cleanup: 'Delete sda-aws-20-prepare in Step Functions, then delete sda-aws-20-sfn in Identity.',
  },
  {
    id: 'aws-21',
    title: 'CloudWatch: Define a metric threshold alarm',
    services: ['Amazon CloudWatch'],
    steps: [
      'Open CloudWatch → Create alarm. Name it sda-aws-21-backlog. Enter Academy/Orders as Namespace and Backlog as Metric name.',
      'Set Statistic to Average, Comparison to GreaterThanThreshold, Threshold to 20, Period to 60 seconds and Evaluation periods to 2. Create and inspect the alarm.',
    ],
    expected: 'The alarm compares Average Backlog to a threshold of 20 over two one-minute periods. No metrics are published in this exercise, so no alarm transition is expected.',
    cleanup: 'Delete sda-aws-21-backlog and refresh the alarm list.',
  },
  {
    id: 'aws-22',
    title: 'CloudFormation: Provision and remove a stack-owned bucket',
    services: ['AWS CloudFormation', 'Amazon S3'],
    steps: [
      'Open CloudFormation → Create stack. Name it sda-aws-22-stack and paste this into Template Body: {"Resources":{"LabBucket":{"Type":"AWS::S3::Bucket","Properties":{"BucketName":"sda-aws-22-stack-bucket"}}}}',
      'Open the stack and refresh until it shows CREATE_COMPLETE. In Storage, find sda-aws-22-stack-bucket but leave it empty.',
    ],
    expected: 'The CloudFormation stack creates an empty lab bucket and owns its lifecycle.',
    cleanup: 'Delete sda-aws-22-stack from CloudFormation. Confirm it is deleted and that sda-aws-22-stack-bucket no longer appears in Storage.',
    verify: 'Check the stack reaches CREATE_COMPLETE in CloudFormation, then confirm the child bucket appears in Storage without creating anything manually.',
  },
  {
    id: 'aws-23',
    title: 'AppConfig: Create a hosted configuration version',
    services: ['AWS AppConfig'],
    steps: [
      'Open AppConfig → Create. Enter sda-aws-23-checkout as Application Name.',
      'Open the application. Under Configuration profiles, enter checkout-settings as Profile name, choose AWS.Freeform, and create the profile.',
      'Open the profile. Under Hosted configuration versions, enter application/json as Content type and {"checkoutEnabled":false} as Configuration content, then choose Create new version. Leave it undeployed.',
    ],
    expected: 'The checkout-settings profile has a hosted configuration version containing checkoutEnabled set to false.',
    cleanup: 'Delete the hosted version first, then the profile, then sda-aws-23-checkout; refresh AppConfig.',
  },
  {
    id: 'aws-24',
    title: 'Cognito: Separate user directories by tenant',
    services: ['Amazon Cognito'],
    steps: [
      'Open Cognito → Create user pool. Create sda-aws-24-tenant-a and sda-aws-24-tenant-b.',
      'Open each pool and compare its Pool ID and creation metadata. Do not register users or configure external identity providers.',
    ],
    expected: 'The two user pools have separate pool IDs and empty user lists.',
    cleanup: 'Delete the two sda-aws-24 pools and refresh Cognito.',
  },
  {
    id: 'aws-25',
    title: 'Route 53: Create an undelegated hosted zone',
    services: ['Amazon Route 53'],
    steps: [
      'Open Route 53 → Create hosted zone. Enter sda25.example.test as Domain Name and Academy local sandbox as Comment. Leave VPC ID and VPC Region blank.',
      'Open the zone and inspect the generated Zone ID and public zone type. The .test name is for this local exercise; no delegation is configured.',
    ],
    expected: 'The emulator lists a public-type hosted zone with its own Zone ID. Creating the zone did not publish or delegate any public DNS.',
    cleanup: 'Delete the hosted zone, refresh Route 53, and confirm the lab zone is gone.',
  },
  {
    id: 'aws-26',
    title: 'EventBridge Scheduler: Stage a disabled recurring schedule',
    services: ['Amazon EventBridge Scheduler', 'Amazon SQS', 'AWS Identity and Access Management'],
    steps: [
      'In SQS → Create queue, create sda-aws-26-target. Open it and copy its ARN.',
      'In Identity → Create, choose roles, name it sda-aws-26-scheduler, and paste this Trust Policy (JSON): {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"scheduler.amazonaws.com"},"Action":"sts:AssumeRole"}]} Open the role and copy its ARN.',
      'Open EventBridge Scheduler → Create. Use sda-aws-26-hourly as Schedule Name, default as Schedule Group, and rate(1 hour) as the expression. Paste the queue ARN as Target ARN and the role ARN as Execution Role ARN. Select Disabled before creating.',
    ],
    expected: 'The disabled schedule shows an hourly rate and the local queue target. It is never enabled in this exercise.',
    cleanup: 'Delete the schedule first, then the queue in SQS and the role in Identity.',
  },
  {
    id: 'aws-27',
    title: 'Athena: Assign a separate result location to a workgroup',
    services: ['Amazon Athena', 'Amazon S3'],
    steps: [
      'Open Storage → Create bucket and create sda-aws-27-results with Region on Default.',
      'In Athena → Create workgroup, enter sda-aws-27-reports as Workgroup Name and s3://sda-aws-27-results/queries/ as Query Result Location.',
      'Open the workgroup and inspect the result location. No SQL query or catalog is needed.',
    ],
    expected: 'The workgroup has its own result URI under the lab S3 bucket.',
    cleanup: 'Delete the workgroup in Athena, then delete the empty lab bucket from Storage.',
  },
  {
    id: 'aws-28',
    title: 'CodeBuild: Create a source-free build project',
    services: ['AWS CodeBuild', 'AWS Identity and Access Management'],
    steps: [
      'Open Identity → Create, choose roles and enter sda-aws-28-codebuild. Paste this Trust Policy (JSON), then open the role and copy its ARN: {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"codebuild.amazonaws.com"},"Action":"sts:AssumeRole"}]}',
      'In CodeBuild → Create project or start build, select project, enter sda-aws-28-smoke as Project Name, and paste the role ARN. Leave the Build Image at its default and use this one-line Buildspec: {"version":"0.2","phases":{"build":{"commands":["echo academy-smoke"]}}}',
      'Open the project and inspect its image and source settings. Do not select Start build: this exercise provisions metadata only.',
    ],
    expected: 'The project is configured with NO_SOURCE, NO_ARTIFACTS and the supplied buildspec, without starting a build.',
    cleanup: 'Delete sda-aws-28-smoke in CodeBuild, then delete sda-aws-28-codebuild in Identity.',
  },
  {
    id: 'aws-29',
    title: 'Certificate Manager: Request a certificate for two names',
    services: ['AWS Certificate Manager'],
    steps: [
      'Open ACM → Request or import certificate. Set Source to Request a certificate, Domain name to app.sda29.example.test, and Additional names to api.sda29.example.test.',
      'Choose DNS for Validation method and RSA_2048 for Key algorithm. Submit and open the certificate record to check both names. Do not add DNS records or wait for public validation.',
    ],
    expected: 'Certificate metadata includes the primary hostname and the additional hostname; the exercise does not require any particular validation outcome.',
    cleanup: 'Delete the lab certificate and refresh ACM to verify removal.',
  },
  {
    id: 'aws-30',
    title: 'IAM: Create a user identity without issuing credentials',
    services: ['AWS Identity and Access Management'],
    steps: [
      'Open Identity → Create, choose the users kind, and enter sda-aws-30-auditor as Name and /academy/audit/ as Path.',
      'Open the user details and inspect the IAM ARN and path. Do not create access keys or grant permissions.',
    ],
    expected: 'The named user exists under /academy/audit/; creating the identity alone issues no access keys.',
    cleanup: 'Delete sda-aws-30-auditor and refresh the users list.',
  },
]

export const awsLabs: LocalCloudLab[] = [awsS3Lab, ...exercises.map(awsLab)]
