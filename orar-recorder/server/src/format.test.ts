import { describe } from 'node:test'
import { format_time_to_am_pm } from './format'
import { expect } from 'chai'

describe('format_time_to_am_pm', () => {
  it('should format am', () => {
    expect(format_time_to_am_pm('9:52:28')).to.equal('9:52:28 am')
    expect(format_time_to_am_pm('09:52:28')).to.equal('9:52:28 am')
  })
  it('should format pm', () => {
    expect(format_time_to_am_pm('14:52:28')).to.equal('2:52:28 pm')
    expect(format_time_to_am_pm('14:52:28')).to.equal('2:52:28 pm')
  })
  it('should format midnight', () => {
    expect(format_time_to_am_pm('00:34:56')).to.equal('12:34:56 am')
  })
  it('should format noon', () => {
    expect(format_time_to_am_pm('12:34:56')).to.equal('12:34:56 pm')
  })
})
