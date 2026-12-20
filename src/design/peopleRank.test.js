/* ============================================================
   NESTED NYC — People ranking tests
   Pure ESM unit tests, run by Node's built-in test runner:
     npm test        (or:  node --test src/design/peopleRank.test.js)
   peopleRank.js has zero deps, so it imports straight into Node.
   ============================================================ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import rankPeopleDefault, { rankPeople, scorePerson, bioWordCount, minWords } from './peopleRank.js';

// A bio of exactly n words.
const bio = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
const ids = (rows) => rows.map((r) => r && r.id);

const FULL = { photos: ['a.jpg', 'b.jpg', 'c.jpg'], skills: ['js', 'python', 'sql', 'css'] };

// ---- bioWordCount -----------------------------------------------------------

test('bioWordCount: counts whitespace-separated words', () => {
  assert.equal(bioWordCount('one two three'), 3);
  assert.equal(bioWordCount('  spaced   out\n\twords  '), 3);
  assert.equal(bioWordCount(bio(minWords)), minWords);
});

test('bioWordCount: empty, blank, null and undefined are 0', () => {
  assert.equal(bioWordCount(''), 0);
  assert.equal(bioWordCount('   \n '), 0);
  assert.equal(bioWordCount(null), 0);
  assert.equal(bioWordCount(undefined), 0);
});

// ---- the bio tier -----------------------------------------------------------

test('a bio of minWords words ranks above a fuller profile with a shorter bio', () => {
  const longBio = { id: 'long-bio', bio: bio(minWords) };                    // no photos, no skills
  const fuller = { id: 'fuller', bio: bio(minWords - 1), ...FULL };          // one word short
  // The tier has to win even though `fuller` has the higher score.
  assert.ok(scorePerson(fuller, null) > scorePerson(longBio, null));
  assert.deepEqual(ids(rankPeople([fuller, longBio], null)), ['long-bio', 'fuller']);
});

test('the tier beats relevance to the viewer too', () => {
  const viewer = { university: 'Pace', skills: ['js'], fields: ['ai'], major: 'cs' };
  const longBio = { id: 'long-bio', bio: bio(40), university: 'NYU' };
  const sameWorld = { id: 'same-world', bio: 'hi', university: 'Pace', major: 'cs', fields: ['ai'], ...FULL };
  assert.deepEqual(ids(rankPeople([sameWorld, longBio], viewer)), ['long-bio', 'same-world']);
});

test('inside the top tier, the higher score still leads', () => {
  const bare = { id: 'bare', bio: bio(35) };
  const full = { id: 'full', bio: bio(35), ...FULL };
  assert.deepEqual(ids(rankPeople([bare, full], null)), ['full', 'bare']);
});

// ---- completeness weights: bio > photos > skills ----------------------------

test('a full bio outweighs full photos, and photos outweigh skills', () => {
  const onlyBio = scorePerson({ bio: bio(minWords) }, null);
  const onlyPhotos = scorePerson({ photos: FULL.photos }, null);
  const onlySkills = scorePerson({ skills: FULL.skills }, null);
  assert.ok(onlyBio > onlyPhotos, 'bio > photos');
  assert.ok(onlyPhotos > onlySkills, 'photos > skills');
});

test('the bio score grows with word count and stops at minWords', () => {
  const s = (n) => scorePerson({ bio: bio(n) }, null);
  assert.ok(s(10) > s(5));
  assert.ok(s(minWords) > s(10));
  assert.equal(s(minWords), s(minWords * 3));
});

// ---- relevance --------------------------------------------------------------

test('for a signed-in viewer, a same-campus match ranks above an equal profile elsewhere', () => {
  const viewer = { uni: 'Pace', skills: ['js'] };       // viewer shape carries `uni`
  const elsewhere = { id: 'elsewhere', bio: 'hi there', university: 'NYU' };
  const sameCampus = { id: 'same-campus', bio: 'hi there', university: 'pace' };
  assert.deepEqual(ids(rankPeople([elsewhere, sameCampus], viewer)), ['same-campus', 'elsewhere']);
});

// ---- guests, empty input, odd rows ------------------------------------------

test('signed-out guest (no viewer): ranks on completeness alone, no crash', () => {
  const rows = [{ id: 'empty' }, { id: 'some', bio: 'a few words here', ...FULL }];
  assert.deepEqual(ids(rankPeople(rows, null)), ['some', 'empty']);
  assert.deepEqual(ids(rankPeople(rows)), ['some', 'empty']);              // viewer omitted
  assert.equal(scorePerson({ id: 'empty' }, null), 0);
});

test('empty or missing input returns an empty array', () => {
  assert.deepEqual(rankPeople([], null), []);
  assert.deepEqual(rankPeople(null, null), []);
  assert.deepEqual(rankPeople(undefined), []);
});

test('a null row in the list does not throw, with or without a viewer', () => {
  const row = { id: 'real', bio: 'hello' };
  assert.deepEqual(ids(rankPeople([null, row], null)), ['real', null]);
  assert.deepEqual(ids(rankPeople([null, row], { university: 'Pace' })), ['real', null]);
});

// ---- contract ---------------------------------------------------------------

test('equal profiles keep their incoming (newest-first) order', () => {
  const rows = [{ id: 'newest' }, { id: 'middle' }, { id: 'oldest' }];
  assert.deepEqual(ids(rankPeople(rows, null)), ['newest', 'middle', 'oldest']);
});

test('pure: returns a new array of the same row objects and leaves the input alone', () => {
  const a = { id: 'a' };
  const b = { id: 'b', bio: bio(minWords) };
  const input = [a, b];
  const out = rankPeople(input, null);
  assert.notEqual(out, input);
  assert.deepEqual(ids(input), ['a', 'b']);
  assert.equal(out[0], b);
  assert.equal(out[1], a);
});

test('the default export is rankPeople', () => {
  assert.equal(rankPeopleDefault, rankPeople);
});
