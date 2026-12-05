# BUG-03 — ExpenseParticipant duplicate cleanup (Supabase SQL Editor)

Taiyaar: 2026-12-04 (proactivity research). Source: BUG-REGISTER.md BUG-03 + prisma/schema.prisma `ExpenseParticipant` (table `expense_participants`, columns: id, expenseId, userId, amountPaid, amountOwed — amounts cents me).

**Note:** Duplicate rows ka hona abhi confirm nahi hai — audit me sirf suspicion tha ki `prisma db push` duplicate rows ki wajah se fail hua (build log is env se accessible nahi tha). Step 1 wahi confirm karega.

## Step 1 — Duplicate hai ya nahi (sirf check, kuch delete nahi hoga)

```sql
SELECT "expenseId", "userId", COUNT(*) AS rows
FROM expense_participants
GROUP BY 1, 2
HAVING COUNT(*) > 1;
```

- **0 rows aaye** → duplicate hai hi nahi. Step 2–3 skip karo, seedha Step 4 (@@unique lagana) par jao.
- **Rows aaye** → Step 2 chalao.

## Step 2 — Duplicate rows ke amounts dekho (delete se pehle zaroori)

```sql
SELECT ep.*
FROM expense_participants ep
JOIN (
  SELECT "expenseId", "userId"
  FROM expense_participants
  GROUP BY 1, 2
  HAVING COUNT(*) > 1
) d ON d."expenseId" = ep."expenseId" AND d."userId" = ep."userId"
ORDER BY ep."expenseId", ep."userId", ep.id;
```

- Agar har group me sab rows ke `amountPaid`/`amountOwed` **bilkul same** hain → Step 3 safe hai.
- Agar kisi group me amounts **alag** hain → **RUK JAO, delete mat karo.** Alag amounts wale duplicates ko merge karna ek faisla hai (balances badal sakte hain) — screenshot/output agent ko dikhao, pehle decide hoga ki kaunsi row sahi hai.

## Step 3 — Sirf same-amount duplicates delete karo (har group me 1 row bachegi)

```sql
DELETE FROM expense_participants ep
USING (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY "expenseId", "userId" ORDER BY id) AS rn
  FROM expense_participants
) ranked
WHERE ep.id = ranked.id AND ranked.rn > 1;
```

Phir Step 1 dobara chalao — 0 rows aana chahiye.

## Step 4 — @@unique wapas lagana (agent ka step, SQL ke baad)

1. `prisma/schema.prisma` me `ExpenseParticipant` par `@@index([expenseId, userId])` ko `@@unique([expenseId, userId])` se badlo.
2. Deploy karo (build me `prisma db push` chalta hai) — is baar duplicates nahi hain, to push pass hona chahiye.
3. Live verify: login + dashboard + ek test expense, phir report.

## Safety

- Step 3 se pehle Supabase dashboard se ek manual backup/export le lena behtar hai.
- Ye script production DB par chalta hai — Step 2 ka output dekhe bina Step 3 mat chalana.
