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

  // Bianca's links on #139: a place opened after a search carries the search's pin first.
  it('takes the last pin when a link also carries an earlier search', () => {
    const dropped =
      "https://www.google.com/maps/place/45%C2%B037'46.9%22N+27%C2%B048'07.9%22E/@45.629703,27.7996211,17z/data=!3m1!4b1!4m13!1m8!3m7!1s0x40b6eb56f96096e9:0x909ce1be0376c152!2sPechea!3b1!8m2!3d45.6254447!4d27.7956902!16s%2Fg%2F1q6jz4fn2!3m3!8m2!3d45.629703!4d27.802196?entry=ttu&g_ep=EgoyMDI2MTIwNi4wIKXMDSoASAFQAw%3D%3D"
    const business =
      'https://www.google.com/maps/place/FixTech+Pro/@45.620644,27.7789271,17z/data=!4m15!1m8!3m7!1s0x40b6eb56f96096e9:0x909ce1be0376c152!2sPechea!3b1!8m2!3d45.6254447!4d27.7956902!16s%2Fg%2F1q6jz4fn2!3m5!1s0x40b695f9755ab84d:0xbc730d38a41dd670!8m2!3d45.6210933!4d27.779573!16s%2Fg%2F11nb8y8z5y?entry=ttu&g_ep=EgoyMDI2MTIwNi4wIKXMDSoASAFQAw%3D%3D'
    const alone =
      'https://www.google.com/maps/place/Strada+Dealul+Mare,+Pechea/@45.6210933,27.7782855,18z/data=!3m1!4b1!4m6!3m5!1s0x40b694aef39f1441:0x9e73ed1581a8161e!8m2!3d45.6210933!4d27.779573!16s%2Fg%2F11qqzzx3t5?entry=ttu&g_ep=EgoyMDI2MTIwNi4wIKXMDSoASAFQAw%3D%3D'
    expect(parseSharedPlace(dropped)).toEqual(place(45.629703, 27.802196))
    expect(parseSharedPlace(business)).toEqual(place(45.6210933, 27.779573))
    expect(parseSharedPlace(alone)).toEqual(place(45.6210933, 27.779573))
  })

  it("reads Google's degrees, minutes and seconds, a space between numbers, and decimal commas", () => {
    const [lat, lng] = [45 + 37 / 60 + 46.9 / 3600, 27 + 48 / 60 + 7.9 / 3600]
    const dms = parseSharedPlace(`45°37'46.9"N 27°48'07.9"E`)
    expect(dms?.kind === 'place' && dms.place.lat).toBeCloseTo(lat, 9)
    expect(dms?.kind === 'place' && dms.place.lng).toBeCloseTo(lng, 9)
    expect(parseSharedPlace("45°36'N 27°48'E")).toEqual(place(45.6, 27.8))
    expect(parseSharedPlace("45°36'N, 27°48'E")).toEqual(place(45.6, 27.8))
    expect(parseSharedPlace("33°52'S 151°12'E")).toEqual(place(-(33 + 52 / 60), 151.2))
    expect(parseSharedPlace('45.61 27.80')).toEqual(place(45.61, 27.8))
    expect(parseSharedPlace('45,61 27,80')).toEqual(place(45.61, 27.8))
    // Two hemispheres of the same kind are not a place.
    expect(parseSharedPlace("45°36'N 27°48'N")).toBeNull()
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
    // Look-alike hosts (#139 review): after "google." only com, a country code, or co./com. and one.
    expect(parseSharedPlace('https://google.ab.cd/maps/@45.6,27.8,15z')).toEqual({ kind: 'no_place' })
    expect(parseSharedPlace('https://www.google.evil/maps/@45.6,27.8,15z')).toEqual({ kind: 'no_place' })
    expect(parseSharedPlace('https://www.google.co.uk/maps/@45.6,27.8,15z')).toEqual(place(45.6, 27.8))
    expect(parseSharedPlace('https://www.google.com.br/maps/@45.6,27.8,15z')).toEqual(place(45.6, 27.8))
    expect(parseSharedPlace('https://www.google.ro/maps/@45.6,27.8,15z')).toEqual(place(45.6, 27.8))
    expect(parseSharedPlace('https://www.google.com/maps/@95,27.8,15z')).toEqual({ kind: 'no_place' })
    // A malformed escape elsewhere in the link does not stop it being read.
    expect(parseSharedPlace('https://www.google.com/maps/@45.6,27.8,15z/data=%E0%A4%A')).toEqual(place(45.6, 27.8))
  })

  it('leaves addresses to the address search', () => {
    expect(parseSharedPlace('Strada Principală 12, Pechea')).toBeNull()
    expect(parseSharedPlace('Pechea')).toBeNull()
    expect(parseSharedPlace('12, 34 Strada')).toBeNull()
    expect(parseSharedPlace('95, 27.8')).toBeNull()
    // Two whole numbers with a space are a house and a street number, not coordinates.
    expect(parseSharedPlace('12 34')).toBeNull()
  })
})
