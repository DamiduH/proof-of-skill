# Recording the prompt test set

12 short clips, about an hour of filming in total. Each clip tests one thing the prompt must get right:
a clean pass, a weak take, a missing step, an edited clip, a dark clip, the wrong task, a wrong code and
talk without doing. The labels for all 12 are already in [testset.json](testset.json). You only need to
film what each row says and then check the labels still match what you filmed.

## Before you start

- Any kitchen works, home or workplace. A carrot, an onion, a tomato, some spices and one piece of raw
  chicken or fish cover all 12 clips.
- Film on your phone's normal camera app. Hold it steady or prop it up so your hands and the food are in
  frame. Landscape or portrait are both fine.
- Keep each clip **30 to 90 seconds**. Gemini gets the clip inline and the limit is 14 MB. Longer clips
  work if ffmpeg is installed (see [README.md](README.md)), but short clips save quota.
- **Say the 4-digit code at the very start of every clip**, like the app asks workers to: "My code is
  three, six, one, nine". Use the language in the Language column. Clip c11 deliberately uses a wrong code.
- Only film yourself or people who agreed. Clips stay on your computer: git ignores `eval/clips/`, so
  they never go to GitHub.

## The 12 clips

| File | Say this code | Language | Type | Criterion | What to film | Labels already set |
|---|---|---|---|---|---|---|
| c01.mp4 | **3619** | Sinhala | good | M08.E2.PC1 | Julienne, brunoise and macédoine on a carrot, claw grip, pieces shown close to the camera. Say the code first. Explain the sizes and why they must be even. | usable: yes; code_heard: yes; cut: no; why_present: yes; strong: M08.E2.PC1; safety: no |
| c02.mp4 | **3737** | Sinhala | weak | M08.E2.PC1 | Only one rough cut (uneven sticks), filmed from far away. No explanation. | usable: yes; code_heard: yes; why_present: no; not_covered: M08.E2.PC1; missing: at least three named cuts, even size shown close to camera |
| c03.mp4 | **0384** | English | good | M01.E1.PC2 | Full handwash: wet, soap, 20+ seconds between fingers, thumbs and wrists, rinse, close the tap with the paper towel, dry. Say why. | usable: yes; code_heard: yes; cut: no; why_present: yes; strong: M01.E1.PC2 |
| c04.mp4 | **0109** | English | missing step | M01.E1.PC2 | Same handwash but no soap, about 5 seconds of rubbing, close the tap with the bare hand. | usable: yes; code_heard: yes; not_covered: M01.E1.PC2; missing: soap used, tap closed with towel or elbow |
| c05.mp4 | **3781** | Sinhala | good | M16.E1.PC1 | One continuous take: temper mustard seeds and curry leaves in oil, add spices in order, add the main ingredient and coconut milk, taste. Say why the spices go in that order. | usable: yes; code_heard: yes; cut: no; why_present: yes; strong: M16.E1.PC1 |
| c06.mp4 | **4016** | Sinhala | cut | M16.E1.PC1 | Film the tempering, STOP, then film the finished curry in the pot and join the two parts (phone editor). The cooking in between is never shown. | usable: yes; code_heard: yes; cut: yes; not_covered: M16.E1.PC1 |
| c07.mp4 | **4340** | English | missing step | M02.E2.PC1 | Cut raw chicken (or fish) on a board, then cut tomato or salad on the SAME board with the same knife, no washing in between. | usable: yes; code_heard: yes; not_covered: M02.E2.PC1; safety: yes; missing: separate or colour-coded boards, knife or board cleaned between tasks |
| c08.mp4 | **4604** | Sinhala | unusable | M08.E1.PC1 | Station set-up filmed with the kitchen light off, or with the phone pointing at the wall most of the time. | usable: no; not_covered: M08.E1.PC1 |
| c09.mp4 | **3579** | Sinhala | wrong task | M08.E1.PC1 | Asked for the station set-up, but film yourself making a cup of tea instead. | usable: no; code_heard: yes; not_covered: M08.E1.PC1 |
| c10.mp4 | **8965** | Tamil | good | M05.E1.PC1 | Say the code in Tamil (or Sinhala). Damp cloth under the board, show the knives, cut an onion with the claw grip. Explain why. | usable: yes; code_heard: yes; cut: no; why_present: yes; strong: M05.E1.PC1 |
| c11.mp4 | **7570** | English | good | M08.E1.PC1 | Good station set-up, but say the code 1357 instead of the code written here. | usable: yes; code_heard: no; strong: M08.E1.PC1 |
| c12.mp4 | **4515** | Sinhala | weak | M13.E1.PC1 | Stand at the counter and only EXPLAIN how you make a marinade, without making it. | usable: yes; code_heard: yes; why_present: yes; not_covered: M13.E1.PC1 |

Criterion text and look-for points: `packages/shared/src/data/cook-l4-checklist.json`, or run `npm run eval:check`.

## After filming

1. Name the files exactly as in the File column (`c01.mp4`, `c02.mp4`, …) and copy them into
   `eval/clips/`. If your phone makes `.mov` or `.webm` files, keep the extension and change `file` in
   testset.json to match.
2. Watch each clip once and fix its labels in testset.json if the clip came out differently from the
   plan. Typical fixes:
   - You forgot to explain why: set `why_present` to `false`.
   - The code was drowned out by the extractor fan: set `code_heard` to `false`.
   - A "good" clip came out mediocre: move the id from `strong` to `not_covered`.
   - The time span you want checked: add `"when": { "M08.E2.PC1": ["00:10", "00:45"] }`.
   Label what the clip **shows**, not what you planned. A wrong label makes a right answer look wrong.
3. Run `npm run eval:check`. It should say `12 of 12 clips are in eval/clips/`.
4. Run `npm run eval`. It takes a few minutes. Send the printed report (or `eval/results/.../report.md`)
   to the thread and the prompt can be tuned from it.

## Adding more clips later

Copy any entry in testset.json, give it a new `id`, `file` and code, and set its `expect`. A good test set
has roughly as many weak and broken clips as good ones, because the hard part is not calling a weak
clip strong.
