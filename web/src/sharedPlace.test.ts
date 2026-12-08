import { describe, expect, it } from 'vitest'
import { parseSharedPlace } from './sharedPlace'

const place = (lat: number, lng: number) => ({ kind: 'place', place: { lng, lat } })

describe('parseSharedPlace', () => {
  it('reads coordinates in Google order, latitude first', () => {
    expect(parseSharedPlace('45.6123, 27.8051')).toEqual(place(45.6123, 27.8051))
    expect(parseSharedPlace(' 45.6123,27.8051 ')).toEqual(place(45.6123, 27.8051))
    expect(parseSharedPlace('-33.5, -70.25')).toEqual(place(-33.5, -70.25))
  })

  it('reads coordinates as the app writes them, with hemispheres', () => {
    expect(parseSharedPlace('45.5708° N, 27.8000° E')).toEqual(place(45.5708, 27.8))
    expect(parseSharedPlace('33.5 S 70.25 W')).toEqual(place(-33.5, -70.25))
  })

  it('takes the pin of a place link before the centre of the view', () => {
    const link =
      'https://www.google.com/maps/place/Pechea/@45.6301,27.7952,14z/data=!3m1!4b1!4m6!3m5!1s0x40b6:0x1!8m2!3d45.6334!4d27.8011!16s%2Fm%2F0abc'
    expect(parseSharedPlace(link)).toEqual(place(45.6334, 27.8011))
  })

  it('falls back to the centre of the view', () => {
    expect(parseSharedPlace('https://www.google.com/maps/@45.61,27.80,15z')).toEqual(place(45.61, 27.8))
    expect(parseSharedPlace('https://www.google.ro/maps/@45.61,27.80,500m/data=!3m1!1e3')).toEqual(place(45.61, 27.8))
  })

  it('reads a point shared as a query', () => {
    expect(parseSharedPlace('https://www.google.com/maps?q=45.61,27.80')).toEqual(place(45.61, 27.8))
    expect(parseSharedPlace('https://maps.google.com/?q=loc:45.61,27.80')).toEqual(place(45.61, 27.8))
    expect(parseSharedPlace('https://www.google.com/maps/search/?api=1&query=45.61%2C27.80')).toEqual(place(45.61, 27.8))
    expect(parseSharedPlace('https://maps.google.com/maps?ll=45.61,27.80&z=14')).toEqual(place(45.61, 27.8))
  })

  it('reads a link copied without https://', () => {
    expect(parseSharedPlace('www.google.com/maps/@45.61,27.80,15z')).toEqual(place(45.61, 27.8))
    expect(parseSharedPlace('google.ro/maps/@45.61,27.80,15z')).toEqual(place(45.61, 27.8))
  })

  it('asks for the full link instead of following a short one', () => {
    expect(parseSharedPlace('https://maps.app.goo.gl/AbC123xyz')).toEqual({ kind: 'short_link' })
    expect(parseSharedPlace('maps.app.goo.gl/AbC123xyz')).toEqual({ kind: 'short_link' })
    expect(parseSharedPlace('https://goo.gl/maps/AbC123')).toEqual({ kind: 'short_link' })
  })

  it('never sends a link to the geocoder, even one it cannot read', () => {
    expect(parseSharedPlace('https://www.google.com/maps/place/Pechea')).toEqual({ kind: 'no_place' })
    expect(parseSharedPlace('https://www.google.com/maps?q=Strada+Principala')).toEqual({ kind: 'no_place' })
    expect(parseSharedPlace('https://example.org/@45.61,27.80')).toEqual({ kind: 'no_place' })
    expect(parseSharedPlace('https://google.com.evil.example/maps/@45.61,27.80,15z')).toEqual({ kind: 'no_place' })
    expect(parseSharedPlace('https://www.google.com/maps/@95,27.8,15z')).toEqual({ kind: 'no_place' })
    // A malformed escape elsewhere in the link does not stop it being read.
    expect(parseSharedPlace('https://www.google.com/maps/@45.6,27.8,15z/data=%E0%A4%A')).toEqual(place(45.6, 27.8))
  })

  it('leaves addresses to the address search', () => {
    expect(parseSharedPlace('Strada Principală 12, Pechea')).toBeNull()
    expect(parseSharedPlace('Pechea')).toBeNull()
    expect(parseSharedPlace('12, 34 Strada')).toBeNull()
    expect(parseSharedPlace('95, 27.8')).toBeNull()
  })
})
