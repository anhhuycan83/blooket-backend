'use strict';

// Chạy từ thư mục gốc workspace: node --test backend/test/grade5-curriculum.test.js
// Không cần server, package bên ngoài hoặc git. Thiếu bài đang tạo là lỗi có chủ ý.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');

const backend = join(__dirname, '..', 'data');
const offline = join(__dirname, '..', '..', 'frontend', 'assets', 'data');
const subjects = ['english', 'math', 'science'];
const weeks = [1001, 11, 14, 10];
// SHA-256 của JSON.stringify(JSON.parse(file)) ở baseline bài ôn cũ; không phụ thuộc whitespace/line endings.
const reviewHashes = {
  english: 'b1aa22a0a32d612607a4a0476ae72f80728766bd0f65095a2a87d3f7a87c5296',
  math: 'c2384f49ff4345240bf6786cd30905d503691a89801baac7facce3e1b6302872',
  science: 'f31f66024a64bcc0a9f3821fb960b0d47aeb5a53fd53ae331f1de80b95634c59',
};
function json(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) { throw new Error(`Không đọc được JSON ${path}: ${error.message}`); }
}
function nonempty(value, label) {
  assert.equal(typeof value, 'string', `${label} phải là chuỗi`);
  assert.ok(value.trim(), `${label} không được rỗng`);
}
function unique(values, label) {
  assert.equal(new Set(values).size, values.length, `${label} phải duy nhất`);
}
function getSubject(tree, subject) {
  assert.ok(Array.isArray(tree.grades), 'grades phải là mảng');
  const grades = tree.grades.filter(g => g.id === 'g5');
  assert.equal(grades.length, 1, 'phải có đúng một grade g5');
  assert.equal(grades[0].gradeNumber, 5);
  assert.ok(Array.isArray(grades[0].subjects));
  const found = grades[0].subjects.filter(s => s.id === subject);
  assert.equal(found.length, 1, `phải có đúng một môn ${subject}`);
  return found[0];
}
function validateLesson(lesson, subject, week) {
  const name = `g5_${subject}_w${week}`;
  assert.equal(lesson.id, name);
  assert.equal(lesson.grade, 5);
  assert.equal(lesson.subject, subject);
  assert.equal(lesson.week, week);
  for (const key of ['subjectName', 'title', 'subTitle']) nonempty(lesson[key], `${name}.${key}`);
  assert.ok(lesson.theory && typeof lesson.theory === 'object' && !Array.isArray(lesson.theory));
  assert.ok(Array.isArray(lesson.theory.cards) && lesson.theory.cards.length > 0, `${name}: cards trống`);
  assert.equal(lesson.theory.totalCards, lesson.theory.cards.length, `${name}: totalCards`);
  unique(lesson.theory.cards.map(c => c.id), `${name} card id`);
  for (const card of lesson.theory.cards) {
    for (const key of ['id', 'term', 'vietnamese', 'definition']) nonempty(card[key], `${name} card.${key}`);
    for (const key of ['phonetic', 'example', 'category', 'imageHint']) assert.equal(typeof card[key], 'string', `${name} card.${key}`);
  }
  assert.ok(Array.isArray(lesson.exercises) && lesson.exercises.length > 0, `${name}: exercises trống`);
  unique(lesson.exercises.map(q => q.id), `${name} exercise id`);
  for (const q of lesson.exercises) {
    for (const key of ['id', 'question']) nonempty(q[key], `${name} exercise.${key}`);
    assert.equal(q.type, 'multiple_choice', `${name} ${q.id}: type`);
    assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${name} ${q.id}: options`);
    q.options.forEach(option => nonempty(option, `${name} ${q.id} option`));
    unique(q.options.map(option => option.trim()), `${name} ${q.id} options`);
    assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length, `${name} ${q.id}: correctIndex ngoài phạm vi`);
  }
}

const offlineAvailable = existsSync(offline);
for (const subject of subjects) {
  test(`tree ${subject}: ID tuần và metadata backend`, () => {
    const server = getSubject(json(join(backend, 'curriculum_tree.json')), subject);
    for (const [source, entry] of [['backend', server]]) {
      assert.ok(Array.isArray(entry.weeks), `${source} ${subject}: weeks`);
      unique(entry.weeks.map(w => w.weekNumber), `${source} ${subject} weekNumber`);
      assert.equal(entry.totalWeeks, entry.weeks.length, `${source} ${subject}: totalWeeks`);
      for (const [week, title] of [[1001, 'W10'], [11, 'W11'], [14, 'W14'], [10, 'Ôn Tập HK1']]) {
        const matches = entry.weeks.filter(w => w.weekNumber === week);
        assert.equal(matches.length, 1, `${source} ${subject}: tuần ${week}`);
        assert.equal(matches[0].title, title, `${source} ${subject}: title tuần ${week}`);
        nonempty(matches[0].subTitle, `${source} ${subject}: subTitle tuần ${week}`);
        nonempty(matches[0].badge, `${source} ${subject}: badge tuần ${week}`);
      }
    }
  });
  test(`tree ${subject}: đồng bộ offline`, { skip: !offlineAvailable && 'Không có checkout frontend' }, () => {
    const server = getSubject(json(join(backend, 'curriculum_tree.json')), subject);
    const local = getSubject(json(join(offline, 'curriculum_tree.json')), subject);
    assert.deepEqual(local.weeks, server.weeks, `${subject}: tuần backend/offline khác nhau`);
    assert.equal(local.totalWeeks, server.totalWeeks);
  });
  for (const week of weeks) {
    test(`lesson ${subject} ${week}: schema và quiz backend`, () => {
      const file = `g5_${subject}_w${week}.json`;
      const server = json(join(backend, 'lessons', file));
      // Review cũ có metadata totalCards lịch sử không khớp; bảo vệ bằng hash.
      if (week !== 10) validateLesson(server, subject, week);
      if (week === 10) {
        const hash = createHash('sha256').update(JSON.stringify(server)).digest('hex');
        assert.equal(hash, reviewHashes[subject], `${file}: nội dung review cũ đã thay đổi`);
      }
    });
    test(`lesson ${subject} ${week}: đồng bộ offline`, { skip: !offlineAvailable && 'Không có checkout frontend' }, () => {
      const file = `g5_${subject}_w${week}.json`;
      const server = json(join(backend, 'lessons', file));
      const local = json(join(offline, file));
      if (week !== 10) validateLesson(local, subject, week);
      assert.deepEqual(local, server, `${file}: backend/offline khác nhau`);
    });
  }
}
