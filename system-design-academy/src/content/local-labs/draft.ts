import type { LocalCloudLab, LocalCloudProvider } from './types'

type Resource = [type: string, name: string, arguments: Record<string, unknown>]
type Provider = { source: string; version: string; arguments: Record<string, unknown> }

const awsEndpoint = 'http://127.0.0.1:4566'
const gcpEndpoint = 'http://127.0.0.1:4588'
const providers: Record<LocalCloudProvider, Provider> = {
  aws: {
    source: 'hashicorp/aws',
    version: '5.100.0',
    arguments: {
      region: 'us-east-1', access_key: 'test', secret_key: 'test', s3_use_path_style: true,
      skip_credentials_validation: true, skip_metadata_api_check: true,
      skip_region_validation: true, skip_requesting_account_id: true,
      endpoints: Object.fromEntries([
        'apigatewayv2', 'cloudwatch', 'cloudwatchlogs', 'dynamodb', 'ecr', 'ecs',
        'eventbridge', 'iam', 'kinesis', 'kms', 's3', 'secretsmanager', 'sfn', 'sns', 'sqs', 'ssm', 'sts',
      ].map(service => [service, awsEndpoint])),
    },
  },
  azure: {
    source: 'hashicorp/azurerm',
    version: '4.67.0',
    arguments: {
      features: { storage: { data_plane_available: false } },
      use_cli: false, use_oidc: false, use_msi: false,
      environment: 'stack', metadata_host: 'azure:4577', resource_provider_registrations: 'none',
      subscription_id: '00000000-0000-0000-0000-000000000001',
      tenant_id: '00000000-0000-0000-0000-000000000002',
      client_id: '11111111-1111-1111-1111-111111111111',
      client_secret: 'floci-az-dev-secret',
    },
  },
  gcp: {
    source: 'hashicorp/google',
    version: '7.36.0',
    arguments: {
      project: 'floci-local', region: 'us-central1', access_token: 'floci-local-test',
      user_project_override: false,
      ...Object.fromEntries(Object.entries({
        storage: '/storage/v1/', pubsub: '/v1/', secret_manager: '/v1/',
        iam: '/', iam_beta: '/v1/', big_query: '/bigquery/v2/', compute: '/compute/v1/',
        resource_manager: '/v1/', service_usage: '/v1/', cloud_billing: '/v1/',
      }).map(([service, path]) => [`${service}_custom_endpoint`, gcpEndpoint + path])),
    },
  },
}

export function draftLab(
  provider: LocalCloudProvider,
  number: number,
  title: string,
  service: string,
  steps: string[],
  expected: string,
  resources: Resource[],
): LocalCloudLab {
  const id = `${provider}-${String(number).padStart(2, '0')}`
  const config = providers[provider]
  const providerName = config.source.split('/')[1]
  const resource: Record<string, Record<string, unknown>> = {}
  for (const [type, name, args] of resources) {
    resource[type] ??= {}
    resource[type][name] = args
  }
  const configuration = JSON.stringify({
    terraform: { required_providers: { [providerName]: { source: config.source, version: config.version } } },
    provider: { [providerName]: config.arguments },
    resource,
  }, null, 2) + '\n'

  const directory = provider === 'azure' ? `azure-work/${id}` : id
  const terraform = provider === 'azure'
    ? `docker compose --profile azure run --rm terraform-azure -chdir=${id}`
    : 'terraform'

  return {
    id, provider, title, summary: expected, minutes: 20, services: [service],
    gui: {
      status: 'partial',
      steps: [
        `In the provider console, open ${service}.`,
        ...steps,
        `Verify: ${expected}`,
        'Delete only the resources you created for this exercise, starting with dependent resources. Refresh the console to confirm cleanup.',
      ],
    },
    terraform: {
      status: 'unverified',
      summary: `Download main.tf.json into a fresh ${directory} folder. ${provider === 'azure' ? 'Run the commands from the folder containing compose.yaml.' : 'Run the commands from the lab folder.'}`,
      files: [],
      configuration,
      initialize: [`${terraform} init`],
      apply: [`${terraform} plan -out=local.plan`, `${terraform} apply local.plan`],
      verify: [`# In the provider console: ${expected}`, `${terraform} plan -detailed-exitcode`],
      destroy: [`${terraform} destroy`],
    },
    pulumi: {
      status: 'unverified', summary: '', files: [], initialize: [], apply: [], verify: [], destroy: [],
    },
    notes: ['Draft for local testing. If the provider console does not expose the operation or settings listed here, record the gap. Clean up the GUI attempt before using Terraform.'],
  }
}
