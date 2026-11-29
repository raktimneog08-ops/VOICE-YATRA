# Decisions

- Keep Sarvam for speech and use Gemini for eligible text interpretation, preserving the existing voice configuration.
- Keep transitions and booking authorization deterministic so model output cannot directly complete a reservation.
- Use SQLite for session ownership, simulated inventory, payment records and receipts. Payment processing runs in a transaction and uses an idempotency key.
- Use controlled sample schedules instead of generated availability. All reservations and payments are simulated.
- Retain local interpretation when Gemini is unavailable, with an indicator in the client.
- Preserve confirmed receipts and payment attempts after simulated cancellation. Inventory counts only confirmed reservations, so cancellation makes those seats available again.
- Require route confirmation again after a train journey correction. Delay lookup leaves the current booking step active.
- Let Gemini choose an acknowledgment only after the server verifies seats. Keep fares, availability, questions and confirmation under server control.
- Use one simulated fare per category on the seeded flight inventory. Require one adult per infant and validate the age breakdown at checkout.
