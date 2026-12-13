import { test } from "node:test";
import assert from "node:assert/strict";
import { cloudPath, planCloudSync } from "./sql-cloud";

const clean = { dirty: false, etag: "v1" };

test("mākonis: neaugšupielādētas izmaiņas uzvar", () => {
  assert.equal(planCloudSync({ hasLocal: true, state: { dirty: true, etag: "v1" }, remoteEtag: "v2" }), "upload");
  assert.equal(planCloudSync({ hasLocal: true, state: { dirty: true, etag: null }, remoteEtag: null }), "upload");
});

test("mākonis: cita versija mākonī tiek lejupielādēta", () => {
  assert.equal(planCloudSync({ hasLocal: true, state: clean, remoteEtag: "v2" }), "download");
  assert.equal(planCloudSync({ hasLocal: false, state: { dirty: false, etag: null }, remoteEtag: "v1" }), "download");
  assert.equal(planCloudSync({ hasLocal: false, state: clean, remoteEtag: "v1" }), "download");
});

test("mākonis: tā pati versija neko nedara", () => {
  assert.equal(planCloudSync({ hasLocal: true, state: clean, remoteEtag: "v1" }), "none");
  assert.equal(planCloudSync({ hasLocal: false, state: { dirty: false, etag: null }, remoteEtag: null }), "none");
});

test("mākonis: pirmā kopija un atiestatīšana citā datorā", () => {
  assert.equal(planCloudSync({ hasLocal: true, state: { dirty: false, etag: null }, remoteEtag: null }), "upload");
  assert.equal(planCloudSync({ hasLocal: true, state: clean, remoteEtag: null }), "clear-local");
});

test("mākonis: ceļš ir lietotāja mape un viens fails", () => {
  assert.equal(cloudPath("11111111-2222-3333-4444-555555555555"), "11111111-2222-3333-4444-555555555555/main.tar.gz");
});

test("mākonis: katrai datubāzei savs fails", () => {
  assert.equal(cloudPath("u", "main"), "u/main.tar.gz");
  assert.equal(cloudPath("u", "db2"), "u/db2.tar.gz");
  assert.equal(cloudPath("u", "db3"), "u/db3.tar.gz");
});
