import assert from 'node:assert/strict'
import { bricksOf, cutFor, edgeAt, flipKey, leapAt, NAME, photoAt, planName, tilesOf, type NameShape } from '../src/lib/hill-word'
import { slimeBit, type BitPose } from '../src/lib/walk-slimes'

/** 夜空里那个名字：史莱姆一只一只垒上去、再翻成照片，先后对不对；是不是每张照片都在。见 hill-word */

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

// 素材多少都一次铺得下：一张不少，按日期从左到右，多出来的格子不多；每一笔切完还是一样粗
for (const shape of Object.keys(NAME) as NameShape[]) {
  const dots = NAME[shape].join('').replace(/\./g, '').length
  for (const n of [dots, dots + 1, 3433, 5001]) {
    const cut = cutFor(shape, n)
    const tiles = tilesOf(shape, cut)
    assert.ok(tiles.length >= n, `${shape} ${n} 张切成 ${tiles.length} 格`)
    if (n > 3000) assert.ok(tiles.length <= n * 1.25, `${shape} ${n} 张多出来 ${tiles.length - n} 格`)
    assert.equal(new Set(tiles.map(([x, y]) => y * 1000 + x)).size, tiles.length, '小格子不重')
    assert.ok(tiles.every(([x, y]) => x < edgeAt(NAME[shape][0].length, cut) && y < edgeAt(NAME[shape].length, cut)), '不出框')
    assert.ok(tiles.every((one, i) => i === 0 || one[2] >= tiles[i - 1][2]), '先后跟着翻开的先后')
    const photos = tiles.map((_, i) => photoAt(i, tiles.length, n))
    assert.equal(new Set(photos).size, n, `${shape} ${n} 张一张不少`)
    assert.ok(photos.every((one, i) => i === 0 || (one >= photos[i - 1] && one <= photos[i - 1] + 1)), '按日期排')
    for (let col = 0; col < 40; col++) assert.equal(edgeAt(col + 3, cut) - edgeAt(col, cut), Math.round(cut * 3), '三格粗的一笔')
  }
}

console.log('test-hill-name ok')
