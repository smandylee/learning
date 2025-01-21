import { expect } from 'chai'
import { parse_sEMG_filename } from './sEMG-parser'

describe('parse_sEMG_filename', () => {
  it('should handle 12 hour format', () => {
    let result = parse_sEMG_filename('s029 27_9_2024 1_25_51 pm.txt')
    expect(result).to.deep.equals({
      sampler_code: '029',
      timestamp: '2024-09-27 13:25:51',
    })
  })
  it('should handle 24 hour format', () => {
    let result = parse_sEMG_filename('s147 24_12_2024 14_48_51.txt')
    expect(result).to.deep.equals({
      sampler_code: '147',
      timestamp: '2024-12-24 14:48:51',
    })
  })
})
