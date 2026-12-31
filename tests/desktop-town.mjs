import assert from 'node:assert/strict'

// The desktop starts empty. Any desks needed by a test are real, explicitly saved staff.
const staff = [
  ['苏晴', '产品经理'],
  ['林川', '架构师'],
  ['沈月', 'UI 设计师'],
  ['顾岩', '工业专家'],
  ['夏柠', '前端工程师'],
  ['陈宇', '后端工程师'],
  ['陆远', '移动端工程师'],
  ['沈墨', '数据库工程师'],
  ['许诺', '测试工程师'],
  ['周衡', '审核工程师'],
  ['江峰', '运维工程师'],
  ['林知夏', '知识管理员'],
]
export async function openTown(page, count = 0) {
  const theme = page.getByRole('combobox', { name: '主题', exact: true })
  await theme.waitFor()
  assert.equal(await theme.inputValue(), 'studio')
  assert.equal(await page.locator('.pin:not(.place)').count(), 0)
  if (count) {
    await page.evaluate(
      async (people) => {
        for (const [style, [name, role]] of people.entries()) {
          const r = await window.studio.workspace.call('saveStaff', {
            name,
            role,
            style,
            prompt: role,
            skills: [],
            grants: [],
          })
          if (r.error) throw Error(r.error)
        }
      },
      staff.slice(0, count),
    )
    await page.reload()
    await page
      .locator('.pin:not(.place)')
      .nth(count - 1)
      .waitFor()
  }
  await theme.selectOption('town')
  await page.waitForFunction(
    async () => (await window.studio.storage.load()).progress?.desktopTheme === 'town',
  )
  await page.locator('.pin').first().waitFor()
  assert.equal(await page.locator('.pin:not(.place)').count(), count)
}
