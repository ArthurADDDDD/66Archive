import assert from 'node:assert/strict'
import { STOPS } from '../src/lib/home-walk'
import { CLANS, CROWD, STAGE } from '../src/lib/maple-art'
import { crowdRoad, FOLLOWERS, moveCrowd, newCrowd, PHOTO_AT, settleCrowd } from '../src/lib/maple-crowd'
import { EXIT, FIELD_AT, placesOf } from '../src/lib/walk-road'
import { PARTY } from '../src/lib/zakum-art'
import { FIELD } from '../src/lib/zakum-field'

/** 冒险岛最后那一段：人数对不对得上、跟着走的人会不会跑丢。见 maple-crowd */

// 三十个人的远征队：跟着来的、在扎昆跟前等着的、她和炮炮和壮壮
assert.equal(FOLLOWERS + PARTY.length + 3, 30, '远征队正好三十个人')
// 合影连背景里的，五百个
assert.equal(CROWD.total + STAGE.rows.reduce((sum, row) => sum + row.n, 0), 500, '五百个雪人')
assert.equal(CLANS.length, 5)

const places = placesOf(STOPS)
const end = places[places.length - 1]
const road = crowdRoad(STOPS, places, end + FIELD_AT)
assert.ok(road && road.homes.length === FOLLOWERS)
assert.ok(road.homes.every((home, i) => home > road.low && home < end && (i === 0 || home > road.homes[i - 1])), '等着的人都在冒险岛这一段，按先后排')
assert.ok(PHOTO_AT >= FIELD_AT + FIELD.w && PHOTO_AT + STAGE.w < EXIT + 12, '合影的台子在场子和书桌中间')

// 从头走到扎昆跟前：人越来越多；走到哪跟到哪，不出这一段，站住以后都站定
const crowd = newCrowd(road.homes)
let [x, now, before] = [road.from, 0, 0]
while (x < end + FIELD_AT) {
  x += 42 / 60
  now += 1 / 60
  moveCrowd(crowd, x, 1 / 60, now, road.low, road.high)
  const joined = crowd.filter((fan) => fan.joined)
  assert.ok(joined.length >= before)
  before = joined.length
  for (const fan of joined) assert.ok(fan.m >= road.low - 1 && fan.m <= road.high + 1 && Math.abs(fan.m - x) < 190, `有人跑丢了：她在 ${x.toFixed(0)}，他在 ${fan.m.toFixed(0)}`)
}
assert.equal(before, FOLLOWERS)
let steps = 0
while (moveCrowd(crowd, x, 1 / 60, (now += 1 / 60), road.low, road.high)) assert.ok((steps += 1) < 600, '她站住了，他们还停不下来')
// 刷新回来，站的还是差不多那个地方
const fresh = newCrowd(road.homes)
settleCrowd(fresh, x, road.low, road.high)
assert.ok(fresh.every((fan, i) => fan.joined && Math.abs(fan.m - crowd[i].m) < 4))

console.log('test-maple-crowd ok')
