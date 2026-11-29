import { awsLabs } from './aws-catalog'
import { azureLabs } from './azure'
import { gcpLabs } from './gcp'
import type { LocalCloudLab } from './types'

export type { LocalCloudLab, LocalCloudProvider, LocalIaCPath } from './types'

export const LOCAL_CLOUD_LABS: LocalCloudLab[] = [...awsLabs, ...azureLabs, ...gcpLabs]
