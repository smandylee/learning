import { expect } from 'chai'
import { parse_line } from './python'

it('should parse version with >=', () => {
  expect(parse_line('ultralytics>=8.3.51')).to.deep.equal({
    name: 'ultralytics',
    version: '>=8.3.51',
  })
})

it('should parse version with <=', () => {
  expect(parse_line('ultralytics<=8.3.51')).to.deep.equal({
    name: 'ultralytics',
    version: '<=8.3.51',
  })
})

it('should parse version with ==', () => {
  expect(parse_line('ultralytics==8.3.51')).to.deep.equal({
    name: 'ultralytics',
    version: '==8.3.51',
  })
})
