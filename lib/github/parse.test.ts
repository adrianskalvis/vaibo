import { test } from "node:test";
import assert from "node:assert/strict";
import { ancestorsOf, buildTree, escapeHtml, findReadme, parseRepoUrl, safeRepoPath, splitHighlightedLines } from "./parse";

test("parseRepoUrl pieņem tikai github.com/īpašnieks/repozitorijs", () => {
  assert.deepEqual(parseRepoUrl("https://github.com/vaibo-demo/kosmosa-spele"), { owner: "vaibo-demo", repo: "kosmosa-spele" });
  assert.deepEqual(parseRepoUrl("https://github.com/a/b.git"), { owner: "a", repo: "b" });
  assert.deepEqual(parseRepoUrl("https://github.com/a/b/"), { owner: "a", repo: "b" });
  for (const bad of [
    "http://github.com/a/b",
    "https://github.com.evil.lv/a/b",
    "https://github.com/a",
    "https://github.com/a/b/tree/main",
    "https://github.com/-a/b",
    "https://github.com/a/..",
    "https://gitlab.com/a/b",
  ]) {
    assert.equal(parseRepoUrl(bad), null, bad);
  }
});

test("safeRepoPath atsaka .., sākuma slīpsvītru, vadības zīmes un garus ceļus", () => {
  assert.equal(safeRepoPath("src/main.js"), "src/main.js");
  assert.equal(safeRepoPath("mape ar atstarpi/fails.py"), "mape ar atstarpi/fails.py");
  for (const bad of ["../etc/passwd", "src/../x", "/abs", "a//b", "a/./b", "a\\b", "a\nb", "", null, "x".repeat(401)]) {
    assert.equal(safeRepoPath(bad), null, String(bad));
  }
});

test("buildTree liek mapes pirms failiem un izveido trūkstošās mapes", () => {
  const tree = buildTree([
    { path: "README.md", type: "blob", size: 10 },
    { path: "src/game.js", type: "blob", size: 20 },
    { path: "src/lib/util.js", type: "blob", size: 5 },
    { path: "assets", type: "tree", size: null },
    { path: "index.html", type: "blob", size: 3 },
  ]);
  assert.deepEqual(
    tree.map((n) => `${n.type}:${n.name}`),
    ["tree:assets", "tree:src", "blob:index.html", "blob:README.md"],
  );
  const src = tree.find((n) => n.name === "src");
  assert.deepEqual(src?.children.map((n) => n.path), ["src/lib", "src/game.js"]);
  assert.equal(src?.children[0].children[0].path, "src/lib/util.js");
});

test("findReadme atrod README tikai saknē", () => {
  assert.equal(findReadme([{ path: "docs/README.md", type: "blob", size: 1 }, { path: "readme.md", type: "blob", size: 1 }]), "readme.md");
  assert.equal(findReadme([{ path: "docs/README.md", type: "blob", size: 1 }]), null);
  assert.deepEqual(ancestorsOf("a/b/c.js"), ["a", "a/b"]);
});

test("splitHighlightedLines aizver un atver span katrā rindā", () => {
  const html = 'x = <span class="hljs-string">"a\nb"</span>\n<span class="hljs-comment"># c</span>';
  assert.deepEqual(splitHighlightedLines(html), [
    'x = <span class="hljs-string">"a</span>',
    '<span class="hljs-string">b"</span>',
    '<span class="hljs-comment"># c</span>',
  ]);
  assert.deepEqual(splitHighlightedLines("a\n\nb"), ["a", "", "b"]);
  assert.equal(escapeHtml(`<img src=x onerror="1">&'`), "&lt;img src=x onerror=&quot;1&quot;&gt;&amp;&#39;");
});
