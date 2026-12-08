import { AGENTIC_FOUNDATIONS } from './agentic-foundations'
import { AGENTIC_PRACTICE } from './agentic-practice'
import { BATCH_AGENTIC_1 } from './batch-agentic-1'
import { BATCH_AGENTIC_2 } from './batch-agentic-2'
import { BATCH_CLOUD_1 } from './batch-cloud-1'
import { BATCH_CLOUD_2 } from './batch-cloud-2'
import { BATCH_LLM_1 } from './batch-llm-1'
import { BATCH_LLM_2 } from './batch-llm-2'
import { BATCH_LLM_3 } from './batch-llm-3'
import { BATCH_ML_1 } from './batch-ml-1'
import { BATCH_ML_2 } from './batch-ml-2'
import { BATCH_ML_3 } from './batch-ml-3'
import { BATCH_SEC_1 } from './batch-sec-1'
import { BATCH_SEC_2 } from './batch-sec-2'
import { BATCH_SEC_3 } from './batch-sec-3'
import { BATCH_SW_1 } from './batch-sw-1'
import { BATCH_SW_2 } from './batch-sw-2'
import { CLOUD_FOUNDATIONS } from './cloud-foundations'
import { CLOUD_PRACTICE } from './cloud-practice'
import { FOUNDATION_LESSONS } from '../foundations'
import { FIRST_SYSTEM } from './first-system'
import type { LessonEntry } from './kit'
import { LLM_FOUNDATIONS } from './llm-foundations'
import { LLM_PRACTICE } from './llm-practice'
import { ML_FOUNDATIONS } from './ml-foundations'
import { ML_PRACTICE } from './ml-practice'
import { SECURITY_FOUNDATIONS } from './security-foundations'
import { SECURITY_PRACTICE } from './security-practice'
import { SOFTWARE_FOUNDATIONS } from './software-foundations'
import { SOFTWARE_PRACTICE } from './software-practice'

/** Every expanded isometric lesson, grouped by track and depth for maintainability. */
export const TRACK_LESSONS: LessonEntry[] = [
  ...FOUNDATION_LESSONS,
  FIRST_SYSTEM,
  ...SOFTWARE_FOUNDATIONS,
  ...SOFTWARE_PRACTICE,
  ...ML_FOUNDATIONS,
  ...ML_PRACTICE,
  ...LLM_FOUNDATIONS,
  ...LLM_PRACTICE,
  ...AGENTIC_FOUNDATIONS,
  ...AGENTIC_PRACTICE,
  ...CLOUD_FOUNDATIONS,
  ...CLOUD_PRACTICE,
  ...SECURITY_FOUNDATIONS,
  ...SECURITY_PRACTICE,
  ...BATCH_AGENTIC_1,
  ...BATCH_AGENTIC_2,
  ...BATCH_CLOUD_1,
  ...BATCH_CLOUD_2,
  ...BATCH_LLM_1,
  ...BATCH_LLM_2,
  ...BATCH_LLM_3,
  ...BATCH_ML_1,
  ...BATCH_ML_2,
  ...BATCH_ML_3,
  ...BATCH_SEC_1,
  ...BATCH_SEC_2,
  ...BATCH_SEC_3,
  ...BATCH_SW_1,
  ...BATCH_SW_2,
]
