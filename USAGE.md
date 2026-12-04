# Usage

One row per agent session. In Gemini CLI, type `/stats` before you quit and copy the input and output tokens. Copilot shows credits instead of tokens: write those in the credits column. The free tier charges nothing, so record what the session **would cost at the provider's published list price**, and note once below the table which price list you used. Leave the cost empty for rows that only show credits.

| Date | Tool | Input tokens | Output tokens | Credits (if no tokens) | List-price cost |
|---|---|---|---|---|---|
| 2026-10-22 | Gemini CLI | 26 727 | 84 | | $0.02 |
| 2026-11-05 | Gemini CLI | 14 436 | 180 | | $0.01 |
| 2026-11-05 | Gemini CLI | n/a | n/a | | |
| 2026-11-06 | Gemini CLI | 724 281 | 5 703 | | $0.32 |
| 2026-11-06 | Gemini CLI | 147 654 | 1 446 | | $0.05 |
| 2026-11-06 | Gemini CLI | n/a | n/a | | |
| 2026-11-06 | Gemini CLI | 361 236 | 2 672 | | $0.12 |
| 2026-11-06 | Gemini CLI | 808 136 | 3 629 | | $0.25 |
| 2026-11-30 | Gemini CLI | 343 339 | 4 178 | | $0.11 |
| 2026-11-30 | Gemini CLI | 746 746 | 23 225 | | $0.28 |
| 2026-11-30 | Gemini CLI | n/a | n/a | | |
| 2026-12-01 | Gemini CLI | 419 917 | 10 044 | | $0.15 |
| 2026-12-01 | Gemini CLI | 1 576 871 | 19 985 | | $0.52 |
| 2026-12-01 | Gemini CLI | 961 497 | 13 873 | | $0.52 |
| 2026-12-01 | Gemini CLI | 128 020 | 3 063 | | $0.05 |
| 2026-12-01 | Gemini CLI | 729 286 | 12 250 | | $0.25 |
| 2026-12-01 | Gemini CLI | 1 198 616 | 11 192 | | $0.39 |
| 2026-12-01 | Gemini CLI | 64 603 | 1 156 | | $0.02 |
| 2026-12-01 | Gemini CLI | 43 623 | 613 | | $0.01 |
| 2026-12-01 | Gemini CLI | 683 272 | 7 042 | | $0.22 |
| 2026-12-01 | Gemini CLI | 476 021 | 3 573 | | $0.15 |
| 2026-12-01 | Gemini CLI | 299 808 | 11 031 | | $0.12 |
| 2026-12-02 | Gemini CLI | 904 611 | 3 590 | | $0.28 |
| 2026-12-02 | Gemini CLI | 672 274 | 11 079 | | $0.23 |
| 2026-12-02 | Gemini CLI | 926 591 | 9 998 | | $0.30 |
| 2026-12-04 | Gemini CLI | 830 191 | 14 962 | | $0.29 |
| 2026-12-04 | Gemini CLI | 49 820 | 777 | | $0.02 |
| 2026-12-04 | Gemini CLI | 114 725 | 3 984 | | $0.04 |


Prices: Google Gemini API price list (ai.google.dev/gemini-api/docs/pricing), checked 2026-11-06, per 1M tokens: gemini-3.8-flash $0.75 input / $3.75 output, gemini-3.5-flash-lite $0.30 input / $2.50 output; gemini-3-flash-preview $0.50 input / $3.00 output (checked 2026-12-01). All input tokens are counted at the standard rate, without the cached-input discount.
The three n/a rows are sessions stopped before `/stats` could be recorded. AI Studio's usage page counts by UTC-8 day and only successful requests, so it cannot recover them per session.