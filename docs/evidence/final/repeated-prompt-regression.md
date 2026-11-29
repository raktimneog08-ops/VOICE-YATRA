# Consecutive question regression

## Failing reproduction

Command: `node tests/production-proof.mjs`

The exact “take me to Delhi … tell me available services in between 2 to 5 January” replay failed the new assertion:

```text
AssertionError [ERR_ASSERTION]: incomplete-route prompt repeated on adjacent turns: What is your starting city?
actual:   What is your starting city?
expected: What is your starting city?
operator: notStrictEqual
```

The route frame correctly kept the destination and date range and left the unknown origin empty. The failure was in spoken wording: the session history is capped at eight turns, while `/api/turn` used `history.length` as the conversational-variant index. Once the cap was reached, the same prompt variant was selected on every later turn, overriding the state machine's rotation guard.

## Fix and passing reproduction

The response layer now uses the persisted monotonic session version to choose the spoken variant. The history cap remains unchanged. This rotates variants after the context window fills and keeps the next question clear.

The production-browser assertion now passes through the same transcript. On the last six missing-origin turns, the replies rotate in order: “Where are you starting from?” → “What is your starting city?” → “Where will you be setting off from?” → “Where will you start your journey?” → “Which station or city are you leaving from?” → “Where are you travelling from?” No adjacent assistant replies are identical. The original route still does not search until the user supplies a distinct origin.

Verification: `node tests/production-proof.mjs` passed on a fresh browser context at `http://localhost:4173`; `npm test` passed 151/151.
