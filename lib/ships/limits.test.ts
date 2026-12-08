import { test } from "node:test";
import assert from "node:assert/strict";
import { SHIP_DAILY_LIMIT, shipErrorMessage, shipsLeftText } from "./limits";

test("shipErrorMessage: dublikāts, dienas limits, nav biedrs, cita kļūda", () => {
  assert.match(shipErrorMessage({ code: "23505" }), /jau ir iesniegts\. Iesniedz citu\.$/);
  assert.match(shipErrorMessage({ code: "P0001", hint: "ship_daily_limit" }), /rīt\.$/);
  assert.match(shipErrorMessage({ code: "42501" }), /biedrs/);
  assert.match(shipErrorMessage({ code: "XX000" }), /Pamēģini vēlreiz/);
  assert.match(shipErrorMessage({}), /Pamēģini vēlreiz/);
});

test("shipsLeftText: atlikums no 3, nulle un mazāk pasaka par rītdienu", () => {
  assert.equal(SHIP_DAILY_LIMIT, 3);
  assert.equal(shipsLeftText(3), "Šodien vēl vari iesniegt 3 no 3.");
  assert.equal(shipsLeftText(1), "Šodien vēl vari iesniegt 1 no 3.");
  assert.match(shipsLeftText(0), /rīt\.$/);
  assert.match(shipsLeftText(-1), /rīt\.$/);
});
