import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, sep } from 'node:path';
import { projects, site } from '../data.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(resolve(root,'index.html'),'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
const filters = [...html.matchAll(/data-filter="([^"]+)"/g)].map(match=>match[1]).filter(value=>value !== 'all');
const categories = new Set(projects.flatMap(project=>[project.category, ...(project.additionalCategories || [])]));
assert.deepEqual(new Set(filters), categories, '案例分类与页面筛选项必须一致');
for (const match of html.matchAll(/data-project-count>(\d+)</g)) {
  assert.equal(Number(match[1]), projects.length, '首页默认案例数需要与数据同步');
}
assert.equal(ids.length,new Set(ids).size,'HTML 存在重复 ID');
assert.equal(projects.length,new Set(projects.map(project=>project.id)).size,'案例 ID 必须唯一');
assert.ok(site.email && site.phone && site.wechat,'联系方式必须完整');

let count = 0;
function checkPath(asset) {
  assert.ok(!/^(?:[a-z]+:|\/|\\)/i.test(asset),`必须使用本地相对路径：${asset}`);
  const path = resolve(root,asset.split('?')[0]);
  assert.ok(path.startsWith(root + sep),`资源越出网站目录：${asset}`);
  assert.ok(existsSync(path),`资源不存在：${asset}`);
  count++;
}
for (const match of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) checkPath(match[1]);
for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(match[1]),`锚点不存在：${match[1]}`);
for (const project of projects) {
  if (project.link) {
    assert.equal(new URL(project.link.url).protocol, 'https:', project.id+' 的项目链接需使用 HTTPS');
    assert.ok(project.link.label, project.id+' 缺少链接文案');
  }
  assert.ok(project.title && project.description && project.note);
  assert.ok(project.features.length >= 3 && project.features.length <= 6,`${project.id} 需有三至六项功能说明`);
  assert.equal(project.images.length,project.captions.length,`${project.id} 图片和说明不匹配`);
  if(project.imageGroups) {
    const indices = project.imageGroups.flatMap(group => {
      assert.ok(Number.isInteger(group.start) && group.start >= 0 && Number.isInteger(group.count) && group.count > 0);
      return Array.from({length:group.count},(_,offset)=>group.start+offset);
    });
    assert.deepEqual([...indices].sort((a,b)=>a-b),project.images.map((_,index)=>index),project.id+' 图片分类必须完整且不重叠');
  }
  if(project.cover) checkPath(project.cover);
  for(const image of project.images) checkPath(image);
  if(project.video) checkPath(project.video);
}
console.log(`静态检查通过：${projects.length} 个案例，${count} 处资源引用，所有页面锚点有效。`);
