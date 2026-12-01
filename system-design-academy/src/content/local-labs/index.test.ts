import { statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOCAL_CLOUD_LABS } from './index'

describe('local cloud lab catalog', () => {
  it('contains 30 distinct exercises per provider with downloadable assets and cleanup', () => {
    expect(LOCAL_CLOUD_LABS).toHaveLength(90)
    expect(new Set(LOCAL_CLOUD_LABS.map(lab => lab.id)).size).toBe(90)
    for (const provider of ['aws', 'azure', 'gcp']) {
      expect(LOCAL_CLOUD_LABS.filter(lab => lab.provider === provider)).toHaveLength(30)
    }
    for (const lab of LOCAL_CLOUD_LABS) {
      expect(lab.gui.steps.length, lab.id).toBeGreaterThan(0)
      expect(lab.terraform.files.length, lab.id).toBeGreaterThan(0)
      expect(lab.terraform.files.some(file => file.path.endsWith('.tf')), `${lab.id}: interactive Terraform starter`).toBe(true)
      if (lab.terraform.apply.length) expect(lab.terraform.destroy.length, lab.id).toBeGreaterThan(0)
      for (const file of [...lab.terraform.files, ...lab.pulumi.files]) {
        expect(file.path.startsWith('/labs/local-cloud/'), `${lab.id}: ${file.path}`).toBe(true)
        expect(statSync(join(process.cwd(), 'public', file.path), { throwIfNoEntry: false })?.isFile(), `${lab.id}: ${file.path}`).toBe(true)
      }
    }
  })
})
