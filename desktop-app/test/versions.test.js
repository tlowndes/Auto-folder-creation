const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createProject, versionedFolders } = require('../lib/createProject');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'afc-ver-'));

function setup(extra = {}) {
  const base = tmp();
  const source = path.join(base, 'poster.psd');
  const second = path.join(base, 'story.psd');
  fs.writeFileSync(source, 'one');
  fs.writeFileSync(second, 'two');
  const type = {
    id: 'w', name: 'Work', location: 'work', subfolders: ['Copy', 'Export', 'Image', 'Project Files'],
    createBrief: false, numbered: true, versions: true,
    templates: [{ source, dest: 'Project Files', asBrief: false }, { source: second, dest: 'Project Files', asBrief: false }],
    ...extra,
  };
  return { base, type };
}

test('a new project gets Old versions folders and v01 names', async () => {
  const { base, type } = setup();
  const { projectPath } = await createProject({ basePath: base, projectType: type, projectName: 'Fair', jobNumber: 43 });
  const has = (...p) => fs.existsSync(path.join(projectPath, ...p));
  assert.ok(has('Export', 'Old versions') && has('Project Files', 'Old versions'));
  assert.ok(!has('Copy', 'Old versions') && !has('Image', 'Old versions'));
  assert.ok(has('Project Files', 'J-0043 Fair v01.psd'));
  assert.ok(has('Project Files', 'J-0043 Fair story v01.psd'));
});

test('turned off, projects are made as before', async () => {
  const { base, type } = setup({ versions: false });
  const { projectPath } = await createProject({ basePath: base, projectType: type, projectName: 'Fair', jobNumber: 43 });
  assert.ok(!fs.existsSync(path.join(projectPath, 'Export', 'Old versions')));
  assert.ok(fs.existsSync(path.join(projectPath, 'Project Files', 'J-0043 Fair.psd')));
});

test('an existing project is left as it is', async () => {
  const { base, type } = setup({ numbered: false });
  fs.mkdirSync(path.join(base, 'work', 'Fair'), { recursive: true });
  const res = await createProject({ basePath: base, projectType: type, projectName: 'Fair' });
  assert.strictEqual(res.existed, true);
  assert.ok(!fs.existsSync(path.join(res.projectPath, 'Export', 'Old versions')));
});

test('a folder a template lands in counts, but only once', () => {
  const { type } = setup({ templates: [{ source: 'a.ai', dest: 'Export/Web' }, { source: 'b.ai', dest: 'export' }, { source: 'c.docx', dest: 'Copy', asBrief: true }] });
  assert.deepStrictEqual(versionedFolders(type), ['Export', 'Project Files', 'Export/Web']);
});

test('folders inside Export get their own', () => {
  const type = { subfolders: ['Copy', 'Export/Web', 'Export/Print', 'Project Files'], templates: [] };
  assert.deepStrictEqual(versionedFolders(type), ['Export/Web', 'Export/Print', 'Project Files']);
});
