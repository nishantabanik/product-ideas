import { promptInjectionSafety } from '../guides-agentic'
import { cloudZeroTrust } from '../guides-cloud'
import { llmGuardrails } from '../guides-llm-extra'
import { AUTHORED_SECURITY_GUIDES } from './curriculum'

export const SECURITY_GUIDES = [
  ...AUTHORED_SECURITY_GUIDES,
  llmGuardrails,
  promptInjectionSafety,
  cloudZeroTrust,
]
