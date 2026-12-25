import assert from 'node:assert/strict'
import { bricksOf, flipKey, leapAt, NAME, planName, share, type NameShape } from '../src/lib/hill-word'
import { slimeBit, type BitPose } from '../src/lib/walk-slimes'

/** 夜空里那个名字：史莱姆一只一只垒上去、再翻成照片，先后对不对；是不是每张照片都轮得到。见 hill-word */

for (const shape of Object.keys(NAME) as NameShape[]) {
  const lines = NAME[shape]
  assert.ok(lines.every((line) => line.length === lines[0].length), `${shape} 每行一样宽`)
  const dots = lines.join('').replace(/\./g, '').length

  // 拆成一块一块：一格不漏、不重，每块三格见方上下；四个字一样高，「66」不能比「女流」矮
  const bricks = bricksOf(shape)
  const cells = bricks.flatMap((one) => one.cells)
  assert.equal(cells.length, dots)
  assert.equal(new Set(cells.map(([col, row]) => row * 100 + col)).size, dots, '一格一张')
  for (const one of bricks) {
    assert.ok(one.w >= 2 && one.w <= 4 && one.h >= 2 && one.h <= 3, `${shape} ${one.col},${one.row} 这一块 ${one.w}×${one.h}`)
    assert.ok(one.cells.length >= one.w * one.h * 0.55 && one.cells.length >= 4, `${shape} ${one.col},${one.row} 只有 ${one.cells.length} 格`)
  }
  const letters = lines[0].length === 19 ? [[0, 9], [10, 19]] : [[0, 15], [17, 34], [36, 45], [46, 55]]
  for (const [from, to] of letters) {
    assert.ok(/[a-z]/.test(lines[0].slice(from, to)) && /[a-z]/.test(lines[lines.length - 1].slice(from, to)), `${shape} 第 ${from} 列起的字顶天立地`)
    assert.ok(lines.every((line) => (from === 0 || line[from - 1] === '.') && (to === line.length || line[to] === '.')), '字和字不挨着')
  }

  for (const seen of [false, true]) {
    const plan = planName(shape, seen)
    const { blocks, oops, cheer, end } = plan
    assert.equal(blocks.length, bricks.length, '一块一只')

    // 一开始隔得开，越往后越密；人刚到就看得见它开始，不用干等
    const leaves = blocks.slice(0, -1).map((one) => one.leaves)
    assert.ok(leaves[0] >= 0.7 && leaves[0] <= 2, `${shape} 第一只 ${leaves[0]}s`)
    assert.ok(leaves.every((at, i) => i === 0 || at >= leaves[i - 1]))
    const gaps = leaves.slice(1).map((at, i) => at - leaves[i])
    assert.ok(gaps[0] > 0.4 && gaps[0] > gaps[gaps.length - 1] * 4, `${shape} 先慢后快：${gaps[0].toFixed(2)} → ${gaps[gaps.length - 1].toFixed(2)}`)

    // 最后一只在最上头那一行：先够不着、掉下来，再弹一次才补上
    const last = blocks[blocks.length - 1]
    assert.equal(last.row, 0)
    assert.ok(blocks.slice(0, -1).every((one) => one.lands < oops.drops), '别人都站好了它才掉下来')
    assert.ok(oops.leaves < oops.drops && oops.drops < oops.again && last.leaves === oops.again && last.lands <= cheer)

    // 蹦完那一下才翻；从左到右，照片引擎要求先后和格子一致
    const order = [...blocks].sort((a, b) => flipKey(a) - flipKey(b))
    assert.deepEqual(order.map((one) => one.cells), bricks.map((one) => one.cells))
    assert.ok(order[0].flips > cheer + 0.5)
    assert.ok(order.every((one, i) => i === 0 || one.flips >= order[i - 1].flips))
    assert.ok(end > order[order.length - 1].flips + 0.3 && end < 14, `${shape} 一共 ${end.toFixed(1)}s`)
  }
}

// 路线：从头顶出发，落到那一格，中间高过它
for (const over of [6, 13]) {
  const [from, to] = [[100, 150], [20, 40]] as const
  const path = Array.from({ length: 41 }, (_, i) => leapAt(from, to, i / 40, over))
  assert.deepEqual([path[0][0], path[0][1]], [100, 150])
  assert.ok(Math.abs(path[40][0] - 20) < 1e-6 && Math.abs(path[40][1] - 40) < 1e-6)
  const top = Math.min(...path.map((one) => one[1]))
  assert.ok(top < 40 && top >= 40 - over - 1e-6)
}

// 史莱姆要多大有多大：左右对称、不出框，眼睛画在身子上
for (const pose of ['tall', 'still', 'flat'] as BitPose[]) for (let w = 5; w <= 26; w += 1) for (let h = 4; h <= 22; h += 1) {
  const art = slimeBit(w, h, pose, 'coral')
  const body = art.rects.slice(0, art.h)
  assert.equal(Math.max(...body.map((one) => one[2])), art.w, `${w}×${h} ${pose} 撑满`)
  assert.ok(body.slice(1, -1).every((one, i) => one[2] >= body[i][2]), `${w}×${h} ${pose} 越往下越宽`)
  for (const [x, y, rw] of body) assert.ok(Number.isInteger(x) && x >= 0 && x * 2 + rw === art.w && y < art.h, `${w}×${h} ${pose} 第 ${y} 行 ${x}+${rw}`)
  for (const [x, y, rw, rh] of art.rects.slice(art.h)) {
    const [bx, , bw] = body[y]
    assert.ok(y + rh <= art.h && x >= bx && x + rw <= bx + bw, `${w}×${h} ${pose} 脸出框了`)
  }
}

// 素材多少都一样：每张正好归一格，按日期从左到右；比格子还少时每格也有一张
for (const shape of Object.keys(NAME) as NameShape[]) {
  const cells = NAME[shape].join('').replace(/\./g, '').length
  for (const n of [cells, cells + 1, 3432, 5001]) {
    // 图集序号和日期先后是两回事，打乱了也要对
    const chrono = Array.from({ length: n }, (_, i) => (i * 7919) % n).filter((one, i, all) => all.indexOf(one) === i)
    const mine = Array.from({ length: cells }, (_, i) => share(chrono, cells, i))
    const all = mine.flat()
    assert.equal(all.length, chrono.length, `${shape} ${n} 张一张不少`)
    assert.equal(new Set(all).size, chrono.length, `${shape} ${n} 张不重复`)
    const when = new Map(chrono.map((one, i) => [one, i]))
    let before = -1
    for (const one of mine) {
      const days = one.map((slot) => when.get(slot) ?? -1)
      assert.ok(Math.min(...days) > before)
      before = Math.max(...days)
      assert.ok(one.every((slot, i) => i === 0 || slot > one[i - 1]), '图集序号小的先翻到')
    }
  }
  for (const n of [1, 7]) assert.ok(Array.from({ length: cells }, (_, i) => share(Array.from({ length: n }, (_, k) => k), cells, i)).every((one) => one.length === 1))
}

console.log('test-hill-name ok')
